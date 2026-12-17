import test from 'node:test';
import assert from 'node:assert/strict';
import {RealmAudio} from '../lib/audio.ts';

class Param {
  value=0;
  setValueAtTime() {}
  setTargetAtTime() {}
  exponentialRampToValueAtTime() {}
}
class Gain {
  gain=new Param();
  connect() {return this;}
  disconnect() {}
}
class FakeContext {
  static instances=[];
  constructor(){FakeContext.instances.push(this);}
  state='running';
  currentTime=0;
  destination={};
  tones=[];
  createGain(){return new Gain();}
  createOscillator(){
    const tone={frequency:new Param(),connect(){return this;},disconnect(){},start(){},stop(){},onended:null};
    this.tones.push(tone);return tone;
  }
  async suspend(){this.state='suspended';}
  async resume(){this.state='running';}
  async close(){this.state='closed';}
}
test('gesture initialization, distinct cues, mute, and hidden-tab pause', async ()=>{
  globalThis.window={AudioContext:FakeContext};
  globalThis.document={hidden:false};
  const a=new RealmAudio();
  try{
    a.configure(true,false);
    a.click();
    assert.equal(FakeContext.instances.length,0,'no autoplay before a gesture');
    a.unlock();
    const ctx=FakeContext.instances.at(-1);
    a.click();assert.equal(ctx.tones.length,1);
    a.startSpin();a.stopSpin();
    const afterStart=ctx.tones.length;
    for(let i=0;i<3;i++)a.reelStop(i);
    assert.equal(ctx.tones.length-afterStart,6);
    const before=ctx.tones.length;
    a.result('none',false);assert.equal(ctx.tones.length-before,1);
    a.result('pair',false);assert.ok(ctx.tones.length-before>=3);
    a.result('triple',false,1000);const afterWin=ctx.tones.length;assert.ok(afterWin>before+8);
    a.configure(false,false);
    a.click();a.result('triple',true);
    assert.equal(ctx.tones.length,afterWin,'mute suppresses new sounds');
    a.configure(true,false);a.unlock();
    document.hidden=true;a.pause();
    a.result('triple',true);assert.equal(ctx.tones.length,afterWin);
    document.hidden=false;a.unlock();
    a.configure(true,true);
    // Ambient audio begins once unlocked, then stops when disabled.
    await Promise.resolve();
    assert.ok(ctx.tones.length>afterWin);
    a.configure(true,false);
  }finally{a.dispose();delete globalThis.window;delete globalThis.document;}
});

test('recorded voice cues play sequentially, and mute cancels the queue',async()=>{
  class RecordedContext extends FakeContext{
    buffers=[];
    async decodeAudioData(){return {duration:.1}}
    createBufferSource(){
      const source={buffer:null,connect(){return this},disconnect(){},started:false,stopped:false,start(){this.started=true},stop(){this.stopped=true},onended:null};
      this.buffers.push(source);return source;
    }
  }
  const spoken=[];let cancelled=false;
  class FakeUtterance{constructor(text){this.text=text;}}
  globalThis.window={AudioContext:RecordedContext,fetch:async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(8)}),SpeechSynthesisUtterance:FakeUtterance,speechSynthesis:{speak(line){spoken.push(line)},cancel(){cancelled=true}}};
  globalThis.document={hidden:false};
  const a=new RealmAudio();
  try{
    a.configure(true,false);a.unlock();
    await new Promise(r=>setImmediate(r));
    const ctx=FakeContext.instances.at(-1);
    a.result('pair',false,25,2,[{id:'first-match',name:'First Blood'}]);
    assert.equal(ctx.buffers.length,1,'strike plays first');
    ctx.buffers[0].onended();
    assert.equal(ctx.buffers.length,2,'combo begins only after strike');
    ctx.buffers[1].onended();
    assert.equal(ctx.buffers.length,2,'obsolete award recording is not played');
    assert.equal(spoken.length,1,'renamed award follows through device speech');
    assert.match(spoken[0].text,/First Blood/);
    cancelled=false;
    a.configure(false,false);
    assert.equal(cancelled,true,'mute cancels current speech');
    spoken[0].onend();
    assert.equal(ctx.buffers.length,2,'stale ended event cannot start another cue');
  }finally{a.dispose();delete globalThis.window;delete globalThis.document}
});
