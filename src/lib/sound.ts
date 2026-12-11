let ctx: AudioContext | null = null

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (!ctx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return null
    ctx = new Ctor()
  }
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

type ClickKind = 'key' | 'space' | 'error'

export function playClick(kind: ClickKind = 'key', volume = 100): void {
  const audio = getContext()
  if (!audio) return

  const level = Math.max(0, Math.min(300, volume)) / 100
  if (level === 0) return

  const now = audio.currentTime
  const oscillator = audio.createOscillator()
  const gain = audio.createGain()

  const presets: Record<
    ClickKind,
    { freq: number; decay: number; volume: number; type: OscillatorType }
  > = {
    key: { freq: 880, decay: 0.04, volume: 0.14, type: 'triangle' },
    space: { freq: 420, decay: 0.055, volume: 0.16, type: 'sine' },
    error: { freq: 180, decay: 0.1, volume: 0.18, type: 'sawtooth' }
  }
  const preset = presets[kind]

  oscillator.type = preset.type
  oscillator.frequency.setValueAtTime(preset.freq, now)
  oscillator.frequency.exponentialRampToValueAtTime(preset.freq * 0.65, now + preset.decay)

  gain.gain.setValueAtTime(Math.min(1, preset.volume * level), now)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + preset.decay)

  oscillator.connect(gain)
  gain.connect(audio.destination)
  oscillator.start(now)
  oscillator.stop(now + preset.decay + 0.02)
}
