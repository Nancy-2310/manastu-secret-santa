"use client";
/**
 * Tiny Web Audio engine: synthesised bell melody (the traditional, public-domain
 * "We Wish You a Merry Christmas") and interaction sound effects.
 * No audio files to download, nothing plays until the user turns sound on.
 */

const NOTE: Record<string, number> = {
  D4: 293.66, E4: 329.63, "F#4": 369.99, G4: 392.0, A4: 440.0, B4: 493.88, C5: 523.25, D5: 587.33, G3: 196.0, D3: 146.83, C4: 261.63, A3: 220.0, E3: 164.81,
};

// [note, beats]
const MELODY: [string | null, number][] = [
  ["D4", 1], ["G4", 1], ["G4", 0.5], ["A4", 0.5], ["G4", 0.5], ["F#4", 0.5],
  ["E4", 1], ["E4", 1], ["E4", 1], ["A4", 1], ["A4", 0.5], ["B4", 0.5], ["A4", 0.5], ["G4", 0.5],
  ["F#4", 1], ["D4", 1], ["D4", 1], ["B4", 1], ["B4", 0.5], ["C5", 0.5], ["B4", 0.5], ["A4", 0.5],
  ["G4", 1], ["E4", 1], ["D4", 0.5], ["D4", 0.5], ["E4", 1], ["A4", 1], ["F#4", 1], ["G4", 2], [null, 4],
];
const BASS: [string, number][] = [
  ["D3", 1], ["G3", 3], ["C4", 3], ["A3", 3], ["D3", 3], ["G3", 3], ["E3", 3], ["C4", 1.5], ["D3", 1.5], ["G3", 3], ["G3", 4],
];
const BEAT = 0.34;

class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private loopTimer: number | null = null;
  private chargeOsc: { osc: OscillatorNode; gain: GainNode } | null = null;
  enabled = false;

  private ensure() {
    if (!this.ctx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.55;
      this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.32;
      this.musicGain.connect(this.master);
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
    return this.ctx;
  }

  setEnabled(on: boolean) {
    this.enabled = on;
    if (on) {
      this.ensure();
      this.startMusic();
    } else {
      this.stopMusic();
      this.stopCharge();
    }
  }

  private bell(freq: number, when: number, dur: number, vol: number, dest: AudioNode) {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(vol, when + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    g.connect(dest);
    for (const [mult, amp, type] of [[1, 1, "sine"], [2, 0.35, "sine"], [3.01, 0.12, "triangle"], [4.2, 0.06, "sine"]] as const) {
      const o = ctx.createOscillator();
      const og = ctx.createGain();
      o.type = type;
      o.frequency.value = freq * mult;
      og.gain.value = amp;
      o.connect(og).connect(g);
      o.start(when);
      o.stop(when + dur + 0.05);
    }
  }

  private noise(when: number, dur: number, vol: number, filterFrom: number, filterTo: number, dest: AudioNode) {
    const ctx = this.ctx!;
    const len = Math.ceil(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.Q.value = 0.8;
    f.frequency.setValueAtTime(filterFrom, when);
    f.frequency.exponentialRampToValueAtTime(filterTo, when + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(vol, when + dur * 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    src.connect(f).connect(g).connect(dest);
    src.start(when);
  }

  private scheduleLoop() {
    const ctx = this.ctx!;
    const start = ctx.currentTime + 0.1;
    let t = start;
    for (const [n, beats] of MELODY) {
      if (n) this.bell(NOTE[n], t, Math.max(0.6, beats * BEAT * 2.2), 0.22, this.musicGain!);
      t += beats * BEAT;
    }
    let tb = start;
    for (const [n, beats] of BASS) {
      this.bell(NOTE[n] / 2, tb, beats * BEAT * 1.4, 0.12, this.musicGain!);
      tb += beats * BEAT;
    }
    // sleigh bells on every beat
    for (let b = 0; b < (t - start) / BEAT - 4; b++) {
      this.noise(start + b * BEAT, 0.09, 0.03, 9000, 7000, this.musicGain!);
    }
    return (t - start) * 1000;
  }

  private startMusic() {
    if (!this.ctx || this.loopTimer !== null) return;
    this.musicGain!.gain.cancelScheduledValues(this.ctx.currentTime);
    this.musicGain!.gain.setValueAtTime(0.32, this.ctx.currentTime);
    const loop = () => {
      const ms = this.scheduleLoop();
      this.loopTimer = window.setTimeout(loop, ms);
    };
    loop();
  }

  private stopMusic() {
    if (this.loopTimer !== null) clearTimeout(this.loopTimer);
    this.loopTimer = null;
    if (this.ctx && this.musicGain) {
      // Disconnect & recreate so already-scheduled notes go silent.
      this.musicGain.disconnect();
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.32;
      this.musicGain.connect(this.master!);
    }
  }

  sfx(kind: "click" | "whoosh" | "chime" | "burst" | "tick") {
    if (!this.enabled) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    const m = this.master!;
    switch (kind) {
      case "click":
        this.bell(880, t, 0.25, 0.18, m);
        break;
      case "tick":
        this.bell(1760, t, 0.05, 0.03, m);
        break;
      case "whoosh":
        this.noise(t, 0.7, 0.25, 300, 3000, m);
        break;
      case "chime":
        [NOTE.G4, NOTE.B4, NOTE.D5].forEach((f, i) => this.bell(f * 2, t + i * 0.08, 1.2, 0.14, m));
        break;
      case "burst":
        this.noise(t, 1.2, 0.35, 4000, 200, m);
        [NOTE.G4, NOTE.B4, NOTE.D5, NOTE.G4 * 2, NOTE.B4 * 2, NOTE.D5 * 2].forEach((f, i) =>
          this.bell(f * 2, t + 0.1 + i * 0.07, 1.8, 0.13, m),
        );
        break;
    }
  }

  startCharge() {
    if (!this.enabled) return;
    const ctx = this.ensure();
    if (!ctx || this.chargeOsc) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(90, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(520, ctx.currentTime + 1.6);
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = 900;
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.08, ctx.currentTime + 0.3);
    osc.connect(f).connect(gain).connect(this.master!);
    osc.start();
    this.chargeOsc = { osc, gain };
  }

  stopCharge() {
    if (!this.chargeOsc || !this.ctx) return;
    const { osc, gain } = this.chargeOsc;
    gain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + 0.15);
    osc.stop(this.ctx.currentTime + 0.2);
    this.chargeOsc = null;
  }
}

let engine: AudioEngine | null = null;
export function audio(): AudioEngine {
  if (!engine) engine = new AudioEngine();
  return engine;
}
