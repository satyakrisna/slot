'use client';
import {useEffect,useRef} from 'react';

type Particle={x:number;y:number;vx:number;vy:number;size:number;life:number;max:number;angle:number;spin:number;color:string;shape:number};
const colors=['#ffcf48','#ff663b','#ff3486','#ffe9a2','#54e8ff','#88ffb5','#a8a0ff'];
const tiers={double:{count:32,duration:1100},triple:{count:65,duration:1650},ultra:{count:100,duration:2200},rampage:{count:165,duration:2800}};
type Tier=keyof typeof tiers;
/** Device-pixel-aware particle layer. No GPU/Three.js dependency on mobile. */
export function FestivalEffects({tier,serial,motion,streak=0}:{tier:Tier|null;serial:number;motion:boolean;streak?:number}){
 const ref=useRef<HTMLCanvasElement|null>(null);
 useEffect(()=>{
  const canvas=ref.current;if(!canvas||!motion||!tier)return;
  const ctx=canvas.getContext('2d');if(!ctx)return;
  const rect=canvas.getBoundingClientRect(),w=rect.width,h=rect.height,dpr=Math.min(2,window.devicePixelRatio||1);
  canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.scale(dpr,dpr);
  const {count,duration}=tiers[tier];const hot=streak>=3;
  let particles:Particle[]=[],frame=0,start=performance.now(),prev=start;
  const burst=(x:number,y:number,n:number,force:number)=>{for(let i=0;i<n;i++){let a=Math.random()*Math.PI*2,v=force*(.45+Math.random()*.75),life=650+Math.random()*1120;particles.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-40,size:3+Math.random()*6,life,max:life,angle:a,spin:(Math.random()-.5)*8,color:colors[i%colors.length],shape:i%4})}};
  const lightning=(x:number,alpha:number)=>{ctx.save();ctx.globalAlpha=alpha;ctx.strokeStyle='#fffbe6';ctx.shadowColor='#5cd8ff';ctx.shadowBlur=18;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x,0);for(let i=1;i<=5;i++)ctx.lineTo(x+(i%2?1:-1)*((i*17)%36),h*.086*i);ctx.lineTo(w*.5,h*.52);ctx.stroke();ctx.restore()};
  burst(w*.50,h*.43,count+(hot?28:0),220);
  let second=false,third=false;
  const paint=(time:number)=>{
   let age=time-start,dt=Math.min(.045,(time-prev)/1000);prev=time;
   ctx.clearRect(0,0,w,h);
   if((hot||tier==='ultra'||tier==='rampage')&&age>360&&!second){second=true;burst(w*.18,h*.29,Math.floor(count*.36),175);burst(w*.82,h*.29,Math.floor(count*.36),175)}
   if(tier==='rampage'&&age>770&&!third){third=true;burst(w*.50,h*.19,65,198)}
   // One short lightning stroke, not a repeated full-screen strobe.
   if((hot||tier==='triple'||tier==='ultra'||tier==='rampage')&&age<320){let a=Math.max(0,.92-age/350);lightning(w*.18,a);if(tier!=='triple')lightning(w*.82,a*.8);}
   particles=particles.filter(p=>p.life>0);
   for(const p of particles){p.life-=dt*1000;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=200*dt;p.vx*=.991;p.angle+=p.spin*dt;ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.angle);ctx.globalAlpha=Math.min(1,p.life/260);ctx.fillStyle=p.color;ctx.shadowColor=p.color;ctx.shadowBlur=p.shape===0?10:0;if(p.shape===0){ctx.beginPath();ctx.moveTo(0,-p.size);ctx.lineTo(p.size*.45,0);ctx.lineTo(0,p.size);ctx.lineTo(-p.size*.45,0);ctx.closePath();ctx.fill()}else if(p.shape===1){ctx.beginPath();ctx.arc(0,0,p.size*.45,0,Math.PI*2);ctx.fill()}else ctx.fillRect(-p.size*.6,-p.size*.3,p.size*1.2,p.size*.65);ctx.restore()}
   if(age<duration&&particles.length)frame=requestAnimationFrame(paint);else ctx.clearRect(0,0,w,h);
  };frame=requestAnimationFrame(paint);
  return()=>{cancelAnimationFrame(frame);ctx.clearRect(0,0,w,h)};
 },[tier,serial,motion,streak]);
 return <canvas ref={ref} className="festival-canvas" aria-hidden="true"/>;
}
