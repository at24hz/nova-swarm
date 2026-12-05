import { W, clamp, panFromX, store } from './utils.js';

const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

// Music: 16th-note step sequencer. chords[bar] = [root, third, fifth] (MIDI).
// lead = [[bar, step, note, lengthInSteps], ...]
const TRACKS = {
  main: {
    bpm: 126,
    kick: [0, 8, 11],
    leadLoops: [true, false],
    chords: [
      [57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62],
      [57, 60, 64], [53, 57, 60], [55, 59, 62], [52, 56, 59],
    ],
    lead: [
      [0, 0, 76, 4], [0, 4, 72, 2], [0, 6, 74, 2], [0, 8, 76, 4], [0, 12, 79, 4],
      [1, 0, 77, 6], [1, 6, 76, 2], [1, 8, 74, 4], [1, 12, 72, 4],
      [2, 0, 72, 4], [2, 4, 74, 2], [2, 6, 76, 2], [2, 8, 79, 6], [2, 14, 76, 2],
      [3, 0, 74, 8], [3, 8, 71, 4], [3, 12, 74, 4],
      [4, 0, 76, 4], [4, 4, 81, 4], [4, 8, 79, 2], [4, 10, 77, 2], [4, 12, 76, 4],
      [5, 0, 77, 4], [5, 4, 76, 2], [5, 6, 74, 2], [5, 8, 72, 4], [5, 12, 69, 4],
      [6, 0, 71, 4], [6, 4, 74, 4], [6, 8, 79, 4], [6, 12, 77, 4],
      [7, 0, 76, 8], [7, 8, 80, 4], [7, 12, 83, 4],
    ],
  },
  bonus: {
    bpm: 148,
    kick: [0, 4, 8, 12],
    leadLoops: [true],
    chords: [[48, 52, 55], [57, 60, 64], [53, 57, 60], [55, 59, 62]],
    lead: [
      [0, 0, 72, 2], [0, 2, 76, 2], [0, 4, 79, 2], [0, 6, 84, 2], [0, 8, 79, 2], [0, 10, 76, 2], [0, 12, 79, 4],
      [1, 0, 81, 2], [1, 2, 79, 2], [1, 4, 76, 2], [1, 6, 72, 2], [1, 8, 76, 4], [1, 12, 72, 4],
      [2, 0, 77, 2], [2, 2, 81, 2], [2, 4, 84, 4], [2, 8, 81, 2], [2, 10, 77, 2], [2, 12, 81, 4],
      [3, 0, 79, 6], [3, 6, 77, 2], [3, 8, 76, 2], [3, 10, 74, 2], [3, 12, 71, 4],
    ],
  },
  // High-tension minor synthwave boss theme (142 BPM, driving 16th bass)
  boss: {
    bpm: 142,
    kick: [0, 3, 6, 8, 11, 14],
    drivingBass: true,
    leadLoops: [true],
    chords: [
      [50, 53, 57], [46, 50, 53], [48, 52, 55], [45, 49, 52],
      [50, 53, 57], [46, 50, 53], [53, 57, 60], [52, 56, 59],
    ],
    lead: [
      [0, 0, 74, 3], [0, 3, 77, 3], [0, 6, 81, 2], [0, 8, 82, 4], [0, 12, 81, 2], [0, 14, 77, 2],
      [1, 0, 74, 4], [1, 4, 70, 2], [1, 6, 74, 2], [1, 8, 77, 4], [1, 12, 76, 4],
      [2, 0, 72, 3], [2, 3, 76, 3], [2, 6, 79, 2], [2, 8, 84, 4], [2, 12, 79, 4],
      [3, 0, 76, 4], [3, 4, 73, 4], [3, 8, 76, 2], [3, 10, 79, 2], [3, 12, 81, 4],
      [4, 0, 86, 4], [4, 4, 84, 2], [4, 6, 82, 2], [4, 8, 81, 4], [4, 12, 77, 4],
      [5, 0, 74, 3], [5, 3, 77, 3], [5, 6, 82, 2], [5, 8, 86, 4], [5, 12, 84, 4],
      [6, 0, 81, 4], [6, 4, 77, 2], [6, 6, 81, 2], [6, 8, 84, 4], [6, 12, 81, 4],
      [7, 0, 80, 4], [7, 4, 76, 2], [7, 6, 80, 2], [7, 8, 83, 4], [7, 12, 88, 4],
    ],
  },
};

for (const tr of Object.values(TRACKS)) {
  tr.bars = tr.chords.length;
  tr.len = tr.bars * 16 * tr.leadLoops.length;
  tr.leadAt = {};
  for (const [bar, st, n, l] of tr.lead) tr.leadAt[bar * 16 + st] = [n, l];
}

const MUSIC_VOL = 0.56;
const COMBO_SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19]; // major pentatonic semitone lifts

export const Snd = {
  ac: null,
  master: null,
  sfx: null,
  heavy: null,
  reverbSend: null,
  musicBus: null,
  noiseBuf: null,
  muted: store.get('novaswarm.muted', false),
  musicOn: store.get('novaswarm.music', true),
  style: store.get('novaswarm.sndstyle', 'modern'),
  mus: { playing: false, track: null, step: 0, next: 0 },

  unlock() {
    if (!this.ac) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        const ac = (this.ac = new AC());

        const comp = ac.createDynamicsCompressor();
        comp.threshold.value = -13;
        comp.knee.value = 10;
        comp.ratio.value = 4.5;
        comp.attack.value = 0.002;
        comp.release.value = 0.18;
        comp.connect(ac.destination);

        this.master = ac.createGain();
        this.master.gain.value = this.muted ? 0 : 0.65;
        this.master.connect(comp);

        this.sfx = ac.createGain();
        this.sfx.gain.value = 1;
        this.sfx.connect(this.master);

        // Lush sci-fi arcade stereo space reverb (eliminates dry synth feel)
        const conv = ac.createConvolver();
        const irLen = Math.floor(ac.sampleRate * 0.85);
        const ir = ac.createBuffer(2, irLen, ac.sampleRate);
        for (let ch = 0; ch < 2; ch++) {
          const d = ir.getChannelData(ch);
          for (let i = 0; i < irLen; i++) {
            const env = Math.pow(1 - i / irLen, 2.7);
            d[i] = (Math.random() * 2 - 1) * env * (i < 120 ? i / 120 : 1);
          }
        }
        conv.buffer = ir;
        const revFilter = ac.createBiquadFilter();
        revFilter.type = 'lowpass';
        revFilter.frequency.value = 5600;
        const revOut = ac.createGain();
        revOut.gain.value = 0.25;
        this.reverbSend = ac.createGain();
        this.reverbSend.gain.value = 1;
        this.reverbSend.connect(conv).connect(revFilter).connect(revOut).connect(this.master);
        this.sfx.connect(this.reverbSend);

        // "heavy" bus: soft tanh saturation adds fiery grit for explosions & plasma blasts
        const ws = ac.createWaveShaper();
        const curve = new Float32Array(1024);
        for (let i = 0; i < 1024; i++) {
          const x = i / 511.5 - 1;
          curve[i] = Math.tanh(x * 3.8) / Math.tanh(3.8);
        }
        ws.curve = curve;
        ws.oversample = '2x';
        this.heavy = ac.createGain();
        this.heavy.gain.value = 0.92;
        const hOut = ac.createGain();
        hOut.gain.value = 0.78;
        this.heavy.connect(ws).connect(hOut).connect(this.sfx);

        const mf = ac.createBiquadFilter();
        mf.type = 'lowpass';
        mf.frequency.value = 4800;
        mf.Q.value = 0.35;
        mf.connect(this.master);
        const musicRev = ac.createGain();
        musicRev.gain.value = 0.1;
        mf.connect(musicRev).connect(this.reverbSend);
        this.musicBus = ac.createGain();
        this.musicBus.gain.value = 0;
        this.musicBus.connect(mf);

        // White noise buffer
        const len = ac.sampleRate;
        this.noiseBuf = ac.createBuffer(1, len, ac.sampleRate);
        const d = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

        this.initRetro();
      } catch (e) {
        this.ac = null;
      }
    }
    if (this.ac && this.ac.state !== 'running') this.ac.resume().catch(() => {});
  },

  suspend(hidden) {
    if (!this.ac) return;
    if (hidden) this.ac.suspend().catch(() => {});
    else this.unlock();
  },

  toggle() {
    this.muted = !this.muted;
    store.set('novaswarm.muted', this.muted);
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.65;
  },

  toggleStyle() {
    this.style = this.style === 'retro' ? 'modern' : 'retro';
    store.set('novaswarm.sndstyle', this.style);
  },

  toggleMusic() {
    this.musicOn = !this.musicOn;
    store.set('novaswarm.music', this.musicOn);
  },

  // Spatial helper: routes node through StereoPannerNode based on world X (0..360)
  panned(dest, x = W / 2) {
    if (!this.ac || typeof this.ac.createStereoPanner !== 'function') return dest;
    const p = this.ac.createStereoPanner();
    p.pan.value = panFromX(x);
    p.connect(dest);
    return p;
  },

  /* ---- building blocks ---- */
  tone(f, d, type = 'square', vol = 0.08, to = 0, delay = 0, dest = this.sfx, attack = 0, detune = 0) {
    if (!this.ac) return null;
    const t = this.ac.currentTime + delay;
    return this.toneAt(t, f, d, type, vol, to, dest, attack, detune);
  },

  toneAt(t, f, d, type, vol, to, dest, attack = 0, detune = 0) {
    const o = this.ac.createOscillator();
    const g = this.ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(20, f), t);
    if (detune) o.detune.value = detune;
    if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d);
    if (attack) {
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + attack);
    } else {
      g.gain.setValueAtTime(vol, t);
    }
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(dest);
    o.start(t);
    o.stop(t + d + 0.03);
    return o;
  },

  noise(d, vol = 0.2, f0 = 2000, f1 = 120, delay = 0, type = 'lowpass', dest = this.sfx, q = 0.8) {
    if (!this.ac) return;
    this.noiseAt(this.ac.currentTime + delay, d, vol, f0, f1, type, dest, q);
  },

  noiseAt(t, d, vol, f0, f1, type, dest, q = 0.8) {
    const src = this.ac.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const fl = this.ac.createBiquadFilter();
    fl.type = type;
    fl.Q.value = q;
    fl.frequency.setValueAtTime(Math.max(20, f0), t);
    fl.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d);
    const g = this.ac.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    src.connect(fl).connect(g).connect(dest);
    src.start(t, Math.random() * 0.5);
    src.stop(t + d + 0.03);
  },

  kickAt(t, vol, dest) {
    this.toneAt(t, 165, 0.16, 'sine', vol, 40, dest);
    this.toneAt(t, 920, 0.018, 'triangle', vol * 0.28, 200, dest);
  },

  snareAt(t, vol, dest) {
    this.noiseAt(t, 0.14, vol, 2800, 1100, 'bandpass', dest, 0.7);
    this.toneAt(t, 215, 0.08, 'triangle', vol * 0.62, 145, dest);
  },

  hatAt(t, vol, dest) {
    this.noiseAt(t, 0.032, vol, 9200, 7000, 'highpass', dest);
  },

  crash(delay, vol = 0.12) {
    this.noise(1.0, vol, 9000, 4000, delay, 'highpass');
  },

  // FM synthesis helper: creates crunchy metallic impacts, plasma bursts & energy tears
  fm(f0, f1, modF, modDepth, d, vol, delay = 0, dest = this.sfx, cType = 'sawtooth', mType = 'sine') {
    if (!this.ac) return;
    const t = this.ac.currentTime + delay;
    const car = this.ac.createOscillator();
    const mod = this.ac.createOscillator();
    const mg = this.ac.createGain();
    const g = this.ac.createGain();
    car.type = cType;
    mod.type = mType;
    car.frequency.setValueAtTime(Math.max(20, f0), t);
    if (f1) car.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d);
    mod.frequency.setValueAtTime(Math.max(20, modF), t);
    mod.frequency.exponentialRampToValueAtTime(Math.max(20, modF * 0.45), t + d);
    mg.gain.setValueAtTime(modDepth, t);
    mg.gain.exponentialRampToValueAtTime(1, t + d);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    mod.connect(mg).connect(car.frequency);
    car.connect(g).connect(dest);
    car.start(t);
    mod.start(t);
    car.stop(t + d + 0.03);
    mod.stop(t + d + 0.03);
  },

  // Resonant filtered synth sweep for crisp sci-fi lasers & energy zaps
  zap(f0, f1, d, vol, dest = this.sfx, type = 'sawtooth', q = 5.5, delay = 0, detune = 0) {
    if (!this.ac) return;
    const t = this.ac.currentTime + delay;
    const o = this.ac.createOscillator();
    const fl = this.ac.createBiquadFilter();
    const g = this.ac.createGain();
    o.type = type;
    if (detune) o.detune.value = detune;
    o.frequency.setValueAtTime(Math.max(20, f0), t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d);
    fl.type = 'bandpass';
    fl.Q.value = q;
    fl.frequency.setValueAtTime(Math.min(12000, f0 * 1.9), t);
    fl.frequency.exponentialRampToValueAtTime(Math.max(120, f1 * 1.4), t + d);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(fl).connect(g).connect(dest);
    o.start(t);
    o.stop(t + d + 0.03);
  },

  /* ---- modern sci-fi spatial sound effects ---- */
  // Crisp neon plasma laser ("pew-zip!") — zero drum thump
  shoot(x = W / 2, dual = false, superShot = false) {
    const out = this.panned(this.sfx, x);
    const j = 1 + (Math.random() - 0.5) * 0.07;
    const mult = superShot ? 1.18 : 1;
    // Resonant plasma laser body
    this.zap(1850 * j * mult, 340 * mult, 0.088, superShot ? 0.14 : 0.11, out, 'sawtooth', 4.5);
    // Shimmering high crystal chirp
    this.tone(3200 * j * mult, 0.042, 'triangle', 0.045, 920 * mult, 0, out);
    // Slight stereo harmonic shimmer for dual / overcharge shots
    if (dual || superShot) {
      this.zap(2450 * j * mult, 520 * mult, 0.095, 0.09, out, 'square', 5.0, 0.007, 16);
    }
    // Tiny plasma muzzle air crack
    this.noise(0.028, 0.042, 8200, 3200, 0, 'highpass', out);
  },

  // Electric armor spark & energy shield impact
  hit(x = W / 2, metallic = false) {
    const out = this.panned(this.sfx, x);
    const H = this.panned(this.heavy, x);
    const j = 1 + (Math.random() - 0.5) * 0.09;
    if (metallic) {
      // Piercing energy crunch (feels like damaging an enemy hull, not bouncing off metal)
      this.fm(420 * j, 110, 185 * j, 520, 0.11, 0.16, 0, H, 'sawtooth', 'square');
      this.noise(0.095, 0.18, 4200, 750, 0, 'bandpass', out, 2.2);
      this.zap(980 * j, 340, 0.07, 0.075, out, 'sawtooth', 4.0);
    } else {
      this.fm(680 * j, 220, 260 * j, 420, 0.09, 0.11, 0, out, 'sawtooth', 'triangle');
      this.noise(0.065, 0.13, 4600, 1100, 0, 'bandpass', out, 2.2);
    }
  },

  // Boss hull-piercing plasma crunch (gets slightly sharper/more strained as boss HP drops)
  bossHit(x = W / 2, hpRatio = 1) {
    const out = this.panned(this.sfx, x);
    const H = this.panned(this.heavy, x);
    const j = 1 + (Math.random() - 0.5) * 0.1;
    const strain = 1 + (1 - clamp(hpRatio, 0, 1)) * 0.32;
    // 1. Mid-low plasma hull tear (gives visceral "damaging the ship" feel)
    this.fm(340 * strain * j, 82, 152 * j, 540, 0.125, 0.19, 0, H, 'sawtooth', 'square');
    // 2. Sizzling energy breach burst
    this.noise(0.11, 0.21, 4600 * strain, 620, 0, 'bandpass', out, 1.9);
    // 3. Brief electrical crackle tail
    this.noise(0.04, 0.12, 6800, 2200, 0.03, 'highpass', out);
  },

  // Sci-fi plasma ship disintegration & debris crackle — no drum-like sine thumps!
  boom(type, x = W / 2, combo = 1) {
    const cfg = {
      zip:     { dur: 0.28, f0: 540, f1: 72,  n0: 5600, n1: 240, sparks: 2, vol: 0.24 },
      crab:    { dur: 0.40, f0: 440, f1: 58,  n0: 4800, n1: 160, sparks: 3, vol: 0.29 },
      warden:  { dur: 0.62, f0: 340, f1: 42,  n0: 4200, n1: 95,  sparks: 5, vol: 0.36 },
      traitor: { dur: 0.58, f0: 360, f1: 45,  n0: 4400, n1: 110, sparks: 4, vol: 0.34 },
      turret:  { dur: 0.68, f0: 310, f1: 38,  n0: 4000, n1: 85,  sparks: 5, vol: 0.38 },
      boss:    { dur: 0.85, f0: 260, f1: 32,  n0: 3600, n1: 70,  sparks: 6, vol: 0.44 },
    }[type] || { dur: 0.38, f0: 440, f1: 58, n0: 4800, n1: 160, sparks: 3, vol: 0.28 };

    const out = this.panned(this.sfx, x);
    const H = this.panned(this.heavy, x);
    const j = 1 + (Math.random() - 0.5) * 0.12;

    // 1. Immediate plasma rupture crunch (FM tearing sound)
    this.fm(cfg.f0 * j, cfg.f1, cfg.f0 * 0.47, cfg.f0 * 1.45, cfg.dur * 0.55, cfg.vol * 0.42, 0, H, 'sawtooth', 'square');

    // 2. Resonant bandpass energy sweep ("kshhh-wooooom!")
    this.noise(cfg.dur * 0.65, cfg.vol * 0.85, cfg.n0 * j, cfg.n1 * 2.2, 0, 'bandpass', out, 2.2);

    // 3. Fiery wide-band blast wash through saturation bus (single smooth decay, not drumming)
    this.noise(cfg.dur * 1.15, cfg.vol * 0.95, cfg.n0 * 0.42, Math.max(42, cfg.n1 * 0.55), 0.01, 'lowpass', H, 0.9);

    // 4. Detuned reactor power-down rumble for medium/large ships
    if (cfg.dur >= 0.4) {
      this.tone(112 * j, cfg.dur * 0.8, 'sawtooth', cfg.vol * 0.22, 34, 0.015, H, 0.01, -18);
      this.tone(118 * j, cfg.dur * 0.8, 'sawtooth', cfg.vol * 0.2, 31, 0.02, H, 0.01, 18);
    }

    // 5. Crisp scattered debris sparks (sizzling fragments)
    for (let i = 0; i < cfg.sparks; i++) {
      const dt = 0.025 + i * 0.036 + Math.random() * 0.02;
      const sf = 3400 + Math.random() * 4400;
      this.noise(0.035 + Math.random() * 0.03, cfg.vol * 0.38, sf, sf * 0.35, dt, 'bandpass', out, 3.2);
    }

    // 6. Subtle crystalline combo ping (rises along pentatonic scale as chain grows)
    if (combo >= 2) {
      const semi = COMBO_SCALE[Math.min(combo - 2, COMBO_SCALE.length - 1)];
      const cf = midi(76 + semi);
      this.tone(cf, 0.13, 'triangle', 0.048, cf * 1.015, 0.01, out);
      this.tone(cf * 2, 0.08, 'sine', 0.022, 0, 0.015, out);
    }
  },

  playerDie(x = W / 2) {
    const out = this.panned(this.sfx, x);
    const H = this.panned(this.heavy, x);
    // Electric hull breach + sweeping plasma collapse
    this.fm(420, 36, 173, 760, 0.85, 0.22, 0, H, 'sawtooth', 'square');
    this.noise(0.1, 0.28, 9000, 2600, 0, 'highpass', out);
    this.noise(1.35, 0.42, 3200, 48, 0.02, 'lowpass', H, 1.1);
    this.tone(540, 1.05, 'sawtooth', 0.06, 36, 0, out, 0, -14);
    this.tone(560, 1.05, 'sawtooth', 0.055, 38, 0.02, out, 0, 14);
    for (let i = 0; i < 6; i++) {
      this.noise(0.06, 0.15, 5800 - i * 450, 1400, 0.06 + i * 0.08, 'bandpass', out, 2.8);
    }
  },

  // Doppler-style diving whistle with dynamic stereo pan sweep
  dive(x0 = W / 2, x1 = W / 2) {
    const t = this.ac.currentTime;
    const d = 0.44;
    let dest = this.sfx;
    if (typeof this.ac.createStereoPanner === 'function') {
      const pan = this.ac.createStereoPanner();
      pan.pan.setValueAtTime(panFromX(x0), t);
      pan.pan.linearRampToValueAtTime(panFromX(x1), t + d);
      pan.connect(this.sfx);
      dest = pan;
    }
    this.toneAt(t, 980, d, 'sine', 0.038, 220, dest);
    this.toneAt(t + 0.025, 995, d, 'triangle', 0.022, 235, dest);
  },

  beam(x = W / 2) {
    const t = this.ac.currentTime;
    const out = this.panned(this.sfx, x);
    const o = this.ac.createOscillator();
    const lfo = this.ac.createOscillator();
    const lg = this.ac.createGain();
    const g = this.ac.createGain();
    o.type = 'triangle';
    o.frequency.value = 340;
    lfo.frequency.value = 9.5;
    lg.gain.value = 145;
    lfo.connect(lg).connect(o.frequency);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.11, t + 0.3);
    g.gain.setValueAtTime(0.11, t + 3.1);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 3.7);
    o.connect(g).connect(out);
    o.start(t);
    lfo.start(t);
    o.stop(t + 3.8);
    lfo.stop(t + 3.8);
  },

  bossWarn() {
    // Three dramatic arcade warning sirens
    for (let i = 0; i < 3; i++) {
      const d = i * 0.72;
      this.tone(240, 0.32, 'sawtooth', 0.075, 520, d, this.heavy, 0.02);
      this.tone(242, 0.32, 'square', 0.04, 525, d, this.sfx, 0.02);
      this.tone(520, 0.34, 'sawtooth', 0.07, 210, d + 0.32, this.heavy);
      this.drumHit(d, 0.55);
    }
  },

  bossCharge(x = W / 2) {
    const out = this.panned(this.sfx, x);
    this.tone(180, 0.85, 'sawtooth', 0.055, 1180, 0, out, 0.04);
    this.tone(270, 0.85, 'triangle', 0.07, 1760, 0, out, 0.04);
    this.noise(0.85, 0.14, 400, 4800, 0, 'bandpass', out, 3.2);
  },

  bossLaser(x = W / 2) {
    const out = this.panned(this.sfx, x);
    const H = this.panned(this.heavy, x);
    this.noise(1.15, 0.42, 3200, 320, 0, 'lowpass', H);
    this.noise(1.05, 0.18, 7200, 2400, 0, 'bandpass', out, 1.5);
    this.tone(110, 1.1, 'sawtooth', 0.22, 58, 0, H, 0.02);
    this.tone(220, 1.05, 'square', 0.06, 110, 0, out, 0.02, 11);
  },

  bossDie(x = W / 2) {
    // Multi-stage plasma chain detonation + massive reactor collapse
    [0, 0.16, 0.32, 0.48, 0.64].forEach((dt, i) => {
      const ox = clamp(x + (i % 2 ? 42 : -42) * (1 - i * 0.14), 24, W - 24);
      const out = this.panned(this.sfx, ox);
      const H = this.panned(this.heavy, ox);
      this.fm(460 - i * 45, 55, 190 - i * 16, 680, 0.28, 0.18, dt, H, 'sawtooth', 'square');
      this.noise(0.32, 0.28, 4800 - i * 450, 180, dt, 'bandpass', out, 2.0);
      this.noise(0.45, 0.34, 2000 - i * 180, 65, dt, 'lowpass', H);
    });
    // Final core meltdown blast
    const out = this.panned(this.sfx, x);
    const H = this.panned(this.heavy, x);
    this.fm(300, 28, 127, 820, 1.15, 0.24, 0.78, H, 'sawtooth', 'square');
    this.noise(1.65, 0.52, 3400, 42, 0.78, 'lowpass', H, 1.1);
    this.noise(0.28, 0.3, 8800, 1800, 0.78, 'bandpass', out, 1.8);
    this.stab([60, 67, 72, 76], 1.18, 0.9, 0.042);
    this.crash(1.18, 0.15);
  },

  powerup(kind, x = W / 2) {
    const out = this.panned(this.sfx, x);
    const seq = kind === 'shield' ? [67, 71, 74, 79, 83]
      : kind === 'overcharge' ? [69, 73, 76, 81, 88]
      : [64, 68, 71, 76, 83];
    seq.forEach((n, i) => {
      this.tone(midi(n), 0.14, 'triangle', 0.09, 0, i * 0.05, out);
      this.tone(midi(n + 12), 0.1, 'sine', 0.04, 0, i * 0.05, out);
    });
  },

  shieldHit(x = W / 2) {
    const out = this.panned(this.sfx, x);
    this.tone(1100, 0.22, 'sine', 0.14, 340, 0, out);
    this.tone(1650, 0.18, 'triangle', 0.08, 620, 0.02, out);
    this.noise(0.18, 0.18, 6000, 1200, 0, 'bandpass', out, 2.2);
  },

  novaWave() {
    this.tone(90, 0.6, 'sine', 0.5, 28, 0, this.heavy);
    this.tone(240, 0.55, 'sawtooth', 0.1, 1400, 0.03, this.sfx);
    this.noise(0.75, 0.36, 4800, 140, 0, 'lowpass', this.heavy);
  },

  capture() {
    [784, 659, 523, 440, 392, 330].forEach((f, i) => this.tone(f, 0.22, 'square', 0.06, 0, i * 0.2));
  },

  rescue() {
    [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.12, 'square', 0.06, 0, i * 0.09));
  },

  extra() {
    [880, 1175, 1568, 1175, 1568, 2093].forEach((f, i) => this.tone(f, 0.1, 'square', 0.05, 0, i * 0.07));
  },

  stab(notes, delay, d, vol = 0.035) {
    for (const n of notes) {
      this.tone(midi(n), d, 'sawtooth', vol, 0, delay, this.sfx, 0.01);
      this.tone(midi(n) * 1.004, d, 'sawtooth', vol * 0.8, 0, delay, this.sfx, 0.01);
    }
    this.tone(midi(notes[0] - 12), d, 'triangle', vol * 3, 0, delay, this.sfx, 0.01);
  },

  drumHit(delay, vol = 0.5) {
    if (!this.ac) return;
    this.kickAt(this.ac.currentTime + delay, vol, this.sfx);
  },

  stageStart() {
    [60, 64, 67, 72, 76, 79, 84].forEach((n, i) => this.tone(midi(n), 0.12, 'square', 0.035, 0, i * 0.055));
    this.stab([67, 72, 76], 0.42, 0.16);
    this.drumHit(0.42);
    this.stab([69, 74, 77], 0.62, 0.16);
    this.drumHit(0.62);
    this.stab([72, 76, 79, 84], 0.86, 0.9, 0.04);
    this.drumHit(0.86, 0.6);
    this.crash(0.86);
  },

  jingle() {
    const seq = [
      [67, 0.12], [72, 0.12], [76, 0.12], [79, 0.24], [0, 0.06],
      [77, 0.12], [76, 0.12], [74, 0.12], [76, 0.18], [72, 0.12],
      [74, 0.12], [77, 0.12], [81, 0.12], [79, 0.42],
    ];
    let t = 0;
    for (const [n, d] of seq) {
      if (n) {
        this.tone(midi(n), d * 0.95, 'square', 0.045, 0, t);
        this.tone(midi(n) * 1.005, d * 0.95, 'sawtooth', 0.02, 0, t);
        this.tone(midi(n - 12), d * 0.95, 'triangle', 0.08, 0, t);
      }
      t += d;
    }
    [0, 0.36, 0.72, 1.08, 1.44].forEach((dt) => this.drumHit(dt, 0.4));
    this.stab([67, 72, 76, 79], t - 0.42, 0.8, 0.03);
    this.crash(t - 0.42);
  },

  challenge() {
    [72, 74, 76, 79, 76, 79, 84].forEach((n, i) => {
      this.tone(midi(n), 0.14, 'triangle', 0.1, 0, i * 0.12);
      this.tone(midi(n + 12), 0.1, 'square', 0.025, 0, i * 0.12);
      if (i % 2 === 0) this.drumHit(i * 0.12, 0.35);
    });
    this.stab([72, 76, 79, 84], 0.84, 0.9, 0.035);
    this.crash(0.84);
  },

  gameOver() {
    [523, 494, 440, 392, 349, 330, 294, 262].forEach((f, i) => this.tone(f, 0.24, 'triangle', 0.1, 0, i * 0.22));
  },

  /* ---- background music ---- */
  music(want, name) {
    if (!this.ac) return;
    const m = this.mus;
    const bus = this.musicBus.gain;
    const t = this.ac.currentTime;
    want = want && this.musicOn && this.style === 'modern' && this.ac.state === 'running';
    const track = TRACKS[name];
    if (want && track && (!m.playing || m.track !== track)) {
      m.playing = true;
      m.track = track;
      m.step = 0;
      m.next = t + 0.08;
      bus.cancelScheduledValues(t);
      bus.setValueAtTime(bus.value, t);
      bus.linearRampToValueAtTime(MUSIC_VOL, t + 0.45);
    } else if ((!want || !track) && m.playing) {
      m.playing = false;
      bus.cancelScheduledValues(t);
      bus.setValueAtTime(bus.value, t);
      bus.linearRampToValueAtTime(0, t + 0.28);
    }
    if (!m.playing) return;
    if (m.next < t - 0.3) m.next = t + 0.05;
    const spb = 60 / m.track.bpm / 4;
    while (m.next < t + 0.2) {
      this.musicStep(m.track, m.step, m.next, spb);
      m.step = (m.step + 1) % m.track.len;
      m.next += spb;
    }
  },

  musicStep(tr, step, t, spb) {
    const out = this.musicBus;
    const s = step % 16;
    const barAbs = Math.floor(step / 16);
    const bar = barAbs % tr.bars;
    const loop = Math.floor(barAbs / tr.bars);
    const ch = tr.chords[bar];

    // drums
    if (tr.kick.includes(s)) this.kickAt(t, tr.drivingBass ? 0.56 : 0.5, out);
    if (s === 4 || s === 12) this.snareAt(t, tr.drivingBass ? 0.26 : 0.22, out);
    if (s % 2 === 1) this.hatAt(t, s % 4 === 3 ? 0.075 : 0.045, out);

    // bass
    if (tr.drivingBass) {
      const n = ch[0] - 12 + (s % 4 === 2 ? 12 : 0);
      this.toneAt(t, midi(n), spb * 0.9, 'sawtooth', 0.095, 0, out, 0.003);
      this.toneAt(t, midi(n), spb * 0.9, 'triangle', 0.15, 0, out, 0.003);
    } else if (s % 2 === 0) {
      const n = ch[0] - 12 + (s % 8 === 6 ? 12 : 0);
      this.toneAt(t, midi(n), spb * 1.7, 'sawtooth', 0.09, 0, out, 0.005);
      this.toneAt(t, midi(n), spb * 1.7, 'triangle', 0.16, 0, out, 0.005);
    }

    // arpeggio
    const an = ch[[0, 1, 2, 1][s % 4]] + 12 + (s >= 8 ? 12 : 0);
    this.toneAt(t, midi(an), spb * 0.88, 'square', tr.drivingBass ? 0.025 : 0.022, 0, out);

    // pad on each bar
    if (s === 0) {
      for (const n of ch) this.toneAt(t, midi(n), spb * 15, 'triangle', 0.03, 0, out, 0.15);
    }

    // lead melody
    if (tr.leadLoops[loop % tr.leadLoops.length]) {
      const ld = tr.leadAt[bar * 16 + s];
      if (ld) {
        const d = ld[1] * spb * 0.95;
        this.toneAt(t, midi(ld[0]), d, 'square', tr.drivingBass ? 0.05 : 0.045, 0, out, 0.01);
        this.toneAt(t, midi(ld[0]), d, 'sawtooth', 0.024, 0, out, 0.01, 8);
      }
    }
  },
};

/* Retro sound style: 80s arcade 32-step 4-bit wavetables, 1-bit LFSR noise, 60 Hz steps */
const RETRO_TABLES = {
  pulse: Array.from({ length: 32 }, (_, i) => (i < 8 ? 15 : 0)),
  square: Array.from({ length: 32 }, (_, i) => (i < 16 ? 15 : 0)),
  tri: Array.from({ length: 32 }, (_, i) => (i < 16 ? i : 31 - i)),
  saw: Array.from({ length: 32 }, (_, i) => i >> 1),
  bell: Array.from({ length: 32 }, (_, i) => {
    const x = (i / 32) * Math.PI * 2;
    return Math.round(7.5 + 7.5 * (0.65 * Math.sin(x) + 0.35 * Math.sin(3 * x)));
  }),
};

Object.assign(Snd, {
  initRetro() {
    const ac = this.ac;
    this.waves = {};
    for (const [name, tbl] of Object.entries(RETRO_TABLES)) {
      const N = tbl.length, M = N * 16, H = 96;
      const re = new Float32Array(H + 1), im = new Float32Array(H + 1);
      for (let k = 1; k <= H; k++) {
        let a = 0, b = 0;
        for (let j = 0; j < M; j++) {
          const v = (tbl[(j / 16) | 0] - 7.5) / 7.5;
          const ph = (2 * Math.PI * k * j) / M;
          a += v * Math.cos(ph);
          b += v * Math.sin(ph);
        }
        re[k] = (a * 2) / M;
        im[k] = (b * 2) / M;
      }
      this.waves[name] = ac.createPeriodicWave(re, im);
    }
    const len = ac.sampleRate;
    const hold = Math.max(1, Math.round(ac.sampleRate / 12000));
    this.lfsrBuf = ac.createBuffer(1, len, ac.sampleRate);
    const d = this.lfsrBuf.getChannelData(0);
    let r = 1, v = 1;
    for (let i = 0; i < len; i++) {
      if (i % hold === 0) {
        const bit = (r ^ (r >> 1)) & 1;
        r = (r >> 1) | (bit << 14);
        v = r & 1 ? 1 : -1;
      }
      d[i] = v;
    }
  },

  rAt(t, f, d, wave = 'pulse', vol = 0.08, to = 0, sus = 0, vib = 0, x = W / 2) {
    const ac = this.ac, o = ac.createOscillator(), g = ac.createGain();
    o.setPeriodicWave(this.waves[wave]);
    const n = Math.max(1, Math.round(d * 60));
    for (let i = 0; i <= n; i++) {
      const tt = t + i / 60, k = i / n;
      let fr = to ? f * Math.pow(to / f, k) : f;
      if (vib) fr *= 1 + vib * (i % 4 < 2 ? 1 : -1);
      o.frequency.setValueAtTime(fr, tt);
      const lv = Math.round(15 * (sus + (1 - sus) * (1 - k))) / 15;
      g.gain.setValueAtTime(i === n ? 0 : vol * lv, tt);
    }
    o.connect(g).connect(this.panned(this.sfx, x));
    o.start(t);
    o.stop(t + d + 0.02);
  },

  r(f, d, wave, vol, to, delay = 0, sus = 0, vib = 0, x = W / 2) {
    this.rAt(this.ac.currentTime + delay, f, d, wave, vol, to, sus, vib, x);
  },

  rNoise(d, vol, r0, r1, delay = 0, x = W / 2) {
    const ac = this.ac, t = ac.currentTime + delay;
    const src = ac.createBufferSource(), g = ac.createGain();
    src.buffer = this.lfsrBuf;
    src.loop = true;
    const n = Math.max(1, Math.round(d * 60));
    for (let i = 0; i <= n; i++) {
      const tt = t + i / 60, k = i / n;
      src.playbackRate.setValueAtTime(r0 * Math.pow(r1 / r0, k), tt);
      g.gain.setValueAtTime(i === n ? 0 : (vol * Math.round(15 * (1 - k))) / 15, tt);
    }
    src.connect(g).connect(this.panned(this.sfx, x));
    src.start(t, Math.random());
    src.stop(t + d + 0.02);
  },

  rSeq(notes, step, wave, vol, delay = 0, sus = 0.55, oct = 0) {
    let t = delay;
    for (const [n, len] of notes) {
      if (n) this.r(midi(n + oct), len * step * 0.95, wave, vol, 0, t, sus);
      t += len * step;
    }
    return t;
  },
});

const RETRO = {
  shoot(x = W / 2, dual = false, superShot = false) {
    this.r(superShot ? 1750 : 1500, 0.12, 'pulse', 0.06, 260, 0, 0, 0, x);
    if (dual) this.r(1650, 0.1, 'square', 0.035, 310, 0.01, 0, 0, x);
    this.rNoise(0.04, 0.05, 1, 0.6, 0, x);
  },
  hit(x = W / 2, metallic = false) {
    this.rNoise(0.07, 0.22, 1.4, 0.35, 0, x);
    this.r(metallic ? 620 : 880, 0.07, 'saw', 0.08, 220, 0, 0.2, 0.04, x);
  },
  bossHit(x = W / 2, hpRatio = 1) {
    const lift = 1 + (1 - clamp(hpRatio, 0, 1)) * 0.25;
    this.rNoise(0.09, 0.26, 1.35 * lift, 0.28, 0, x);
    this.r(480 * lift, 0.085, 'saw', 0.1, 140, 0, 0.2, 0.06, x);
  },
  boom(type, x = W / 2, combo = 1) {
    const big = type === 'warden' || type === 'traitor' || type === 'turret' || type === 'boss';
    const d = big ? 0.56 : 0.34;
    this.rNoise(d, big ? 0.36 : 0.3, big ? 1.15 : 1.3, big ? 0.09 : 0.16, 0, x);
    this.r(big ? 380 : 520, d * 0.42, 'saw', 0.11, 65, 0, 0.2, 0.06, x);
    if (combo >= 2) {
      const semi = COMBO_SCALE[Math.min(combo - 2, COMBO_SCALE.length - 1)];
      this.r(midi(76 + semi), 0.08, 'pulse', 0.045, 0, 0.02, 0.3, 0, x);
    }
  },
  playerDie(x = W / 2) {
    this.rNoise(1.5, 0.35, 0.55, 0.04, 0, x);
    for (let i = 0; i < 8; i++) this.r(900 - i * 95, 0.11, 'saw', 0.06, 700 - i * 80, i * 0.1, 0, 0, x);
  },
  dive(x0 = W / 2) {
    this.r(1250, 0.55, 'bell', 0.05, 260, 0, 0.4, 0.03, x0);
  },
  beam(x = W / 2) {
    for (let i = 0; i < 44; i++) {
      this.r(midi([67, 71, 74, 79][i % 4]), 0.07, 'bell', 0.045, 0, i * 0.075, 0.6, 0.02, x);
    }
  },
  bossWarn() {
    for (let i = 0; i < 3; i++) {
      this.r(320, 0.3, 'saw', 0.075, 640, i * 0.72, 0.6);
      this.r(640, 0.3, 'saw', 0.07, 280, i * 0.72 + 0.32, 0.4);
    }
  },
  bossCharge(x = W / 2) {
    this.r(240, 0.85, 'saw', 0.06, 1400, 0, 0.6, 0.03, x);
  },
  bossLaser(x = W / 2) {
    this.rNoise(1.1, 0.35, 1.1, 0.18, 0, x);
    this.r(220, 1.0, 'saw', 0.09, 110, 0, 0.7, 0.05, x);
  },
  bossDie(x = W / 2) {
    for (let i = 0; i < 5; i++) this.rNoise(0.35, 0.32, 0.9, 0.1, i * 0.16, x);
    this.rNoise(1.4, 0.42, 0.6, 0.04, 0.8, x);
    this.rSeq([[72, 1], [76, 1], [79, 1], [84, 3]], 0.09, 'pulse', 0.07, 1.15);
  },
  powerup(kind, x = W / 2) {
    const notes = kind === 'shield' ? [72, 76, 79, 84] : [74, 78, 81, 86];
    notes.forEach((n, i) => this.r(midi(n), 0.09, 'pulse', 0.065, 0, i * 0.06, 0.4, 0, x));
  },
  shieldHit(x = W / 2) {
    this.r(1200, 0.16, 'bell', 0.07, 420, 0, 0.3, 0, x);
  },
  novaWave() {
    this.rNoise(0.6, 0.3, 1.1, 0.12);
    this.r(300, 0.5, 'pulse', 0.07, 1200, 0.02);
  },
  capture() {
    this.rSeq([[84, 1], [80, 1], [77, 1], [73, 1], [70, 1], [67, 3]], 0.12, 'square', 0.06);
  },
  rescue() {
    this.rSeq([[72, 1], [76, 1], [79, 1], [84, 1], [79, 1], [84, 1], [88, 3]], 0.075, 'pulse', 0.07);
  },
  extra() {
    for (let k = 0; k < 2; k++) this.rSeq([[84, 1], [88, 1], [91, 1], [96, 1]], 0.05, 'pulse', 0.06, k * 0.22, 0.3);
  },
  stageStart() {
    this.rSeq([[69, 1], [74, 1], [78, 1], [81, 2], [78, 1], [81, 1], [86, 5]], 0.085, 'pulse', 0.07);
    this.rSeq([[50, 4], [45, 3], [50, 5]], 0.085, 'tri', 0.16, 0, 0.7);
  },
  jingle() {
    const lead = [
      [74, 1], [78, 1], [81, 1], [86, 3], [0, 1], [85, 1], [83, 1], [81, 1], [83, 2], [79, 2],
      [81, 1], [78, 1], [76, 1], [78, 1], [74, 4],
    ];
    this.rSeq(lead, 0.1, 'pulse', 0.065);
    this.rSeq(lead, 0.1, 'bell', 0.03, 0.02, 0.55, -12);
    this.rSeq([[50, 6], [45, 4], [43, 4], [45, 4], [50, 4]], 0.1, 'tri', 0.16, 0, 0.7);
  },
  challenge() {
    this.rSeq([[76, 1], [79, 1], [84, 1], [79, 1], [84, 1], [88, 1], [91, 4]], 0.09, 'pulse', 0.07);
    this.rSeq([[48, 3], [55, 3], [48, 4]], 0.09, 'tri', 0.16, 0, 0.7);
  },
  gameOver() {
    this.rSeq([[81, 2], [77, 2], [74, 2], [73, 2], [74, 6]], 0.16, 'bell', 0.07);
    this.rSeq([[50, 4], [46, 4], [45, 2], [38, 4]], 0.16, 'tri', 0.16, 0, 0.7);
  },
};

for (const k of Object.keys(RETRO)) {
  const modern = Snd[k];
  Snd[k] = function (...a) {
    if (!this.ac) return;
    return (this.style === 'retro' ? RETRO[k] : modern).apply(this, a);
  };
}
