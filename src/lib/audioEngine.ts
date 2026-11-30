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
