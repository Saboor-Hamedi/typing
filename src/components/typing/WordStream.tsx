import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useSettings } from '../../context/SettingsContext'
import { cn } from '../../lib/utils'
import type { TypingEngine } from '../../hooks/useTypingEngine'

interface WordStreamProps {
  engine: TypingEngine
}

const Word = memo(function Word({
  index,
  word,
  typed,
  isActive,
  isDone,
  registerWord
}: {
  index: number
  word: string
  typed: string
  isActive: boolean
  isDone: boolean
  registerWord: (index: number, node: HTMLSpanElement | null) => void
}) {
  const chars = Array.from(word)
  const hasError = isDone && typed !== word

  return (
    <span
      ref={(node) => registerWord(index, node)}
      className="word"
      data-active={isActive}
      data-done={isDone}
      data-error={hasError}
    >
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
    </span>
  )
})

const WIDE_CARETS = new Set(['block', 'outline', 'underline', 'pill'])

export default function WordStream({ engine }: WordStreamProps) {
  const { settings } = useSettings()
  const { words, typedWords, activeIndex, status, switching } = engine
  const windowRef = useRef<HTMLDivElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const laneRef = useRef<HTMLSpanElement>(null)
  const caretRef = useRef<HTMLSpanElement>(null)
  const wordNodesRef = useRef<(HTMLSpanElement | null)[]>([])
  const lineHeightRef = useRef(0)
  const layoutMetricsRef = useRef({ windowLines: 0, totalLines: 0 })
  const resizingRef = useRef(false)
  const prevWordsRef = useRef<string[]>(words)
  const swapCountRef = useRef(0)
  const [resizeTick, setResizeTick] = useState(0)

  const registerWord = useCallback((index: number, node: HTMLSpanElement | null) => {
    wordNodesRef.current[index] = node
  }, [])

  useEffect(() => {
    const el = windowRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => {
      lineHeightRef.current = 0
      layoutMetricsRef.current = { windowLines: 0, totalLines: 0 }
      resizingRef.current = true
      setResizeTick((t) => t + 1)
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    let cancelled = false
    document.fonts?.ready.then(() => {
      if (!cancelled) {
        lineHeightRef.current = 0
        setResizeTick((t) => t + 1)
      }
    })
    return () => {
      cancelled = true
    }
  }, [])

  const wordsChanged = prevWordsRef.current !== words
  if (wordsChanged) {
    prevWordsRef.current = words
    wordNodesRef.current.length = words.length
    layoutMetricsRef.current = { windowLines: 0, totalLines: 0 }
    swapCountRef.current += 1
  }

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

    const active = wordNodesRef.current[activeIndex]
    if (!active) {
      hide()
      return
    }

    const isFreshReset =
      (status === 'idle' && activeIndex === 0 && (typedWords[0] ?? '').length === 0) ||
      resizingRef.current
    resizingRef.current = false

    // Snap track/lane/caret immediately on fresh prompt swaps so changing modes or restarting
    // never slides, shakes, or jumps from the previous scroll/caret position.
    let restoreFrame = 0
    if (isFreshReset) {
      track.style.transition = 'none'
      lane.style.transition = 'none'
      caret.style.transition = 'none'
    }

    const chars = active.children as HTMLCollectionOf<HTMLElement>
    const typed = typedWords[activeIndex] ?? ''
    const charCount = chars.length

    let left = active.offsetLeft
    let top = active.offsetTop
    let charWidth = 14
    let charHeight = active.offsetHeight

    if (charCount > 0) {
      if (typed.length < charCount) {
        const span = chars[typed.length]
        left = active.offsetLeft + span.offsetLeft
        top = active.offsetTop + span.offsetTop
        charWidth = span.offsetWidth || charWidth
        charHeight = span.offsetHeight || charHeight
      } else {
        const last = chars[charCount - 1]
        left = active.offsetLeft + last.offsetLeft + last.offsetWidth
        top = active.offsetTop + last.offsetTop
        charWidth = last.offsetWidth || charWidth
        charHeight = last.offsetHeight || charHeight
      }
    }

    if (!lineHeightRef.current) {
      lineHeightRef.current = parseFloat(getComputedStyle(win).lineHeight) || charHeight || 36
    }
    const lineHeight = lineHeightRef.current
    const lineIndex = Math.round(top / lineHeight)
    if (!layoutMetricsRef.current.windowLines || !layoutMetricsRef.current.totalLines) {
      layoutMetricsRef.current = {
        windowLines: Math.max(1, Math.round(win.clientHeight / lineHeight)),
        totalLines: Math.max(1, Math.ceil(track.scrollHeight / lineHeight))
      }
    }
    const { windowLines, totalLines } = layoutMetricsRef.current
    const nextOffset = totalLines <= windowLines ? 0 : Math.max(0, lineIndex - 1) * lineHeight

    track.style.transform = `translate3d(0, -${nextOffset}px, 0)`

    const lineTop = lineIndex * lineHeight - nextOffset
    lane.style.transform = `translate3d(0, ${lineTop}px, 0)`
    lane.style.height = `${lineHeight}px`
    lane.style.opacity = status === 'finished' ? '0' : '1'

    const style = settings.caretStyle
    const caretTop =
      style === 'underline'
        ? top - nextOffset + charHeight - 2
        : style === 'line' || style === 'comet'
          ? top - nextOffset + Math.round(charHeight * 0.1)
          : top - nextOffset + 1
    const caretHeight =
      style === 'underline'
        ? 2.5
        : style === 'line' || style === 'comet'
          ? Math.max(18, Math.round(charHeight * 0.8))
          : Math.max(20, charHeight - 2)

    caret.style.transform = `translate3d(${left}px, ${caretTop}px, 0)`
    caret.style.height = `${caretHeight}px`
    if (WIDE_CARETS.has(style)) {
      caret.style.width = `${Math.max(10, charWidth)}px`
    } else {
      caret.style.width = ''
    }
    caret.style.opacity = status === 'finished' ? '0' : '1'

    if (isFreshReset) {
      // Force layout commit before re-enabling smooth transitions on the next frame
      void track.offsetHeight
      restoreFrame = window.requestAnimationFrame(() => {
        track.style.transition = ''
        lane.style.transition = ''
        caret.style.transition = ''
      })
    }

    return () => {
      if (restoreFrame) window.cancelAnimationFrame(restoreFrame)
    }
  }, [typedWords, activeIndex, words, status, resizeTick, settings.caretStyle])

  const isFreshStart = status === 'idle' && activeIndex === 0 && (typedWords[0] ?? '').length === 0

  const caretClass = cn(
    'caret',
    `caret-${settings.caretStyle}`,
    settings.smoothCaret && !isFreshStart && 'smooth',
    status === 'running' ? 'active' : 'blink'
  )

  return (
    <div
      ref={windowRef}
      className={cn('typing-window', status === 'running' && 'is-running')}
      aria-label="Typing test"
    >
      <span ref={laneRef} className="focus-lane" aria-hidden="true" />
      <div
        ref={trackRef}
        key={swapCountRef.current}
        className={cn(
          'typing-track',
          swapCountRef.current > 0 && 'typing-track-swap',
          switching && 'opacity-65',
          settings.blindMode && 'stream-blind'
        )}
      >
        {words.map((word, wi) => {
          const typed = typedWords[wi] ?? ''
          const isActive = wi === activeIndex && status !== 'finished'
          const isDone = wi < activeIndex || (wi === activeIndex && status === 'finished')
          return (
            <Word
              key={wi}
              index={wi}
              word={word}
              typed={typed}
              isActive={isActive}
              isDone={isDone}
              registerWord={registerWord}
            />
          )
        })}
      </div>
      <span ref={caretRef} className={caretClass} aria-hidden="true" />
    </div>
  )
}
