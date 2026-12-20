export type SoundPadId = 'warp' | 'chime' | 'laser' | 'orbit' | 'gg' | 'boom';

export interface SoundPadMeta {
  id: SoundPadId;
  label: string;
  hotkey: string;
  descriptor: string;
  accentHex: string;
}

export const SOUND_PADS: SoundPadMeta[] = [
  {
    id: 'warp',
    label: 'Warp Drop',
    hotkey: '1',
    descriptor: 'Hyperspace sub sweep',
    accentHex: '#e626c6',
  },
  {
    id: 'chime',
    label: 'Star Chime',
    hotkey: '2',
    descriptor: 'Crystalline fifth swell',
    accentHex: '#b988ff',
  },
  {
    id: 'laser',
    label: 'Star Ping',
    hotkey: '3',
    descriptor: 'Arcade synth chirp',
    accentHex: '#d96bff',
  },
  {
    id: 'orbit',
    label: 'Orbit Pulse',
    hotkey: '4',
    descriptor: 'Resonant ring harmonic',
    accentHex: '#8d65ff',
  },
  {
    id: 'gg',
    label: 'Victory Chord',
    hotkey: '5',
    descriptor: 'Major ninth fanfare',
    accentHex: '#f059d6',
  },
  {
    id: 'boom',
    label: 'Nebula Boom',
    hotkey: '6',
    descriptor: 'Deep bass impact',
    accentHex: '#9b51e0',
  },
];

class CosmicAudioEngine {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private masterGain: GainNode | null = null;
  private enabled = true;

  public setEnabled(next: boolean) {
    this.enabled = next;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(next ? 0.55 : 0, this.ctx.currentTime, 0.04);
    }
  }

  public isEnabled() {
    return this.enabled;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return null;
      this.ctx = new AudioCtor();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.enabled ? 0.55 : 0;
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 64;
      this.analyser.smoothingTimeConstant = 0.78;
      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public getFrequencyData(target: Uint8Array<ArrayBuffer>): boolean {
    if (!this.analyser || !this.ctx || this.ctx.state !== 'running') {
      return false;
    }
    this.analyser.getByteFrequencyData(target);
    return true;
  }

  public playEntranceWarp() {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    // Sweeping low sub riser into impact drop
    const subOsc = ctx.createOscillator();
    const subGain = ctx.createGain();
    subOsc.type = 'sawtooth';
    subOsc.frequency.setValueAtTime(48, now);
    subOsc.frequency.exponentialRampToValueAtTime(145, now + 0.42);
    subOsc.frequency.exponentialRampToValueAtTime(34, now + 1.35);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(220, now);
    filter.frequency.exponentialRampToValueAtTime(1600, now + 0.45);
    filter.frequency.exponentialRampToValueAtTime(180, now + 1.35);

    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime(0.42, now + 0.35);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 1.45);

    subOsc.connect(filter);
    filter.connect(subGain);
    subGain.connect(this.masterGain);
    subOsc.start(now);
    subOsc.stop(now + 1.5);

    // Shimmer arrival chord
    const notes = [293.66, 440, 587.33, 659.25];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now + 0.35 + i * 0.06);
      gain.gain.setValueAtTime(0.001, now + 0.35 + i * 0.06);
      gain.gain.linearRampToValueAtTime(0.09, now + 0.5 + i * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.85);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now + 0.35 + i * 0.06);
      osc.stop(now + 1.9);
    });
  }

  public playPad(id: SoundPadId) {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    switch (id) {
      case 'warp': {
        this.playEntranceWarp();
        break;
      }
      case 'chime': {
        const chord = [523.25, 659.25, 783.99, 1046.5];
        chord.forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now + idx * 0.045);
          gain.gain.setValueAtTime(0.001, now + idx * 0.045);
          gain.gain.linearRampToValueAtTime(0.16, now + idx * 0.045 + 0.03);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 1.15);
          osc.connect(gain);
          gain.connect(this.masterGain!);
          osc.start(now + idx * 0.045);
          osc.stop(now + 1.2);
        });
        break;
      }
      case 'laser': {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(1180, now);
        osc.frequency.exponentialRampToValueAtTime(190, now + 0.24);
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(900, now);
        gain.gain.setValueAtTime(0.24, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.3);
        break;
      }
      case 'orbit': {
        const osc = ctx.createOscillator();
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.exponentialRampToValueAtTime(330, now + 0.55);
        lfo.frequency.value = 14;
        lfoGain.gain.value = 18;
        lfo.connect(lfoGain);
        lfoGain.connect(osc.frequency);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.28, now + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        lfo.start(now);
        osc.stop(now + 0.75);
        lfo.stop(now + 0.75);
        break;
      }
      case 'gg': {
        const freqs = [261.63, 329.63, 392.0, 493.88, 587.33];
        freqs.forEach((f, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          const start = now + i * 0.055;
          osc.frequency.setValueAtTime(f, start);
          gain.gain.setValueAtTime(0.001, start);
          gain.gain.linearRampToValueAtTime(0.14, start + 0.025);
          gain.gain.exponentialRampToValueAtTime(0.001, start + 0.9);
          osc.connect(gain);
          gain.connect(this.masterGain!);
          osc.start(start);
          osc.stop(start + 0.95);
        });
        break;
      }
      case 'boom': {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(130, now);
        osc.frequency.exponentialRampToValueAtTime(32, now + 0.65);
        gain.gain.setValueAtTime(0.55, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.75);
        break;
      }
    }
  }
}

export const audioEngine = new CosmicAudioEngine();
