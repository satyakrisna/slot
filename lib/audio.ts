/** Original synthesized sounds. No audio assets or third-party music. */
export class RealmAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private effects: GainNode | null = null;
  private ambience: GainNode | null = null;
  private enabled = true;
  private paused = false;
  private music = false;
  private ambientTimer: ReturnType<typeof setInterval> | null = null;
  private spinTimer: ReturnType<typeof setInterval> | null = null;
  private ambientIndex = 0;
  private nodes = new Set<AudioScheduledSourceNode>();

  configure(enabled: boolean, music: boolean) {
    this.enabled = enabled;
    this.music = music;
    if (this.ctx && this.master && this.ambience) {
      const at = this.ctx.currentTime;
      this.master.gain.setTargetAtTime(enabled ? .7 : 0, at, .025);
      this.ambience.gain.setTargetAtTime(music && enabled ? .16 : 0, at, .04);
    }
    if (!enabled) { this.stopSpin(); for (const source of this.nodes) { try { source.stop(); } catch {} } }
    if (!enabled || !music) this.stopAmbience();
    else if (this.ctx?.state === 'running') this.startAmbience();
  }

  /** Invoke only from an intentional gesture (including iOS Safari). */
  unlock() {
    if (!this.enabled || typeof window === 'undefined') return;
    this.paused = false;
    try {
      if (!this.ctx) {
        const Ctor = window.AudioContext ?? (window as typeof window & {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
        if (!Ctor) return;
        const ctx = new Ctor();
        this.ctx = ctx;
        this.master = ctx.createGain();
        this.effects = ctx.createGain();
        this.ambience = ctx.createGain();
        this.master.gain.value = .7;
        this.effects.gain.value = .48;
        this.ambience.gain.value = this.music ? .16 : 0;
        this.effects.connect(this.master);
        this.ambience.connect(this.master);
        this.master.connect(ctx.destination);
      }
      if (this.ctx.state !== 'running') {
        void this.ctx.resume().then(() => this.startAmbience()).catch(() => {});
      } else this.startAmbience();
    } catch { /* Audio is optional; never interrupt a game action. */ }
  }

  private note(freq: number, duration: number, level: number, delay = 0, type: OscillatorType = 'sine', ambient = false, endFreq?: number) {
    const ctx = this.ctx;
    const bus = ambient ? this.ambience : this.effects;
    if (!ctx || !bus || !this.enabled || this.paused || document.hidden || ctx.state === 'closed') return;
    try {
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      const at = ctx.currentTime + delay;
      osc.type = type;
      osc.frequency.setValueAtTime(freq, at);
      if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, at + duration);
      gain.gain.setValueAtTime(.0001, at);
      gain.gain.exponentialRampToValueAtTime(level, at + Math.min(ambient ? .5 : .012, duration / 3));
      gain.gain.exponentialRampToValueAtTime(.0001, at + duration);
      osc.connect(gain); gain.connect(bus);
      this.nodes.add(osc);
      osc.onended = () => { this.nodes.delete(osc); osc.disconnect(); gain.disconnect(); };
      osc.start(at); osc.stop(at + duration + .025);
    } catch { /* Browsers can suspend audio at any time. */ }
  }

  click() { this.note(520, .07, .085, 0, 'sine', false, 325); }
  startSpin() {
    this.stopSpin();
    this.note(160, .18, .14, 0, 'triangle', false, 100);
    this.note(330, .14, .055, .055, 'sine', false, 580);
    if (!this.enabled) return;
    let ticks = 0;
    this.spinTimer = setInterval(() => {
      if (++ticks > 16) { this.stopSpin(); return; }
      this.note(ticks % 2 ? 185 : 220, .065, .055, 0, 'triangle', false, 115);
    }, 90);
  }
  stopSpin() {
    if (this.spinTimer !== null) clearInterval(this.spinTimer);
    this.spinTimer = null;
  }
  reelStop(column: number) {
    this.note([240, 275, 310][column] ?? 310, .14, .12, 0, 'triangle', false, 100);
    this.note(510 + 70 * column, .105, .05, .025, 'sine');
  }
  result(match: string, complete: boolean) {
    if (match === 'triple') {
      [392, 494, 587, 784].forEach((f, i) => this.note(f, .42, .105, i * .10, 'sine'));
      this.note(196, .72, .09, .24, 'triangle');
    } else if (match === 'pair') {
      this.note(494, .26, .10);
      this.note(659, .33, .09, .09);
    } else {
      // A neutral stopping cue, never a win-like sound for a non-match.
      this.note(220, .13, .045, 0, 'sine', false, 164);
    }
    if (complete) {
      [293.66, 440, 587.33].forEach((f, i) => this.note(f, .45, .055, .58 + i * .12, 'sine'));
    }
  }
  private ambientPhrase() {
    if (this.paused || !this.enabled || !this.music || this.ctx?.state !== 'running' || document.hidden) return;
    const chords = [[146.83,220,329.63],[130.81,196,293.66],[110,164.81,261.63],[130.81,196,293.66]];
    const chord = chords[this.ambientIndex++ % chords.length];
    chord.forEach((f, i) => this.note(f, 6.5, .105, i * .36, 'sine', true));
    this.note(chord[2] * 2, 2.8, .042, 2.3, 'sine', true);
  }
  private startAmbience() {
    if (this.paused || !this.enabled || !this.music || this.ambientTimer !== null || this.ctx?.state !== 'running' || document.hidden) return;
    this.ambientPhrase();
    this.ambientTimer = setInterval(() => this.ambientPhrase(), 6500);
  }
  private stopAmbience() {
    if (this.ambientTimer !== null) clearInterval(this.ambientTimer);
    this.ambientTimer = null;
  }
  pause() {
    this.paused = true;
    this.stopSpin(); this.stopAmbience();
    // Cancel every scheduled tone so returning to the tab doesn't replay old results.
    for (const source of this.nodes) { try { source.stop(); } catch {} }
    if (this.ctx?.state === 'running') void this.ctx.suspend().catch(() => {});
  }
  dispose() {
    this.pause();
    if (this.ctx && this.ctx.state !== 'closed') void this.ctx.close().catch(() => {});
    this.ctx = null; this.master = null; this.effects = null; this.ambience = null;
  }
}
