import {hudOptions} from './deluxe-hud-options.mjs';
import {effectiveDesign} from './deluxe-screen-designs.mjs';
import {deluxeTeamAbbreviation} from './deluxe-team-abbreviation.mjs';
import {hudTextMask,hudTextPixels,hudTiles} from './deluxe-hud-raster.mjs';
// Native HUD occupies only the top rows of the visible BG3 map. Use the
// statistics glyph reserve while playing; native statistics reload it at
// halftime. Keep the standard HUD names at 1EA..1FD intact.
export const HUD_SKIN={digits:0x190,fill:0x1b8,corner:0x1b9,divider:0x1ba,name1:0x1bc,name2:0x1c4};
const attr=0x2c00;
export function hudSkinEnabled(changes){
 const d=changes.screenDesigns?.scoreboard,o=hudOptions(d?.hud);
 return d?.layout==='vertical'&&o.clockStyle==='digital'&&['flag','auto'].includes(o.identity)&&!!changes.structure?.teams?.length;
}
export function compileHudSkin(changes,{canvasFactory}={}){
 const d=effectiveDesign(changes,'scoreboard'),o=hudOptions(d.hud),{digits,fill,corner,divider,name1,name2}=HUD_SKIN;
 const bg=o.teamShape==='none'?0:o.backgroundOpacity,font=d.font;
 const shift=(mask,w,h,dy)=>{if(!dy)return mask;const out=new Uint8Array(mask.length);for(let y=0;y<h;y++)if(y+dy>=0&&y+dy<h)out.set(mask.subarray(y*w,(y+1)*w),(y+dy)*w);return out;};
 const gapShift=Math.round((o.gap-8)/2),nameStride=gapShift?256:128;
 const px=(text,w,h,size,extra={})=>hudTextPixels(shift(hudTextMask(text,w,h,size,font,canvasFactory),w,h,extra.dy??0),w,h,{bg,data:o.dataOpacity,shadow:d.shadow,...extra});
 const atlas=new Uint8Array((name1-digits)*16);
 const set=(id,p,w,h)=>atlas.set(hudTiles(p,w,h),(id-digits)*16);
 const mark=(x,y)=>y===15&&(o.divider==='line'||o.divider==='dash'&&x>=2&&x<=5||o.divider==='colon'&&(x===2||x===5));
 for(let side=0;side<2;side++)for(let n=0;n<10;n++){
  const h=Math.max(5,Math.min(14,Math.round(10*d.size/100*o.scoreFontScale/100)));
  set(digits+side*20+n*2,px(String(n),8,16,h,{divider:side===0?mark:()=>false,dy:side?gapShift:-gapShift}),8,16);
 }
 set(fill,px('',8,8,8),8,8);
 const r=o.teamShape==='oval'?8:o.teamShape==='rounded'?4:0;
 set(corner,px('',8,8,8,{inside:(x,y)=>!r||x>=r||y>=r||(x-r+.5)**2+(y-r+.5)**2<=r*r}),8,8);
 set(divider,px('',8,8,8,{divider:(x,y)=>mark(x,y+8)}),8,8);
 const teamFont=o.teamStyle==='mono'?'monospace':font,teamHeight=Math.max(5,Math.min(14,Math.round(9*d.size/100*o.teamFontScale/100)));
 const names=new Uint8Array(nameStride*changes.structure.teams.length);
 changes.structure.teams.forEach((t,i)=>{
  const text=deluxeTeamAbbreviation(t);
  const width=o.teamStyle==='condensed'?24:32,base=hudTextMask(text,width,16,teamHeight,teamFont,canvasFactory),mask=new Uint8Array(32*16);
  for(let y=0;y<16;y++)mask.set(base.subarray(y*width,(y+1)*width),y*32+(32-width)/2);
  for(let side=0;side<nameStride/128;side++)names.set(hudTiles(hudTextPixels(shift(mask,32,16,side?gapShift:-gapShift),32,16,{bg,data:o.dataOpacity,shadow:d.shadow}),32,16),i*nameStride+side*128);
 });
 return {atlas,names,nameStride,o,d,fill:attr|fill,divider:attr|divider,corner:attr|corner,name1,name2};
}
export function skinScoreCells(row,skin){
 const v=Array(14).fill(0x2000),{fill,corner,divider,name1,name2}=skin;
 // Native OBJ flags have lower priority than BG3. Leave their cells clear.
 for(let i=3;i<10;i++)v[i]=fill;
 if(row===0)v[9]=corner|0x4000;
 if(row===3)v[9]=corner|0xc000;
 const start=(row<2?name1:name2)+(row%2)*4;
 for(let i=0;i<4;i++)v[3+i]=attr|start+i;
 if(row===1)v[9]=divider;
 return v;
}

// Clock phase and period strip use independent text geometry. The clock
// remains at the original upper-right anchor and uses two-digit minutes.
export const HUD_CLOCK_SKIN={marker:0x1cc,edge:0x1ce};
export function compileHudClockStrip(changes,{canvasFactory}={}){
 const d=effectiveDesign(changes,'scoreboard'),o=hudOptions(d.hud),bg=o.clockShape==='none'?0:o.backgroundOpacity,r=o.clockShape==='oval'?8:o.clockShape==='rounded'?4:0;
 const inside=(x,y)=>{const xx=Math.min(x,55-x),yy=Math.min(y,23-y);return !r||xx>=r||yy>=r||(xx-r+.5)**2+(yy-r+.5)**2<=r*r;};
 const pixels=(text,w,h,size,offsetX,offsetY)=>{const pad=w===56?2:w===8&&text?1:0,innerW=w-pad*2,innerH=w===56?h-2:h,mask=hudTextMask(text,innerW,innerH,size,d.font,canvasFactory),padded=new Uint8Array(w*h);for(let y=0;y<innerH;y++)padded.set(mask.subarray(y*innerW,(y+1)*innerW),(y+(h-innerH)/2)*w+pad);return hudTiles(hudTextPixels(padded,w,h,{bg,data:o.dataOpacity,shadow:d.shadow,inside:(x,y)=>inside(x+offsetX,y+offsetY),offsetX,offsetY}),w,h);};
 const phase=[o.normalTimeLabel,o.overtimeLabel].map(t=>pixels(o.phaseVisibility==='show'?t:'',56,8,6,0,0));
 const periods=['1T','2T'].map(t=>pixels(t,8,16,Math.max(5,Math.min(15,Math.round(8*d.size/100*o.periodFontScale/100))),0,8));
 const edge=pixels('',8,16,8,48,8);
 return {data:Uint8Array.from([...phase.flatMap(x=>[...x]),...periods.flatMap(x=>[...x]),...edge]),phase,periods,edge};
}
export function applyHudClockStrip(out,changes,options){
 const {data}=compileHudClockStrip(changes,options),w=n=>[n&255,n>>8&255],l=n=>[...w(n),n>>16&255];
 const size=data.length+512;let at=options?.romSpace?.take('Relógio',size,16)??-1;
 if(at<0)for(let n=0x2f0000;n+size<0x380000;n+=16)if((n&0x7fff)+size<=0x8000&&out.subarray(n,n+size).length===size&&out.subarray(n,n+size).every(v=>v===255)){at=n;break;}
 if(at<0)throw Error('Placar: reserva para fase e marcador indisponível.');
 const cpu=0x800000+((at>>>15)<<16)+0x8000+(at&0x7fff),r=[0x08,0xc2,0x30,0x48,0xda,0x5a,0xa5,0,0x48,0xa5,0x18,0x48,0xa9,cpu>>16,0,0x85,0];
 const dma=(count,dest)=>r.push(0xa2,...w(count),0xa0,...w(dest),0x22,...l(0x808e37));
 const choose=(bit,a,b)=>r.push(0xaf,...l(0x7e00a8),0x29,bit,0,0xf0,5,0xa9,...w(b),0x80,3,0xa9,...w(a));
 choose(2,cpu,cpu+112);dma(112,0x5500);
 choose(1,cpu+224,cpu+256);dma(32,0x5000+HUD_CLOCK_SKIN.marker*8);
 r.push(0xa9,...w(cpu+288));dma(32,0x5000+HUD_CLOCK_SKIN.edge*8);
 const row=(x,y,cells)=>{
  r.push(0xa0,...w(0x5800+y*32+x),0x22,...l(0x808de8));
  for(const [i,v] of cells.entries())r.push(0xa9,...w(v),0x22,...l(0x808e17),0xa9,...w(v),0x8f,...l(0x7ff280+(y*32+x+i)*2));
  r.push(0x22,...l(0x808e22));
 };
 row(25,0,Array.from({length:7},(_,i)=>attr|0xa0+i));
 for(let y=1;y<=2;y++){row(25,y,[attr|HUD_CLOCK_SKIN.marker+y-1]);row(31,y,[attr|HUD_CLOCK_SKIN.edge+y-1]);}
 r.push(0x68,0x85,0x18,0x68,0x85,0,0x7a,0xfa,0x68,0x28,0x5c,...l(0x808de8));
 if(r.length>512)throw Error('Placar: rotina de fase excedeu a reserva.');
 out.set(data,at);out.set(r,at+data.length);
 if([0x22,0xe8,0x8d,0x80].some((v,i)=>out[0x1212e5+i]!==v)||out[0x1213a3]!==0xad)throw Error('Placar: rotina de fase incompatível.');
 out.set([0x22,...l(cpu+data.length)],0x1212e5);out[0x1213a3]=0x6b;
 return true;
}
