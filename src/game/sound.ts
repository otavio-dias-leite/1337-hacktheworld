/**
 * 32-Bit Retro Console Audio Synthesizer (Web Audio API):
 * - Procedural 32-bit Neo-Noir Synthwave / Chiptune Soundtrack Sequencer (D minor, 112 BPM)
 * - Layered 32-bit Gunfire FX (Pistol, Silenced, EMP Plasma, SMG, Shotgun + Pump Rack, Assault Rifle)
 * - Tactile 32-bit UI, Hacking, Vehicle, Parkour Jump/Climb & Workbench Sound Effects
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  public enabled = true;
  public musicEnabled = true;

  private musicTimer: number | null = null;
  private musicStep = 0;
  private musicGain: GainNode | null = null;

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

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 0.5);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    // 32-bit crunchy stepped LFSR-like noise for authentic retro console punch
    let hold = 0;
    for (let i = 0; i < len; i++) {
      if (i % 3 === 0) hold = Math.random() * 2 - 1;
      data[i] = hold;
    }
    this.noiseBuffer = buf;
    return buf;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'square',
    gainPeak = 0.08,
    endFreq?: number,
    delay = 0,
    dest?: AudioNode,
  ) {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(24, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(dest ?? ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.025);
  }

  private playNoiseBurst(opts: {
    duration: number;
    gainPeak: number;
    filterType: BiquadFilterType;
    filterFreq: number;
    filterEndFreq?: number;
    q?: number;
    delay?: number;
    dest?: AudioNode;
  }) {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime + (opts.delay ?? 0);
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);

    const filter = ctx.createBiquadFilter();
    filter.type = opts.filterType;
    filter.frequency.setValueAtTime(opts.filterFreq, now);
    if (opts.filterEndFreq !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(
        Math.max(60, opts.filterEndFreq),
        now + opts.duration,
      );
    }
    if (opts.q !== undefined) filter.Q.value = opts.q;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(opts.gainPeak, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + opts.duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(opts.dest ?? ctx.destination);
    src.start(now);
    src.stop(now + opts.duration + 0.02);
  }

  /**
   * Starts the dark neo-noir 32-bit soundtrack loop (D-minor moody bass + arpeggio + 32-bit drums).
   */
  public startMusic() {
    if (typeof window === 'undefined') return;
    if (!this.enabled || !this.musicEnabled) return;
    if (this.musicTimer !== null) return;
    const ctx = this.getCtx();
    if (!ctx) return;

    if (!this.musicGain) {
      this.musicGain = ctx.createGain();
      this.musicGain.gain.value = 0.42;
      this.musicGain.connect(ctx.destination);
    }

    // 32-step D-minor dark cyber-noir 32-bit sequence (112 BPM -> 134ms per 16th step)
    const bassNotes = [
      73.42, 0, 73.42, 0, 73.42, 0, 87.31, 0,
      65.41, 0, 65.41, 0, 65.41, 0, 82.41, 0,
      58.27, 0, 58.27, 0, 58.27, 0, 73.42, 0,
      55.0, 0, 55.0, 65.41, 69.3, 0, 82.41, 0,
    ];
    const arpNotes = [
      293.66, 349.23, 440.0, 523.25, 440.0, 349.23, 293.66, 349.23,
      261.63, 329.63, 392.0, 523.25, 392.0, 329.63, 261.63, 329.63,
      233.08, 293.66, 349.23, 466.16, 349.23, 293.66, 233.08, 293.66,
      220.0, 277.18, 329.63, 440.0, 329.63, 277.18, 220.0, 277.18,
    ];
    const leadNotes = [
      587.33, 0, 0, 0, 523.25, 0, 440.0, 0,
      0, 0, 392.0, 0, 440.0, 0, 0, 0,
      466.16, 0, 0, 0, 440.0, 0, 349.23, 0,
      329.63, 0, 0, 349.23, 440.0, 0, 0, 0,
    ];

    const stepMs = 138;
    const tickStep = () => {
      if (!this.enabled || !this.musicEnabled || !this.ctx || !this.musicGain) return;
      if (this.ctx.state === 'suspended') return;
      const idx = this.musicStep % 32;
      this.musicStep++;

      // 32-bit Punchy Kick on beats 0, 4, 8, 12...
      if (idx % 4 === 0 || idx === 14 || idx === 30) {
        this.playTone(130, 0.11, 'sine', 0.14, 38, 0, this.musicGain);
      }
      // 32-bit Snare on backbeats 4, 12, 20, 28
      if (idx % 8 === 4) {
        this.playNoiseBurst({
          duration: 0.11,
          gainPeak: 0.085,
          filterType: 'bandpass',
          filterFreq: 1650,
          filterEndFreq: 680,
          q: 0.9,
          dest: this.musicGain,
        });
        this.playTone(210, 0.06, 'triangle', 0.055, 110, 0, this.musicGain);
      }
      // Crisp 32-bit Hi-Hat on off-beats
      if (idx % 2 === 1) {
        this.playNoiseBurst({
          duration: 0.032,
          gainPeak: 0.03,
          filterType: 'highpass',
          filterFreq: 6200,
          dest: this.musicGain,
        });
      }

      // Dark FM-style Sawtooth + Sub Bassline
      const b = bassNotes[idx];
      if (b > 0) {
        this.playTone(b, 0.22, 'sawtooth', 0.068, b * 0.99, 0, this.musicGain);
        this.playTone(b * 0.5, 0.22, 'triangle', 0.075, undefined, 0, this.musicGain);
      }

      // Rainy Night 32-bit Square Arpeggio
      const a = arpNotes[idx];
      if (a > 0 && idx % 2 === 0) {
        this.playTone(a, 0.16, 'square', 0.026, undefined, 0, this.musicGain);
      }

      // Melodic Neo-Noir Synth Lead (plays every 2nd 32-step cycle so it breathes)
      if (Math.floor(this.musicStep / 32) % 2 === 1) {
        const l = leadNotes[idx];
        if (l > 0) {
          this.playTone(l, 0.36, 'triangle', 0.052, l * 0.996, 0, this.musicGain);
          this.playTone(l * 2, 0.24, 'sine', 0.018, undefined, 0.02, this.musicGain);
        }
      }
    };

    this.musicTimer = window.setInterval(tickStep, stepMs);
  }

  public stopMusic() {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  public setEnabled(next: boolean) {
    this.enabled = next;
    if (!next) {
      this.stopMusic();
    } else if (this.musicEnabled) {
      this.startMusic();
    }
  }

  public toggleMusic(): boolean {
    this.musicEnabled = !this.musicEnabled;
    if (this.musicEnabled && this.enabled) {
      this.startMusic();
    } else {
      this.stopMusic();
    }
    return this.musicEnabled;
  }

  public uiClick() {
    const j = 0.94 + Math.random() * 0.12;
    this.playTone(680 * j, 0.045, 'square', 0.045, 520 * j);
  }

  public puzzleRotate() {
    const j = 0.92 + Math.random() * 0.16;
    this.playTone(460 * j, 0.06, 'square', 0.05, 690 * j);
  }

  public puzzleError() {
    this.playTone(185, 0.16, 'sawtooth', 0.075, 95);
    this.playTone(145, 0.14, 'square', 0.05, 78, 0.04);
  }

  public droneScan() {
    this.playTone(320, 0.3, 'triangle', 0.075, 980);
    this.playTone(640, 0.28, 'square', 0.04, 1320, 0.07);
  }

  public empPulse() {
    this.playTone(260, 0.38, 'sawtooth', 0.1, 46);
    this.playTone(980, 0.26, 'square', 0.06, 150, 0.02);
    this.playNoiseBurst({
      duration: 0.28,
      gainPeak: 0.12,
      filterType: 'bandpass',
      filterFreq: 1400,
      filterEndFreq: 220,
    });
  }

  public cameraLink() {
    this.playTone(523.25, 0.09, 'square', 0.055);
    this.playTone(659.25, 0.11, 'square', 0.055, undefined, 0.07);
    this.playTone(1046.5, 0.2, 'triangle', 0.075, undefined, 0.14);
  }

  public hackSuccess(intent: 'white' | 'grey' | 'black' | 'script') {
    if (intent === 'black') {
      this.playTone(220, 0.12, 'sawtooth', 0.075, 165);
      this.playTone(330, 0.18, 'square', 0.065, 440, 0.1);
      return;
    }
    if (intent === 'script') {
      this.playTone(480, 0.07, 'square', 0.055);
      this.playTone(600, 0.07, 'square', 0.055, undefined, 0.065);
      this.playTone(720, 0.12, 'square', 0.055, undefined, 0.13);
      return;
    }
    this.playTone(440, 0.09, 'square', 0.055);
    this.playTone(554.37, 0.1, 'square', 0.055, undefined, 0.075);
    this.playTone(659.25, 0.2, 'triangle', 0.075, undefined, 0.15);
  }

  public turretAlert() {
    this.playTone(840, 0.1, 'sawtooth', 0.07, 520);
    this.playTone(620, 0.1, 'square', 0.05, 440, 0.07);
  }

  public purchaseItem() {
    this.playTone(587.33, 0.08, 'square', 0.06);
    this.playTone(880, 0.18, 'triangle', 0.08, undefined, 0.08);
  }

  /**
   * Layered 32-Bit Gunfire Sound Effects (distinct crack/blast per weapon & attachment!)
   */
  public weaponFire(opts: {
    silenced?: boolean;
    emp?: boolean;
    isEmp?: boolean;
    heavy?: boolean;
    isHeavy?: boolean;
    weaponId?: string;
  }) {
    const j = 0.93 + Math.random() * 0.14;
    const isEmp = Boolean(opts.emp || opts.isEmp);
    const isHeavy = Boolean(opts.heavy || opts.isHeavy || opts.weaponId === 'shotgun_breach');
    const isSilenced = Boolean(opts.silenced);
    const isSmg = opts.weaponId === 'smg_vector';
    const isRifle = opts.weaponId === 'rifle_pulse';

    if (isEmp) {
      // 32-bit EMP Plasma Railgun ZAP + electric crackle
      this.playTone(1420 * j, 0.16, 'sawtooth', 0.09, 190 * j);
      this.playTone(740 * j, 0.2, 'square', 0.06, 95 * j, 0.015);
      this.playNoiseBurst({
        duration: 0.14,
        gainPeak: 0.1,
        filterType: 'bandpass',
        filterFreq: 3200,
        filterEndFreq: 640,
        q: 2.2,
      });
      return;
    }

    if (isSilenced) {
      // Tactical Suppressed 32-bit "PFFFT-TCHK" pressurized air snap + muted bolt
      this.playNoiseBurst({
        duration: 0.065,
        gainPeak: 0.11,
        filterType: 'bandpass',
        filterFreq: 2400 * j,
        filterEndFreq: 750,
        q: 1.4,
      });
      this.playTone(340 * j, 0.045, 'triangle', 0.055, 95);
      this.playTone(980 * j, 0.025, 'square', 0.025, 620, 0.03);
      return;
    }

    if (isHeavy) {
      // Heavy 12-Gauge 32-bit Shotgun BOOM + shell blast + delayed pump rack "CHK-CHK"
      this.playNoiseBurst({
        duration: 0.24,
        gainPeak: 0.24,
        filterType: 'lowpass',
        filterFreq: 2600 * j,
        filterEndFreq: 280,
      });
      this.playTone(155 * j, 0.19, 'sawtooth', 0.14, 34);
      this.playTone(88 * j, 0.22, 'square', 0.1, 28, 0.01);
      // Delayed pump-action rack sound!
      this.playNoiseBurst({
        duration: 0.05,
        gainPeak: 0.06,
        filterType: 'highpass',
        filterFreq: 2600,
        delay: 0.24,
      });
      this.playNoiseBurst({
        duration: 0.055,
        gainPeak: 0.075,
        filterType: 'bandpass',
        filterFreq: 1900,
        delay: 0.33,
      });
      return;
    }

    if (isSmg) {
      // High-ROF 32-bit SMG sharp snappy pop
      this.playNoiseBurst({
        duration: 0.085,
        gainPeak: 0.17,
        filterType: 'bandpass',
        filterFreq: 2100 * j,
        filterEndFreq: 480,
      });
      this.playTone(340 * j, 0.065, 'sawtooth', 0.095, 88);
      return;
    }

    if (isRifle) {
      // Crisp 32-bit Assault Rifle supersonic crack + metallic punch
      this.playNoiseBurst({
        duration: 0.15,
        gainPeak: 0.21,
        filterType: 'lowpass',
        filterFreq: 3400 * j,
        filterEndFreq: 420,
      });
      this.playTone(230 * j, 0.11, 'sawtooth', 0.12, 52);
      this.playTone(125 * j, 0.13, 'square', 0.075, 42, 0.01);
      return;
    }

    // Standard 9mm Tactical Pistol crack + slide snap
    this.playNoiseBurst({
      duration: 0.11,
      gainPeak: 0.18,
      filterType: 'lowpass',
      filterFreq: 2900 * j,
      filterEndFreq: 450,
    });
    this.playTone(280 * j, 0.085, 'sawtooth', 0.11, 68);
    this.playTone(140 * j, 0.08, 'square', 0.065, 48, 0.01);
  }

  public weaponReload() {
    // Two-stage 32-bit magazine eject + fresh mag click + slide rack
    this.playNoiseBurst({ duration: 0.04, gainPeak: 0.06, filterType: 'bandpass', filterFreq: 1800 });
    this.playTone(340, 0.055, 'square', 0.05, 220);
    this.playTone(540, 0.065, 'square', 0.055, 760, 0.16);
    this.playNoiseBurst({
      duration: 0.055,
      gainPeak: 0.075,
      filterType: 'highpass',
      filterFreq: 2400,
      delay: 0.24,
    });
  }

  public workbenchSnap() {
    this.playTone(520, 0.045, 'square', 0.055, 820);
    this.playTone(900, 0.06, 'triangle', 0.055, 1140, 0.045);
  }

  public vehicleEnter() {
    // 32-bit door clunk + engine ignition rev
    this.playNoiseBurst({ duration: 0.06, gainPeak: 0.09, filterType: 'lowpass', filterFreq: 700 });
    this.playTone(110, 0.22, 'sawtooth', 0.08, 250, 0.06);
    this.playTone(165, 0.2, 'square', 0.055, 195, 0.18);
  }

  public rcJump() {
    this.playTone(250, 0.11, 'square', 0.06, 640);
  }
}

export const soundEngine = new SoundEngine();
