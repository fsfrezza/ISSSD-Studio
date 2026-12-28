// Preview the actual 2bpp composition rather than a browser alpha overlay.
// Only native-supported combinations use this path; other layouts remain drafts.
import {compileHudSkin,compileHudClockStrip,HUD_SKIN,skinScoreCells} from './deluxe-hud-skin.mjs';
import {sevenSegmentAtlas,shadeHudClockAtlas} from './deluxe-vertical-scoreboard.mjs';
import {themedStatisticsAssets} from './deluxe-statistics-table.mjs';
import {hudTextMask,hudTiles,hudPaletteMix} from './deluxe-hud-raster.mjs';
const factory=ctx=>ctx.canvas?.ownerDocument?(w,h)=>{const c=ctx.canvas.ownerDocument.createElement('canvas');c.width=w;c.height=h;return c;}:undefined;
const quant=h=>'#'+h.slice(1).match(/../g).map(v=>Math.round(Math.round(parseInt(v,16)*31/255)*255/31).toString(16).padStart(2,'0')).join('');
function drawTile(ctx,bytes,at,x,y,colors,flip=0){
 for(let j=0;j<8;j++)for(let i=0;i<8;i++){
  const yy=flip&0x8000?7-j:j,xx=flip&0x4000?7-i:i,bit=128>>xx;
  const index=(bytes[at+yy*2]&bit?1:0)|(bytes[at+yy*2+1]&bit?2:0);
  if(index){ctx.fillStyle=colors[index];ctx.fillRect(x+i,y+j,1,1);}
 }
}
const numeral=[0xc0,0xc1,0xc3,0xc5,0xc6,0xc8,0xca,0xcc,0xce,0xc0cb,0x80c0,0xc2,0xc4,0x80c5,0xc7,0xc9,0xcb,0xcd,0x80ce,0xc0ca];
const text=(m,id)=>m.layers.find(q=>q.id===id)?.text??'';
const scoreDigits=s=>String(s).padStart(2,' ').slice(-2);
export function drawNativeVerticalPreview(ctx,m,d,drawFlag){
 const changes={structure:{teams:m.tags.map((abbreviation,i)=>({name:i?m.away:m.home,abbreviation}))},screenDesigns:{scoreboard:{...d,inherit:false,colors:d.palette}}};
 const options={canvasFactory:factory(ctx)},skin=compileHudSkin(changes,options),strip=compileHudClockStrip(changes,options);
 const colors=[null,...[d.palette.text,d.palette.shadow,d.palette.header].map(quant)];
 const digits=[scoreDigits(text(m,'score1')),scoreDigits(text(m,'score2'))];
 for(let y=0;y<4;y++)for(let x=3;x<10;x++){
  const side=y>>1,half=y&1;let cell=skinScoreCells(y,skin)[x]&0xc3ff;
  if(x===7||x===8){const n=digits[side][x-7];cell=n===' '?(y===1?HUD_SKIN.divider:HUD_SKIN.fill):HUD_SKIN.digits+side*20+Number(n)*2+half;}
  if(x>=3&&x<=6)drawTile(ctx,skin.names,side*skin.nameStride+(skin.nameStride===256?side*128:0)+(half*4+x-3)*16,x*8,y*8,colors);
  else drawTile(ctx,skin.atlas,((cell&0x3ff)-HUD_SKIN.digits)*16,x*8,y*8,colors,cell);
 }
 drawFlag(0,12,8,24,16);drawFlag(1,12,24,24,16);
 const base=new Uint8Array(0xe5c8);numeral.forEach((v,i)=>{base[0xe5a0+i*2]=v&255;base[0xe5a1+i*2]=v>>8;});
 const atlas=sevenSegmentAtlas(base,d.shadow!==false,d.size*skin.o.clockFontScale/100),colon=shadeHudClockAtlas(atlas,skin);
 for(let i=0;i<7;i++)drawTile(ctx,strip.phase[m.selected>=2?1:0],i*16,200+i*8,0,colors);
 const clock=text(m,'clock').padStart(5,'0');
 for(let y=0;y<2;y++){
  drawTile(ctx,strip.periods[m.selected%2],y*16,200,8+y*8,colors);
  drawTile(ctx,strip.edge,y*16,248,8+y*8,colors);
  for(let i=0;i<5;i++){if(i===2)drawTile(ctx,colon,0,208+i*8,8+y*8,colors);else{const cell=numeral[Number(clock[i])+y*10];drawTile(ctx,atlas,((cell&0x3ff)-0xc0)*16,208+i*8,8+y*8,colors,cell);}}
 }
}
export function drawNativeStatisticsPreview(ctx,m,d){
 const options={font:d.font,palette:d.palette,shadow:d.shadow,canvasFactory:factory(ctx)};
 // If a label cannot fit the hardware atlas, preserve the draft preview.
 const values=m.labels;
 if(Object.values(values).some(v=>typeof v!=='string'))return false;
 let a;try{a=themedStatisticsAssets(null,null,values,d.size,true,options);}catch{return false;}
 if(!a?.custom?.head)return false;
 const p=d.palette,colors=[null,...[p.panel,p.text,p.shadow].map(quant)],g=a.custom;
 ctx.drawImage(m.statsOriginalImage,0,0,256,224);
 for(let y=a.top;y<20;y++)for(let x=3;x<=28;x++){
  const i=((y-a.top)*32+x)*2,cell=a.map[i]|a.map[i+1]<<8,id=cell&0x3ff;
  if(id>=0x190)drawTile(ctx,g.atlas,(id-0x190)*16,x*8,y*8,colors,cell);
  else drawTile(ctx,a.tiles,(id-0xee)*16,x*8,y*8,colors,cell);
 }
 const head=hudPaletteMix(p.header,[p.panel,p.text,p.shadow]);
 for(let side=0;side<2;side++){
  const w=24,h=16,mask=hudTextMask(m.tags[side],w,h,Math.min(14,Math.round(d.size/10)),d.font,options.canvasFactory),pixels=new Uint8Array(w*h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;pixels[i]=mask[i]?2:d.shadow&&(x>0&&mask[i-1]||y>0&&mask[i-w])?3:head(x,y);}
  const tiles=hudTiles(pixels,w,h);
  for(let y=0;y<2;y++)for(let x=0;x<3;x++)drawTile(ctx,tiles,(y*3+x)*16,8*((side?24:5)+x),16+y*8,colors);
  const n=scoreDigits(text(m,side?'score2':'score1'));
  for(let y=0;y<2;y++)for(let x=0;x<2;x++)if(n[x]!==' ')drawTile(ctx,g.atlas,(g.head.digits[Number(n[x])][y]-0x190)*16,8*((side?16:12)+x),16+y*8,colors);
  for(let r=0;r<7;r++){
   const digit=scoreDigits(text(m,(side?'right':'left')+r));
   for(let y=0;y<2;y++)for(let x=0;x<2;x++)if(digit[x]!==' ')drawTile(ctx,g.atlas,(g.digits[Number(digit[x])][y]-0x190)*16,8*((side?25:5)+x),8*(5+r*2+y),colors);
  }
 }
 return true;
}
