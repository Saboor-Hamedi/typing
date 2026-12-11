import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useSettings } from '../../context/SettingsContext'
import { cn } from '../../lib/utils'
import type { TypingEngine } from '../../hooks/useTypingEngine'

interface WordStreamProps {
  engine: TypingEngine
}

const Word = memo(function Word({
  word,
  typed,
  isActive,
  isDone
}: {
  word: string
  typed: string
  isActive: boolean
  isDone: boolean
}) {
  const chars = Array.from(word)
  const extras = typed.length > word.length ? Array.from(typed.slice(word.length)) : []

  return (
    <span className="word" data-active={isActive}>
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
})

export default function WordStream({ engine }: WordStreamProps) {
  const { settings } = useSettings()
  const { words, typedWords, activeIndex, status } = engine
  const windowRef = useRef<HTMLDivElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const laneRef = useRef<HTMLSpanElement>(null)
  const caretRef = useRef<HTMLSpanElement>(null)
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
    const lane = laneRef.current
    const caret = caretRef.current
    if (!win || !track || !lane || !caret) return

    const hide = () => {
      caret.style.opacity = '0'
      lane.style.opacity = '0'
    }

    const active = track.querySelector<HTMLElement>('.word[data-active="true"]')
    if (!active) {
      hide()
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
      hide()
      return
    }

    const trackRect = track.getBoundingClientRect()
    const lineHeight = parseFloat(getComputedStyle(win).lineHeight) || anchorHeight || 32
    const contentTop = anchorRect.top - trackRect.top
    const contentLeft = anchorRect.left - trackRect.left
    const lineIndex = Math.round(contentTop / lineHeight)
    const windowLines = Math.max(1, Math.round(win.clientHeight / lineHeight))
    const totalLines = Math.max(1, Math.ceil(track.scrollHeight / lineHeight))
    const nextOffset = totalLines <= windowLines ? 0 : Math.max(0, lineIndex - 1) * lineHeight

    track.style.transform = `translate3d(0, -${nextOffset}px, 0)`

    const lineTop = lineIndex * lineHeight - nextOffset
    lane.style.transform = `translate3d(0, ${lineTop}px, 0)`
    lane.style.height = `${lineHeight}px`
    lane.style.opacity = status === 'finished' ? '0' : '1'

    const underline = settings.caretStyle === 'underline'
    const caretTop = underline
      ? contentTop - nextOffset + anchorHeight - 2
      : contentTop - nextOffset
    caret.style.transform = `translate3d(${contentLeft}px, ${caretTop}px, 0)`
    caret.style.height = underline ? '2px' : `${anchorHeight || lineHeight}px`
    caret.style.opacity = '1'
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
      <span ref={laneRef} className="focus-lane" aria-hidden="true" />
      <div ref={trackRef} className={cn('typing-track', settings.blindMode && 'stream-blind')}>
        {words.map((word, wi) => {
          const typed = typedWords[wi] ?? ''
          const isActive = wi === activeIndex && status !== 'finished'
          const isDone = wi < activeIndex || (wi === activeIndex && status === 'finished')
          return (
            <Word
              key={`${wi}-${word}`}
              word={word}
              typed={typed}
              isActive={isActive}
              isDone={isDone}
            />
          )
        })}
      </div>
      <span ref={caretRef} className={caretClass} aria-hidden="true" />
    </div>
  )
}
