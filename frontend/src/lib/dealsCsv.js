import { STAGES, STATUSES } from './format.js'

const MAX_IMPORT_ROWS = 500
const MAX_CSV_CHARACTERS = 2_000_000

function parseRows(text) {
  const rows = []
  let row = []
  let field = ''
  let quoted = false
  let afterQuote = false

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index]

    if (quoted) {
      if (character === '"' && text[index + 1] === '"') {
        field += '"'
        index += 1
      } else if (character === '"') {
        quoted = false
        afterQuote = true
      } else {
        field += character
      }
      continue
    }

    if (afterQuote && character !== ',' && character !== '\r' && character !== '\n') {
      throw new Error('CSV has unexpected text after a quoted field.')
    }

    if (character === '"' && field === '') {
      quoted = true
    } else if (character === ',') {
      row.push(field)
      field = ''
      afterQuote = false
    } else if (character === '\r' || character === '\n') {
      if (character === '\r' && text[index + 1] === '\n') index += 1
      row.push(field)
      rows.push(row)
      row = []
      field = ''
      afterQuote = false
    } else if (character === '"') {
      throw new Error('CSV contains an unescaped quote.')
    } else {
      field += character
    }
  }

  if (quoted) throw new Error('CSV ends inside a quoted field.')
  if (field || row.length || afterQuote) {
    row.push(field)
    rows.push(row)
  }
  return rows
}

function escapeCell(value) {
  let text = String(value ?? '')
  if (/^[\s]*[=+\-@]/.test(text)) text = `'${text}`
  return `"${text.replaceAll('"', '""')}"`
}

function canonicalOption(value, options, label, rowNumber) {
  const match = options.find((option) => option.toLowerCase() === value.toLowerCase())
  if (!match) {
    throw new Error(`Row ${rowNumber}: ${label} must be one of ${options.join(', ')}.`)
  }
  return match
}

export function parseDealsCsv(text) {
  if (typeof text !== 'string' || !text.trim()) throw new Error('CSV file is empty.')
  if (text.length > MAX_CSV_CHARACTERS) throw new Error('CSV file must be 2 MB or smaller.')
  const rows = parseRows(text.replace(/^\uFEFF/, ''))
  const headers = rows.shift()?.map((header) => header.trim().toLowerCase()) ?? []
  const companyIndex = headers.findIndex((header) => ['company', 'company_name'].includes(header))
  const valueIndex = headers.findIndex((header) => ['value', 'deal_value'].includes(header))
  const stageIndex = headers.indexOf('stage')
  const statusIndex = headers.indexOf('status')

  if ([companyIndex, valueIndex, stageIndex, statusIndex].some((index) => index < 0)) {
    throw new Error('CSV must include company, value, stage, and status columns.')
  }

  const records = rows.filter((record) => record.some((value) => value.trim()))
  if (records.length === 0) throw new Error('CSV contains no deals.')
  if (records.length > MAX_IMPORT_ROWS) {
    throw new Error(`CSV can contain at most ${MAX_IMPORT_ROWS} deals per import.`)
  }

  return records.map((record, index) => {
    const rowNumber = index + 2
    if (record.length !== headers.length) {
      throw new Error(`Row ${rowNumber}: the number of columns does not match the header.`)
    }

    const company = record[companyIndex].trim().replace(/^'(?=\s*[=+\-@])/, '')
    if (!company) throw new Error(`Row ${rowNumber}: company is required.`)
    if (company.length > 200) throw new Error(`Row ${rowNumber}: company must be 200 characters or fewer.`)

    const rawValue = record[valueIndex].replace(/[,\s₹]/g, '')
    if (!/^\d+(?:\.\d{1,2})?$/.test(rawValue)) {
      throw new Error(`Row ${rowNumber}: value must be a non-negative number with at most 2 decimals.`)
    }

    const value = Number(rawValue)
    if (value >= 10_000_000_000) {
      throw new Error(`Row ${rowNumber}: value exceeds the maximum supported deal value.`)
    }

    return {
      company,
      value,
      stage: canonicalOption(record[stageIndex].trim(), STAGES, 'stage', rowNumber),
      status: canonicalOption(record[statusIndex].trim(), STATUSES, 'status', rowNumber),
    }
  })
}

export function serializeDealsCsv(deals) {
  const records = [
    ['company', 'value', 'stage', 'status'],
    ...deals.map((deal) => [deal.company, deal.value, deal.stage, deal.status]),
  ]
  return `\uFEFF${records.map((record) => record.map(escapeCell).join(',')).join('\r\n')}\r\n`
}
