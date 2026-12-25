(() => {
  const FG = (window.FarmGame = window.FarmGame || {});

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
    }

    ensure() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    toggleMute() {
      this.muted = !this.muted;
      return this.muted;
    }

    tone(freq, dur, type = 'sine', vol = 0.08, delay = 0, slideTo = null) {
      const ctx = this.ensure();
      if (!ctx) return;
      const t = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
      }
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(vol, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    }

    noise(dur, filterFreq = 800, vol = 0.06, delay = 0, type = 'bandpass') {
      const ctx = this.ensure();
      if (!ctx) return;
      const t = ctx.currentTime + delay;
      const bufSize = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.setValueAtTime(filterFreq, t);
      filter.Q.setValueAtTime(1.2, t);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(t);
    }

    hoe() { this.noise(0.09, 380, 0.11, 0, 'lowpass'); this.tone(130, 0.08, 'triangle', 0.09, 0, 72); }
    water() { this.noise(0.18, 1700, 0.07, 0, 'bandpass'); this.tone(520, 0.09, 'sine', 0.04, 0.03, 760); this.tone(660, 0.07, 'sine', 0.03, 0.09, 880); }
    plant() { this.tone(360, 0.06, 'triangle', 0.08, 0, 480); this.tone(520, 0.06, 'triangle', 0.06, 0.05, 580); }
    scythe() { this.noise(0.12, 2200, 0.07, 0, 'highpass'); this.tone(290, 0.08, 'triangle', 0.04, 0.01, 180); }
    harvest() { this.tone(523.25, 0.09, 'sine', 0.09, 0, 659.25); this.tone(659.25, 0.11, 'sine', 0.09, 0.055, 783.99); this.tone(1046.5, 0.14, 'triangle', 0.06, 0.11); }
    egg() { this.tone(698.46, 0.08, 'sine', 0.08, 0, 880); this.tone(1046.5, 0.12, 'sine', 0.07, 0.06); }
    chicken() { this.tone(920, 0.065, 'triangle', 0.07, 0, 1280); this.tone(1120, 0.08, 'triangle', 0.06, 0.075, 1460); }
    cow() { this.tone(165, 0.28, 'sawtooth', 0.025, 0, 145); this.tone(175, 0.26, 'triangle', 0.055, 0.01, 138); }
    milk() { this.noise(0.12, 1900, 0.045, 0, 'bandpass'); this.tone(480, 0.07, 'sine', 0.06, 0.02, 720); this.tone(720, 0.09, 'sine', 0.05, 0.08, 920); }
    heart() { this.tone(587.33, 0.08, 'sine', 0.07, 0); this.tone(783.99, 0.12, 'sine', 0.07, 0.06); }
    coin() { this.tone(987.77, 0.08, 'triangle', 0.07, 0); this.tone(1318.5, 0.12, 'triangle', 0.07, 0.06); this.tone(1568, 0.16, 'sine', 0.06, 0.12); }
    click() { this.tone(620, 0.04, 'triangle', 0.04, 0, 740); }
    error() { this.tone(240, 0.1, 'triangle', 0.07, 0, 180); }
    goal() { [523.25, 659.25, 783.99, 1046.5].forEach((n, i) => this.tone(n, 0.16, 'triangle', 0.07, i * 0.07)); }
    sleep() { [523.25, 659.25, 783.99, 987.77, 1046.5].forEach((n, i) => this.tone(n, 0.32, 'sine', 0.055, i * 0.11)); }

    // New original sounds!
    bell() {
      this.tone(1318.5, 0.45, 'sine', 0.09, 0);
      this.tone(1975.5, 0.32, 'sine', 0.05, 0.02);
      this.tone(1567.98, 0.45, 'sine', 0.08, 0.14);
      this.tone(2349.3, 0.25, 'sine', 0.04, 0.16);
    }
    sizzle() {
      this.noise(0.24, 2400, 0.06, 0, 'highpass');
      this.tone(440, 0.08, 'triangle', 0.06, 0.06, 620);
    }
    magic() {
      [587.33, 739.99, 880, 1174.66, 1479.98].forEach((n, i) => this.tone(n, 0.22, 'sine', 0.06, i * 0.045));
    }
    hatch() {
      this.noise(0.08, 1200, 0.07, 0, 'bandpass');
      this.tone(660, 0.08, 'triangle', 0.08, 0.08, 920);
      this.tone(920, 0.1, 'triangle', 0.08, 0.18, 1320);
      this.tone(1046.5, 0.22, 'sine', 0.08, 0.28);
    }
    orderDone() {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((n, i) => this.tone(n, 0.18, 'triangle', 0.08, i * 0.055));
    }
    levelUp() {
      [392, 523.25, 659.25, 783.99, 1046.5].forEach((n, i) => this.tone(n, 0.28, 'sine', 0.085, i * 0.08));
    }
    splash() {
      this.noise(0.18, 1500, 0.08, 0, 'bandpass');
      this.tone(420, 0.09, 'sine', 0.06, 0.04, 680);
    }
    pageFound() {
      [523.25, 659.25, 783.99, 987.77, 1318.5].forEach((n, i) => this.tone(n, 0.24, 'triangle', 0.08, i * 0.075));
    }
    place() {
      this.tone(260, 0.06, 'triangle', 0.07, 0, 340);
    }
    alarm() {
      this.tone(880, 0.08, 'square', 0.035, 0);
      this.tone(880, 0.08, 'square', 0.035, 0.13);
      this.tone(660, 0.1, 'square', 0.03, 0.26);
    }
    msgPing() {
      this.tone(1046.5, 0.07, 'sine', 0.055, 0);
      this.tone(1318.5, 0.1, 'sine', 0.045, 0.07);
    }
    birds() {
      this.tone(1480, 0.07, 'sine', 0.045, 0, 1980);
      this.tone(1760, 0.08, 'sine', 0.04, 0.12, 2240);
      this.tone(1568, 0.1, 'sine', 0.04, 0.28, 2093);
    }
    chat() {
      this.tone(540, 0.055, 'triangle', 0.05, 0, 660);
      this.tone(680, 0.06, 'triangle', 0.045, 0.055, 760);
    }
  }

  FG.audio = new SoundEngine();
})();
