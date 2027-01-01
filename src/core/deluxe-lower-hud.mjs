import {makeCode} from './deluxe-name-runtime.mjs';
import {decodeTallMenuChar as decode} from './plus-player-name.mjs';
import {PLUS_MAIN_MENU_GLYPHS as font} from './plus-main-menu-renderer.mjs';

export const lowerDefaults={position:false,gk:'GOL',df:'ZAG',mf:'MEI',fw:'ATA',compact:false,visible:true,back:true,radarBack:true,radarWidth:82,font:'wide',size:8,shadow:'#5a08e6',color:'#ffffff',limit:12};
export function lowerOptions(changes){
 const v={...lowerDefaults,...changes.lowerHud};
 if(![true,false,'native'].includes(v.position)||['gk','df','mf','fw'].some(k=>typeof v[k]!=='string'||!/^[A-Z]{1,3}$/.test(v[k])))throw Error('Use uma a três letras de A a Z por posição.');
 if(![82,88,96].includes(v.radarWidth)||!['wide','pixel','round','thin'].includes(v.font)||![6,7,8].includes(v.size)||![8,10,12].includes(v.limit)||![v.color,v.shadow].every(c=>/^#[0-9a-f]{6}$/i.test(c))||['compact','visible','back','radarBack'].some(k=>typeof v[k]!=='boolean'))throw Error('Configuração inválida do HUD inferior.');
 return v;
}
// The original HUD transfers two 2bpp tiles per position, separately from the number.
export function positionTiles(label){
 const data=new Uint8Array(32),advance=label.length===3?5:7;
 for(let i=0;i<label.length;i++)for(let y=0;y<7;y++){
  const bits=font[label[i]][y];
  for(let x=0;x<5;x++){
   if(!(bits&(64>>x)))continue;
   const px=i*advance+x,offset=16*(px>>3)+y*2;
   data[offset+1]|=128>>(px&7);
  }
 }
 for(let y=0;y<8;y++){
  const row=j=>j<0||j>=8?0:(data[2*j+1]<<8)|data[2*j+17];
  const outline=(row(y)<<1|row(y)>>1|row(y-1)|row(y+1))&~row(y);
  data[2*y]=outline>>8;data[16+2*y]=outline&255;
 }
 return data;
}
function positionPatch(out,v){
 const pc=0x17fd00;
 if(out[0x4c99]!==0x9a||out.subarray(pc,pc+128).some(x=>x!==255))throw Error('Área das posições do HUD ocupada.');
 for(const [index,key] of ['gk','df','mf','fw'].entries()){
  const at=0x9419+index*2;
  if((out[at]|out[at+1]<<8)!==0x8c40-index*32)throw Error('Tabela de posições incompatível.');
  out.set(w(0xfd00+index*32),at);
  out.set(positionTiles(v.position?v[key]:''),pc+index*32);
 }
 out[0x4c99]=0xaf;
}
// Three ink columns plus a 1px gutter. Two characters share each SNES tile.
const patterns='75757 25227 71747 71717 55711 74717 74757 71111 75757 75717 25755 65656 74447 65556 74647 74644 74557 55755 72227 11152 55655 44447 57755 57555 75557 75744 75573 75655 74717 72222 55557 55552 55775 55255 55222 71247'.split(' ');
export function miniGlyph(c,v){
 const i='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'.indexOf(c.toUpperCase());
 const rows=patterns[i]??({'.':'00002','-':'00700',' ':'00000',"'":'22000','/':'11244'})[c]??'71202';
 return Array.from({length:8},(_,y)=>{
  const z=y-Math.floor((8-v.size)/2);
  if(z<0||z>=v.size)return 0;
  const j=Math.round(z*4/(v.size-1));
  let bits=Number(rows[j]);
  if(v.font==='round'&&(z===0||z===v.size-1)&&bits===7)bits=2;
  if(v.font==='thin'&&j===2&&bits===7&&z>v.size/2-1)bits=5;
  return bits<<1;
 });
}
const w=n=>[n&255,n>>8&255],long=n=>[...w(n),n>>16&255];
// Input $1CC0..CB. Strip existing padding and center inside 16 half-tiles.
// Keep the two rows within the same 32 bytes the original renderer used.
export function emitCenter(e,L,br,limit){
 for(let k=0;k<16;k+=2)e(0x9c,0xd0+k,0x1c);
 e(0xa2,0,0,0xa0,12,0,0xe2,0x20);
 L('trimL');e(0xbd,0xc0,0x1c);br(0xd0,'trimR');e(0xe8,0xe0,12,0);br(0xd0,'trimL');br(0x80,'doneCenter');
 L('trimR');e(0xb9,0xbf,0x1c);br(0xd0,'measure');e(0x88);br(0x80,'trimR');
 L('measure');e(0xc2,0x20,0x86,8,0x98,0x38,0xe5,8,0xc9,limit,0);br(0x90,'fit');
 e(0xa9,limit,0);L('fit');e(0x85,8,0xa9,16,0,0x38,0xe5,8,0x4a,0xa8,0xe2,0x20);
 L('copyCentered');e(0xbd,0xc0,0x1c,0x99,0xd0,0x1c,0xe8,0xc8,0xc6,8);br(0xd0,'copyCentered');
 L('doneCenter');e(0xc2,0x20,0xa9,0xd0,0x1c,0x85,22);
}
// Four pixels of ink and a blank column for the shadow.
const stadiumLetters='699f999 e99e99e 7888887 e99999e f88e88f f88e888 788b997 999f999 e44444e 7111196 99aca99 888888f 9ff9999 9ddbb99 6999996 e99e888 69999b7 e99ea99 788611e f444444 9999996 9999966 9999ff9 9966699 9964444 f11248f'.split(' ');
export function wideGlyph(c,v){
 const g=stadiumLetters['ABCDEFGHIJKLMNOPQRSTUVWXYZ'.indexOf(c.toUpperCase())];
 if(!g)return miniGlyph(c,v).map(row=>row<<4);
 return Array.from({length:8},(_,y)=>{
  const z=y-Math.floor((8-v.size)/2);
  if(z<0||z>=v.size)return 0;
  return parseInt(g[Math.round(z*6/(v.size-1))],16)<<4;
 });
}
// Build one 64-pixel row, then scatter it into the eight tiles of the DMA queue.
function wideRaster(e,L,r){
 e(0x64,10);
 L('wideRow');
 for(let i=0;i<=8;i+=2)e(0x9c,0xc0+i,0x1c);
 for(let i=0;i<12;i++){
  const bit=2+5*i,byte=0xc0+(bit>>3);
  e(0xad,0xd2+i,0x1c,0x29,255,0,0x0a,0x0a,0x0a,0x18,0x65,10,0xaa);
  r(0xbd,'font');e(0x29,0xf8,0,0xeb);
  for(let j=0;j<(bit&7);j++)e(0x4a);
  e(0xeb,0x0d,byte,0x1c,0x8d,byte,0x1c);
 }
 e(0xa5,10,0x0a,0x18,0x65,0x4a,0xaa);
 for(let i=0;i<8;i++){
  e(0xad,0xc0+i,0x1c,0x29,255,0,0x85,24,0x49,255,0,0x85,26);
  if(i)e(0xad,0xbf+i,0x1c,0x4a);
  else e(0x18);
  e(0xa5,24,0x6a,0xeb,0x29,0x80,0,0x85,16,0xa5,24,0x4a,0x05,16,0x25,26,0xeb,0x05,24,0x9f,...long(0x7e0000+i*16));
 }
 e(0xe6,10,0xa5,10,0xc9,8,0,0xb0,3);r(0x4c,'wideRow');
 e(0xa5,0x4a,0x18,0x69,128,0,0x85,0x4a);
}
export function applyLowerHud(out,changes){
 if(!changes.lowerHud)return;
 const v=lowerOptions(changes);
 if(v.position!=='native')positionPatch(out,v);
 if(!v.back||!v.radarBack||v.radarWidth!==82){
  if(out[0xe838]!==8||out[0xe835]!==87)throw Error('Janela do HUD incompatível.');
  const middle=v.radarBack?[128-v.radarWidth/2,127+v.radarWidth/2]:[1,0];
  if(!v.back)out.set(middle,0xe838);
  if(!v.radarBack||v.radarWidth!==82){out.set(middle,0xe835);out.set(middle,0xe83b);}
 }
 if(v.visible&&!v.compact)return;
 if(out[0x4b80]!==0x20||out[0x4b81]!==0xb6||out[0x4b82]!==0xcb)throw Error('Rotina de nome ocupada.');
 const start=0x17e400,base=0xafe400;
 const {emit:e,label:L,ref:r,finish}=makeCode(base);
 const jsl=n=>e(0x22,...long(n)),br=(op,l)=>r(op,l,1);
 // Preserve caller scratch. $16E0 is display side, $16DE is team*2, $16E4 player*2.
 e(0x8b,0xda,0x5a,0x4b,0xab);
 for(const d of [8,10,16,22,24,26,28])e(0xa5,d,0x48);
 const sideY=(left,right)=>e(0xa0,...w(left),0xad,0xe0,0x16,0xf0,3,0xa0,...w(right));
 const queue=()=>jsl(0x808de8),end=()=>jsl(0x808e22);
 if(v.visible){
  if(changes.internalNames){
   e(0xad,0xde,0x16,0xc9,72,0);br(0xb0,'native');
   e(0x0a,0x85,8,0x0a,0x0a,0x18,0x65,8,0x0a,0x18,0x6d,0xe4,0x16,0x0a,0x85,8,0x0a,0x18,0x65,8,0x85,22);
   // Convert to a low WRAM pointer by staging twelve bytes in the native scratch.
   e(0xa6,22);
   for(let i=0;i<12;i+=2)e(0xbf,...long(0x700100+i),0x8d,...w(0x1cc0+i));
   e(0xa9,0xc0,0x1c,0x85,22);br(0x80,'source');
   L('native');
  }
  e(0xad,0xe4,0x16,0x0a,0x0a,0x18,0x65,22,0xaa);
  for(let i=0;i<8;i+=2)e(0xbf,...long(0x7e0000+i),0x8d,...w(0x1cc0+i));
  e(0x9c,0xc8,0x1c,0x9c,0xca,0x1c,0xa9,0xc0,0x1c,0x85,22);
  L('source');
  emitCenter(e,L,br,v.limit);
  const bgr=c=>c.slice(1).match(/../g).reduce((n,s,i)=>n|((parseInt(s,16)>>3)<<(5*i)),0);
  for(const [i,val] of [[0,bgr(v.color)],[2,bgr(v.shadow)]])e(0xa9,...w(val),0x8f,...long(0x7e2c12+i),0x8f,...long(0x7e2e12+i));
  e(0xa5,64,0x09,0,128,0x85,64);
  sideY(0x5c00,0x5c40);queue();
  if(v.font==='wide')wideRaster(e,L,r);else{
  e(0xa9,8,0,0x85,8);
  L('pair');e(0xa6,22,0xbd,0,0,0x48,0x29,255,0,0x0a,0x0a,0x0a,0xa8,0x68,0xeb,0x29,255,0,0x0a,0x0a,0x0a,0xaa,0xa9,8,0,0x85,10);
  L('row');r(0xb9,'font');e(0x29,15,0,0x0a,0x0a,0x0a,0x0a,0x85,24);r(0xbd,'font');
  e(0x29,15,0,0x05,24,0x85,24,0x49,255,0,0x85,26,0xa5,24,0x4a,0x25,26,0xeb,0x05,24,0xda);
  jsl(0x808e17);e(0xfa,0xe8,0xc8,0xc6,10);br(0xd0,'row');
  e(0xe6,22,0xe6,22,0xc6,8);br(0xd0,'pair');}
  end();
 }
 for(let row=0;row<2;row++){
  sideY(0x5b02+row*32,0x5b16+row*32);queue();
  for(let k=0;k<8;k++){
   if(v.visible&&row===1){
    e(0xa9,...w(0x2980+k),0xac,0xe0,0x16,0xf0,3,0x09,8,0);
   }else e(0xa9,0,0);
   jsl(0x808e17);
  }
  end();
 }
 for(const d of [28,26,24,22,16,10,8])e(0x68,0x85,d);
 e(0x7a,0xfa,0xab,0x38,0x6b);
 L('font');for(let i=0;i<256;i++)e(...(v.font==='wide'?wideGlyph:miniGlyph)(decode(i)??' ',v));
 const payload=finish();
 if(out.subarray(start,start+payload.length).some(x=>x!==255))throw Error('Área do HUD inferior ocupada.');
 out.set(payload,start);out.set([0x5c,...long(base)],0x4b80);
}
