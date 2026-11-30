import type { CashTier } from '../types/studio';

class StudioAudioEngine {
  private ctx: AudioContext | null = null;
  private synthMusicTimer: number | null = null;
  private synthMusicGain: GainNode | null = null;

  private getContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public playCashChime(amount: CashTier): void {
    const ctx = this.getContext();
    const now = ctx.currentTime;
    const notesByTier: Record<CashTier, number[]> = {
      50: [523.25, 659.25, 783.99],
      100: [587.33, 739.99, 880.0, 1174.66],
      500: [523.25, 659.25, 783.99, 1046.5, 1318.5],
      1000: [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98],
    };
    const notes = notesByTier[amount];
    notes.forEach((freq, i) => {
      const t = now + i * 0.065;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.14, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.36);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.38);
    });
  }

  // Celebratory fanfare + coin shimmer SFX for Flying Money / Super Chat celebrations
  public playCelebrationFanfare(): void {
    try {
      const ctx = this.getContext();
      const now = ctx.currentTime;

      // Ascending festive major-9th brassy chime arpeggio
      const fanfareNotes = [
        { freq: 523.25, delay: 0.0, dur: 0.34, gain: 0.14, type: 'triangle' as OscillatorType },
        { freq: 659.25, delay: 0.07, dur: 0.34, gain: 0.14, type: 'triangle' as OscillatorType },
        { freq: 783.99, delay: 0.14, dur: 0.36, gain: 0.15, type: 'triangle' as OscillatorType },
        { freq: 1046.5, delay: 0.22, dur: 0.52, gain: 0.16, type: 'triangle' as OscillatorType },
        { freq: 1174.66, delay: 0.32, dur: 0.45, gain: 0.13, type: 'sine' as OscillatorType },
        { freq: 1318.51, delay: 0.41, dur: 0.58, gain: 0.15, type: 'triangle' as OscillatorType },
        { freq: 1567.98, delay: 0.51, dur: 0.72, gain: 0.14, type: 'sine' as OscillatorType },
      ];

      fanfareNotes.forEach((n) => {
        const t = now + n.delay;
        const osc = ctx.createOscillator();
        osc.type = n.type;
        osc.frequency.setValueAtTime(n.freq, t);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(n.gain, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, t + n.dur);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + n.dur + 0.03);
      });

      // High festive coin-sparkle shimmer pings
      const sparkles = [2093.0, 2637.02, 3135.96, 2637.02];
      sparkles.forEach((freq, idx) => {
        const t = now + 0.58 + idx * 0.075;
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.08, t + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.26);
      });
    } catch {
      // Ignore Web Audio autoplay restrictions before user gesture
    }
  }

  // Fallback studio ambient groove when Play Music is clicked before loading an MP3
  public startFallbackGroove(volume: number): void {
    this.stopFallbackGroove();
    const ctx = this.getContext();
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(Math.max(0.01, Math.min(0.35, volume * 0.25)), ctx.currentTime);
    masterGain.connect(ctx.destination);
    this.synthMusicGain = masterGain;

    const chords = [
      [220.0, 261.63, 329.63, 392.0],
      [174.61, 220.0, 261.63, 329.63],
      [196.0, 246.94, 293.66, 392.0],
      [164.81, 196.0, 246.94, 329.63],
    ];
    let step = 0;

    const triggerChord = () => {
      if (!this.ctx || !this.synthMusicGain) return;
      const now = this.ctx.currentTime;
      const notes = chords[step % chords.length];
      step += 1;

      notes.forEach((freq) => {
        if (!this.ctx || !this.synthMusicGain) return;
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);

        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.12, now + 0.22);
        g.gain.exponentialRampToValueAtTime(0.001, now + 1.9);

        osc.connect(g);
        g.connect(this.synthMusicGain);
        osc.start(now);
        osc.stop(now + 1.95);
      });
    };

    triggerChord();
    this.synthMusicTimer = window.setInterval(triggerChord, 2000);
  }

  public setFallbackGrooveVolume(volume: number): void {
    if (this.synthMusicGain && this.ctx) {
      this.synthMusicGain.gain.setTargetAtTime(
        Math.max(0.001, Math.min(0.35, volume * 0.25)),
        this.ctx.currentTime,
        0.05
      );
    }
  }

  public stopFallbackGroove(): void {
    if (this.synthMusicTimer !== null) {
      window.clearInterval(this.synthMusicTimer);
      this.synthMusicTimer = null;
    }
    if (this.synthMusicGain) {
      try {
        this.synthMusicGain.disconnect();
      } catch {
        // ignore disconnect errors
      }
      this.synthMusicGain = null;
    }
  }
}

export const audioEngine = new StudioAudioEngine();

export function createVoiceLevelMonitor(
  stream: MediaStream,
  onLevel: (level: number) => void
): () => void {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  const source = ctx.createMediaStreamSource(stream);
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 256;
  analyser.smoothingTimeConstant = 0.72;
  source.connect(analyser);

  const dataArray = new Uint8Array(analyser.frequencyBinCount);
  let rafId = 0;
  let active = true;

  const tick = () => {
    if (!active) return;
    analyser.getByteFrequencyData(dataArray);
    let sum = 0;
    for (let i = 0; i < dataArray.length; i++) {
      sum += dataArray[i] * dataArray[i];
    }
    const rms = Math.sqrt(sum / dataArray.length) / 255;
    onLevel(Math.min(1, rms * 2.2));
    rafId = window.requestAnimationFrame(tick);
  };

  rafId = window.requestAnimationFrame(tick);

  return () => {
    active = false;
    window.cancelAnimationFrame(rafId);
    try {
      source.disconnect();
      void ctx.close();
    } catch {
      // ignore cleanup errors
    }
  };
}
