import { useMemo, useState } from 'react'
import { Check, CheckCircle2, Circle, ClipboardCheck, Pencil, Plus, Trash2 } from 'lucide-react'
import { useAsync } from '../lib/useAsync'
import { formatTaskDate, localDateString, taskDueCategory } from '../lib/tasks'
import { useConnection } from '../lib/useConnection'
import { createTask, deleteTask, getDeals, getTasks, updateTask } from '../services/api'
import {
  Badge,
  EmptyState,
  ErrorState,
  Field,
  Modal,
  SectionCard,
  Skeleton,
  Spinner,
  useToast,
} from '../components/primitives'

const EMPTY_TASKS = []
const EMPTY_DEALS = []

const GROUPS = [
  { key: 'overdue', title: 'Overdue', tone: 'bad', description: 'Past-due follow-ups that still need attention.' },
  { key: 'due-today', title: 'Due today', tone: 'warn', description: 'Follow-ups scheduled for today.' },
  { key: 'upcoming', title: 'Upcoming', tone: 'brand', description: 'Coming up next.' },
  { key: 'no-date', title: 'No due date', tone: 'neutral', description: 'Open follow-ups without a date.' },
]

function TaskForm({ task, deals, onSubmit, onClose }) {
  const [values, setValues] = useState({
    title: task?.title ?? '',
    description: task?.description ?? '',
    dueDate: task?.dueDate ?? '',
    dealId: task?.dealId ?? '',
  })
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const set = (key) => (event) => setValues((current) => ({ ...current, [key]: event.target.value }))

  const submit = async (event) => {
    event.preventDefault()
    if (!values.title.trim()) {
      setError('Add a short title for this follow-up.')
      return
    }
    setSubmitting(true)
    setError('')
    try {
      await onSubmit({
        title: values.title.trim(),
        description: values.description.trim(),
        dueDate: values.dueDate || null,
        dealId: values.dealId || null,
      })
    } catch (err) {
      setError(err.message || 'Could not save this follow-up.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <div className="space-y-3.5">
        <Field label="Task" htmlFor="task-title">
          <input
            id="task-title"
            className="field"
            autoComplete="off"
            placeholder="e.g. Send the revised proposal"
            value={values.title}
            onChange={set('title')}
            aria-invalid={Boolean(error && !values.title.trim())}
            maxLength={200}
          />
        </Field>
        <Field label="Description" htmlFor="task-description" hint="Add any useful context for the follow-up.">
          <textarea
            id="task-description"
            className="field min-h-20 resize-y"
            placeholder="Optional details"
            value={values.description}
            onChange={set('description')}
            rows={3}
          />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Due date" htmlFor="task-due-date">
            <input id="task-due-date" className="field" type="date" value={values.dueDate} onChange={set('dueDate')} />
          </Field>
          <Field label="Related deal" htmlFor="task-deal">
            <select id="task-deal" className="field" value={values.dealId} onChange={set('dealId')}>
              <option value="">No deal linked</option>
              {deals.map((deal) => (
                <option key={deal.id} value={deal.id}>
                  {deal.company}
                </option>
              ))}
            </select>
          </Field>
        </div>
        {error && (
          <p role="alert" className="rounded-md border border-[#4d2229] bg-[#2a1417] px-2.5 py-2 text-[11.5px] text-[#fb9aa6]">
            {error}
          </p>
        )}
      </div>
      <div className="mt-5 flex items-center justify-end gap-2 border-t border-line pt-3.5">
        <button type="button" className="btn btn-ghost" onClick={onClose} disabled={submitting}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? <Spinner className="size-3.5" /> : <Check className="size-3.5" />}
          {submitting ? 'Saving…' : task ? 'Save changes' : 'Create task'}
        </button>
      </div>
    </form>
  )
}

function TaskItem({ task, dealName, busy, onToggle, onEdit, onDelete }) {
  const category = taskDueCategory(task)
  const dueLabel = category === 'done'
    ? 'Completed'
    : category === 'overdue'
      ? 'Overdue'
      : category === 'due-today'
        ? 'Due today'
        : category === 'no-date'
          ? 'No due date'
          : 'Upcoming'
  const tone = category === 'overdue' ? 'bad' : category === 'due-today' ? 'warn' : category === 'upcoming' ? 'brand' : 'neutral'

  return (
    <li className="flex items-start gap-3 px-3 py-3.5 sm:px-4">
      <button
        type="button"
        className="mt-0.5 shrink-0 rounded-full text-ink-3 transition-colors hover:text-good disabled:opacity-50"
        aria-label={task.status === 'done' ? `Reopen ${task.title}` : `Mark ${task.title} done`}
        aria-pressed={task.status === 'done'}
        disabled={busy}
        onClick={() => onToggle(task)}
      >
        {busy ? <Spinner className="size-[17px]" /> : task.status === 'done' ? <CheckCircle2 className="size-[17px] text-good" /> : <Circle className="size-[17px]" />}
      </button>
      <div className="min-w-0 flex-1">
        <p className={`break-words text-[12.5px] font-medium ${task.status === 'done' ? 'text-ink-3 line-through' : 'text-ink'}`}>
          {task.title}
        </p>
        {task.description && <p className="mt-1 whitespace-pre-wrap break-words text-[11.5px] leading-relaxed text-ink-3">{task.description}</p>}
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <Badge tone={tone}>{dueLabel}</Badge>
          {task.dueDate && <span className="text-[10.5px] text-ink-3">{formatTaskDate(task.dueDate)}</span>}
          {dealName && <span className="max-w-full truncate text-[10.5px] text-ink-3">· {dealName}</span>}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-0.5">
        <button type="button" className="rounded-md p-1.5 text-ink-3 hover:bg-[#1b1f24] hover:text-ink" onClick={() => onEdit(task)} aria-label={`Edit ${task.title}`}>
          <Pencil className="size-3.5" />
        </button>
        <button type="button" className="rounded-md p-1.5 text-ink-3 hover:bg-[#2a1417] hover:text-[#fb9aa6]" onClick={() => onDelete(task)} aria-label={`Delete ${task.title}`}>
          <Trash2 className="size-3.5" />
        </button>
      </div>
    </li>
  )
}

export default function Tasks() {
  const { mode, isDemo } = useConnection()
  const { push } = useToast()
  const { status, data, error, reload } = useAsync(() => getTasks(), [mode])
  const { data: dealData } = useAsync(() => getDeals(), [mode])
  const deals = dealData ?? EMPTY_DEALS
  const [filter, setFilter] = useState('open')
  const [editingTask, setEditingTask] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const [busyIds, setBusyIds] = useState([])

  const tasks = data ?? EMPTY_TASKS
  const today = localDateString()
  const dealNames = useMemo(() => new Map(deals.map((deal) => [deal.id, deal.company])), [deals])
  const openTasks = useMemo(() => tasks.filter((task) => task.status !== 'done'), [tasks])
  const doneTasks = useMemo(
    () => tasks.filter((task) => task.status === 'done').sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? '')),
    [tasks],
  )
  const groups = useMemo(
    () =>
      GROUPS.map((group) => ({
        ...group,
        tasks: openTasks
          .filter((task) => taskDueCategory(task, today) === group.key)
          .sort((a, b) => (a.dueDate ?? '9999-12-31').localeCompare(b.dueDate ?? '9999-12-31')),
      })),
    [openTasks, today],
  )

  const closeForm = () => {
    setShowForm(false)
    setEditingTask(null)
  }

  const save = async (values) => {
    if (editingTask) {
      await updateTask(editingTask.id, values)
      push({ title: 'Task updated', description: 'Your follow-up has been saved.', tone: 'success' })
    } else {
      await createTask(values)
      push({ title: 'Task created', description: 'Your follow-up is on the list.', tone: 'success' })
    }
    closeForm()
    await reload()
  }

  const toggle = async (task) => {
    setBusyIds((ids) => [...ids, task.id])
    try {
      await updateTask(task.id, { status: task.status === 'done' ? 'open' : 'done' })
      await reload()
    } catch (err) {
      push({ title: 'Could not update task', description: err.message, tone: 'error' })
    } finally {
      setBusyIds((ids) => ids.filter((id) => id !== task.id))
    }
  }

  const remove = async (task) => {
    if (!window.confirm(`Delete “${task.title}”? This cannot be undone.`)) return
    setBusyIds((ids) => [...ids, task.id])
    try {
      await deleteTask(task.id)
      push({ title: 'Task deleted', description: 'The follow-up has been removed.', tone: 'success' })
      await reload()
    } catch (err) {
      push({ title: 'Could not delete task', description: err.message, tone: 'error' })
    } finally {
      setBusyIds((ids) => ids.filter((id) => id !== task.id))
    }
  }

  const loading = status === 'loading' && !data
  const failed = status === 'error'
  const visibleCount = filter === 'open' ? openTasks.length : filter === 'done' ? doneTasks.length : tasks.length

  return (
    <div className="mx-auto max-w-[1100px] space-y-4 pb-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-[20px] font-semibold tracking-[-0.025em] text-ink">Tasks</h1>
            {isDemo && (
              <span className="rounded border border-[#4a3a17] bg-[#1c1709] px-1.5 py-px text-[9.5px] font-semibold tracking-wide text-[#f7c46c] uppercase">
                Sample data
              </span>
            )}
          </div>
          <p className="mt-0.5 text-[12px] text-ink-3">
            {loading ? 'Loading follow-ups…' : `${visibleCount} ${filter === 'all' ? 'tasks' : `${filter} tasks`}`}
          </p>
        </div>
        <button type="button" className="btn btn-primary w-full sm:w-auto" onClick={() => setShowForm(true)}>
          <Plus className="size-3.5" />
          New task
        </button>
      </div>

      <SectionCard
        title="Follow-ups"
        action={
          <div className="flex items-center gap-1">
            {[
              ['open', 'Open', openTasks.length],
              ['done', 'Done', doneTasks.length],
              ['all', 'All', tasks.length],
            ].map(([key, label, count]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                aria-pressed={filter === key}
                className={`rounded-md px-2 py-1 text-[10.5px] font-medium ${filter === key ? 'bg-[#1b1a33] text-brand-2' : 'text-ink-3 hover:bg-[#14171b] hover:text-ink-2'}`}
              >
                {label} <span className="num">{count}</span>
              </button>
            ))}
          </div>
        }
      >
        {failed ? (
          <ErrorState title="Could not load tasks" message={error?.message || 'The task list is unavailable.'} onRetry={reload} />
        ) : loading ? (
          <div className="space-y-2 p-4" aria-label="Loading tasks">
            {Array.from({ length: 4 }).map((_, index) => <Skeleton key={index} className="h-14" />)}
          </div>
        ) : visibleCount === 0 ? (
          <EmptyState
            icon={ClipboardCheck}
            title={filter === 'done' ? 'No completed tasks yet' : tasks.length ? 'You’re all caught up' : 'No follow-ups yet'}
            description={tasks.length ? 'Create a follow-up to keep the next step visible.' : 'Add a task, set an optional due date, and link it to a deal if useful.'}
            action={<button type="button" className="btn btn-primary" onClick={() => setShowForm(true)}><Plus className="size-3.5" />New task</button>}
          />
        ) : (
          <div className="divide-y divide-line">
            {(filter === 'open' || filter === 'all') &&
              groups.filter((group) => group.tasks.length).map((group) => (
                <section key={group.key} aria-label={group.title}>
                  <div className="flex flex-wrap items-center justify-between gap-2 px-3 pt-3 sm:px-4">
                    <div className="flex items-center gap-2">
                      <h3 className="text-[11.5px] font-semibold text-ink-2">{group.title}</h3>
                      <Badge tone={group.tone}>{group.tasks.length}</Badge>
                    </div>
                    <p className="text-[10.5px] text-ink-3">{group.description}</p>
                  </div>
                  <ul className="divide-y divide-line/70">
                    {group.tasks.map((task) => (
                      <TaskItem
                        key={task.id}
                        task={task}
                        dealName={dealNames.get(task.dealId)}
                        busy={busyIds.includes(task.id)}
                        onToggle={toggle}
                        onEdit={(item) => { setEditingTask(item); setShowForm(true) }}
                        onDelete={remove}
                      />
                    ))}
                  </ul>
                </section>
              ))}
            {(filter === 'done' || filter === 'all') && doneTasks.length > 0 && (
              <section aria-label="Completed">
                <div className="flex items-center gap-2 px-3 pt-3 sm:px-4">
                  <h3 className="text-[11.5px] font-semibold text-ink-2">Completed</h3>
                  <Badge tone="good">{doneTasks.length}</Badge>
                </div>
                <ul className="divide-y divide-line/70">
                  {doneTasks.map((task) => (
                    <TaskItem
                      key={task.id}
                      task={task}
                      dealName={dealNames.get(task.dealId)}
                      busy={busyIds.includes(task.id)}
                      onToggle={toggle}
                      onEdit={(item) => { setEditingTask(item); setShowForm(true) }}
                      onDelete={remove}
                    />
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}
      </SectionCard>

      <p className="flex items-center gap-1.5 px-1 text-[10.5px] text-ink-3">
        <CheckCircle2 className="size-3" />
        Mark a follow-up done when it’s complete, or reopen it if there’s another step.
      </p>

      <Modal
        open={showForm}
        onClose={closeForm}
        title={editingTask ? 'Edit task' : 'Create task'}
        description="Keep the next step clear. A due date and deal link are optional."
      >
        <TaskForm
          key={editingTask?.id ?? 'new'}
          task={editingTask}
          deals={deals}
          onSubmit={save}
          onClose={closeForm}
        />
      </Modal>
    </div>
  )
}
