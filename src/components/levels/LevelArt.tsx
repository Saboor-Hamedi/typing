import { ImageOff } from 'lucide-react'
import { levelImageSrc, type LevelDefinition } from '../../lib/levels'
import { cn } from '../../lib/utils'
import SafeImage from '../ui/SafeImage'

export default function LevelArt({
  level,
  className,
  alt = '',
  locked = false
}: {
  level: LevelDefinition
  className?: string
  alt?: string
  locked?: boolean
}) {
  return (
    <SafeImage
      src={levelImageSrc(level.imageName)}
      alt={alt}
      loading="lazy"
      decoding="async"
      className={cn('h-full w-full object-cover', locked && 'grayscale', className)}
      fallback={
        <span
          className={cn(
            'flex h-full w-full flex-col items-center justify-center gap-1 bg-gradient-to-br from-elevated to-bg text-faint',
            className
          )}
        >
          <ImageOff size={17} />
          <span className="tnum text-[9px] font-bold tracking-[0.14em]">
            {String(level.level).padStart(2, '0')}
          </span>
        </span>
      }
    />
  )
}
