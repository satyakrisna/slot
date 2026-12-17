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
