import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Small data-fetching helper: status + data + error + reload, and it ignores
 * responses that arrive after the component unmounted or after a newer call.
 */
export function useAsync(fn, deps = []) {
  const [state, setState] = useState({ status: 'loading', data: null, error: null })
  const runId = useRef(0)
  const mounted = useRef(true)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(async () => {
    const id = ++runId.current
    setState((prev) => ({ status: 'loading', data: prev.data, error: null }))
    try {
      const data = await fn()
      if (mounted.current && id === runId.current) setState({ status: 'success', data, error: null })
    } catch (error) {
      if (mounted.current && id === runId.current) setState({ status: 'error', data: null, error })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  useEffect(() => {
    run()
  }, [run])

  return { ...state, reload: run, setData: (data) => setState({ status: 'success', data, error: null }) }
}
