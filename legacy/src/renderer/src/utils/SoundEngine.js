/**
 * SoundEngine - Premium Physical Modeling Synthesis for Typing
 * Simulates mechanical keyboard acoustics using multi-layered synthesis with spatial audio and bass enhancement.
 */
class SoundEngine {
  constructor() {
    this.audioCtx = null
    this.profile = 'asmr'
    this.hallEffect = true
    this.masterGain = null
    this.volumeGain = null // User set volume
    this.bassBoost = null // LowShelf filter for "Thock"
    this.reverbNode = null
    this.correctSound = 'ting' // Default completion sound
    this.plateNode = null
    this.limiter = null
    this.noiseBuffer = null // Pre-generated stereo noise
    this.lastPlayTime = 0 // Throttle protection
    this.minInterval = 0.005 // 5ms (Allows ~200 WPM bursts without dropping)
    this.activeNodes = new Set() // Track active nodes for cleanup
  }

  /**
   * Premium Signal Chain initialization
   */
  init() {
    if (this.audioCtx) {
      if (this.audioCtx.state === 'suspended') this.audioCtx.resume()
      return
    }

    try {
      this.audioCtx = new (window.AudioContext || window.webkitAudioContext)({
        latencyHint: 'interactive'
      })

      // 1. Limiter (Prevents digital clipping, adds "punch")
      this.limiter = this.audioCtx.createDynamicsCompressor()
      this.limiter.threshold.setValueAtTime(-12, this.audioCtx.currentTime)
      this.limiter.knee.setValueAtTime(40, this.audioCtx.currentTime)
      this.limiter.ratio.setValueAtTime(12, this.audioCtx.currentTime)
      this.limiter.attack.setValueAtTime(0.003, this.audioCtx.currentTime)
      this.limiter.release.setValueAtTime(0.05, this.audioCtx.currentTime)

      // 2. Volume Gain (User Control)
      this.volumeGain = this.audioCtx.createGain()
      this.volumeGain.gain.setValueAtTime(0.6, this.audioCtx.currentTime)

      // 3. Bass Boost (The "Thock" Factor)
      this.bassBoost = this.audioCtx.createBiquadFilter()
      this.bassBoost.type = 'lowshelf'
      this.bassBoost.frequency.setValueAtTime(200, this.audioCtx.currentTime)
      this.bassBoost.gain.setValueAtTime(6, this.audioCtx.currentTime) // +6dB Bass

      // 4. Master Gain (Internal normalization)
      this.masterGain = this.audioCtx.createGain()
      this.masterGain.gain.setValueAtTime(1.0, this.audioCtx.currentTime)

      // 5. Routing Chain
      // Sources -> MasterGain -> BassBoost -> VolumeGain -> Limiter -> Destination
      this.masterGain.connect(this.bassBoost)
      this.bassBoost.connect(this.volumeGain)
      this.volumeGain.connect(this.limiter)
      this.limiter.connect(this.audioCtx.destination)

      // 6. Spatial Modeling & Pre-gen
      this.createRoomReverb()
      this.precomputeStereoNoise()

      // Zero-latency kickstart
      this.kickstart()
    } catch (e) {
      console.warn('SoundEngine: Failed to reach audio hardware.', e)
    }
  }

  setMasterVolume(val) {
    if (!this.audioCtx || !this.volumeGain) return
    let volume = parseFloat(val)
    if (isNaN(volume) || !isFinite(volume)) volume = 0.6
    const clamp = Math.max(0, Math.min(1, volume))
    const now = this.audioCtx.currentTime
    this.volumeGain.gain.cancelScheduledValues(now)
    this.volumeGain.gain.setValueAtTime(clamp, now)
  }

  warmUp() {
    this.init()
  }

  kickstart() {
    if (!this.audioCtx) return
    const g = this.audioCtx.createGain()
    g.gain.value = 0
    const osc = this.audioCtx.createOscillator()
    osc.connect(g)
    g.connect(this.audioCtx.destination)
    osc.start(0)
    osc.stop(this.audioCtx.currentTime + 0.01)
  }

  precomputeStereoNoise() {
    const duration = 2.0
    const size = this.audioCtx.sampleRate * duration
    this.noiseBuffer = this.audioCtx.createBuffer(2, size, this.audioCtx.sampleRate)
    const left = this.noiseBuffer.getChannelData(0)
    const right = this.noiseBuffer.getChannelData(1)
    for (let i = 0; i < size; i++) {
      left[i] = Math.random() * 2 - 1
      // Slight stereo decorrelation for width
      right[i] = Math.random() * 2 - 1
    }
  }

  createRoomReverb() {
    // Simple convolution reverb for "Room" feel
    const length = this.audioCtx.sampleRate * 1.2
    const impulse = this.audioCtx.createBuffer(2, length, this.audioCtx.sampleRate)
    const left = impulse.getChannelData(0)
    const right = impulse.getChannelData(1)

    for (let i = 0; i < length; i++) {
      const decay = Math.pow(1 - i / length, 3)
      // Slight feedback comb filter texture
      left[i] = (Math.random() * 2 - 1) * decay
      right[i] = (Math.random() * 2 - 1) * decay
    }

    this.reverbNode = this.audioCtx.createConvolver()
    this.reverbNode.buffer = impulse

    this.reverbGain = this.audioCtx.createGain()
    this.reverbGain.gain.setValueAtTime(0.08, this.audioCtx.currentTime) // Subtle room

    this.reverbNode.connect(this.reverbGain)
    this.reverbGain.connect(this.masterGain)
  }

  setProfile(profile) {
    this.profile = profile
  }

  setHallEffect(enabled) {
    this.hallEffect = enabled
    // We could dynamically adjust reverb gain here if we wanted
  }

  getNoiseSource() {
    if (!this.noiseBuffer) this.precomputeStereoNoise()
    const source = this.audioCtx.createBufferSource()
    source.buffer = this.noiseBuffer
    source.loop = true
    const offset = Math.random() * (source.buffer.duration - 0.5)
    return { source, offset }
  }

  playKeySound(type = 'key') {
    this.init()
    if (!this.audioCtx) return

    const now = this.audioCtx.currentTime
    // Reduced throttling for high-speed typing
    if (now - this.lastPlayTime < this.minInterval) return
    this.lastPlayTime = now

    const s = this.getProfileSettings()

    // Micro-variations for realism
    const pitchVar = 1 + (Math.random() - 0.5) * 0.03
    const velocity = 0.95 + Math.random() * 0.05

    const voiceGain = this.audioCtx.createGain()
    voiceGain.gain.setValueAtTime(velocity, now)

    // CONNECT TO MASTER
    voiceGain.connect(this.masterGain)

    // Send to Reverb?
    if (this.hallEffect) {
      // Parallel routing to reverb (send effect)
      voiceGain.connect(this.reverbNode)
    }

    const mod = type === 'space' ? 1.2 : type === 'backspace' ? 0.8 : 1.0
    const freqMod = type === 'space' ? 0.8 : type === 'backspace' ? 1.2 : 1.0

    // --- OSCILLATOR (Body) ---
    const body = this.audioCtx.createOscillator()
    const bGain = this.audioCtx.createGain()

    body.type = s.bodyType
    body.frequency.setValueAtTime(s.bodyFreq * freqMod * pitchVar, now)
    // Pitch drop envelope (simulates key bottoming out)
    body.frequency.exponentialRampToValueAtTime(s.bodyFreq * 0.5, now + s.bodyDecay)

    bGain.gain.setValueAtTime(s.bodyGain * mod, now)
    bGain.gain.exponentialRampToValueAtTime(0.001, now + s.bodyDecay)

    body.connect(bGain)
    bGain.connect(voiceGain)

    // --- NOISE (Click/Texture) ---
    const { source: noise, offset } = this.getNoiseSource()
    const nFilter = this.audioCtx.createBiquadFilter()
    const nGain = this.audioCtx.createGain()

    nFilter.type = s.noiseFilter
    nFilter.frequency.setValueAtTime(s.noiseFreq * pitchVar, now)
    nFilter.Q.value = s.noiseQ || 1.0

    nGain.gain.setValueAtTime(s.noiseGain * mod, now)
    nGain.gain.exponentialRampToValueAtTime(0.001, now + s.noiseDecay)

    noise.connect(nFilter)
    nFilter.connect(nGain)
    nGain.connect(voiceGain)

    // CLICK (Sharp Attack for "Clicky" switches)
    if (s.clickGain > 0) {
      const ClickOsc = this.audioCtx.createOscillator()
      const cGain = this.audioCtx.createGain()
      ClickOsc.type = 'square'
      ClickOsc.frequency.setValueAtTime(s.clickFreq || 3000, now)
      cGain.gain.setValueAtTime(s.clickGain, now)
      cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.05)

      ClickOsc.connect(cGain)
      cGain.connect(voiceGain)
      ClickOsc.start(now)
      ClickOsc.stop(now + 0.05)
    }

    body.start(now)
    noise.start(now, offset)

    // Smart Cleanup
    const stopTime = now + Math.max(s.bodyDecay, s.noiseDecay) + 0.1
    body.stop(stopTime)
    noise.stop(stopTime)

    // Garbage collection helper
    setTimeout(
      () => {
        voiceGain.disconnect()
        body.disconnect()
        noise.disconnect()
      },
      (Math.max(s.bodyDecay, s.noiseDecay) + 0.2) * 1000
    )
  }

  setCorrectSound(type) {
    this.correctSound = type
  }

  playWordCompleteSound() {
    this.init()
    if (!this.audioCtx) return
    if (this.correctSound === 'none') return

    const now = this.audioCtx.currentTime
    const masterVol = this.volumeGain?.gain.value ?? 1

    switch (this.correctSound) {
      case 'ding': {
        // High Bell
        const osc = this.audioCtx.createOscillator()
        const gain = this.audioCtx.createGain()
        osc.type = 'sine'
        osc.frequency.setValueAtTime(1200, now)
        osc.frequency.exponentialRampToValueAtTime(800, now + 0.4)
        gain.gain.setValueAtTime(0, now)
        gain.gain.linearRampToValueAtTime(0.3 * masterVol, now + 0.01)
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5)
        osc.connect(gain)
        gain.connect(this.masterGain)
        if (this.hallEffect) gain.connect(this.reverbNode)
        osc.start(now)
        osc.stop(now + 0.5)
        break
      }
      case 'pop': {
        // Bubble Pop
        const osc = this.audioCtx.createOscillator()
        const gain = this.audioCtx.createGain()
        osc.type = 'sine'
        osc.frequency.setValueAtTime(600, now)
        osc.frequency.exponentialRampToValueAtTime(300, now + 0.1)
        gain.gain.setValueAtTime(0.4 * masterVol, now)
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1)
        const filter = this.audioCtx.createBiquadFilter()
        filter.type = 'lowpass'
        filter.frequency.value = 2000
        osc.connect(filter)
        filter.connect(gain)
        gain.connect(this.masterGain)
        osc.start(now)
        osc.stop(now + 0.1)
        break
      }
      case 'thock': {
        // Deep Wood Block
        const osc = this.audioCtx.createOscillator()
        const gain = this.audioCtx.createGain()
        osc.type = 'triangle'
        osc.frequency.setValueAtTime(300, now)
        osc.frequency.exponentialRampToValueAtTime(50, now + 0.15)
        gain.gain.setValueAtTime(0.5 * masterVol, now)
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15)
        const filter = this.audioCtx.createBiquadFilter()
        filter.type = 'lowpass'
        filter.frequency.value = 800
        osc.connect(filter)
        filter.connect(gain)
        gain.connect(this.masterGain)
        osc.start(now)
        osc.stop(now + 0.15)
        break
      }
      case 'ting':
      default: {
        // Sharp Crystal Ting
        const osc = this.audioCtx.createOscillator()
        const gain = this.audioCtx.createGain()
        osc.type = 'sine'
        osc.frequency.setValueAtTime(2000, now)
        gain.gain.setValueAtTime(0, now)
        gain.gain.linearRampToValueAtTime(0.5 * masterVol, now + 0.005)
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15)
        osc.connect(gain)
        gain.connect(this.masterGain)
        osc.start(now)
        osc.stop(now + 0.15)
        break
      }
    }
  }

  getProfileSettings() {
    const p = {
      thocky: {
        bodyType: 'triangle', // Triangular is woodier than sine
        bodyFreq: 80, // Deeper base
        bodyDecay: 0.15,
        bodyGain: 0.9,
        noiseFreq: 400,
        noiseDecay: 0.08,
        noiseGain: 0.5,
        noiseFilter: 'lowpass',
        noiseQ: 2,
        clickGain: 0
      },
      creamy: {
        bodyType: 'sine',
        bodyFreq: 180,
        bodyDecay: 0.12,
        bodyGain: 0.6,
        noiseFreq: 1200,
        noiseDecay: 0.1,
        noiseGain: 0.4,
        noiseFilter: 'bandpass',
        noiseQ: 0.5,
        clickGain: 0
      },
      clicky: {
        bodyType: 'square',
        bodyFreq: 400,
        bodyDecay: 0.06,
        bodyGain: 0.3,
        noiseFreq: 2500,
        noiseDecay: 0.04,
        noiseGain: 0.5,
        noiseFilter: 'highpass',
        clickFreq: 4500,
        clickGain: 0.2
      },
      asmr: {
        bodyType: 'sine',
        bodyFreq: 65, // Extremely deep subs
        bodyDecay: 0.25,
        bodyGain: 0.85,
        noiseFreq: 900,
        noiseDecay: 0.15,
        noiseGain: 0.6,
        noiseFilter: 'lowpass',
        clickGain: 0
      },
      wood: {
        bodyType: 'triangle',
        bodyFreq: 140,
        bodyDecay: 0.14,
        bodyGain: 0.7,
        noiseFreq: 450,
        noiseDecay: 0.07,
        noiseGain: 0.5,
        noiseFilter: 'bandpass',
        clickGain: 0
      },
      zen: {
        bodyType: 'sine',
        bodyFreq: 330,
        bodyDecay: 0.12,
        bodyGain: 0.5,
        noiseFreq: 2000,
        noiseDecay: 0.2,
        noiseGain: 0.25,
        noiseFilter: 'bandpass',
        clickGain: 0
      }
    }
    return p[this.profile] || p.thocky
  }
}

export const soundEngine = new SoundEngine()
