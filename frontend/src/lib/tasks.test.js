import test from 'node:test'
import assert from 'node:assert/strict'

import { formatTaskDate, localDateString, taskDueCategory } from './tasks.js'

test('taskDueCategory distinguishes past, today, future, no-date, and completed tasks', () => {
  const today = '2026-12-19'
  assert.equal(taskDueCategory({ status: 'open', dueDate: '2026-12-18' }, today), 'overdue')
  assert.equal(taskDueCategory({ status: 'open', dueDate: today }, today), 'due-today')
  assert.equal(taskDueCategory({ status: 'open', dueDate: '2026-12-20' }, today), 'upcoming')
  assert.equal(taskDueCategory({ status: 'open', dueDate: null }, today), 'no-date')
  assert.equal(taskDueCategory({ status: 'done', dueDate: '2026-12-18' }, today), 'done')
})

test('localDateString uses the local calendar date', () => {
  assert.equal(localDateString(new Date(2026, 11, 19, 23, 30)), '2026-12-19')
})

test('formatTaskDate formats a date-only value without shifting its calendar day', () => {
  const formatted = formatTaskDate('2026-12-19')
  assert.match(formatted, /19/)
})
