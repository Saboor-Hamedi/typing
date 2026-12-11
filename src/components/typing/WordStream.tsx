import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useSettings } from '../../context/SettingsContext'
import { cn } from '../../lib/utils'
import type { TypingEngine } from '../../hooks/useTypingEngine'

interface WordStreamProps {
  engine: TypingEngine
}

interface CaretBox {
  left: number
  top: number
  height: number
}

export default function WordStream({ engine }: WordStreamProps) {
  const { settings } = useSettings()
  const { words, typedWords, activeIndex, status } = engine
  const windowRef = useRef<HTMLDivElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const [caret, setCaret] = useState<CaretBox | null>(null)
  const [offset, setOffset] = useState(0)
  const [resizeTick, setResizeTick] = useState(0)

  useEffect(() => {
    const el = windowRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => setResizeTick((t) => t + 1))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    let cancelled = false
    document.fonts?.ready.then(() => {
      if (!cancelled) setResizeTick((t) => t + 1)
    })
    return () => {
      cancelled = true
    }
  }, [])

  useLayoutEffect(() => {
    const win = windowRef.current
    const track = trackRef.current
    if (!win || !track) return

    const active = track.querySelector<HTMLElement>('.word[data-active="true"]')
    if (!active) {
      setCaret(null)
      return
    }

    const chars = active.querySelectorAll<HTMLElement>('[data-char="true"]')
    const typed = typedWords[activeIndex] ?? ''
    let anchorRect: DOMRect | null = null
    let anchorHeight = 0

    if (chars.length === 0) {
      anchorRect = active.getBoundingClientRect()
      anchorHeight = anchorRect.height
    } else if (typed.length < chars.length) {
      const span = chars[typed.length]
      const node = span.firstChild
      const spanRect = span.getBoundingClientRect()
      if (node) {
        const range = document.createRange()
        range.setStart(node, 0)
        range.collapse(true)
        anchorRect = range.getBoundingClientRect()
        if (anchorRect.height === 0) anchorRect = spanRect
      } else {
        anchorRect = spanRect
      }
      anchorHeight = spanRect.height
    } else {
      const span = chars[chars.length - 1]
      const node = span.firstChild
      const spanRect = span.getBoundingClientRect()
      if (node) {
        const range = document.createRange()
        range.setStart(node, node.textContent?.length ?? 0)
        range.collapse(true)
        anchorRect = range.getBoundingClientRect()
        if (anchorRect.height === 0) anchorRect = spanRect
      } else {
        anchorRect = spanRect
      }
      anchorHeight = spanRect.height
    }

    if (!anchorRect) {
      setCaret(null)
      return
    }

    const trackRect = track.getBoundingClientRect()
    const lineHeight = parseFloat(getComputedStyle(win).lineHeight) || anchorHeight || 32
    const contentTop = anchorRect.top - trackRect.top
    const contentLeft = anchorRect.left - trackRect.left
    const lineIndex = Math.round(contentTop / lineHeight)
    const windowLines = Math.max(1, Math.round(win.clientHeight / lineHeight))
    const totalLines = Math.max(1, Math.ceil(track.scrollHeight / lineHeight))
    const nextOffset =
      totalLines <= windowLines ? 0 : Math.max(0, lineIndex - 1) * lineHeight

    setOffset(nextOffset)
    setCaret({
      left: contentLeft,
      top: contentTop - nextOffset,
      height: anchorHeight || lineHeight
    })
  }, [typedWords, activeIndex, words, status, resizeTick, settings.caretStyle])

  const caretClass = cn(
    'caret',
    settings.caretStyle === 'block' && 'block',
    settings.caretStyle === 'underline' && 'underline',
    settings.smoothCaret && 'smooth',
    status !== 'running' && 'blink'
  )

  return (
    <div ref={windowRef} className="typing-window" aria-label="Typing test">
      <div
        ref={trackRef}
        className={cn('typing-track', settings.blindMode && 'stream-blind')}
        style={{ transform: `translateY(-${offset}px)` }}
      >
        {words.map((word, wi) => {
          const typed = typedWords[wi] ?? ''
          const isActive = wi === activeIndex && status !== 'finished'
          const isDone = wi < activeIndex || (wi === activeIndex && status === 'finished')
          const chars = Array.from(word)
          const extras = typed.length > word.length ? Array.from(typed.slice(word.length)) : []

          return (
            <span key={`${wi}-${word}`} className="word" data-active={isActive}>
              {chars.map((ch, ci) => {
                const typedChar = typed[ci]
                let cls = 'char'
                if (typedChar !== undefined) {
                  cls += typedChar === ch ? ' correct' : ' incorrect'
                } else if (isDone) {
                  cls += ' missed'
                }
                return (
                  <span key={ci} className={cls} data-char="true">
                    {ch}
                  </span>
                )
              })}
              {extras.map((ch, ci) => (
                <span key={`x-${ci}`} className="char extra" data-char="true">
                  {ch}
                </span>
              ))}
            </span>
          )
        })}
      </div>

      {caret && (
        <span
          className={caretClass}
          style={{
            left: caret.left,
            top:
              settings.caretStyle === 'underline'
                ? caret.top + caret.height - 2
                : caret.top,
            height: settings.caretStyle === 'underline' ? undefined : caret.height
          }}
        />
      )}
    </div>
  )
}
