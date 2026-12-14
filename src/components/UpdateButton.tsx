import { useCallback, useEffect, useRef, useState } from 'react'
import { Download, Loader2, RefreshCw } from 'lucide-react'
import type { Update } from '@tauri-apps/plugin-updater'
import { useGlobalErrors } from '../context/ErrorContext'
import { isTauri } from '../lib/api'

type UpdatePhase = 'hidden' | 'available' | 'downloading' | 'ready' | 'installing'

export default function UpdateButton() {
  const { reportWarning } = useGlobalErrors()
  const [phase, setPhase] = useState<UpdatePhase>('hidden')
  const [update, setUpdate] = useState<Update | null>(null)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState('')
  const busyRef = useRef(false)

  const checkForUpdate = useCallback(async () => {
    if (!isTauri() || busyRef.current) return
    try {
      const { check } = await import('@tauri-apps/plugin-updater')
      const next = await check({ timeout: 15000 })
      if (next) {
        setUpdate(next)
        setPhase('available')
      }
    } catch (cause) {
      console.error('update check failed', cause)
    }
  }, [])

  useEffect(() => {
    if (!isTauri() || import.meta.env.DEV) return
    const timer = window.setTimeout(() => void checkForUpdate(), 2500)
    return () => window.clearTimeout(timer)
  }, [checkForUpdate])

  const startDownload = async () => {
    if (!update || busyRef.current) return
    busyRef.current = true
    setPhase('downloading')
    setProgress(0)
    setError('')

    try {
      let total = 0
      let downloaded = 0
      await update.download((event) => {
        if (event.event === 'Started') {
          total = event.data.contentLength ?? 0
        } else if (event.event === 'Progress') {
          downloaded += event.data.chunkLength
          if (total > 0) {
            setProgress(Math.min(100, Math.round((downloaded / total) * 100)))
          }
        }
      })
      setProgress(100)
      setPhase('ready')
    } catch (cause) {
      const detail = cause instanceof Error ? cause.message : String(cause)
      setError(`Update download failed: ${detail}`)
      setPhase('available')
      if (!error) {
        reportWarning('Update download failed.', 'updater', detail)
      }
    } finally {
      busyRef.current = false
    }
  }

  const restartAndInstall = async () => {
    if (!update || busyRef.current) return
    busyRef.current = true
    setPhase('installing')
    setError('')

    try {
      await update.install({ restartAfterInstall: true })
      const { relaunch } = await import('@tauri-apps/plugin-process')
      await relaunch()
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Update install failed.'
      setError(message)
      setPhase('ready')
      busyRef.current = false
      reportWarning('Update install failed.', 'updater', message)
    }
  }

  if (phase === 'hidden') return null

  const label =
    phase === 'downloading'
      ? `Updating${progress ? ` ${progress}%` : '…'}`
      : phase === 'ready'
        ? 'Restart to update'
        : phase === 'installing'
          ? 'Restarting…'
          : `Update ${update?.version ?? ''}`

  const Icon =
    phase === 'downloading' || phase === 'installing'
      ? Loader2
      : phase === 'ready'
        ? RefreshCw
        : Download

  return (
    <button
      type="button"
      aria-live="polite"
      data-tip={error || update?.body || 'Download and install the latest version'}
      data-tip-pos="bottom"
      data-tip-align="right"
      onClick={() => {
        if (phase === 'available') void startDownload()
        else if (phase === 'ready') void restartAndInstall()
      }}
      disabled={phase === 'downloading' || phase === 'installing'}
      className="mr-1.5 flex h-7 items-center gap-1.5 rounded-full border border-accent/30 bg-accent-soft px-2.5 text-[10px] font-semibold tracking-wide text-accent transition-colors hover:bg-accent/20 disabled:cursor-default disabled:opacity-80"
    >
      <Icon
        size={12}
        className={phase === 'downloading' || phase === 'installing' ? 'animate-spin' : undefined}
      />
      {label}
    </button>
  )
}
