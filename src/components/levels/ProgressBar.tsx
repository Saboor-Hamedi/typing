import { cn } from '../../lib/utils'

export default function ProgressBar({
  value,
  className,
  barClassName
}: {
  value: number
  className?: string
  barClassName?: string
}) {
  const width = Math.min(100, Math.max(0, value))
  return (
    <div className={cn('h-1.5 overflow-hidden rounded-full bg-elevated/40', className)}>
      <div
        className={cn(
          'h-full rounded-full bg-gradient-to-r from-accent/60 to-accent transition-[width] duration-500',
          barClassName
        )}
        style={{ width: `${width}%` }}
      />
    </div>
  )
}
