// Shared player identification for the live preview and SNES tile/palette update.
// Index 0 inherits the configured theme; index 8 represents a CPU opponent.
export const GRADE_PARTICIPANTS=Object.freeze(['1P','2P','3P','4P','5P','6P','7P','8P','CPU']);
export const GRADE_BADGE=Object.freeze({x:40,y:192,tile:382});
const colors=['','#192b50','#49232b','#382449','#41401d','#123c48','#493323','#353b4b','#333333'];
export const gradeParticipantColor=(base,index)=>colors[index]||base;
const glyphs={
 '1':[4,12,4,4,4,4,14],'2':[14,17,1,2,4,8,31],'3':[30,1,1,14,1,1,30],
 '4':[2,6,10,18,31,2,2],'5':[31,16,16,30,1,1,30],'6':[14,16,16,30,17,17,14],
 '7':[31,1,2,4,8,8,8],'8':[14,17,17,14,17,17,14],'P':[30,17,17,30,16,16,16],
};
export function gradeBadgePixels(index){
 const pixels=new Uint8Array(16*8),label=GRADE_PARTICIPANTS[index]??'1P';
 if(label==='CPU'){
  const small=[[7,4,4,4,7],[6,5,6,4,4],[5,5,5,5,7]];
  small.forEach((g,j)=>g.forEach((row,y)=>{for(let x=0;x<3;x++)if(row&(4>>x))pixels[(y+1)*16+2+j*4+x]=1;}));
 }else [...label].forEach((ch,j)=>glyphs[ch].forEach((row,y)=>{for(let x=0;x<5;x++)if(row&(16>>x))pixels[y*16+2+j*6+x]=1;}));
 return pixels;
}
export function gradeBadgeTiles(index,bg,fg){
 const pixels=gradeBadgePixels(index),bytes=new Uint8Array(64);
 for(let t=0;t<2;t++)for(let y=0;y<8;y++)for(let x=0;x<8;x++){
  const v=pixels[y*16+t*8+x]?fg:bg;
  for(let p=0;p<4;p++)bytes[t*32+(p>>1)*16+y*2+(p&1)]|=((v>>p)&1)<<(7-x);
 }
 return bytes;
}
