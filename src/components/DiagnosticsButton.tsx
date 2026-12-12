import { useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  AlertTriangle,
  Check,
  Copy,
  Info,
  ShieldAlert,
  ShieldCheck,
  Trash2
} from 'lucide-react'
import { useGlobalErrors, type AppIssue } from '../context/ErrorContext'
import { cn } from '../lib/utils'

function formatTime(time: number): string {
  return new Date(time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

function issueText(issue: AppIssue): string {
  const lines = [
    `[${issue.level.toUpperCase()}] ${issue.message}`,
    `source: ${issue.source}`,
    `time: ${new Date(issue.time).toISOString()}`,
    `count: ${issue.count}`
  ]
  if (issue.detail) lines.push('', issue.detail)
  return lines.join('\n')
}

async function copyText(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text)
    return
  } catch {
    const area = document.createElement('textarea')
    area.value = text
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    document.execCommand('copy')
    area.remove()
  }
}

function IssueIcon({ level }: { level: AppIssue['level'] }) {
  if (level === 'error') return <AlertCircle size={14} className="text-error" />
  if (level === 'warning') return <AlertTriangle size={14} className="text-warn" />
  return <Info size={14} className="text-sub" />
}

export default function DiagnosticsButton() {
  const { issues, hasError, hasWarning, count, clear, dismiss } = useGlobalErrors()
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState<string | null>(null)
  const [notice, setNotice] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const timerRef = useRef<number | null>(null)
  const noticeTimerRef = useRef<number | null>(null)
  const notifiedIssueRef = useRef<string | null>(null)

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current)
      if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current)
    }
  }, [])

  useEffect(() => {
    const latestError = issues.find((issue) => issue.level === 'error')
    if (!latestError) return
    const issueKey = `${latestError.id}:${latestError.count}`
    if (notifiedIssueRef.current === issueKey) return

    notifiedIssueRef.current = issueKey
    setNotice(true)
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current)
    noticeTimerRef.current = window.setTimeout(() => setNotice(false), 3600)
  }, [issues])

  const doCopy = async (text: string, key: string) => {
    await copyText(text)
    setCopied(key)
    if (timerRef.current) window.clearTimeout(timerRef.current)
    timerRef.current = window.setTimeout(() => setCopied(null), 1400)
  }

  const Icon = hasError ? ShieldAlert : hasWarning ? AlertTriangle : ShieldCheck

  return (
    <div ref={rootRef} className="relative">
      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none absolute right-0 top-full z-50 mt-1.5 flex w-64 items-center gap-2 rounded-lg border border-error/25 bg-bg/95 px-3 py-2 text-[10px] text-text shadow-xl shadow-black/30 backdrop-blur"
        >
          <AlertCircle size={13} className="shrink-0 text-error" />
          <span>An issue was added to Diagnostics.</span>
        </div>
      )}
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={
          count ? `Diagnostics: ${count} issue${count === 1 ? '' : 's'}` : 'Diagnostics: no issues'
        }
        aria-expanded={open}
        className={cn(
          'relative flex h-8 w-8 items-center justify-center rounded-md transition-colors',
          hasError
            ? 'text-error hover:bg-error/10'
            : hasWarning
              ? 'text-warn hover:bg-warn/10'
              : 'text-sub hover:bg-elevated hover:text-text'
        )}
      >
        <Icon size={15} className={hasError ? 'animate-pulse' : undefined} />
        {count > 0 && (
          <span
            className={cn(
              'tnum absolute -right-0.5 -top-0.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full px-1 text-[8px] font-bold text-black',
              hasError ? 'bg-error' : 'bg-warn'
            )}
          >
            {count > 9 ? '9+' : count}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Diagnostics"
          className="absolute right-0 top-full z-50 mt-1.5 w-[340px] rounded-xl border border-line/70 bg-bg/95 p-2 text-left shadow-2xl shadow-black/40 backdrop-blur-xl"
        >
          <div className="flex items-center justify-between px-1.5 pb-1.5">
            <div>
              <div className="text-[11px] font-semibold text-text">Diagnostics</div>
              <div className="text-[9px] text-faint">
                {count
                  ? `${count} issue${count === 1 ? '' : 's'} captured`
                  : 'everything is healthy'}
              </div>
            </div>
            <div className="flex items-center gap-1">
              {count > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() => void doCopy(issues.map(issueText).join('\n\n'), 'all')}
                    className="flex h-7 items-center gap-1 rounded-md px-2 text-[9px] font-medium text-sub transition-colors hover:bg-elevated hover:text-text"
                  >
                    {copied === 'all' ? <Check size={11} /> : <Copy size={11} />}
                    {copied === 'all' ? 'Copied' : 'Copy all'}
                  </button>
                  <button
                    type="button"
                    onClick={clear}
                    title="Clear all"
                    className="flex h-7 w-7 items-center justify-center rounded-md text-faint transition-colors hover:bg-elevated hover:text-text"
                  >
                    <Trash2 size={12} />
                  </button>
                </>
              )}
            </div>
          </div>

          {count === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-lg border border-line/40 bg-elevated/20 px-4 py-6 text-center">
              <ShieldCheck size={22} className="text-correct/70" />
              <div className="mt-2 text-[11px] font-medium text-text">No issues detected</div>
              <div className="mt-0.5 text-[9px] text-faint">
                Errors and warnings will appear here.
              </div>
            </div>
          ) : (
            <div className="scroll-area max-h-[320px] space-y-1 pr-0.5">
              {issues.map((issue) => (
                <div
                  key={issue.id}
                  className={cn(
                    'group rounded-lg border p-2',
                    issue.level === 'error'
                      ? 'border-error/20 bg-error/[0.04]'
                      : issue.level === 'warning'
                        ? 'border-warn/20 bg-warn/[0.04]'
                        : 'border-line/40 bg-elevated/20'
                  )}
                >
                  <div className="flex items-start gap-2">
                    <span className="mt-0.5 shrink-0">
                      <IssueIcon level={issue.level} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="break-words text-[10px] font-medium leading-snug text-text">
                        {issue.message}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-[8px] uppercase tracking-[0.1em] text-faint">
                        <span>{issue.source}</span>
                        <span>·</span>
                        <span>{formatTime(issue.time)}</span>
                        {issue.count > 1 && (
                          <>
                            <span>·</span>
                            <span>×{issue.count}</span>
                          </>
                        )}
                      </div>
                      {issue.detail && (
                        <div
                          title={issue.detail}
                          className="mt-1 line-clamp-2 whitespace-pre-wrap break-words text-[8px] leading-relaxed text-faint"
                        >
                          {issue.detail}
                        </div>
                      )}
                    </div>
                    <div className="flex shrink-0 flex-col gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
                      <button
                        type="button"
                        onClick={() => void doCopy(issueText(issue), issue.id)}
                        title="Copy issue"
                        className="flex h-6 w-6 items-center justify-center rounded text-faint hover:bg-elevated hover:text-text"
                      >
                        {copied === issue.id ? <Check size={10} /> : <Copy size={10} />}
                      </button>
                      <button
                        type="button"
                        onClick={() => dismiss(issue.id)}
                        title="Dismiss"
                        className="flex h-6 w-6 items-center justify-center rounded text-faint hover:bg-elevated hover:text-text"
                      >
                        <Trash2 size={10} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
