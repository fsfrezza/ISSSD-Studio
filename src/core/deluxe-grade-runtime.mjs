import {gradeFrames,GRADE_MAP} from './deluxe-grade-scene.mjs';
const w=n=>[n&255,n>>8&255],l=n=>[...w(n),n>>16&255],cpu=p=>0x800000|((p>>15)<<16)|0x8000|(p&32767);
class Code{constructor(){this.b=[];this.labels={};this.refs=[];}put(...b){this.b.push(...b);return this;}label(n){this.labels[n]=this.b.length;return this;}branch(op,n){if(op!==0x80)this.put(({0xd0:0xf0,0xf0:0xd0,0x90:0xb0,0xb0:0x90})[op],3);this.put(0x82);this.refs.push([this.b.length,n]);return this.put(0,0);}finish(){for(const[at,n]of this.refs){const d=this.labels[n]-at-2;this.b[at]=d&255;this.b[at+1]=d>>8&255;}return Uint8Array.from(this.b);}}
const frameMap=[0x400,0xc00,0x1400,0x1800,0,0x800,GRADE_MAP];
const cache=0x7e1f10,ptr=0x7e1f12,bank=0x7e1f14,active=0x7e1f16;
export function applyDeluxeGradeScene(input,base,playerBase,project,options){
 const frames=gradeFrames(base,playerBase,project,options);
 const out=new Uint8Array(0x400000).fill(255);out.set(input);out[0x7fd7]=12;
 const free=[];
 for(let bank=0x3f0000;bank>=0x200000;bank-=0x8000){
  if(bank>=0x380000&&bank<0x3a0000)continue;
  // Do not mistake an FF run inside compressed assets for unused space.
  if(out.subarray(bank,bank+0x8000).every(v=>v===255))free.push({start:bank,end:bank+0x8000});
 }
 function alloc(bytes){
  // Largest spans first; all assets stay within one LoROM bank.
  const f=free.find(f=>f.end-f.start>=bytes.length);if(!f)throw Error('Grade: espaço de ROM insuficiente para a composição completa.');
  const at=(f.end-bytes.length)&~1;f.end=at;out.set(bytes,at);return cpu(at);
 }
 const table=new Uint8Array(128*4),dictionary=new Map();
 const share=bytes=>{const key=Array.from(bytes).join(',');if(!dictionary.has(key))dictionary.set(key,alloc(bytes));return dictionary.get(key);};
 for(const [i,f] of frames.entries()){
  if(!f)continue;
  const record=[];
  for(const b of f.blocks)for(let at=0;at<b.length;at+=32)record.push(...l(share(b.slice(at,at+32))),0);
  record.push(...l(share(f.tilemap)),0,...l(share(f.palette)),0);
  table.set([...l(alloc(Uint8Array.from(record))),0],i*4);
 }
 const tableAt=alloc(table);
 const c=new Code();
 // Called from the vblank handler after the native VRAM queue and scroll.
 // Preserve all native task state; only the displayed layer is replaced.
 c.put(0x22,...l(0xa4b741),0x08,0xc2,0x30,0x48,0xda,0x5a,0x8b,0x0b,0xa9,0,0,0x5b,0x4b,0xab);
 c.put(0xaf,...l(0x7e1538),0xc9,...w(0xacc4)).branch(0xd0,'inactive');
 c.put(0xaf,...l(0x7e153a),0xc9,0x85,0).branch(0xd0,'inactive');
 c.put(0xaf,...l(0x7e1526),0xc9,...w(frames.length*2)).branch(0xb0,'inactive');
 c.put(0x48,0xaf,...l(active),0xc9,0x47,0x53).branch(0xd0,'first');
 c.put(0x68,0xcf,...l(cache)).branch(0xf0,'show').branch(0x80,'load');
 c.label('first').put(0xa9,0x47,0x53,0x8f,...l(active),0x68);
 c.label('load');
 c.put(0x8f,...l(cache),0x0a,0xaa,0xbf,...l(tableAt+2),0x8f,...l(bank),0xbf,...l(tableAt),0x8f,...l(ptr));
 // Blank during bulk transfer. Native NMI will unblank after its own counter.
 c.put(0xa9,2,0,0x85,0x3e,0xe2,0x20,0xa9,0x80,0x8f,...l(0x002100),0x8f,...l(0x002115),0xc2,0x20);
 // Stream globally deduplicated 32-byte tiles through DMA. Map and
 // palette are separate contiguous records. DP $1f10 holds the table pointer.
 c.put(0xa9,0x10,0x1f,0x5b,0xa0,0,0,0xa9,1,0x18,0x8f,...l(0x004300));
 const source=(size)=>c.put(0xb7,2,0x8f,...l(0x004302),0xc8,0xc8,0xe2,0x20,0xb7,2,0x8f,...l(0x004304),0xc2,0x20,0xc8,0xc8,0xa9,...w(size),0x8f,...l(0x004305),0xe2,0x20,0xa9,1,0x8f,...l(0x00420b),0xc2,0x20);
 for(const [i,dest] of frameMap.slice(0,6).entries()){
  c.put(0xa9,...w(dest),0x8f,...l(0x002116)).label('tile'+i);source(32);
  c.put(0xc0,...w((i+1)*256)).branch(0x90,'tile'+i);
 }
 c.put(0xa9,...w(GRADE_MAP),0x8f,...l(0x002116));source(2048);
 c.label('show').put(0xa9,0x10,0x1f,0x5b,0xa0,...w(6*256+4),0xa9,0,0x22,0x8f,...l(0x004300),0xe2,0x20,0xa9,0,0x8f,...l(0x002121),0xc2,0x20);source(256);c.put(0xe2,0x20);
 // BG1 4bpp, tile base $0000, 32x32 map at $1c00. Hide native
 // background, text and objects; clear windows, color math and mosaic.
 for(const [reg,value] of [[0x2105,1],[0x2107,0x1c],[0x210b,0],[0x2106,0],[0x212c,1],[0x212d,0],[0x212e,0],[0x212f,0],[0x2130,0],[0x2131,0],[0x210d,0],[0x210d,0],[0x210e,0],[0x210e,0]])c.put(0xa9,value,0x8f,...l(reg));
 c.put(0xc2,0x20).branch(0x80,'end');
 c.label('inactive').put(0xaf,...l(active),0xc9,0x47,0x53).branch(0xd0,'end');
 // Native PPU registers are reset from their shadows each vblank. Request
 // its own CGRAM reload when leaving the custom scene.
 c.put(0xa9,0,0,0x8f,...l(active),0x22,...l(0x80a310),0xe2,0x20,0xa9,0x22,0x8f,...l(0x00210b),0xc2,0x20);
 c.label('end').put(0x2b,0xab,0x7a,0xfa,0x68,0x28,0x6b);
 const hook=0x15f,expected=[0x22,0x41,0xb7,0xa4];
 if(expected.some((v,i)=>base[hook+i]!==v||out[hook+i]!==v))throw Error('Grade: rotina de vblank incompatível.');
 out.set([0x22,...l(alloc(c.finish()))],hook);
 return out;
}
