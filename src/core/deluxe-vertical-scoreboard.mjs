// Independent vertical score treatment on the game's native BG3 layer.
// No changes to the authoritative score, team ordering or goal handling.
import {hudOptions} from './deluxe-hud-options.mjs';
import {effectiveDesign} from './deluxe-screen-designs.mjs';
import {HUD_SKIN,hudSkinEnabled,compileHudSkin,skinScoreCells} from './deluxe-hud-skin.mjs';
import {hudCoverage} from './deluxe-hud-raster.mjs';
const w=n=>[n&255,n>>8&255],l=n=>[...w(n),n>>16&255];
const MAP=0x5800,BACKUP=0x7ff280,GLYPHS=0x81e5a0;
const BLANK=0x2000;
export const VERTICAL_SCORE_MAP={columns:14,rows:4,teamColumn:3,scoreColumn:7};
export function verticalScoreCells(row,palette=0x2000){
 const cells=Array(VERTICAL_SCORE_MAP.columns).fill(BLANK);
 if(row&1)for(let i=0;i<4;i++)cells[3+i]= (0x1ea|palette)+(row===3?16:0)+i;
 return cells;
}
export function compileVerticalScoreboard(backup,palette=0x2000,skin=null){
 const code=[];
 const emit=(...v)=>code.push(...v);
 if(!backup)emit(0xa5,0xe8,0xc9,4,0,0x90,1,0x6b); // skip replay/non-HUD states
 emit(0x08,0xd8);
 for(let y=0;y<4;y++){
  if(!backup)emit(0xa0,...w(MAP+y*32),0x22,...l(0x808de8));
  for(const [x,cell]of (skin?skinScoreCells(y,skin):verticalScoreCells(y,palette)).entries()){
   if(x===7||x===8){
    // Read the correct side immediately before writing each tile. No shared
    // temporary state across native queue calls (they reuse direct page).
    const side=y>>1;
    emit(0xaf,...l(0x7e0da4),0x30,6,0xaf,...l(side?0x7e0ea2:0x7e0da2),0x80,4,0xaf,...l(side?0x7e0da2:0x7e0ea2));
    emit(0x29,255,0,0xc9,100,0,0x90,3,0xa9,99,0);
    // Quotient X and remainder A, using binary subtraction (0..99).
    emit(0xa2,0,0,0xc9,10,0,0x90,7,0x38,0xe9,10,0,0xe8,0x80,0xf4);
    if(x===7)emit(0x8a,0xf0,skin?7:11);
    if(skin)emit(0x0a,0x18,0x69,...w(palette|HUD_SKIN.digits+(y>>1)*20+(y&1)));
    else emit(0x0a,0xaa,0xbf,...l(GLYPHS+(y&1)*20),0x09,...w(palette));
    if(x===7)emit(0x80,3,0xa9,...w(skin?(y===1?skin.divider:skin.fill):BLANK));
   }else emit(0xa9,...w(cell));
   if(backup)emit(0x8f,...l(BACKUP+(y*32+x)*2));
   else emit(0x22,...l(0x808e17));
  }
  if(!backup)emit(0x22,...l(0x808e22));
 }
 emit(0x28,0x6b);
 return Uint8Array.from(code);
}
export function applyDeluxeVerticalScoreboard(out,changes,options){
 const d=changes.screenDesigns?.scoreboard;
 if(d?.layout!=='vertical')return false;
 const o=hudOptions(d.hud);
 // Only supported native flags are rearranged by this adapter. Leave other
 // combinations explicitly pending rather than replacing crests with flags.
 if(!['flag','auto'].includes(o.identity))return false;
 const palette=o.clockStyle==='digital'?0x2c00:0x2000;
 const skin=hudSkinEnabled(changes)?compileHudSkin(changes,options):null;
 const live=compileVerticalScoreboard(false,palette,skin),backup=compileVerticalScoreboard(true,palette,skin),size=live.length+backup.length;
 const patch=(at,expected,data)=>{
  if(expected.some((v,i)=>out[at+i]!==v))throw Error('Placar vertical: rotina incompatível em '+at.toString(16));
  out.set(data,at);
 };
 let slot=options?.romSpace?.take('Placar',size,16)??-1;
 if(slot<0)for(let a=0x180000;a+size<0x200000;a+=16)if((a&0x7fff)+size<=0x8000&&out.subarray(a,a+size).every(v=>v===255)){slot=a;break;}
 if(slot<0)throw Error('Placar vertical: reserva indisponível.');
 const cpu=0x800000+((slot>>>15)<<16)+0x8000+(slot&0x7fff);
 out.set(live,slot);out.set(backup,slot+live.length);
 patch(0x120e8c,[0xa5,0xe8,0xc9,4],[0x5c,...l(cpu)]);
 // $8F1A is a shared RTS blank-cell helper; the backup entry is $8F1F.
 patch(0x120f1f,[0xad,0xa2,0x0d,0x22],[0x5c,...l(cpu+live.length)]);
 // Keep the flag slots (and native palettes), with independent y positions.
 patch(0xe72c,[8,0x14,8,0x5c],[0,12,16,12]);
 patch(0x12117e,[0x61,0x58],[0x23,0x58]);
 patch(0x1211a5,[0x6a,0x58],[0x63,0x58]);
 if(palette===0x2c00)for(const [at,first] of [[0x121185,0xea],[0x1211ac,0xfa]])for(let i=0;i<4;i++)patch(at+i*7,[first+i,0x21],[first+i,0x2d]);
 return true;
}

// The native 16px numeric atlas packs shared/rotated halves. A symmetric
// seven-segment shape can replace it without adding tiles near the field map.
const DIGIT_SEGMENTS=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg'];
export function sevenSegmentAtlas(base,shadow=true,scale=100){
 const atlas=new Uint8Array(15*16),owned=new Set();
 for(let n=0;n<10;n++){
  const s=DIGIT_SEGMENTS[n],px=new Uint8Array(128),factor=Math.max(.6,Math.min(1.2,scale/100));
  for(let y=0;y<16;y++)for(let x=0;x<8;x++){
   const resize=(v,dim)=>{const a=Math.floor((Math.min(v,dim-1-v)+.5-dim/2)/factor+dim/2);return v<dim/2?a:dim-1-a;};
   const xx=resize(x,8),yy=resize(y,16),h=xx>=2&&xx<=5,left=xx===1||xx===2,right=xx===5||xx===6;
   const a=h&&yy===2,b=right&&yy>=3&&yy<=6,c=right&&yy>=9&&yy<=12,d=h&&yy===13,e=left&&yy>=9&&yy<=12,f=left&&yy>=3&&yy<=6,g=h&&(yy===7||yy===8);
   if([a,b,c,d,e,f,g].some((on,i)=>on&&s.includes('abcdefg'[i])))px[y*8+x]=1;
  }
  if(shadow){const ink=px.slice();for(let y=0;y<16;y++)for(let x=0;x<8;x++)if(!ink[y*8+x]&&[[-1,0],[1,0],[0,-1],[0,1]].some(([dx,dy])=>x+dx>=0&&x+dx<8&&y+dy>=0&&y+dy<16&&ink[(y+dy)*8+x+dx]))px[y*8+x]=2;}
  for(let row=0;row<2;row++){
   const at=0xe5a0+2*(n+row*10),map=base[at]|base[at+1]<<8,index=(map&0x3ff)-0xc0;
   if(index<0||index>=15)throw Error('Placar: atlas numérico incompatível.');
   const tile=new Uint8Array(16);
   for(let y=0;y<8;y++)for(let x=0;x<8;x++){
    const v=px[(row*8+(map&0x8000?7-y:y))*8+(map&0x4000?7-x:x)];
    tile[y*2]|=(v&1)<<(7-x);tile[y*2+1]|=(v>>1)<<(7-x);
   }
   if(owned.has(index)&&tile.some((v,i)=>atlas[index*16+i]!==v))throw Error('Placar: simetria dos algarismos incompatível.');
   atlas.set(tile,index*16);owned.add(index);
  }
 }
 return atlas;
}
export function shadeHudClockAtlas(atlas,skin){
 // Deterministic independent coverage; this is spatial dithering, not true
 // alpha. SNES BG3 cannot enable separate alpha for individual text pixels.
 if(skin)for(let i=0;i<atlas.length;i+=2)for(let x=0;x<8;x++){
  const bit=128>>x,y=(i%16)>>1,v=(atlas[i]&bit?1:0)|(atlas[i+1]&bit?2:0);
  const symX=Math.min(x,7-x),symY=Math.min(y,7-y),ink=v&&hudCoverage(symX,symY,skin.o.dataOpacity);
  const next=ink?v:skin.o.clockShape!=='none'&&hudCoverage(symX,symY,skin.o.backgroundOpacity)?3:0;
  atlas[i]=(atlas[i]&~bit)|((next&1)?bit:0);atlas[i+1]=(atlas[i+1]&~bit)|((next&2)?bit:0);
 }
 const colon=new Uint8Array(16);
 if(skin)for(let y=0;y<8;y++)for(let x=0;x<8;x++){
  const dot=(x===3||x===4)&&(y===4||y===5),v=dot&&hudCoverage(x,y,skin.o.dataOpacity)?1:skin.o.clockShape!=='none'&&hudCoverage(x,y,skin.o.backgroundOpacity)?3:0;
  colon[y*2]|=(v&1)<<(7-x);colon[y*2+1]|=(v>>1)<<(7-x);
 }
 return colon;
}
export function applyDeluxeSevenSegmentHud(out,base,changes,options){
 const d=changes.screenDesigns?.scoreboard;
 if(!d||d.layout==='original'||hudOptions(d.hud).clockStyle!=='digital')return false;
 const skin=hudSkinEnabled(changes)?compileHudSkin(changes,options):null;
 const atlas=sevenSegmentAtlas(base,d.shadow!==false,skin?skin.d.size*skin.o.clockFontScale/100:100);
 const colon=shadeHudClockAtlas(atlas,skin);
 const payload=skin?Uint8Array.from([...atlas,...skin.atlas,...skin.names,...colon]):atlas;
 const hook=0x121206,expected=[0x22,0x27,0xb5,0x80];
 if(expected.some((v,i)=>out[hook+i]!==v))throw Error('Placar: carregador numérico incompatível.');
 let slot=options?.romSpace?.take('Placar digital',payload.length+512,16)??-1;
 if(slot<0)for(let a=skin&&out.length===0x400000?0x2f0000:0x180000;a+payload.length+512<(skin&&out.length===0x400000?0x380000:0x200000);a+=16)if((a&0x7fff)+payload.length+512<=0x8000&&out.subarray(a,a+payload.length+512).every(v=>v===255)){slot=a;break;}
 if(slot<0)throw Error('Placar: reserva de algarismos indisponível.');
 const cpu=0x800000+((slot>>>15)<<16)+0x8000+(slot&0x7fff);
 const themed=d.layout==='vertical'&&['flag','auto'].includes(hudOptions(d.hud).identity);
 const p=effectiveDesign(changes,'scoreboard').palette;
 const color=hex=>{const n=parseInt(hex.slice(1),16),q=x=>Math.round(x*31/255);return q(n>>16&255)|(q(n>>8&255)<<5)|(q(n&255)<<10);};
 const palette=[p.text,p.shadow,skin?p.header:p.border].map(color);
 const colors=themed?[...palette.flatMap((n,i)=>[0xa9,...w(n),0x8f,...l(0x7e2c1a+i*2),0x8f,...l(0x7e2e1a+i*2)]),0xa5,0x40,0x09,0,0x80,0x85,0x40]:[];
 const uploadSkin=[];
 if(skin){
  const source=cpu+atlas.length,teamSource=source+skin.atlas.length;
  uploadSkin.push(0xa9,...w(teamSource+skin.names.length),0xa2,16,0,0xa0,...w(0x55f8),0x22,...l(0x808e37));
  uploadSkin.push(0xa9,...w(source),0xa2,...w(skin.atlas.length),0xa0,...w(0x5000+HUD_SKIN.digits*8),0x22,...l(0x808e37));
  for(let side=0;side<2;side++){
   uploadSkin.push(0xaf,...l(0x7e0da4),0x30,6,0xaf,...l(side?0x7e0ea0:0x7e0da0),0x80,4,0xaf,...l(side?0x7e0da0:0x7e0ea0),
    0x29,0xfe,0,...Array(skin.nameStride===256?7:6).fill(0x0a),0x18,0x69,...w(teamSource+(skin.nameStride===256?side*128:0)),0xa2,128,0,0xa0,...w(0x5000+(side?HUD_SKIN.name2:HUD_SKIN.name1)*8),0x22,...l(0x808e37));
  }
 }
 const loader=[0x08,0xc2,0x30,0x48,0xda,0x5a,0xa5,0,0x48,...colors,
  0xa9,cpu>>16,0,0x85,0,0xa9,...w(cpu),0xa2,...w(atlas.length),0xa0,...w(0x5600),0x22,...l(0x808e37),...uploadSkin,
  0x68,0x85,0,0x7a,0xfa,0x68,0x28,0x6b];
 const entryAt=cpu+payload.length,entry=[...expected,...loader];
 const resume=[0x22,...l(0xa4a64a),0x5c,...l(entryAt+expected.length)];
 out.set(payload,slot);out.set(entry,slot+payload.length);out.set([0x22,...l(entryAt)],hook);
 if(skin){
  // Native pause/replay reloads graphics at $5D00/$5D80. Restore the
  // private HUD atlas after the native resume setup, not during replay.
  const at=0x336d,signature=[0x22,...l(0xa4a64a)];
  if(signature.some((v,i)=>out[at+i]!==v))throw Error('Placar: retorno da pausa incompatível.');
  out.set(resume,slot+payload.length+entry.length);
  out.set([0x22,...l(entryAt+entry.length)],at);
 }
 if(themed){
  for(const at of [0x1212d7,0x1212df,0x121346,0x12134e]){
   if(![0x20,0x24].includes(out[at]))throw Error('Placar: atributo do relógio incompatível em '+at.toString(16));
   out[at]=0x2c;
  }
 }
 return true;
}
