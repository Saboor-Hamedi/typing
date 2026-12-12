import { useEffect, useState, type ImgHTMLAttributes, type ReactNode } from 'react'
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
  ...rest
}: SafeImageProps) {
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setFailed(false)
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

  return (
    <img
      {...rest}
      src={src}
      alt={alt}
      className={className}
      onError={() => {
        setFailed(true)
        onError?.()
      }}
    />
  )
}
