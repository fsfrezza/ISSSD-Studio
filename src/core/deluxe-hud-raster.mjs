// Render text at the hardware's native pixel grid. Canvas uses the selected
// system family (with the Editor's normal fallback); headless builds use a
// deterministic bitmap. No antialiased pixels are sent to SNES 2bpp tiles.
import {designFontFamily} from './deluxe-design-fonts.mjs';
import {PLUS_MAIN_MENU_GLYPHS as GLYPHS} from './plus-main-menu-renderer.mjs';
export function hudTextMask(text,w,h,size,font='sans-serif',canvasFactory){
 const mask=new Uint8Array(w*h),s=String(text);
 if(!s||!w||!h)return mask;
 const limit=Math.max(1,Math.min(h,Math.round(size)));
 if(canvasFactory){
  const ctx=canvasFactory(w,h).getContext('2d',{willReadFrequently:true});
  ctx.clearRect(0,0,w,h);ctx.fillStyle='#fff';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.font='bold '+limit+'px '+designFontFamily(font);
  const m=ctx.measureText(s),ascent=m.actualBoundingBoxAscent??limit*.75,descent=m.actualBoundingBoxDescent??limit*.25;
  ctx.textBaseline='alphabetic';ctx.fillText(s,w/2,(h+ascent-descent)/2,w);
  const pixels=ctx.getImageData(0,0,w,h).data;
  for(let i=0;i<mask.length;i++)mask[i]=pixels[i*4+3]>=128?1:0;
  if(mask.some(Boolean))return mask;
 }
 const normalized=s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
 const advance=Math.max(1,Math.min(Math.floor(w/normalized.length),Math.round(limit*6/7))),gw=Math.max(1,advance-1),left=Math.floor((w-normalized.length*advance+1)/2),top=Math.floor((h-limit)/2);
 for(const [i,c] of [...normalized].entries()){
  const rows=GLYPHS[c]??(c==='.'?[0,0,0,0,0,0,16]:GLYPHS['-']);
  for(let y=0;y<limit;y++)for(let x=0;x<gw;x++){
   const xx=left+i*advance+x;
   if(xx>=0&&xx<w&&(rows[Math.floor(y*7/limit)]&(64>>Math.floor(x*5/gw))))mask[(top+y)*w+xx]=1;
  }
 }
 return mask;
}
// Ordered coverage is deterministic, independent for the data and panel.
// Hardware BG3 has transparent index zero, not arbitrary per-element alpha.
const BAYER=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
export const hudCoverage=(x,y,opacity)=>BAYER[(y&3)*4+(x&3)]<Math.round(Math.max(0,Math.min(100,opacity))*16/100);
export function hudTextPixels(mask,w,h,{bg=0,data=100,shadow=true,inside=()=>true,divider=()=>false,offsetX=0,offsetY=0}={}){
 const p=new Uint8Array(w*h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=y*w+x,xx=x+offsetX,yy=y+offsetY,visible=hudCoverage(xx,yy,data);
  const shade=shadow&&(x>0&&mask[i-1]||y>0&&mask[i-w]);
  p[i]=visible&&mask[i]?1:visible&&shade?2:visible&&divider(x,y)?1:inside(x,y)&&hudCoverage(xx,yy,bg)?3:0;
 }
 return p;
}
export function hudTiles(pixels,w,h){
 if(w%8||h%8||pixels.length!==w*h)throw Error('Placar: dimensões de tiles inválidas.');
 const out=new Uint8Array(w*h/4);
 for(let ty=0;ty<h/8;ty++)for(let tx=0;tx<w/8;tx++)for(let y=0;y<8;y++)for(let x=0;x<8;x++){
  const v=pixels[(ty*8+y)*w+tx*8+x],to=(ty*w/8+tx)*16+y*2;
  out[to]|=(v&1)<<(7-x);out[to+1]|=(v>>1)<<(7-x);
 }
 return out;
}
// Approximate a fourth RGB color using only the three visible BG3 colors.
// Minimize RGB error over two-color ordered mixes. The 4x4 pattern stays
// aligned across tiles, so independent header and border controls are stable.
export function hudPaletteMix(target,colors){
 const rgb=h=>{const n=parseInt(h.slice(1),16);return [n>>16&255,n>>8&255,n&255];};
 const wanted=rgb(target),palette=colors.map(rgb);let best={error:Infinity,a:1,b:1,weight:0};
 for(let a=0;a<palette.length;a++)for(let b=a;b<palette.length;b++)for(let k=0;k<=16;k++){
  const error=wanted.reduce((sum,c,i)=>sum+(c-(palette[a][i]*(16-k)+palette[b][i]*k)/16)**2,0);
  if(error<best.error)best={error,a:a+1,b:b+1,weight:k};
 }
 return (x,y)=>BAYER[(y&3)*4+(x&3)]<best.weight?best.b:best.a;
}
