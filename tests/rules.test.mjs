import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SYMBOLS,scoreGrid} from '../lib/rules.mjs';
const grid=(a,b,c)=>['moon','feather','orb',a,b,c,'relic','crystal','seal'];
test('all possible center outcomes and exact probabilities',()=>{
 const outcomes={none:0,pair:0,triple:0};
 for (const a of SYMBOLS) for(const b of SYMBOLS) for(const c of SYMBOLS){const r=scoreGrid(grid(a.id,b.id,c.id));outcomes[r.match]++; if(r.match==='triple') assert.equal(r.points,a.score); if(r.match==='pair')assert.equal(r.points,25);if(r.match==='none')assert.equal(r.points,0);}
 assert.deepEqual(outcomes,{none:120,pair:90,triple:6});
});
test('invalid symbols and grid rejected',()=>{assert.throws(()=>scoreGrid([]));assert.throws(()=>scoreGrid(grid('unknown','moon','moon')))});

test('festival scoring tiers and achievements are tied to real outcomes',async()=>{
 const {winTier,achievementProgress,TURNS,MAX_BONUS,COOLDOWN_MS}=await import('../lib/rules.mjs');
 assert.equal(winTier('none',0),null);
 assert.equal(winTier('pair',25),'double');
 assert.equal(winTier('triple',300),'triple');
 assert.equal(winTier('triple',500),'ultra');
 assert.equal(winTier('triple',1000),'rampage');
 assert.equal(TURNS+MAX_BONUS,12);
 assert.equal(COOLDOWN_MS,5000);
 const zero=achievementProgress({});assert.ok(zero.every(a=>!a.unlocked));
 const one=achievementProgress({points:1000,triples:1,jackpots:1,bonuses:1,rounds:0,artifacts:1});
 assert.ok(one.find(a=>a.id==='rampage').unlocked);
 assert.ok(one.find(a=>a.id==='bonus').unlocked);
 assert.ok(!one.find(a=>a.id==='ultra').unlocked);
 assert.ok(!one.find(a=>a.id==='round').unlocked);
});
