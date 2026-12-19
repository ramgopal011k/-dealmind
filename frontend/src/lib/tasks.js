export function localDateString(date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function taskDueCategory(task, today = localDateString()) {
  if (task.status === 'done') return 'done'
  if (!task.dueDate) return 'no-date'
  if (task.dueDate < today) return 'overdue'
  if (task.dueDate === today) return 'due-today'
  return 'upcoming'
}

export function formatTaskDate(value) {
  if (!value) return null
  const [year, month, day] = value.split('-').map(Number)
  return new Intl.DateTimeFormat(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(year, month - 1, day))
}
