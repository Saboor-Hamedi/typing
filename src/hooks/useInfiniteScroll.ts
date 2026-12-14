import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'

export interface InfiniteScrollPage<T, TCursor = number> {
  items: T[]
  nextCursor: TCursor | null
  hasMore: boolean
  total?: number
}

export interface UseInfiniteScrollOptions<T, TCursor = number> {
  fetchPage: (cursor: TCursor | null, pageSize: number) => Promise<InfiniteScrollPage<T, TCursor>>
  getKey: (item: T) => string | number
  pageSize?: number
  rootMargin?: string
  rootRef?: RefObject<HTMLElement | null>
  enabled?: boolean
  /** Change this value (e.g. search query or active tab) to cleanly reset and reload from page 1. */
  resetKey?: string | number
  onError?: (error: unknown, phase: 'initial' | 'more') => void
}

export interface UseInfiniteScrollResult<T> {
  items: T[]
  total: number | null
  loading: boolean
  loadingMore: boolean
  hasMore: boolean
  error: string | null
  loadMoreFailed: boolean
  sentinelRef: RefObject<HTMLDivElement | null>
  refresh: () => Promise<void>
  loadMore: () => Promise<void>
  updateItem: (key: string | number, updater: (item: T) => T) => void
  removeItem: (key: string | number) => void
  prependItem: (item: T) => void
  clearItems: () => void
}

/**
 * Pure helper for slicing an in-memory array into an InfiniteScrollPage using an offset cursor.
 * Allows local datasets (scores, levels, missed words, key stats) to share the exact same
 * infinite-scroll lifecycle as cursor-paginated database queries.
 */
export function paginateArray<T>(
  source: readonly T[],
  cursor: number | null,
  pageSize: number
): InfiniteScrollPage<T, number> {
  const start = cursor ?? 0
  const slice = source.slice(start, start + pageSize)
  const next = start + slice.length
  const hasMore = next < source.length
  return {
    items: slice,
    nextCursor: hasMore ? next : null,
    hasMore,
    total: source.length
  }
}

function mergeUnique<T>(current: T[], incoming: T[], getKey: (item: T) => string | number): T[] {
  if (!incoming.length) return current
  const known = new Set(current.map(getKey))
  const fresh = incoming.filter((item) => !known.has(getKey(item)))
  return fresh.length ? [...current, ...fresh] : current
}

function parseTopBottomMarginPx(rootMargin: string): number {
  const first = rootMargin.trim().split(/\s+/)[0] ?? '400px'
  const parsed = Number.parseFloat(first)
  return Number.isFinite(parsed) ? Math.max(0, parsed) : 400
}

/**
 * Single source of truth for lightweight, race-safe infinite scrolling across TypingZone.
 * Supports both window scrolling and bounded scroll containers (`rootRef`), automatic
 * viewport backfilling, retry on page error, and optimistic local updates/removals.
 */
export function useInfiniteScroll<T, TCursor = number>({
  fetchPage,
  getKey,
  pageSize = 30,
  rootMargin = '400px 0px',
  rootRef,
  enabled = true,
  resetKey = '',
  onError
}: UseInfiniteScrollOptions<T, TCursor>): UseInfiniteScrollResult<T> {
  const [items, setItems] = useState<T[]>([])
  const [total, setTotal] = useState<number | null>(null)
  const [loading, setLoading] = useState(enabled)
  const [loadingMore, setLoadingMore] = useState(false)
  const [hasMore, setHasMore] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loadMoreFailed, setLoadMoreFailed] = useState(false)

  const sentinelRef = useRef<HTMLDivElement | null>(null)
  const fetchPageRef = useRef(fetchPage)
  const getKeyRef = useRef(getKey)
  const onErrorRef = useRef(onError)

  const itemsRef = useRef(items)
  const cursorRef = useRef<TCursor | null>(null)
  const hasMoreRef = useRef(false)
  const loadingRef = useRef(enabled)
  const loadingMoreRef = useRef(false)
  const generationRef = useRef(0)

  fetchPageRef.current = fetchPage
  getKeyRef.current = getKey
  onErrorRef.current = onError
  itemsRef.current = items
  hasMoreRef.current = hasMore

  const refresh = useCallback(async () => {
    if (!enabled) return
    const generation = ++generationRef.current
    loadingRef.current = true
    loadingMoreRef.current = false
    cursorRef.current = null
    setLoading(true)
    setLoadingMore(false)
    setLoadMoreFailed(false)
    setError(null)

    try {
      const page = await fetchPageRef.current(null, pageSize)
      if (generation !== generationRef.current) return
      itemsRef.current = page.items
      cursorRef.current = page.nextCursor
      hasMoreRef.current = page.hasMore
      setItems(page.items)
      setHasMore(page.hasMore)
      setTotal(page.total ?? null)
    } catch (cause) {
      if (generation !== generationRef.current) return
      const message = cause instanceof Error ? cause.message : 'Could not load data.'
      setError(message)
      setHasMore(false)
      onErrorRef.current?.(cause, 'initial')
    } finally {
      if (generation === generationRef.current) {
        loadingRef.current = false
        setLoading(false)
      }
    }
  }, [enabled, pageSize])

  const loadMore = useCallback(async () => {
    if (!enabled || loadingRef.current || loadingMoreRef.current || !hasMoreRef.current) return
    const cursor = cursorRef.current
    if (cursor === null && itemsRef.current.length > 0) {
      hasMoreRef.current = false
      setHasMore(false)
      return
    }

    const generation = generationRef.current
    loadingMoreRef.current = true
    setLoadingMore(true)
    setLoadMoreFailed(false)
    setError(null)

    try {
      const page = await fetchPageRef.current(cursor, pageSize)
      if (generation !== generationRef.current) return
      const merged = mergeUnique(itemsRef.current, page.items, getKeyRef.current)
      itemsRef.current = merged
      cursorRef.current = page.nextCursor
      // Stop if the backend returned zero fresh items to avoid infinite loops.
      const nextHasMore = page.hasMore && page.items.length > 0 && page.nextCursor !== null
      hasMoreRef.current = nextHasMore
      setItems(merged)
      setHasMore(nextHasMore)
      if (page.total !== undefined) setTotal(page.total)
    } catch (cause) {
      if (generation !== generationRef.current) return
      const message = cause instanceof Error ? cause.message : 'Could not load more items.'
      setError(message)
      setLoadMoreFailed(true)
      onErrorRef.current?.(cause, 'more')
    } finally {
      if (generation === generationRef.current) {
        loadingMoreRef.current = false
        setLoadingMore(false)
      }
    }
  }, [enabled, pageSize])

  useEffect(() => {
    if (!enabled) {
      generationRef.current += 1
      loadingRef.current = false
      loadingMoreRef.current = false
      setLoading(false)
      setLoadingMore(false)
      return
    }
    void refresh()
  }, [enabled, resetKey, refresh])

  useEffect(() => {
    const node = sentinelRef.current
    if (!enabled || !node || !hasMore || loading || loadMoreFailed) return
    const root = rootRef?.current ?? null
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          void loadMore()
        }
      },
      { root, rootMargin }
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [enabled, hasMore, loading, loadMoreFailed, loadMore, rootMargin, rootRef])

  useEffect(() => {
    if (!enabled || !hasMore || loading || loadingMore || loadMoreFailed) return
    const node = sentinelRef.current
    if (!node) return
    const root = rootRef?.current ?? null
    // Only auto-backfill when the scroll container does not yet overflow its viewport;
    // once scrollable, let IntersectionObserver drive pagination on scroll to prevent bounce/shaking.
    if (root && root.scrollHeight > root.clientHeight + 24) return
    const marginPx = parseTopBottomMarginPx(rootMargin)
    const viewportBottom = root ? root.getBoundingClientRect().bottom : window.innerHeight
    if (node.getBoundingClientRect().top < viewportBottom + marginPx) {
      void loadMore()
    }
  }, [enabled, items, hasMore, loading, loadingMore, loadMoreFailed, loadMore, rootMargin, rootRef])

  const updateItem = useCallback((key: string | number, updater: (item: T) => T) => {
    setItems((current) => {
      const next = current.map((item) => (getKeyRef.current(item) === key ? updater(item) : item))
      itemsRef.current = next
      return next
    })
  }, [])

  const removeItem = useCallback(
    (key: string | number) => {
      setItems((current) => {
        const next = current.filter((item) => getKeyRef.current(item) !== key)
        itemsRef.current = next
        return next
      })
      setTotal((prev) => (prev === null ? null : Math.max(0, prev - 1)))
      if (typeof cursorRef.current === 'number' && cursorRef.current > 0) {
        cursorRef.current = (cursorRef.current - 1) as TCursor
      }
      if (itemsRef.current.length <= 2 && hasMoreRef.current) {
        void loadMore()
      }
    },
    [loadMore]
  )

  const prependItem = useCallback((item: T) => {
    const key = getKeyRef.current(item)
    setItems((current) => {
      const filtered = current.filter((existing) => getKeyRef.current(existing) !== key)
      const next = [item, ...filtered]
      itemsRef.current = next
      return next
    })
    setTotal((prev) => (prev === null ? null : prev + 1))
  }, [])

  const clearItems = useCallback(() => {
    generationRef.current += 1
    loadingRef.current = false
    loadingMoreRef.current = false
    cursorRef.current = null
    hasMoreRef.current = false
    itemsRef.current = []
    setItems([])
    setTotal(0)
    setHasMore(false)
    setLoadMoreFailed(false)
    setError(null)
  }, [])

  return {
    items,
    total,
    loading,
    loadingMore,
    hasMore,
    error,
    loadMoreFailed,
    sentinelRef,
    refresh,
    loadMore,
    updateItem,
    removeItem,
    prependItem,
    clearItems
  }
}
