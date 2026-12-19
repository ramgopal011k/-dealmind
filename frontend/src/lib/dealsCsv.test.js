import test from 'node:test'
import assert from 'node:assert/strict'

import { parseDealsCsv, serializeDealsCsv } from './dealsCsv.js'

test('parseDealsCsv handles BOM, quoted commas, escaped quotes, and CRLF', () => {
  const deals = parseDealsCsv(
    '\uFEFFcompany,value,stage,status\r\n"Acme, Inc.","1,500.25",Proposal,On Track\r\n"She said ""yes""",0,Discovery,New\r\n',
  )

  assert.deepEqual(deals, [
    { company: 'Acme, Inc.', value: 1500.25, stage: 'Proposal', status: 'On Track' },
    { company: 'She said "yes"', value: 0, stage: 'Discovery', status: 'New' },
  ])
})

test('parseDealsCsv rejects invalid columns, values, and stages with a row number', () => {
  assert.throws(() => parseDealsCsv('company,value,status\nAcme,10,New'), /include company, value, stage, and status/)
  assert.throws(
    () => parseDealsCsv('company,value,stage,status\nAcme,NaN,Discovery,New'),
    /Row 2: value must be a non-negative number/,
  )
  assert.throws(
    () => parseDealsCsv('company,value,stage,status\nAcme,10,Unknown,New'),
    /Row 2: stage must be one of/,
  )
})

test('parseDealsCsv accepts 500 deals and rejects a 501st', () => {
  const header = 'company,value,stage,status\n'
  const row = 'Acme,10,Discovery,New'
  const atLimit = `${header}${Array(500).fill(row).join('\n')}`
  const overLimit = `${atLimit}\n${row}`

  assert.equal(parseDealsCsv(atLimit).length, 500)
  assert.throws(() => parseDealsCsv(overLimit), /at most 500 deals/)
})

test('serializeDealsCsv protects spreadsheet formula cells and round-trips deals', () => {
  const source = [
    { company: '=HYPERLINK("https://example.test")', value: 1500, stage: 'Proposal', status: 'On Track' },
  ]
  const csv = serializeDealsCsv(source)

  assert.match(csv, /"'=HYPERLINK\(""https:\/\/example\.test""\)"/)
  assert.deepEqual(parseDealsCsv(csv), source)
})
