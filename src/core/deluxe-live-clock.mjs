import {PLUS_MAIN_MENU_GLYPHS as GLYPHS} from './plus-main-menu-renderer.mjs';
// The live clock is a presentation-only transform. The game's authoritative
// countdown, elapsed timer, match duration and event timing are never written.
import {hudOptions} from './deluxe-hud-options.mjs';
import {hudSkinEnabled,applyHudClockStrip} from './deluxe-hud-skin.mjs';
const word=n=>[n&255,n>>8&255],long=n=>[...word(n),n>>16&255];
export const CLOCK_NATIVE={remaining:0x7e16d2,elapsed:0x7e16e8,period:0x7e00a8,duration:0x7e1e5a};
export const CLOCK_PC=0x126800,CLOCK_CPU=0xa4e800;
const bcd=n=>((Math.floor(n/10)<<4)|(n%10));
const unbcd=n=>((n>>4)*10+(n&15));
export const clockSeconds=n=>unbcd(n>>8)*60+unbcd(n&255);
export const clockBcd=n=>{n=Math.min(5999,Math.max(0,n));return bcd(Math.floor(n/60))*256+bcd(n%60);};
export function nativeClockDurations(base,oneMinute=false){
 const field=(p,i)=>clockSeconds(base[p+i*2]|base[p+i*2+1]<<8);
 const normal=Array.from({length:4},(_,i)=>field(0xe893,i)),extra=Array.from({length:4},(_,i)=>field(0xe89b,i));
 if(oneMinute){normal[3]=60;extra[3]=30;}return {normal,extra};
}
export function clockOffsets(durations,options){
 const o=hudOptions(options),{normal,extra}=durations;
 return Array.from({length:4},(_,period)=>Array.from({length:4},(_,index)=>{
  const n=normal[index],e=extra[index];
  if(o.scope==='period')return 0;
  if(o.direction==='up')return [0,n,n*2,n*2+e][period];
  return [n,0,e,0][period];
 })).flat().map(clockBcd);
}
export function compileClockCalculator(base,options,oneMinute=false,address=CLOCK_CPU){
 const o=hudOptions(options),offsets=clockOffsets(nativeClockDurations(base,oneMinute),o),source=o.direction==='up'?CLOCK_NATIVE.elapsed:CLOCK_NATIVE.remaining;
 // Table index = 8*period + 2*duration menu index. Decimal addition is
 // safe: previous/next duration has seconds 00 or 30, so the low byte
 // never exceeds 89. Correct BCD base-100 carry to soccer's base-60.
 const code=[0xda,0x08,0xaf,...long(CLOCK_NATIVE.duration),0x29,3,0,0x0a,0x48,
  0xaf,...long(CLOCK_NATIVE.period),0x29,3,0,0x0a,0x0a,0x0a,0x18,0x63,1,0xaa,0x68,
  0xbf,0,0,0,0xf8,0x18,0x6f,...long(source),0x48,0x29,0xff,0,0xc9,0x60,0,0x90,7,
  0x68,0x18,0x69,0x40,0,0x80,1,0x68,0x28,0xfa,0x6b];
 code.splice(27,3,...long(address+code.length));
 return {code:Uint8Array.from([...code,...offsets.flatMap(word)]),offsets};
}

// Native BG3 clock adapter. Two minute digits, colon, two second digits;
// both tile queues are updated. This is independent of the final HUD skin.
export function applyDeluxeLiveClock(out,base,changes,options){
 const design=changes.screenDesigns?.scoreboard;
 if(!design||design.layout==='original')return false;
 const o=hudOptions(design.hud);
 if(o.direction==='down'&&o.scope==='period'&&!design.hud?.phaseVisibility&&!hudSkinEnabled(changes))return false;
 const {code}=compileClockCalculator(base,o,changes.improvements?.includes('one-minute'));
 const write=(at,data)=>{if(out.subarray(at,at+data.length).some(v=>v!==255))throw Error('Relógio do placar: reserva ocupada.');out.set(data,at);};
 const patch=(at,expected,data)=>{if(expected.some((v,i)=>out[at+i]!==v))throw Error('Relógio do placar: rotina incompatível em '+at.toString(16));out.set(data,at);};
 write(CLOCK_PC,code);
 const render=(backup)=>{
  const digit=backup?0x9392:0x9333,raw=backup?0x939a:0x933b;
  const r=[...(backup?[]:[0xa6,0x4a]),0x22,...long(CLOCK_CPU),0x48];
  const d=(mask,shift,swap)=>{r.push(0x29,...word(mask));if(swap)r.push(0xeb);for(let j=0;j<shift;j++)r.push(0x4a);r.push(0x20,...word(digit));};
  d(0xf000,4,true);r.push(0x68,0x48);d(0x0f00,0,true);
  r.push(0xa5,0x1c,0x20,...word(raw),0x68,0x48);d(0x00f0,4,false);r.push(0x68);d(0x000f,0,false);
  if(!backup)r.push(0x86,0x4a,0x22,0x22,0x8e,0x80);r.push(0x6b);return r;
 };
 const displayPc=CLOCK_PC+0x80,backupPc=CLOCK_PC+0xc0;
 write(displayPc,render(false));write(backupPc,render(true));
 // Move the old four-cell clock one tile to the left for the extra digit.
 for(const [at,a,b]of [[0x1212e3,0x3b,0x3a],[0x1212f5,0x5b,0x5a],[0x121352,0x76,0x74],[0x121360,0xb6,0xb4]])patch(at,[a],[b]);
 patch(0x121305,[0xa6,0x4a,0xad,0xd2],[0x5c,...long(CLOCK_CPU+0x80)]);
 patch(0x12136c,[0xad,0xd2,0x16,0x29],[0x5c,...long(CLOCK_CPU+0xc0)]);
 if(hudSkinEnabled(changes)&&out.length===0x400000){applyHudClockStrip(out,changes,options);}
 else if(design.hud?.phaseVisibility){
  const stripPc=0x127c60,stripCpu=0xa4fc60,hookPc=0x127de0,hookCpu=0xa4fde0;
  const show=o.phaseVisibility==='show';
  const strips=[phaseStrip(show?o.normalTimeLabel:'','1T'),phaseStrip(show?o.overtimeLabel:'','1T'),phaseStrip('','2T').slice(-16)];
  write(stripPc,Uint8Array.from(strips.flatMap(x=>Array.from(x))));
  const r=[0x08,0xc2,0x30,0x48,0xda,0x5a,0xa5,0x00,0x48,0xa5,0x18,0x48,
   0xa9,0xa4,0,0x85,0,0xaf,...long(CLOCK_NATIVE.period),0x29,2,0,...Array(6).fill(0x0a),0x18,0x69,...word(stripCpu),0xa2,128,0,0xa0,0x00,0x55,0x22,0x37,0x8e,0x80,
   0xaf,...long(CLOCK_NATIVE.period),0x29,1,0,0xf0,13,0xa9,...word(stripCpu+256),0xa2,16,0,0xa0,0x38,0x55,0x22,0x37,0x8e,0x80];
  const cell=(y,values)=>{r.push(0xa0,...word(y),0x22,0xe8,0x8d,0x80);for(const v of values)r.push(0xa9,...word(v),0x22,0x17,0x8e,0x80);r.push(0x22,0x22,0x8e,0x80);};
  const attr=design.layout==='vertical'&&o.clockStyle==='digital'&&['flag','auto'].includes(o.identity)?0x2c00:0x2000;
  const labelCells=Array.from({length:7},(_,i)=>show?(attr|0xa0)+i:0x2000);
  cell(0x5819,labelCells);cell(0x5839,[attr|0xa7]);cell(0x5859,[0x2000]);
  // Mirror the native pause/resume backing map, including the cleared
  // lower cell of the old circular period glyph.
  for(const [at,values]of [[0x7ff2b2,labelCells],[0x7ff2f2,[attr|0xa7]],[0x7ff332,[0x2000]]])for(const [i,v]of values.entries())r.push(0xa9,...word(v),0x8f,...long(at+i*2));
  r.push(0x68,0x85,0x18,0x68,0x85,0,0x7a,0xfa,0x68,0x28,0x5c,0xe8,0x8d,0x80);
  // Keep the buffer and routine non-overlapping.
  if(r.length>0x100)throw Error('Relógio do placar: rotina de fase excedeu a reserva.');
  write(hookPc,Uint8Array.from(r));
  patch(0x1212e5,[0x22,0xe8,0x8d,0x80],[0x22,...long(hookCpu)]);
  // Native periodic marker update must not paint its original icon on top.
  patch(0x1213a3,[0xad],[0x6b]);
 }
 return true;
}

// A 56-pixel strip in native BG3, with a compact independent period cell.
// The seven-segment/final panel renderer will replace this transitional skin.
export function phaseStrip(label,period){
 const text=String(label).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
 const pixels=new Uint8Array(64*8);
 const paint=(s,x,w)=>{
  const step=Math.min(4,Math.floor(w/Math.max(1,s.length))),gw=Math.max(1,step-1),left=x+Math.floor((w-s.length*step+1)/2);
  for(const [i,ch]of [...s].entries()){
   const g=GLYPHS[ch]??GLYPHS['-'];
   for(let y=0;y<7;y++)for(let k=0;k<gw;k++){
    // Merge glyph-column coverage instead of dropping thin strokes.
    const l=Math.floor(k*5/gw),r=Math.ceil((k+1)*5/gw);let on=false;
    for(let j=l;j<r;j++)on||=!!(g[y]&(64>>j));
    if(on){const a=left+i*step+k;if(a>=x&&a<x+w)pixels[y*64+a]=1;}
   }
  }
 };
 paint(text,0,56);paint(period,56,8);
 return Uint8Array.from(Array.from({length:8},(_,t)=>Array.from({length:8},(_,y)=>{
  let bits=0;for(let x=0;x<8;x++)if(pixels[y*64+t*8+x])bits|=128>>x;
  return [bits,0];
 })).flat(2));
}
