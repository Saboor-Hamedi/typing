import type { CaretStyle } from '../../types'
import { cn } from '../../lib/utils'

export default function CaretPreview({ style }: { style: CaretStyle }) {
  return (
    <span
      aria-hidden="true"
      className="relative inline-flex h-6 w-7 items-center justify-center font-mono text-[13px] font-medium text-text/90"
    >
      <span className="relative z-10 leading-none">a</span>
      {style === 'line' && (
        <span className="caret-line absolute left-1.5 top-1 h-4 w-[2.5px] rounded-full" />
      )}
      {style === 'block' && (
        <span className="caret-block absolute inset-x-1.5 inset-y-0.5 rounded-[5px]" />
      )}
      {style === 'outline' && (
        <span className="caret-outline absolute inset-x-1.5 inset-y-0.5 rounded-[5px]" />
      )}
      {style === 'underline' && (
        <span className="caret-underline absolute bottom-0.5 left-1.5 right-1.5 h-[2.5px] rounded-full" />
      )}
      {style === 'pill' && (
        <span className="caret-pill absolute inset-x-1 inset-y-0.5 rounded-[8px]" />
      )}
      {style === 'comet' && (
        <span className={cn('caret-comet absolute left-1.5 top-1 h-4 w-[3px] rounded-full')} />
      )}
    </span>
  )
}
