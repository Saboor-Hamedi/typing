import type { RefObject } from 'react'
import { Loader2 } from 'lucide-react'
import { cn } from '../../lib/utils'

interface InfiniteScrollFooterProps {
  sentinelRef: RefObject<HTMLDivElement | null>
  loadingMore: boolean
  loadMoreFailed: boolean
  hasMore: boolean
  itemCount: number
  totalCount?: number | null
  endLabel?: string
  onLoadMore: () => void | Promise<void>
  className?: string
}

export default function InfiniteScrollFooter({
  sentinelRef,
  loadingMore,
  loadMoreFailed,
  hasMore,
  itemCount,
  totalCount,
  endLabel = 'End of list',
  onLoadMore,
  className
}: InfiniteScrollFooterProps) {
  return (
    <div
      ref={sentinelRef}
      className={cn(
        'flex h-12 shrink-0 items-center justify-center border-t border-line/30 px-4 text-[11px] text-faint [overflow-anchor:none]',
        className
      )}
      aria-live="polite"
    >
      {loadingMore ? (
        <span className="flex items-center gap-2 text-sub">
          <Loader2 size={13} className="animate-spin text-accent" /> Loading more…
        </span>
      ) : loadMoreFailed ? (
        <button className="btn btn-ghost !py-1.5" onClick={() => void onLoadMore()}>
          Retry loading more
        </button>
      ) : hasMore ? (
        <button className="btn btn-ghost !py-1.5" onClick={() => void onLoadMore()}>
          Load more
          {typeof totalCount === 'number' && totalCount > itemCount && (
            <span className="tnum text-faint">
              ({itemCount}/{totalCount})
            </span>
          )}
        </button>
      ) : itemCount > 0 ? (
        <span className="tnum">
          {endLabel}
          {typeof totalCount === 'number' ? ` · ${totalCount.toLocaleString()} total` : ''}
        </span>
      ) : null}
    </div>
  )
}
