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
