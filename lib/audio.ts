/** Original recorded voice cues plus synthesized effects and ambience. */
import {VOICE_ASSETS} from './voice-pack.ts';
type VoiceCue={key:string;text:string;lang:string;power:number};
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
  private voiceBus:GainNode|null=null;
  private voiceBuffers=new Map<string,AudioBuffer>();
  private voiceLoading=new Set<string>();
  private queue:VoiceCue[]=[];
  private voiceSource:AudioBufferSourceNode|null=null;
  private voiceActive=false;
  private voiceEpoch=0;
  private voiceTimer:ReturnType<typeof setTimeout>|null=null;

  setVolume(value:number){this.volume=Math.max(0,Math.min(1,value));if(this.ctx&&this.master)this.master.gain.setTargetAtTime(this.enabled?this.volume:0,this.ctx.currentTime,.025);}
  setAnnouncer(enabled:boolean){this.announcer=enabled;if(!enabled)this.cancelVoices();}
  configure(enabled: boolean, music: boolean) {
    this.enabled = enabled;
    this.music = music;
    if (this.ctx && this.master && this.ambience) {
      const at = this.ctx.currentTime;
      this.master.gain.setTargetAtTime(enabled ? this.volume : 0, at, .025);
      this.ambience.gain.setTargetAtTime(music && enabled ? .18 : 0, at, .04);
    }
    if (!enabled) { this.cancelVoices();this.stopSpin(); for (const source of this.nodes) { try { source.stop(); } catch {} } }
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
        this.voiceBus = ctx.createGain();
        this.master.gain.value = this.volume;
        this.effects.gain.value = .67;
        this.voiceBus.gain.value = .76;
        this.ambience.gain.value = this.music ? .18 : 0;
        this.effects.connect(this.master);
        this.voiceBus.connect(this.master);
        this.ambience.connect(this.master);
        if(typeof ctx.createDynamicsCompressor==='function'){const limiter=ctx.createDynamicsCompressor();limiter.threshold.value=-12;limiter.knee.value=8;limiter.ratio.value=8;limiter.attack.value=.004;limiter.release.value=.18;this.master.connect(limiter);limiter.connect(ctx.destination)}else this.master.connect(ctx.destination);
      }
      this.preloadVoices();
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
  private preloadVoices(){
    const ctx=this.ctx;if(!ctx||typeof ctx.decodeAudioData!=='function'||typeof window.fetch!=='function')return;
    for(const [key,url] of Object.entries(VOICE_ASSETS)){
      if(this.voiceBuffers.has(key)||this.voiceLoading.has(key))continue;
      this.voiceLoading.add(key);
      void window.fetch(url).then(r=>{if(!r.ok)throw Error('Audio asset unavailable');return r.arrayBuffer()})
        .then(b=>ctx.decodeAudioData(b)).then(buffer=>{if(this.ctx===ctx)this.voiceBuffers.set(key,buffer)})
        .catch(()=>{}).finally(()=>this.voiceLoading.delete(key));
    }
  }
  private cancelVoices(){
    this.voiceEpoch++;this.queue=[];this.voiceActive=false;
    if(this.voiceTimer!==null)clearTimeout(this.voiceTimer);this.voiceTimer=null;
    if(this.voiceSource){try{this.voiceSource.stop()}catch{}this.voiceSource=null}
    if(typeof window!=='undefined')window.speechSynthesis?.cancel();
    if(this.effects&&this.ctx)this.effects.gain.setTargetAtTime(.67,this.ctx.currentTime,.07);
  }
  private announce(key:string,text:string,lang='en-US',power=.74){
    if(!this.announcer||!this.enabled||this.paused||typeof document==='undefined'||document.hidden)return;
    this.queue.push({key,text,lang,power});this.nextVoice();
  }
  private nextVoice(){
    if(this.voiceActive||!this.announcer||!this.enabled||this.paused||document.hidden)return;
    const cue=this.queue.shift();if(!cue)return;
    const ctx=this.ctx,epoch=this.voiceEpoch;
    this.voiceActive=true;
    let finished=false;
    const finish=()=>{
      if(finished||epoch!==this.voiceEpoch)return;finished=true;
      if(this.voiceTimer!==null)clearTimeout(this.voiceTimer);this.voiceTimer=null;
      this.voiceSource=null;this.voiceActive=false;
      if(this.effects&&this.ctx)this.effects.gain.setTargetAtTime(.67,this.ctx.currentTime,.13);
      this.nextVoice();
    };
    const buffer=this.voiceBuffers.get(cue.key);
    if(ctx&&this.voiceBus&&buffer&&ctx.state==='running'&&typeof ctx.createBufferSource==='function'){
      try{
        const source=ctx.createBufferSource();source.buffer=buffer;
        this.voiceBus.gain.setTargetAtTime(cue.power,ctx.currentTime,.015);
        // Quiet the bed just enough for the voice; thunder remains audible.
        this.effects?.gain.setTargetAtTime(cue.key==='rampage'?.48:.40,ctx.currentTime,.035);
        source.connect(this.voiceBus);this.voiceSource=source;source.onended=()=>{source.disconnect();finish()};
        source.start();this.voiceTimer=setTimeout(finish,(buffer.duration+.25)*1000);return;
      }catch{}
    }
    // Device speech remains a fallback for missing files or unsupported Web Audio.
    if(typeof window.SpeechSynthesisUtterance==='function'&&window.speechSynthesis){
      try{const line=new window.SpeechSynthesisUtterance(cue.text);line.lang=cue.lang;line.rate=.96;line.pitch=cue.key==='rampage'||cue.key==='ultra'||cue.key==='empty'||cue.key==='refill'?.65:cue.key.startsWith('nyros')?.84:1.08;line.volume=this.volume*cue.power;line.onend=finish;line.onerror=finish;window.speechSynthesis.speak(line);this.voiceTimer=setTimeout(()=>{window.speechSynthesis.cancel();finish()},6500);return}catch{}
    }
    finish();
  }
  preview(tier:'double'|'triple'|'ultra'|'rampage'){
    this.cancelVoices();this.result(tier==='double'?'pair':'triple',false,tier==='rampage'?1000:tier==='ultra'?750:150);
  }
  nyros(line:number){
    this.cancelVoices();
    this.announce(line%2===0?'nyros1':'nyros2',line%2===0?'Hmph. Apa lihat-lihat? Aku Nyros.':'BHAP! Aku Nyros, bukan kucing biasa.','id-ID',.58);
  }
  shopCue(kind:'empty'|'refill'|'charm'){
    this.cancelVoices();
    this.announce(kind,kind==='empty'?'Hey, antek-antek asing!':kind==='refill'?'Bagus, mohonlah padaku, rakyat jelata!':'Lucky charm ready!',kind==='charm'?'en-US':'id-ID',.62);
  }
  click() { this.note(660, .055, .095, 0, 'triangle', false, 420); }
  startSpin() {
    this.cancelVoices();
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
  result(match:string,complete:boolean,points=0,combo=0,awards:{id:string;name:string}[]=[]){
    if(match==='triple'){
      const tier=points>=1000?'rampage':points>=500?'ultra':'triple';
      this.announce(tier,tier==='rampage'?'Rampage!':tier==='ultra'?'Ultra kill!':'Triple kill!','en-US',tier==='rampage'?1:tier==='ultra'?.90:.68);
      // Layered original thunder crack, bass drop, bass drum, fanfare and cymbal wash.
      this.noise(tier==='rampage'?1.65:1.04,.34,0,75,8200);
      [72,90,120].forEach((f,i)=>this.note(f,1.05,.23,i*.07,'triangle',false,42));
      this.note(106,.8,.27,0,'sine',false,31);this.noise(.26,.18,.035,350,9500);
      const melody=tier==='rampage'?[392,523,659,784,1046,1318]:tier==='ultra'?[392,523,659,880,1046]:[392,494,587,784];
      melody.forEach((f,i)=>{this.note(f,.45,.105,.14+i*.10,'triangle');this.note(f*2,.28,.044,.17+i*.10,'sine')});
      [261.63,329.63,392,523.25].forEach(f=>this.note(f,.82,.065,.54,'triangle'));
      if(tier==='rampage'){this.noise(.95,.21,.64,190,5400);this.note(100,1.2,.20,.64,'sine',false,35);[523.25,659.25,783.99,1046.5].forEach(f=>this.note(f,1.0,.065,.92,'triangle'))}
    }else if(match==='pair'){
      this.announce('double','Double kill!','en-US',.62);
      // Small fanfare only for an actual positive score.
      this.note(130,.23,.18,0,'triangle',false,65);
      this.note(523,.22,.12,.025,'triangle');this.note(659,.29,.12,.10,'triangle');this.note(784,.37,.10,.18,'sine');
    }else this.note(220,.13,.05,0,'sine',false,164);
    if(combo>=2&&match!=='none')this.announce(combo>=3?'combo3':'combo2',combo>=3?'VHOM! Combo kali tiga!':'Zhang! Double combo!','id-ID',.60);
    for(const award of awards){this.announce('achievement-'+award.id,award.name+'! Achievement unlocked!','id-ID',.67);this.note(1046,.35,.045,.12,'sine');}
    if(complete){[293.66,440,587.33].forEach((f,i)=>this.note(f,.45,.05,.95+i*.12,'sine'))}
  }
  private ambientPhrase(){
    if(this.paused||!this.enabled||!this.music||this.ctx?.state!=='running'||document.hidden)return;
    // "Nyros at Dusk": a memorable, original six-note pentatonic signature.
    // G-A-C--A-G-E; a short answer resolves over a held bass. Every four
    // phrases the harmony changes, but the hummable hook stays recognizable.
    const harmony=[[130.81,196,261.63],[110,164.81,220],[98,146.83,196],[130.81,196,261.63]];
    const section=this.ambientIndex++%harmony.length;
    const melody=[392,440,523.25,440,392,section===3?261.63:329.63];
    const at=[0,.48,.96,1.75,2.23,2.71];
    const mallet=(f:number,t:number,length=.40,level=.16)=>{
      this.note(f,length,level,t,'sine',true);
      this.note(f*2,.17,level*.20,t+.008,'triangle',true);
      this.note(f*3.01,.12,level*.07,t+.015,'sine',true);
      this.note(f,.48,level*.12,t+.19,'sine',true);
    };
    melody.forEach((f,i)=>mallet(f,at[i],i===2?.7:i===5?1.03:.39));
    mallet(section===3?329.63:293.66,4.08,.37,.072);
    mallet(section===3?261.63:392,4.60,.74,.08);
    const chord=harmony[section];
    this.note(chord[0],2.85,.083,0,'sine',true);
    this.note(chord[1],2.7,.042,.9,'sine',true);
    this.note(chord[2],2.3,.027,2.72,'sine',true);
    this.note(chord[0],1.05,.035,4.25,'sine',true);
  }
  private startAmbience() {
    if (this.paused || !this.enabled || !this.music || this.ambientTimer !== null || this.ctx?.state !== 'running' || document.hidden) return;
    this.ambientPhrase();
    this.ambientTimer = setInterval(() => this.ambientPhrase(), 5660);
  }
  private stopAmbience() {
    if (this.ambientTimer !== null) clearInterval(this.ambientTimer);
    this.ambientTimer = null;
  }
  pause() {
    this.paused = true;
    this.cancelVoices();
    this.stopSpin(); this.stopAmbience();
    // Cancel every scheduled tone so returning to the tab doesn't replay old results.
    for (const source of this.nodes) { try { source.stop(); } catch {} }
    if (this.ctx?.state === 'running') void this.ctx.suspend().catch(() => {});
  }
  dispose() {
    this.pause();
    if (this.ctx && this.ctx.state !== 'closed') void this.ctx.close().catch(() => {});
    this.ctx = null; this.master = null; this.effects = null; this.ambience = null;this.voiceBus=null;this.voiceBuffers.clear();
  }
}
