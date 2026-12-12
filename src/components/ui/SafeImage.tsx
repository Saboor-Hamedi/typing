import { useEffect, useRef, useState, type ImgHTMLAttributes, type ReactNode } from 'react'
import { ImageOff } from 'lucide-react'
import { cn } from '../../lib/utils'

interface SafeImageProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, 'onError'> {
  fallback?: ReactNode
  onError?: () => void
}

export default function SafeImage({
  src,
  alt,
  className,
  fallback,
  onError,
  onLoad,
  ...rest
}: SafeImageProps) {
  const imgRef = useRef<HTMLImageElement>(null)
  const retryTimerRef = useRef<number | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [failed, setFailed] = useState(false)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    if (retryTimerRef.current) {
      window.clearTimeout(retryTimerRef.current)
      retryTimerRef.current = null
    }
    setAttempt(0)
    setFailed(false)
    const el = imgRef.current
    setLoaded(Boolean(el && el.complete && el.naturalWidth > 0))
    return () => {
      if (retryTimerRef.current) {
        window.clearTimeout(retryTimerRef.current)
        retryTimerRef.current = null
      }
    }
  }, [src])

  if (failed || !src) {
    return (
      <>
        {fallback ?? (
          <span
            className={cn(
              'flex h-full w-full items-center justify-center bg-elevated/40 text-faint',
              className
            )}
          >
            <ImageOff size={18} />
          </span>
        )}
      </>
    )
  }

  const effectiveSrc = attempt === 0 ? src : `${src}${src.includes('?') ? '&' : '?'}r=${attempt}`

  return (
    <span className="relative block h-full w-full bg-elevated/35">
      {!loaded && (
        <span
          aria-hidden="true"
          className="absolute inset-0 animate-pulse bg-gradient-to-br from-elevated/70 via-elevated/30 to-bg/60"
        />
      )}
      <img
        {...rest}
        ref={imgRef}
        src={effectiveSrc}
        alt={alt}
        className={cn(
          'transition-opacity duration-200',
          loaded ? 'opacity-100' : 'opacity-0',
          className
        )}
        onLoad={(event) => {
          setLoaded(true)
          onLoad?.(event)
        }}
        onError={() => {
          if (attempt < 1) {
            retryTimerRef.current = window.setTimeout(() => {
              setAttempt((prev) => prev + 1)
            }, 180)
            return
          }
          setFailed(true)
          onError?.()
        }}
      />
    </span>
  )
}
