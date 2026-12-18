class SoundEngine {
  private ctx: AudioContext | null = null;
  public enabled = true;

  private getCtx(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainPeak = 0.08,
    endFreq?: number,
    delay = 0,
  ) {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public uiClick() {
    const jitter = 0.94 + Math.random() * 0.12;
    this.playTone(620 * jitter, 0.06, 'triangle', 0.05, 480 * jitter);
  }

  public puzzleRotate() {
    const jitter = 0.92 + Math.random() * 0.16;
    this.playTone(440 * jitter, 0.07, 'sine', 0.06, 660 * jitter);
  }

  public puzzleError() {
    this.playTone(190, 0.16, 'sawtooth', 0.07, 110);
  }

  public droneScan() {
    this.playTone(320, 0.32, 'sine', 0.07, 940);
    this.playTone(640, 0.28, 'triangle', 0.04, 1280, 0.08);
  }

  public empPulse() {
    this.playTone(220, 0.35, 'sawtooth', 0.09, 55);
    this.playTone(880, 0.22, 'sine', 0.05, 180, 0.03);
  }

  public cameraLink() {
    this.playTone(523.25, 0.1, 'triangle', 0.07);
    this.playTone(659.25, 0.12, 'triangle', 0.07, undefined, 0.08);
    this.playTone(1046.5, 0.22, 'sine', 0.08, undefined, 0.16);
  }

  public hackSuccess(intent: 'white' | 'grey' | 'black' | 'script') {
    if (intent === 'black') {
      this.playTone(220, 0.12, 'sawtooth', 0.07, 165);
      this.playTone(330, 0.18, 'square', 0.06, 440, 0.1);
      return;
    }
    if (intent === 'script') {
      this.playTone(480, 0.08, 'square', 0.05);
      this.playTone(600, 0.08, 'square', 0.05, undefined, 0.07);
      this.playTone(720, 0.12, 'square', 0.05, undefined, 0.14);
      return;
    }
    this.playTone(440, 0.1, 'triangle', 0.07);
    this.playTone(554.37, 0.11, 'triangle', 0.07, undefined, 0.08);
    this.playTone(659.25, 0.2, 'sine', 0.08, undefined, 0.16);
  }

  public turretAlert() {
    this.playTone(780, 0.12, 'sawtooth', 0.06, 520);
  }

  public purchaseItem() {
    this.playTone(587.33, 0.09, 'sine', 0.07);
    this.playTone(880, 0.18, 'triangle', 0.08, undefined, 0.09);
  }
}

export const soundEngine = new SoundEngine();
