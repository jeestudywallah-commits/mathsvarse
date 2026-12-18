/**
 * Procedural Web Audio API synthesizer for MathVerse Open-World Driving:
 * - Continuous dual-oscillator engine note mapped to live RPM & throttle
 * - Gear-shift dip & subtle exhaust pop
 * - Filtered noise tire screech during drifting / hard braking
 * - High-pass rushing nitro boost whoosh
 */
export class EngineAudioSynth {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private oscMain: OscillatorNode | null = null;
  private oscSub: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private screechGain: GainNode | null = null;
  private nitroGain: GainNode | null = null;
  private initialized = false;
  private muted = false;
  private lastGear = 1;

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return;
    }

    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.28;
      master.connect(ctx.destination);
      this.masterGain = master;

      // Engine low-pass filter for warm motorsport growl
      const engFilter = ctx.createBiquadFilter();
      engFilter.type = 'lowpass';
      engFilter.frequency.value = 620;
      engFilter.Q.value = 1.6;

      const engGain = ctx.createGain();
      engGain.gain.value = 0.04;
      engFilter.connect(engGain);
      engGain.connect(master);
      this.engineGain = engGain;

      const oscMain = ctx.createOscillator();
      oscMain.type = 'sawtooth';
      oscMain.frequency.value = 65;
      oscMain.connect(engFilter);
      oscMain.start();
      this.oscMain = oscMain;

      const oscSub = ctx.createOscillator();
      oscSub.type = 'triangle';
      oscSub.frequency.value = 32.5;
      oscSub.connect(engFilter);
      oscSub.start();
      this.oscSub = oscSub;

      // Shared white-noise buffer for tire screech & nitro whoosh
      const bufSize = ctx.sampleRate * 2;
      const noiseBuf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      // Tire screech loop
      const screechSrc = ctx.createBufferSource();
      screechSrc.buffer = noiseBuf;
      screechSrc.loop = true;
      const screechFilter = ctx.createBiquadFilter();
      screechFilter.type = 'bandpass';
      screechFilter.frequency.value = 1480;
      screechFilter.Q.value = 9.0;
      const screechGain = ctx.createGain();
      screechGain.gain.value = 0;
      screechSrc.connect(screechFilter);
      screechFilter.connect(screechGain);
      screechGain.connect(master);
      screechSrc.start();
      this.screechGain = screechGain;

      // Nitro whoosh loop
      const nitroSrc = ctx.createBufferSource();
      nitroSrc.buffer = noiseBuf;
      nitroSrc.loop = true;
      const nitroFilter = ctx.createBiquadFilter();
      nitroFilter.type = 'bandpass';
      nitroFilter.frequency.value = 520;
      nitroFilter.Q.value = 1.4;
      const nitroGain = ctx.createGain();
      nitroGain.gain.value = 0;
      nitroSrc.connect(nitroFilter);
      nitroFilter.connect(nitroGain);
      nitroGain.connect(master);
      nitroSrc.start();
      this.nitroGain = nitroGain;

      this.initialized = true;
    } catch {
      // Gracefully disable audio if browser blocks AudioContext
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.28, this.ctx.currentTime, 0.04);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public update(params: {
    rpm: number;
    maxRpm: number;
    gear: number;
    throttle: number;
    driftAmount: number;
    nitroActive: boolean;
    speedKmh: number;
  }): void {
    if (!this.initialized || !this.ctx || !this.oscMain || !this.oscSub || !this.engineGain) return;
    const now = this.ctx.currentTime;
    const rpmRatio = Math.max(0, Math.min(1.1, params.rpm / Math.max(1000, params.maxRpm)));

    const baseFreq = 52 + rpmRatio * 185 + (params.nitroActive ? 28 : 0);
    this.oscMain.frequency.setTargetAtTime(baseFreq, now, 0.05);
    this.oscSub.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.05);

    const targetEngGain = 0.045 + params.throttle * 0.095 + rpmRatio * 0.055;
    this.engineGain.gain.setTargetAtTime(targetEngGain, now, 0.06);

    // Subtle shift dip on gear change
    if (params.gear !== this.lastGear && params.speedKmh > 12) {
      this.engineGain.gain.setValueAtTime(0.025, now);
      this.engineGain.gain.setTargetAtTime(targetEngGain, now + 0.07, 0.05);
      this.lastGear = params.gear;
    }

    if (this.screechGain) {
      const screechLevel = params.speedKmh > 14 ? Math.min(0.16, params.driftAmount * 0.14) : 0;
      this.screechGain.gain.setTargetAtTime(screechLevel, now, 0.04);
    }

    if (this.nitroGain) {
      this.nitroGain.gain.setTargetAtTime(params.nitroActive ? 0.18 : 0, now, 0.05);
    }
  }

  public silence(): void {
    if (!this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.engineGain?.gain.setTargetAtTime(0.015, now, 0.08);
    this.screechGain?.gain.setTargetAtTime(0, now, 0.05);
    this.nitroGain?.gain.setTargetAtTime(0, now, 0.05);
  }

  public dispose(): void {
    try {
      void this.ctx?.close();
    } catch {
      // Ignore close errors
    }
    this.ctx = null;
    this.initialized = false;
  }
}
