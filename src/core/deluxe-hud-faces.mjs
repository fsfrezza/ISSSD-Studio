import {decodeConditionAtlas} from './deluxe-handicap-faces.mjs';
import {makeCode} from './deluxe-name-runtime.mjs';

// Two BG3 bitplanes, three opaque colours per side. Keep the original
// expressions and the movement between the twelve frames of the atlas.
const shades=[
 [0x371466,0x9051cd,0xc8a0ff],[0x102367,0x247bec,0x62ceff],
 [0x804700,0xffaf00,0xffed67],[0x882100,0xff5814,0xffb249],
 [0x870936,0xff246d,0xff97ca]
];
const word=n=>[n&255,n>>8&255],addr=n=>[...word(n),n>>16&255];
const bgr=c=>(c>>19)|((c>>11&31)<<5)|((c>>3&31)<<10);
const atlas=decodeConditionAtlas();
export function faceFrame(index,phase){
 const data=new Uint8Array(64);
 for(let y=0;y<16;y++)for(let x=0;x<16;x++){
  const id=atlas[(phase*20+y+2)*96+index*16+x];
  if(!id)continue;
  const ink=id===1||[3,12,16,19,22].includes(id)?1:[8,9,15,17,26,28,29,31,32,33].includes(id)?3:2;
  const i=32*(y>>3)+16*(x>>3)+2*(y&7);
  for(let p=0;p<2;p++)if(ink&(1<<p))data[i+p]|=128>>(x&7);
 }
 return data;
}
export function drawHudFace(ctx,index,phase,side){
 const data=faceFrame(index,phase);
 for(let y=0;y<16;y++)for(let x=0;x<16;x++){
  const i=32*(y>>3)+16*(x>>3)+2*(y&7),mask=128>>(x&7);
  const c=Number(!!(data[i]&mask))+2*Number(!!(data[i+1]&mask));
  if(c){ctx.fillStyle='#'+shades[index][c-1].toString(16).padStart(6,'0');ctx.fillRect(side*240+x,191+y,1,1);}
 }
}
export function applyConditionFaces(out,changes){
 if(!changes.conditionFaces)return;
 // Never use the team expansion tables at 176500. Pick a free bank
 // tail only after all other optional patches have been installed.
 const start=[0xdea80,0x365c0,...(changes.structure?.teams.length===60?[0x185000]:[])].find(pc=>pc+0x1300<=out.length&&!out.subarray(pc,pc+0x1300).some(x=>x!==255));
 if(start===undefined)throw Error('Área das carinhas do HUD ocupada.');
 const bank=0x80+(start>>15),base=(bank<<16)|0x8000|(start&0x7fff);
 const {emit:e,label:L,ref:r,finish,bytes}=makeCode(base);
 const jsl=n=>e(0x22,...addr(n));
 const hooks=[];
 for(const [team,pc] of [0x4aa4,0x4b17].entries()){
  const prev=0x16da+team*2;
  const old=[0x8d,0xe4,0x16,0xcd,...word(prev)];
  const chained=changes.lowerHud?.compact&&changes.lowerHud?.visible!==false&&changes.lowerHud?.shadowMode==='dynamic';
  if(chained?!(out[pc]===0x22&&out[pc+3]===0xaf):!old.every((v,i)=>out[pc+i]===v))throw Error('Conflito na rotina de condição do HUD.');
  hooks.push([pc,[0x22,...addr(base+bytes.length),0xea,0xea]]);
  e(0x8d,0xe4,0x16,0x48,0xda,0x5a,0x8b,0x4b,0xab);
  // A = roster index * 2. Read the live condition, not a kickoff snapshot.
  e(0x0a,0x0a,0x18,0x6d,0xe4,0x16,0xaa,0xbf,...addr(0x7e3e08+team*200),0x29,255,0,0xc9,5,0,0x90,3,0xa9,2,0,0x0a,0xa8);
  e(0xad,...word(0xda4+team*256));r(0x30,'right'+team,1);r(0x20,'left');e(0x80,3);
  L('right'+team);r(0x20,'right');
  e(0xab,0x7a,0xfa,0x68);
  if(chained)e(0x5c,...out.slice(pc+1,pc+4));
  else e(0xcd,...word(prev),0x6b);
 }
 for(const side of [0,1]){
  L(side?'right':'left');
  for(let p=0;p<3;p++){
   const off=0x7e2c22+side*8+p*2;
   r(0xb9,'color'+p);e(0x8f,...addr(off),0x8f,...addr(off+512));
  }
  e(0xa5,64,0x09,0,128,0x85,64);
  // The graphics descriptor points directly into ROM, leaving the
  // shared transfer buffer available to names and the minimap.
  r(0xb9,'sources');e(0x48,0xa5,0x3a,0x29,63,0,0x0a,0xaa);
  r(0xbd,'phases');e(0x18,0x63,1,0xa6,0x48,0x9f,6,0,0x7e,0x68);
  for(const [i,v] of [[0,(bank<<8)|0x80],[2,0x1801],[4,0x5d00+side*32],[8,64]])e(0xa9,...word(v),0x9f,i,0,0x7e);
  e(0x8a,0x18,0x69,10,0,0x85,0x48);
  for(let row=0;row<2;row++){
   e(0xa0,...word(0x5b00+side*30+row*32));jsl(0x808de8);
   for(let col=0;col<2;col++){e(0xa9,...word(0x31a0+side*0x404+row*2+col));jsl(0x808e17);}
   jsl(0x808e22);
  }
  e(0x60);
 }
 for(let p=0;p<3;p++){L('color'+p);for(const colors of shades)e(...word(bgr(colors[p])));}
 L('phases');for(let i=0;i<64;i++)e(...word(Math.floor(i*12/64)*64));
 L('sources');const first=base+bytes.length+10;
 for(let i=0;i<5;i++)e(...word(first+i*768));
 for(let i=0;i<5;i++)for(let f=0;f<12;f++)e(...faceFrame(i,f));
 const code=finish();
 if(code.length>0x1300)throw Error('Área das carinhas do HUD ocupada.');
 out.set(code,start);
 for(const [pc,data] of hooks)out.set(data,pc);
}
