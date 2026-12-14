import type { SoundProfile } from '../types'

export interface SoundProfileMeta {
  id: SoundProfile
  label: string
  hint: string
}

export const SOUND_PROFILES: SoundProfileMeta[] = [
  { id: 'thock', label: 'Thock', hint: 'Deep PBT mechanical' },
  { id: 'clicky', label: 'Clicky', hint: 'Crisp tactile switch' },
  { id: 'typewriter', label: 'Typewriter', hint: 'Vintage metal strike' },
  { id: 'soft', label: 'Soft', hint: 'Muted lubed linear' }
]

let ctx: AudioContext | null = null
let noiseBuffer: AudioBuffer | null = null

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

function getNoiseBuffer(audio: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === audio.sampleRate) return noiseBuffer
  const length = Math.floor(audio.sampleRate * 0.06)
  const buffer = audio.createBuffer(1, length, audio.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < length; i += 1) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (length * 0.25))
  }
  noiseBuffer = buffer
  return buffer
}

function triggerTone(
  audio: AudioContext,
  now: number,
  opts: {
    type: OscillatorType
    startFreq: number
    endFreq: number
    decay: number
    gain: number
  }
) {
  const osc = audio.createOscillator()
  const amp = audio.createGain()
  osc.type = opts.type
  osc.frequency.setValueAtTime(opts.startFreq, now)
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.endFreq), now + opts.decay)

  amp.gain.setValueAtTime(Math.min(0.9, Math.max(0.0001, opts.gain)), now)
  amp.gain.exponentialRampToValueAtTime(0.0001, now + opts.decay)

  osc.connect(amp)
  amp.connect(audio.destination)
  osc.start(now)
  osc.stop(now + opts.decay + 0.015)
}

function triggerNoise(
  audio: AudioContext,
  now: number,
  opts: {
    filterType: BiquadFilterType
    freq: number
    q: number
    decay: number
    gain: number
  }
) {
  const src = audio.createBufferSource()
  src.buffer = getNoiseBuffer(audio)

  const filter = audio.createBiquadFilter()
  filter.type = opts.filterType
  filter.frequency.setValueAtTime(opts.freq, now)
  filter.Q.setValueAtTime(opts.q, now)

  const amp = audio.createGain()
  amp.gain.setValueAtTime(Math.min(0.9, Math.max(0.0001, opts.gain)), now)
  amp.gain.exponentialRampToValueAtTime(0.0001, now + opts.decay)

  src.connect(filter)
  filter.connect(amp)
  amp.connect(audio.destination)
  src.start(now)
  src.stop(now + opts.decay + 0.015)
}

/** Pre-warms Web Audio on user interaction so game keystrokes have 0ms latency. */
export function warmupAudio(): void {
  const audio = getContext()
  if (audio && audio.state === 'suspended') {
    void audio.resume()
  }
}

export type ClickKind = 'key' | 'space' | 'error'

export type ArcadeSfx =
  | 'clear'
  | 'waveup'
  | 'damage'
  | 'powerup'
  | 'heal'
  | 'beat'
  | 'bossko'
  | 'gameover'

// Musical pentatonic ratios so climbing combos feel joyful and harmonic
const COMBO_SCALE = [1, 1.122, 1.26, 1.498, 1.682, 2.0]

/** Synthesized arcade sound effects (100% offline Web Audio, honors user volume). */
export function playArcadeSfx(kind: ArcadeSfx, volume = 100, combo = 1): void {
  const audio = getContext()
  if (!audio) return
  const level = Math.max(0, Math.min(300, volume)) / 100
  if (level === 0) return

  const now = audio.currentTime

  if (kind === 'clear') {
    const step =
      COMBO_SCALE[Math.min(COMBO_SCALE.length - 1, Math.floor(Math.max(0, combo - 1) / 2))]
    const base = 440 * step
    triggerTone(audio, now, {
      type: 'triangle',
      startFreq: base,
      endFreq: base * 1.25,
      decay: 0.085,
      gain: 0.13 * level
    })
    if (combo >= 5) {
      triggerTone(audio, now + 0.045, {
        type: 'sine',
        startFreq: base * 1.5,
        endFreq: base * 1.52,
        decay: 0.1,
        gain: 0.09 * level
      })
    }
    return
  }

  if (kind === 'waveup') {
    const notes = [523.25, 659.25, 783.99, 1046.5]
    notes.forEach((freq, idx) => {
      triggerTone(audio, now + idx * 0.06, {
        type: 'sine',
        startFreq: freq,
        endFreq: freq * 1.015,
        decay: 0.16,
        gain: 0.14 * level
      })
    })
    return
  }

  if (kind === 'powerup' || kind === 'heal') {
    const notes = kind === 'heal' ? [587.33, 739.99, 880, 1174.66] : [493.88, 659.25, 987.77]
    notes.forEach((freq, idx) => {
      triggerTone(audio, now + idx * 0.05, {
        type: 'triangle',
        startFreq: freq,
        endFreq: freq * 1.03,
        decay: 0.15,
        gain: 0.13 * level
      })
    })
    return
  }

  if (kind === 'beat') {
    // Crisp studio woodblock pulse synced to BPM
    triggerTone(audio, now, {
      type: 'sine',
      startFreq: combo > 1 ? 920 : 680,
      endFreq: combo > 1 ? 520 : 410,
      decay: 0.042,
      gain: 0.09 * level
    })
    return
  }

  if (kind === 'bossko') {
    triggerTone(audio, now, {
      type: 'sawtooth',
      startFreq: 180,
      endFreq: 42,
      decay: 0.24,
      gain: 0.16 * level
    })
    ;[523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      triggerTone(audio, now + 0.07 + idx * 0.055, {
        type: 'triangle',
        startFreq: freq,
        endFreq: freq * 1.02,
        decay: 0.2,
        gain: 0.13 * level
      })
    })
    return
  }

  if (kind === 'gameover') {
    ;[392.0, 349.23, 293.66, 220.0].forEach((freq, idx) => {
      triggerTone(audio, now + idx * 0.095, {
        type: 'triangle',
        startFreq: freq,
        endFreq: freq * 0.96,
        decay: 0.18,
        gain: 0.12 * level
      })
    })
    return
  }

  // Deep damage impact thump + crisp crackle
  triggerTone(audio, now, {
    type: 'sawtooth',
    startFreq: 145,
    endFreq: 46,
    decay: 0.19,
    gain: 0.18 * level
  })
  triggerNoise(audio, now, {
    filterType: 'lowpass',
    freq: 520,
    q: 1.1,
    decay: 0.08,
    gain: 0.12 * level
  })
}

export function playClick(
  kind: ClickKind = 'key',
  volume = 100,
  profile: SoundProfile = 'thock'
): void {
  const audio = getContext()
  if (!audio) return

  const level = Math.max(0, Math.min(300, volume)) / 100
  if (level === 0) return

  const now = audio.currentTime
  // Subtle pitch jitter makes consecutive keys feel organic and tactile.
  const jitter = 0.96 + Math.random() * 0.08

  if (kind === 'error') {
    triggerTone(audio, now, {
      type: 'triangle',
      startFreq: 165,
      endFreq: 98,
      decay: 0.085,
      gain: 0.16 * level
    })
    return
  }

  const isSpace = kind === 'space'

  if (profile === 'thock') {
    triggerTone(audio, now, {
      type: 'sine',
      startFreq: (isSpace ? 128 : 175) * jitter,
      endFreq: isSpace ? 56 : 74,
      decay: isSpace ? 0.062 : 0.044,
      gain: (isSpace ? 0.24 : 0.18) * level
    })
    triggerNoise(audio, now, {
      filterType: 'lowpass',
      freq: (isSpace ? 680 : 1050) * jitter,
      q: 1.2,
      decay: isSpace ? 0.036 : 0.024,
      gain: (isSpace ? 0.15 : 0.11) * level
    })
    return
  }

  if (profile === 'clicky') {
    triggerNoise(audio, now, {
      filterType: 'bandpass',
      freq: (isSpace ? 1900 : 3000) * jitter,
      q: 2.2,
      decay: 0.022,
      gain: (isSpace ? 0.22 : 0.19) * level
    })
    triggerTone(audio, now, {
      type: 'triangle',
      startFreq: (isSpace ? 560 : 1220) * jitter,
      endFreq: isSpace ? 260 : 540,
      decay: 0.032,
      gain: (isSpace ? 0.16 : 0.12) * level
    })
    return
  }

  if (profile === 'typewriter') {
    triggerNoise(audio, now, {
      filterType: 'highpass',
      freq: (isSpace ? 1400 : 2200) * jitter,
      q: 1.4,
      decay: isSpace ? 0.048 : 0.034,
      gain: (isSpace ? 0.26 : 0.22) * level
    })
    triggerTone(audio, now, {
      type: 'square',
      startFreq: (isSpace ? 320 : 1680) * jitter,
      endFreq: isSpace ? 140 : 620,
      decay: isSpace ? 0.055 : 0.026,
      gain: (isSpace ? 0.11 : 0.07) * level
    })
    return
  }

  // Soft lubed linear profile
  triggerTone(audio, now, {
    type: 'sine',
    startFreq: (isSpace ? 290 : 480) * jitter,
    endFreq: isSpace ? 160 : 280,
    decay: isSpace ? 0.048 : 0.032,
    gain: (isSpace ? 0.12 : 0.09) * level
  })
  triggerNoise(audio, now, {
    filterType: 'lowpass',
    freq: 520,
    q: 0.7,
    decay: 0.02,
    gain: 0.05 * level
  })
}
