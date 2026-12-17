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

test('virtual stake returns principal separately; combo only affects the free base',async()=>{
 const {settleWager,WAGER_OPTIONS,FINISH_GOAL,achievementProgress}=await import('../lib/rules.mjs');
 assert.deepEqual(WAGER_OPTIONS,[0,100,1000,10000,100000,1000000,10000000]);
 assert.equal(FINISH_GOAL,1_000_000_000);
 assert.deepEqual(settleWager(1000,0),{wager:1000,wager_payout:0,wager_profit:0,wager_lost:1000,free_points:0,points:0});
 assert.deepEqual(settleWager(1000,25,3),{wager:1000,wager_payout:1000,wager_profit:0,wager_lost:0,free_points:75,points:75});
 assert.deepEqual(settleWager(1_000_000,1000,3),{wager:1_000_000,wager_payout:40_000_000,wager_profit:39_000_000,wager_lost:0,free_points:3000,points:39_003_000});
 assert.throws(()=>settleWager(-100,25));
 assert.throws(()=>settleWager(999,25));
 assert.ok(achievementProgress({points:1_000_000_000,streak:3}).find(a=>a.id==='billion').unlocked);
 assert.ok(achievementProgress({points:0,streak:3}).find(a=>a.id==='streak-3').unlocked);
});

test('realm progress is monotonic and keeps the wager paytable separate',async()=>{
 const {REALMS,realmAt,REALM_COSMETICS}=await import('../lib/realm.mjs');
 const {settleWager,ACHIEVEMENTS}=await import('../lib/rules.mjs');
 assert.equal(ACHIEVEMENTS.length,46);
 assert.equal(new Set(ACHIEVEMENTS.map(x=>x.id)).size,46);
 for(let i=0;i<REALMS.length;i++){
  const r=REALMS[i];
  assert.equal(realmAt(r.points).multiplier,r.multiplier);
  if(i){assert.equal(realmAt(r.points-1).multiplier,REALMS[i-1].multiplier);}
  assert.equal(realmAt(r.points).spinCost,300*r.multiplier);
  assert.equal(realmAt(r.points).dailyPoints,1000*r.multiplier);
 }
 for(const c of REALM_COSMETICS)assert.ok(ACHIEVEMENTS.some(a=>a.id===c.award));
 const a=settleWager(1000,1000,3,250000);
 assert.equal(a.free_points,750000000);
 assert.equal(a.wager_profit,39000);
 assert.equal(a.points,750039000);
});
