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
  private spinTimer: ReturnType<typeof setTimeout> | null = null;
  private ambientIndex = 0;
  private volume = 1;
  private announcer = true;
  private nodes = new Set<AudioScheduledSourceNode>();

  setVolume(value:number){this.volume=Math.max(0,Math.min(1,value));if(this.ctx&&this.master)this.master.gain.setTargetAtTime(this.enabled?this.volume:0,this.ctx.currentTime,.025);}
  setAnnouncer(enabled:boolean){this.announcer=enabled;if(!enabled&&typeof window!=='undefined')window.speechSynthesis?.cancel();}
  configure(enabled: boolean, music: boolean) {
    this.enabled = enabled;
    this.music = music;
    if (this.ctx && this.master && this.ambience) {
      const at = this.ctx.currentTime;
      this.master.gain.setTargetAtTime(enabled ? this.volume : 0, at, .025);
      this.ambience.gain.setTargetAtTime(music && enabled ? .16 : 0, at, .04);
    }
    if (!enabled) { if(typeof window!=='undefined')window.speechSynthesis?.cancel();this.stopSpin(); for (const source of this.nodes) { try { source.stop(); } catch {} } }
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
        this.master.gain.value = this.volume;
        this.effects.gain.value = .72;
        this.ambience.gain.value = this.music ? .16 : 0;
        this.effects.connect(this.master);
        this.ambience.connect(this.master);
        if(typeof ctx.createDynamicsCompressor==='function'){const limiter=ctx.createDynamicsCompressor();limiter.threshold.value=-12;limiter.knee.value=8;limiter.ratio.value=8;limiter.attack.value=.004;limiter.release.value=.18;this.master.connect(limiter);limiter.connect(ctx.destination)}else this.master.connect(ctx.destination);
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

  private noise(duration:number,level:number,delay=0,low=120,high=2400){
    const ctx=this.ctx,bus=this.effects;
    if(!ctx||!bus||!this.enabled||this.paused||document.hidden||typeof ctx.createBuffer!=='function')return;
    try{const frames=Math.ceil(duration*ctx.sampleRate),buffer=ctx.createBuffer(1,frames,ctx.sampleRate),data=buffer.getChannelData(0);let brown=0;
      for(let i=0;i<frames;i++){const white=Math.random()*2-1;brown=(brown+.05*white)/1.05;data[i]=.65*white+.35*brown*4;}
      const source=ctx.createBufferSource(),gain=ctx.createGain(),filter=ctx.createBiquadFilter();source.buffer=buffer;filter.type='lowpass';filter.frequency.setValueAtTime(high,ctx.currentTime+delay);filter.frequency.exponentialRampToValueAtTime(low,ctx.currentTime+delay+duration);
      let at=ctx.currentTime+delay;gain.gain.setValueAtTime(.0001,at);gain.gain.exponentialRampToValueAtTime(level,at+.018);gain.gain.exponentialRampToValueAtTime(.0001,at+duration);
      source.connect(filter);filter.connect(gain);gain.connect(bus);source.start(at);source.stop(at+duration+.02);this.nodes.add(source);source.onended=()=>{this.nodes.delete(source);source.disconnect();filter.disconnect();gain.disconnect()};
    }catch{}
  }
  private announce(text:string){if(!this.announcer||!this.enabled||this.paused||document.hidden||typeof window.SpeechSynthesisUtterance!=='function')return;try{window.speechSynthesis.cancel();const line=new SpeechSynthesisUtterance(text);line.lang='en-US';line.rate=.86;line.pitch=.67;line.volume=this.volume;window.speechSynthesis.speak(line)}catch{}}
  click() { this.note(660, .055, .095, 0, 'triangle', false, 420); }
  startSpin() {
    this.stopSpin();
    this.note(145,.24,.23,0,'triangle',false,68);this.noise(.18,.13,0,260,1700);
    this.note(330,.15,.08,.035,'triangle',false,620);
    this.rollTicks(2300,false);
  }
  settleSpin(duration=1560){this.stopSpin();this.rollTicks(duration,true);}
  private rollTicks(duration:number,slow:boolean){
    if(!this.enabled)return;
    const start=performance.now();let tick=0;
    const roll=()=>{const p=Math.min(1,(performance.now()-start)/duration);if(p>=1||!this.enabled||this.paused){this.spinTimer=null;return}
      this.note(++tick%2?220:300,.07,.115,0,'triangle',false,125);this.noise(.065,.055,0,400,2600);
      this.spinTimer=setTimeout(roll,slow?45+185*p*p:50);
    };roll();
  }
  stopSpin(){if(this.spinTimer!==null)clearTimeout(this.spinTimer);this.spinTimer=null;}
  reelStop(column:number){
    this.note([230,280,340][column]??340,.17,.24,0,'triangle',false,75);
    this.note(620+column*120,.14,.095,.025,'sine');this.noise(.12,.12,0,180,1200);
  }
  result(match:string,complete:boolean,points=0){
    if(match==='triple'){
      const tier=points>=1000?'rampage':points>=500?'ultra':'triple';
      this.announce(tier==='rampage'?'Rampage! God STY gaming!':tier==='ultra'?'Ultra kill!': 'Triple kill!');
      // Layered original thunder crack, bass drop, bass drum, fanfare and cymbal wash.
      this.noise(tier==='rampage'?1.65:1.04,.34,0,75,8200);
      [72,90,120].forEach((f,i)=>this.note(f,1.05,.23,i*.07,'triangle',false,42));
      this.note(106,.8,.27,0,'sine',false,31);this.noise(.26,.18,.035,350,9500);
      const melody=tier==='rampage'?[392,523,659,784,1046,1318]:tier==='ultra'?[392,523,659,880,1046]:[392,494,587,784];
      melody.forEach((f,i)=>{this.note(f,.45,.105,.14+i*.10,'triangle');this.note(f*2,.28,.044,.17+i*.10,'sine')});
      [261.63,329.63,392,523.25].forEach(f=>this.note(f,.82,.065,.54,'triangle'));
      if(tier==='rampage'){this.noise(.95,.21,.64,190,5400);this.note(100,1.2,.20,.64,'sine',false,35);[523.25,659.25,783.99,1046.5].forEach(f=>this.note(f,1.0,.065,.92,'triangle'))}
    }else if(match==='pair'){
      this.announce('Double kill!');
      // Small fanfare only for an actual positive score.
      this.note(130,.23,.18,0,'triangle',false,65);
      this.note(523,.22,.12,.025,'triangle');this.note(659,.29,.12,.10,'triangle');this.note(784,.37,.10,.18,'sine');
    }else this.note(220,.13,.05,0,'sine',false,164);
    if(complete){[293.66,440,587.33].forEach((f,i)=>this.note(f,.45,.05,.95+i*.12,'sine'))}
  }
  private ambientPhrase(){
    if(this.paused||!this.enabled||!this.music||this.ctx?.state!=='running'||document.hidden)return;
    // Original light carnival-style arpeggios and syncopated bass.
    const chords=[[261.63,329.63,392],[220,261.63,329.63],[174.61,220,261.63],[196,246.94,293.66]];
    const chord=chords[this.ambientIndex++%chords.length];
    const pattern=[0,1,2,1,0,2,1,2];
    pattern.forEach((n,i)=>{this.note(chord[n]*2,.24,.075,i*.34,'sine',true);if(i%2===0)this.note(chord[0]/2,.3,.075,i*.34,'triangle',true)});
    chord.forEach((f,i)=>this.note(f,2.7,.044,i*.02,'sine',true));
  }
  private startAmbience() {
    if (this.paused || !this.enabled || !this.music || this.ambientTimer !== null || this.ctx?.state !== 'running' || document.hidden) return;
    this.ambientPhrase();
    this.ambientTimer = setInterval(() => this.ambientPhrase(), 2720);
  }
  private stopAmbience() {
    if (this.ambientTimer !== null) clearInterval(this.ambientTimer);
    this.ambientTimer = null;
  }
  pause() {
    this.paused = true;
    if(typeof window!=='undefined')window.speechSynthesis?.cancel();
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
