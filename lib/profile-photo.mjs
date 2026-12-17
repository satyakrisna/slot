// Restrict uploads to small raster avatars. No SVG, arbitrary HTML, external URLs,
// animated WebP/PNG or oversized image dimensions. Client re-encoding isn't trusted.
export const PHOTO_MAX_BYTES=80*1024;
export const PHOTO_MAX_DIMENSION=256;
const within=(width,height)=>Number.isInteger(width)&&Number.isInteger(height)&&width>=1&&height>=1&&width<=PHOTO_MAX_DIMENSION&&height<=PHOTO_MAX_DIMENSION;
const textAt=(buf,offset,value)=>buf.subarray(offset,offset+value.length).toString('ascii')===value;
function validPng(b){
 if(b.length<45||!b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))||b.readUInt32BE(8)!==13||!textAt(b,12,'IHDR')||!within(b.readUInt32BE(16),b.readUInt32BE(20)))return false;
 let i=8,idat=false;
 while(i+12<=b.length){
  const len=b.readUInt32BE(i),end=i+12+len,type=b.toString('ascii',i+4,i+8);
  if(end>b.length||(type==='IHDR'&&i!==8)||type==='acTL'||type==='fcTL'||type==='fdAT')return false;
  if(type==='IDAT')idat=true;
  if(type==='IEND')return idat&&len===0&&end===b.length;
  i=end;
 }
 return false;
}
function validJpeg(b){
 if(b.length<20||b[0]!==0xff||b[1]!==0xd8||b[b.length-2]!==0xff||b[b.length-1]!==0xd9)return false;
 let i=2;
 while(i+3<b.length){
  if(b[i++]!==0xff)return false;
  while(i<b.length&&b[i]===0xff)i++;
  const marker=b[i++];
  if(marker===0xd9||marker===0xda)return false; // size-bearing SOF must precede scan
  if(marker===0x01||(marker>=0xd0&&marker<=0xd7))continue;
  if(i+2>b.length)return false;
  const len=b.readUInt16BE(i);
  if(len<2||i+len>b.length)return false;
  if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker))return len>=8&&within(b.readUInt16BE(i+5),b.readUInt16BE(i+3));
  i+=len;
 }
 return false;
}
function validWebpFrame(b,type,data,len){
 if(type==='VP8 '){return len>=10&&b[data+3]===0x9d&&b[data+4]===0x01&&b[data+5]===0x2a&&within(b.readUInt16LE(data+6)&0x3fff,b.readUInt16LE(data+8)&0x3fff);}
 if(type==='VP8L'){if(len<5||b[data]!==0x2f)return false;const bits=b.readUInt32LE(data+1);return within((bits&0x3fff)+1,((bits>>>14)&0x3fff)+1);}
 return false;
}
function validWebp(b){
 if(b.length<20||!textAt(b,0,'RIFF')||!textAt(b,8,'WEBP')||b.readUInt32LE(4)+8!==b.length)return false;
 const type=b.toString('ascii',12,16),len=b.readUInt32LE(16),data=20;
 if(data+len>b.length)return false;
 if(type==='VP8 '||type==='VP8L')return data+len+(len&1)===b.length&&validWebpFrame(b,type,data,len);
 if(type==='VP8X'){
  if(len!==10||b[data]&2||!within(b.readUIntLE(data+4,3)+1,b.readUIntLE(data+7,3)+1))return false;
  let i=data+len,frame=false;
  while(i+8<=b.length){const chunk=b.toString('ascii',i,i+4),size=b.readUInt32LE(i+4),end=i+8+size+(size&1);if(end>b.length||chunk==='ANIM'||chunk==='ANMF')return false;if(chunk==='VP8 '||chunk==='VP8L'){if(frame||!validWebpFrame(b,chunk,i+8,size))return false;frame=true;}i=end;}
  return frame&&i===b.length;
 }
 return false;
}
export function validateProfilePhoto(value){
 if(typeof value!=='string'||value.length>109250)return false;
 const match=/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
 if(!match||match[2].length%4!==0)return false;
 const b=Buffer.from(match[2],'base64');
 if(!b.length||b.length>PHOTO_MAX_BYTES||b.toString('base64')!==match[2])return false;
 return match[1]==='png'?validPng(b):match[1]==='jpeg'?validJpeg(b):validWebp(b);
}
