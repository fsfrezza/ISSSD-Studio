// Native BG3 table treatment. The optional custom header reads the authoritative
// scores without changing match counters, flag sprites or goal-history routines.
import {PLUS_MAIN_MENU_GLYPHS as GLYPHS} from './plus-main-menu-renderer.mjs';
import {renderMatchStatistics,MATCH_STATISTICS_CORNER_SLOT} from './plus-match-statistics.mjs';
import {MATCH_STATISTICS_FIELDS} from './match-statistics-fields.mjs';
import {konamiLzDecompress} from './konami-lz.mjs';
import {effectiveDesign} from './deluxe-screen-designs.mjs';
import {screenAdjustmentEnabled} from './deluxe-screen-adjustments.mjs';
import {hudPaletteMix,hudTextMask} from './deluxe-hud-raster.mjs';
const word=n=>[n&255,n>>8&255];
const long=n=>[...word(n),n>>16&255];
const BASE=0xee, MAP=0x5800, CHR=0x5000;
// Rows 5..18 are the game's seven live statistics. Reserve three cells for
// each numeric column and the entire native translated label (up to 11 cells).
export function statisticsTableAssets(){
 const tiles=[];
 const tile=(fn)=>{const rows=[];for(let y=0;y<8;y++){let b=0;for(let x=0;x<8;x++)if(fn(x,y))b|=128>>x;rows.push(0,b);}tiles.push(...rows);return BASE+tiles.length/16-1;};
 const horizontal=tile((x,y)=>y===7),vertical=tile((x,y)=>x===0);
 const corner=tile((x,y)=>x===0||y===7);
 const right=vertical|0x4000,rightBottom=corner|0x4000;
 // Nine 8px cells, native-resolution 5x7 letters with 1px tracking.
 // Combined with the three border tiles this uses exactly the 12 safe
 // unused BG3 characters at $EE..$F9.
 const title='ESTATISTICAS',titleTiles=[];
 for(let i=0;i<9;i++)titleTiles.push(tile((x,y)=>{
  const px=i*8+x,ch=title[Math.floor(px/6)],k=px%6;
  return y===7||(k<5&&!!(GLYPHS[ch][y]&(64>>k)));
 }));
 const map=new Uint16Array(16*32);
 const put=(x,y,t)=>map[(y-4)*32+x]=0x2000|t;
 for(let y=4;y<=19;y++){
  const edge=y===4||y===19;
  put(3,y,edge?corner:vertical);put(28,y,edge?rightBottom:right);
  for(const x of [8,23])put(x,y,edge?corner:vertical);
  if(edge){for(let x=4;x<28;x++)if(x!==8&&x!==23)put(x,y,horizontal);}
 }
 titleTiles.forEach((t,i)=>put(11+i,4,t));
 return {tiles:Uint8Array.from(tiles),map:Uint8Array.from([...map].flatMap(word))};
}
// 2bpp palette 3: panel, text, border. Hardware RGB555 is quantized to
// the nearest 5-bit component. The native state change reloads CGRAM.
export function statisticsThemePalette(p,shadow=false){
 const color=hex=>{const n=parseInt(hex.slice(1),16),q=x=>Math.round(x*31/255);return q(n>>16&255)|(q(n>>8&255)<<5)|(q(n&255)<<10);};
 return [p.panel,p.text,shadow?p.shadow:p.border].map(color);
}
export function statisticsThemeSupported(rendered){return !!rendered&&rendered.lowCount<=30;}
// Independent 8x16 table glyphs; all high slots are native statistic
// label/digit slots, leaving the two team-name ranges and low history font intact.
export function compileStatisticsGlyphs(values,size=140,{font='sans-serif',canvasFactory,palette,shadow=true,header=false}={}){
 const colors=palette?[palette.panel,palette.text,palette.shadow]:null,border=colors?hudPaletteMix(palette.border,colors):()=>3,headerColor=colors?hudPaletteMix(palette.header,colors):()=>1;
 const chars=new Map(),available=[...Array.from({length:90},(_,i)=>0x190+i),...Array.from({length:12},(_,i)=>0x1ee+i)];
 const atlas=new Uint8Array(0x6a*16);
 const normalize=text=>String(text).normalize('NFC').toUpperCase().trim();
 const glyphRows=ch=>{
  if(ch==='.')return [0,0,0,0,0,0,16];
  const [letter,mark]=ch.normalize('NFD');
  const native=GLYPHS[letter];if(!native)return null;
  const rows=native.slice(0,7);
  if(!mark)return rows;
  const accents={'\u0301':[8,16],'\u0300':[32,16],'\u0302':[16,40],'\u0303':[40,80],'\u0308':[40,0]};
  if(mark==='\u0327')return [...rows,16,32];
  return accents[mark]?[...accents[mark],0,...rows]:null;
 };
 const fields=MATCH_STATISTICS_FIELDS.slice(0,7).map(([id,en])=>normalize(values?.[id]??en));
 if(fields.some(t=>t.length>14||[...t].some(c=>c!==' '&&!glyphRows(c))))return null;
 const glyphHeight=Math.min(12,Math.max(7,Math.round(size/10))),glyphWidth=Math.min(6,Math.max(4,Math.round(size/24)));
 function glyph(ch,heading=false){
  const key=(heading?'header:':'')+ch;if(chars.has(key))return chars.get(key);
  if(available.length<2)return null;
  const pair=[available.shift(),available.shift()];
  const top=Math.floor((15-glyphHeight)/2),left=Math.floor((8-glyphWidth)/2),rows=glyphRows(ch);
  const mask=canvasFactory?hudTextMask(ch,glyphWidth,glyphHeight,glyphHeight,font,canvasFactory):null;
  for(let half=0;half<2;half++){
   const at=(pair[half]-0x190)*16;
   for(let y=0;y<8;y++)for(let x=0;x<8;x++){
    const yy=y+half*8;
    const inkAt=(xx,zz)=>zz>=top&&zz<top+glyphHeight&&xx>=left&&xx<left+glyphWidth&&(mask?!!mask[(zz-top)*glyphWidth+xx-left]:!!(rows[Math.floor((zz-top)*rows.length/glyphHeight)]&(64>>Math.floor((xx-left)*5/glyphWidth))));
    const ink=inkAt(x,yy),shade=colors&&shadow&&(inkAt(x-1,yy)||inkAt(x,yy-1));
    const v=yy===15?border(x,yy):ink?2:shade?3:heading?headerColor(x,yy):1;
    atlas[at+y*2]|=(v&1)<<(7-x);atlas[at+y*2+1]|=(v>>1)<<(7-x);
   }
  }
  chars.set(key,pair);return pair;
 }
 const labels=fields.map(t=>[...t].map(c=>c===' '?null:glyph(c)));
 const digits=Array.from({length:10},(_,i)=>glyph(String(i)));
 if(digits.some(x=>!x)||labels.some((row,i)=>row.some((x,j)=>!x&&fields[i][j]!==' ')))return null;
 const dash=glyph('-');if(!dash)return null;
 let head=null;
 if(header&&colors){
  const hd=Array.from({length:10},(_,i)=>glyph(String(i),true)),hDash=glyph('-',true);
  function cell(fn){if(!available.length)return null;const t=available.shift(),at=(t-0x190)*16;
   for(let y=0;y<8;y++)for(let x=0;x<8;x++){const v=fn(x,y);atlas[at+y*2]|=(v&1)<<(7-x);atlas[at+y*2+1]|=(v>>1)<<(7-x);}return t;
  }
  const fill=cell(headerColor),edge=cell((x,y)=>x===0?border(x,y):headerColor(x,y)),line=cell((x,y)=>y===7?border(x,y):headerColor(x,y));
  if(hd.some(t=>!t)||!hDash||!fill||!edge||!line)return null;
  head={digits:hd,dash:hDash,fill,edge,line};
 }
 return {atlas,labels,digits,dash,glyphHeight,glyphWidth,head};
}
export function statisticsCustomHeader(out,changes,base,options){
 if(!base||!changes.structure||!screenAdjustmentEnabled(changes,'statisticsLayout')||effectiveDesign(changes,'match-statistics').layout!=='tabela'||out[0x5a35c]!==0x60||out[0x5a35d]!==0xfb)return false;
 const d=effectiveDesign(changes,'match-statistics');
 return statisticsThemeSupported(renderMatchStatistics(changes.matchStatistics,base))&&!!compileStatisticsGlyphs(changes.matchStatistics,d.size,{...options,font:d.font,palette:d.palette,shadow:d.shadow,header:true});
}
export function themedStatisticsAssets(rendered,base,values,size,header=false,options){
 const custom=compileStatisticsGlyphs(values,size,{...options,header});
 const colors=custom&&options?.palette?[options.palette.panel,options.palette.text,options.palette.shadow]:null,border=colors?hudPaletteMix(options.palette.border,colors):()=>3;
 const tiles=[];
 const tile=fn=>{for(let y=0;y<8;y++){let lo=0,hi=0;for(let x=0;x<8;x++){const v=fn(x,y);lo|=(v&1)<<(7-x);hi|=(v>>1)<<(7-x);}tiles.push(lo,hi);}return BASE+tiles.length/16-1;};
 const fill=tile(()=>1),horizontal=tile((x,y)=>y===7?border(x,y):1),vertical=tile((x,y)=>x===0?border(x,y):1),corner=horizontal;
 const title='ESTATISTICAS',titleTiles=[];
 for(let i=0;i<9;i++)titleTiles.push(tile((x,y)=>{
  const pos=i*8+x,k=pos%6,ch=title[Math.floor(pos/6)];
  return y===7?border(x,y):ch&&k<5&&(GLYPHS[ch][y]&(64>>k))?2:1;
 }));
 const top=header?1:4,map=new Uint16Array((20-top)*32),put=(x,y,t)=>map[(y-top)*32+x]=0x2c00|t;
 if(header)for(let y=1;y<4;y++){const h=custom?.head;for(let x=3;x<=28;x++)put(x,y,h?.fill??fill);put(3,y,h?.edge??vertical);put(28,y,(h?.edge??vertical)|0x4000);}
 for(let y=4;y<=19;y++){
  const edge=y===4||y===19||!!custom&&y%2===0;
  for(let x=3;x<=28;x++)put(x,y,edge?horizontal:fill);
  for(const x of [3,8,23])put(x,y,edge?corner:vertical);
  put(28,y,(edge?corner:vertical)|0x4000);
 }
 titleTiles.forEach((t,i)=>put(11+i,4,t));
 if(custom){
  if(header&&custom.dash){const dash=custom.head?.dash??custom.dash;put(15,2,dash[0]);put(15,3,dash[1]);}
  custom.labels.forEach((label,i)=>{
   const x=9+Math.floor((14-label.length)/2);
   label.forEach((glyph,j)=>{if(glyph){put(x+j,5+2*i,glyph[0]);put(x+j,6+2*i,glyph[1]);}});
  });
  const {atlas}=custom;
  return {tiles:Uint8Array.from(tiles),map:Uint8Array.from([...map].flatMap(word)),fill,horizontal,custom,top,
   glyphs:[[0x5c80,atlas.slice(0,(0x1ea-0x190)*16)],[0x5f70,atlas.slice((0x1ee-0x190)*16)]]};
 }
 // Long translations keep the original table geometry and native glyphs.
 const high=rendered.highFont.slice(),digits=konamiLzDecompress(base,0xD80D9).data;
 if(digits.length!==304)throw Error('Estatísticas: fonte numérica incompatível.');
 high.set(digits,(0x1a0-0x190)*16);
 const recolor=bytes=>{const out=bytes.slice();for(let i=0;i<out.length;i+=2){const ink=out[i]&~out[i+1];out[i]=~ink&255;out[i+1]=ink;}return out;};
 const low=rendered.lowFont.slice(),history=new Set(['ownGoal','firstHalf','secondHalf'].flatMap(k=>rendered.labels[k]));
 if(rendered.labels.offsides.some(t=>history.has(t)))return null;
 for(const t of new Set(rendered.labels.offsides))low.set(recolor(low.slice((t-0xd0)*16,(t-0xd0+1)*16)),(t-0xd0)*16);
 return {tiles:Uint8Array.from(tiles),map:Uint8Array.from([...map].flatMap(word)),fill,horizontal,top,
  glyphs:[[0x5c80,recolor(high.slice(0,(0x1ea-0x190)*16))],[0x5f70,recolor(high.slice((0x1ee-0x190)*16))],[0x5680,low]]};
}
export function applyDeluxeStatisticsTable(out,changes,base,options){
 if(effectiveDesign(changes,'match-statistics').layout!=='tabela')return false;
 // Use only unused cells of the localized statistics font, never the
 // second BG3 tilemap. Other projects remain on the native statistics layout.
 if(base&&(out[0x5a35c]!==0x60||out[0x5a35d]!==0xfb||renderMatchStatistics(changes.matchStatistics,base).lowCount>30))return false;
 const hook=0x5a381,expected=[0x22,0x65,0x96,0xa4];
 if(expected.some((v,i)=>out[hook+i]!==v))throw Error('Estatísticas: inicialização da tabela incompatível.');
 const rendered=base?renderMatchStatistics(changes.matchStatistics,base):null;
 const header=statisticsCustomHeader(out,changes,base,options);
 const colored=statisticsThemeSupported(rendered)?themedStatisticsAssets(rendered,base,changes.matchStatistics,effectiveDesign(changes,'match-statistics').size,header,{...options,font:effectiveDesign(changes,'match-statistics').font,palette:effectiveDesign(changes,'match-statistics').palette,shadow:effectiveDesign(changes,'match-statistics').shadow}):null;
 const themed=!!colored,assets=colored??statisticsTableAssets();
 const reserve=(at,bytes)=>{if(out.subarray(at,at+bytes.length).length!==bytes.length||out.subarray(at,at+bytes.length).some(x=>x!==255))throw Error('Estatísticas: reserva da tabela ocupada.');out.set(bytes,at);};
 // Find a guarded single-bank reserve for static assets, before the grade allocator.
 const blocks=[...(assets.glyphs??[]),[CHR+BASE*8,assets.tiles],[MAP+(assets.top??4)*32,assets.map]];
 const headerDigits=assets.custom?.head?.digits?Uint8Array.from(assets.custom.head.digits.flatMap(pair=>pair.flatMap(t=>word(0x2c00|t)))):null;
 const blockBytes=blocks.reduce((n,[,bytes])=>n+bytes.length,0),payload=blockBytes+(headerDigits?.length??0),length=payload+0x400;
 let at=options?.romSpace?.take('Estatísticas',length,16)??-1;
 if(at<0)for(let n=0x180000;n+length<0x200000;n+=0x10){
  if((n&0x7fff)+length>0x8000)continue;
  if(out.subarray(n,n+length).every(v=>v===255)){at=n;break;}
 }
 if(at<0)throw Error('Estatísticas: espaço insuficiente para a tabela.');
 const addr=0x800000+((at>>>15)<<16)+0x8000+(at&0x7fff);
 let cursor=0;for(const [,bytes] of blocks){reserve(at+cursor,bytes);cursor+=bytes.length;}
 if(headerDigits)reserve(at+cursor,headerDigits);
 const dma=(source,count,target)=>[0xa9,...word(source),0xa2,...word(count),0xa0,...word(target),0x22,0x37,0x8e,0x80];
 const palette=themed?statisticsThemePalette(effectiveDesign(changes,'match-statistics').palette,!!assets.custom):[];
 const setColors=palette.flatMap((n,i)=>[0xa9,...word(n),0x8f,...long(0x7e2c1a+i*2),0x8f,...long(0x7e2e1a+i*2)]);
 if(themed)setColors.push(0xa5,0x40,0x09,0,0x80,0x85,0x40);
 cursor=0;const uploads=blocks.flatMap(([target,bytes])=>{const code=dma(addr+cursor,bytes.length,target);cursor+=bytes.length;return code;});
 const headerScore=[];
 if(header){
  // Read authoritative binary scores; select the side by the native field flag.
  // Native queue calls may reuse DP scratch, so calculate each digit afresh.
  for(let y=0;y<2;y++)for(let side=0;side<2;side++){
   headerScore.push(0xa0,...word(MAP+(2+y)*32+(side?16:12)),0x22,...long(0x808de8));
   for(let x=0;x<2;x++){
    headerScore.push(0xaf,...long(0x7e0da4),0x30,6,0xaf,...long(side?0x7e0ea2:0x7e0da2),0x80,4,0xaf,...long(side?0x7e0da2:0x7e0ea2),
     0x29,255,0,0xc9,100,0,0x90,3,0xa9,99,0,0xa2,0,0,0xc9,10,0,0x90,7,0x38,0xe9,10,0,0xe8,0x80,0xf4);
    if(!x)headerScore.push(0x8a,0xf0,9);
    headerScore.push(0x0a,0x0a,0xaa,0xbf,...long((headerDigits?addr+blockBytes:0x81f285)+y*2));
    if(!x)headerScore.push(0x80,3,0xa9,...word(0x2c00|(y?(assets.custom?.head?.line??assets.horizontal):(assets.custom?.head?.fill??assets.fill))));
    headerScore.push(0x22,...long(0x808e17));
   }
   headerScore.push(0x22,...long(0x808e22));
  }
 }
 const code=[...expected,0x08,0xc2,0x30,0x48,0xda,0x5a,0xa5,0,0x48,0xa9,addr>>16,0,0x85,0,
  ...setColors,...uploads,...(header?[0x08,0xd8,...headerScore,0x28]:[]),
  0x68,0x85,0,0x7a,0xfa,0x68,0x28,0x6b];
 if(themed){
  if(header){
   if([0x22,0x58,0x8e,0xa4].some((v,i)=>out[0x5a37d+i]!==v))throw Error('Estatísticas: placar do cabeçalho incompatível.');
   out.fill(0xea,0x5a37d,0x5a381);
  }
  if(assets.custom){
   // The map already contains every text row. Keep the native stat-counter
   // draw and row index; skip only the translated label decoder.
   if(out[0x5a3c6]!==0x22)throw Error('Estatísticas: rotina de rótulo incompatível.');
   out.fill(0xea,0x5a3c6,0x5a3ca);
   for(let i=0;i<11;i++){
    const pair=i<10?assets.custom.digits[i]:[assets.fill,assets.horizontal];
    out.set(pair.flatMap(t=>word(0x2c00|t)),0xf285+i*4);
   }
  }else{
   for(const [id,,,pc] of MATCH_STATISTICS_FIELDS.slice(0,7)){
    const at=id==='cornerKicks'?MATCH_STATISTICS_CORNER_SLOT:pc;
    if(out[at+2]!==253||![0x20,0x21].includes(out[at+3]))throw Error('Estatísticas: atributo de rótulo incompatível.');
    out[at+3]|=0x0c;
   }
   for(let i=0;i<22;i++){
    const pc=0xf285+i*2,old=out[pc]|out[pc+1]<<8;
    const value=old?(old&~0x1c00)|0x0c00:0x2c00|assets.fill;
    out.set(word(value),pc);
   }
  }
 }
 reserve(at+payload,code);out.set([0x22,...long(addr+payload)],hook);return true;
}
