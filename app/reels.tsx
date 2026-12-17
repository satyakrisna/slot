'use client';
import type {CSSProperties} from 'react';
import {SYMBOLS} from '@/lib/rules.mjs';

export type SymbolId='moon'|'feather'|'orb'|'relic'|'crystal'|'seal';
export type ReelPhase='idle'|'rolling'|'settling';
const ids=SYMBOLS.map(s=>s.id) as SymbolId[];
export const REEL_STOP_MS=[900,1230,1560] as const;
export function Symbol({id}:{id:SymbolId}) {
 return <span className={'artifact-icon sprite-'+id} aria-label={SYMBOLS.find(x=>x.id===id)?.name} role="img"><span>{SYMBOLS.find(x=>x.id===id)?.icon}</span></span>;
}
function cols(grid:SymbolId[],column:number){return [grid[column],grid[column+3],grid[column+6]]}
function tape(column:number,steps:number,grid:SymbolId[],serial:number) {
 // Cosmetic tape only. The server-provided result is always its first three cells.
 // Fixed timing, irrespective of win or loss.
 return [...cols(grid,column),...Array.from({length:steps},(_,i)=>ids[(i*5+column*3+serial)%ids.length])];
}
export function Reels({grid,target,phase,serial,highlight,match}:{grid:SymbolId[];target:SymbolId[];phase:ReelPhase;serial:number;highlight:boolean;match?:string}) {
 const settled=phase==='idle';
 return <div className="reels physical-reels" aria-label="Three reel game">
  <div className="payline-marker left" aria-hidden="true">▶</div><div className="payline-marker right" aria-hidden="true">◀</div>
  {[0,1,2].map(col=>{
   const steps=phase==='rolling'?6:phase==='settling'?[12,15,18][col]:0;
   const spinItems=phase==='rolling'?[...Array.from({length:6},(_,i)=>ids[(i+col*2+serial)%ids.length]),...Array.from({length:3},(_,i)=>ids[(i+col*2+serial)%ids.length])]:phase==='settling'?tape(col,steps,target,serial):cols(grid,col);
   return <div className="reel-window" key={col}>
    <div className={'reel-tape '+phase} key={phase==='idle'?'idle':phase+serial} style={{'--shift':`calc(-${steps*100/3}% - ${steps*4/3}px)`,'--stop-ms':REEL_STOP_MS[col]+'ms'} as CSSProperties}>
     {spinItems.map((id,i)=>{
      const pay=settled&&i===1;
      const won=pay&&highlight&&(match==='triple'||grid.slice(3,6).filter(x=>x===id).length>1);
      return <div key={i} className={'tile physical-tile '+(pay?'payline':'')+(won?' matching':'')} aria-hidden={!settled||undefined}><Symbol id={id}/></div>
     })}
    </div>
   </div>
  })}
  <div className="center-line" aria-hidden="true"/>
 </div>
}
