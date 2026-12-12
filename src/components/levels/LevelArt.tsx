import { levelImageSrc, levelTier, type LevelDefinition } from '../../lib/levels'
import { cn } from '../../lib/utils'
import SafeImage from '../ui/SafeImage'

export default function LevelArt({
  level,
  className,
  alt = '',
  locked = false,
  eager = false
}: {
  level: LevelDefinition
  className?: string
  alt?: string
  locked?: boolean
  eager?: boolean
}) {
  return (
    <SafeImage
      src={levelImageSrc(level.imageName)}
      alt={alt || `Level ${level.level}: ${level.name}`}
      width={384}
      height={384}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      className={cn('h-full w-full object-cover', locked && 'grayscale', className)}
      fallback={
        <span
          className={cn(
            'flex h-full w-full flex-col items-center justify-center gap-1 bg-gradient-to-br from-elevated via-surface to-bg px-2 text-center',
            className
          )}
        >
          <span className="tnum flex h-9 w-9 items-center justify-center rounded-full border border-accent/35 bg-accent-soft text-xs font-bold text-accent">
            {String(level.level).padStart(2, '0')}
          </span>
          <span className="text-[8px] font-semibold uppercase tracking-[0.14em] text-sub">
            {levelTier(level.level)}
          </span>
        </span>
      }
    />
  )
}
