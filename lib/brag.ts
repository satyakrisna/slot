/** Client-only share artwork. No personal email, and nothing is posted without a user action. */
const img=(src:string)=>new Promise<HTMLImageElement>((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=reject;image.src=src;});
export async function shareAchievement(award:{name:string;description:string;icon:string},player:{name:string;publicName:boolean},points:number){
 const who=player.publicName?player.name:'Festival player';
 const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1080;
 const ctx=canvas.getContext('2d');if(!ctx)throw Error('Share card unavailable');
 const bg=ctx.createLinearGradient(0,0,1080,1080);bg.addColorStop(0,'#24113c');bg.addColorStop(.52,'#a32f60');bg.addColorStop(1,'#4a1952');ctx.fillStyle=bg;ctx.fillRect(0,0,1080,1080);
 try{const background=await img('/art/festival.webp');ctx.globalAlpha=.25;ctx.drawImage(background,0,0,1080,1080);ctx.globalAlpha=1}catch{}
 ctx.strokeStyle='#ffcd68';ctx.lineWidth=12;ctx.strokeRect(25,25,1030,1030);ctx.strokeStyle='#ffefae';ctx.lineWidth=3;ctx.strokeRect(42,42,996,996);
 ctx.textAlign='center';ctx.fillStyle='#ffeab9';ctx.font='bold 28px system-ui';ctx.fillText('NYROS  •  FORTUNE REALM',540,105);
 ctx.fillStyle='#ffe8a0';ctx.font='900 49px system-ui';ctx.fillText('ACHIEVEMENT UNLOCKED',540,178,960);
 try{const character=await img(award.name.toLowerCase().includes('rampage')||award.name.toLowerCase().includes('petir')?'/art/god-sty.webp':'/art/nyros.webp');const ratio=Math.min(430/character.width,430/character.height);ctx.drawImage(character,540-character.width*ratio/2,205+(430-character.height*ratio)/2,character.width*ratio,character.height*ratio)}catch{}
 ctx.fillStyle='#fff6d2';ctx.font='900 74px system-ui';ctx.fillText(award.name.toUpperCase(),540,695,965);
 ctx.fillStyle='#ffdf91';ctx.font='600 34px system-ui';ctx.fillText(award.description,540,750,940);
 ctx.fillStyle='#ffefc5';ctx.font='bold 30px system-ui';ctx.fillText(who+' • '+new Intl.NumberFormat('en-US').format(points)+' PTS',540,830,940);
 ctx.fillStyle='#ffd36b';ctx.font='900 36px system-ui';ctx.fillText('MENYALA, KETUA!',540,918);
 ctx.fillStyle='#f1d5e2';ctx.font='24px system-ui';ctx.fillText('nyros-fortune-realm.vercel.app • Free arcade',540,985,950);
 const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Cannot generate share card')),'image/png'));
 const file=new File([blob],'nyros-achievement.png',{type:'image/png'});
 if(navigator.canShare?.({files:[file]})&&navigator.share){try{await navigator.share({files:[file],title:award.name,text:'Menyala, Ketua! '+award.name+' — Nyros Festival'});return 'Shared'}catch(e){if(e instanceof DOMException&&e.name==='AbortError')return 'Share cancelled'}}
 const href=URL.createObjectURL(blob);const a=document.createElement('a');a.href=href;a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(href),2000);return 'Share card downloaded';
}
