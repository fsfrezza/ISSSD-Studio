import {deluxeTeamFlag} from './deluxe-team-preview.mjs';
import {screenAdjustmentEnabled} from './deluxe-screen-adjustments.mjs';

const words=value=>[value&255,(value>>8)&255];
const width=80,height=54,bytes=88*32;

// Pack 20 sprites into rows of eight. Each 16x16 sprite uses two tile rows.
const spriteTile=i=>Math.floor(i/8)*32+(i%8)*2;
export function applyDeluxeIntroFlags(out,base,project){
 const {changes}=project;
 // The confirmed flag adjustment is independent of the presentation layout.
 if(!changes.structure||!screenAdjustmentEnabled(changes,'introFlags'))return;
 if(!changes.structure.teams?.length)throw Error('Bandeiras da apresentação exigem equipes cadastradas.');
 const reserve=(at,data)=>{
  if(at+data.length>out.length||out.subarray(at,at+data.length).some(value=>value!==255))
   throw Error('Bandeiras da apresentação: reserva ocupada em '+at.toString(16));
  out.set(data,at);
 };
 const atlas=flag=>{
  const data=new Uint8Array(bytes);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
   const tile=spriteTile((y>>4)*5+(x>>4))+((y&8)<<1)+((x&8)>>3),row=tile*32+(y&7)*2,bit=7-(x&7);
   const pixel=flag.pixels[Math.floor(y*flag.height/height)*flag.width+Math.floor(x*flag.width/width)];
   for(let plane=0;plane<4;plane++)data[row+(plane>>1)*16+(plane&1)]|=((pixel>>plane)&1)<<bit;
  }
  return data;
 };
 let next=0x250800;const records=new Map();
 const stamp=flag=>{
  const key=flag.pixels.join(',');
  if(records.has(key))return records.get(key);
  while(next<0x2a0000){
   if((next&32767)+bytes>32768)next=(next+32767)&~32767;
   const at=next;next+=bytes;
   if(next>0x2a0000)break;
   if(out.subarray(at,next).some(value=>value!==255))continue;
   reserve(at,atlas(flag));
   const ref=[...words(32768|(at&32767)),0x80|(at>>15),0];
   records.set(key,ref);return ref;
  }
  throw Error('Bandeiras da apresentação: espaço insuficiente.');
 };
 const teams=changes.structure.teams;
 const directory=teams.flatMap((_,slot)=>stamp(deluxeTeamFlag(base,project,slot)));
 const fallback=directory.slice(0,4);
 while(directory.length<128*4)directory.push(...fallback);
 reserve(0x2a0200,directory);
 // The two descriptor lists stay in the native bank 88. Both flags use
 // the alternate OBJ name table, leaving the tall lettering in the first.
 function descriptor(first,attribute){
  const data=[20];
  for(let y=0;y<4;y++)for(let x=0;x<5;x++)
   data.push(y*16+8,x*16+8,first+spriteTile(y*5+x),attribute);
  return data;
 }
 reserve(0x47900,descriptor(0,0x19));
 reserve(0x47958,descriptor(0x80,0x1b));
 const adjust=(pc,expected,value)=>{
  if((out[pc]|out[pc+1]<<8)!==expected)
   throw Error('Apresentação: posição incompatível em '+pc.toString(16));
  out.set(words(value),pc);
 };
 adjust(0x1ba63,0xe886,0xf900);
 adjust(0x1ba8e,0xe88f,0xf958);
 // Move both endpoints of each native slide. The flags and name blocks
 // converge at the same horizontal centers after the slide.
 for(const [pc,expected,value] of [
  [0x1ba6f,0x0108,0x0128],[0x1bb09,0x0008,0x0028],
  [0x1baa0,0xffb0,0xffa8],[0x1bafd,0x00b0,0x00a8],
  [0x1ba75,0x0158,0x011c],[0x1bb0f,0x0054,0x0018],
  [0x1baa6,0xff90,0xff94],[0x1bb03,0x0094,0x0098],
 ])adjust(pc,expected,value);
 // Flags top at 40, VS centered vertically at 59, names start at 110.
 reserve(0x177e00,[0xa9,40,0,0x8d,0xdc,0x0a,0x8d,0xdc,0x0b,
  0xa9,59,0,0x8d,0xdc,0x0c,0xa9,110,0,0x8d,0xac,0x0a,
  0x8d,0xac,0x0b,0x9c,0xd0,0x0c,0x6b]);
 out.fill(0xea,0x1baab,0x1bac0);
 out.set([0x22,0,0xfe,0xae],0x1baab);
 // Split uploads across two blank frames. Two full atlases in a single
 // frame exceed the DMA budget before the next screen scan.
 const upload=(team,target)=>[
  0x08,0x48,0xda,0x5a,0x0b,0xa9,0,0,0x5b,0xa5,0,0x48,
  0xad,...words(team),0x0a,0xaa,0xbf,0x02,0x82,0xd4,0x85,0,
  0xbf,0,0x82,0xd4,0xa2,...words(bytes),0xa0,...words(target),0x22,0x37,0x8e,0x80,
  0x68,0x85,0,0x2b,0x7a,0xfa,0x68,0x28
 ];
 reserve(0x177e40,[0x22,0x0b,0x92,0xa4,...upload(0x0da0,0x7000),0x6b]);
 const away=upload(0x0ea0,0x7800);
 const slide=0x1badc,buttons=[...out.slice(slide,slide+6)];
 if(buttons[0]!==0xad||buttons[3]!==0x89)throw Error('Bandeiras da apresentação: entrada da animação incompatível.');
 reserve(0x177e80,[0xad,0xa8,0x19,0xc9,0x20,0,0xd0,away.length,...away,...buttons,0x6b]);
 out.set([0x22,0x80,0xfe,0xae,0xea,0xea],slide);
 if([0x22,0x0b,0x92,0xa4].some((value,index)=>out[0x1bac0+index]!==value))
  throw Error('Bandeiras da apresentação: carregador incompatível.');
 out.set([0x22,0x40,0xfe,0xae],0x1bac0);
 // The toss reuses the opening scene's original OBJ tiles. Restore the
 // resources displaced by the flag atlases after removing both flag objects.
 const stream=[0,0,0,0x72,0x90,0xc8,0x9f,0,0x74,0x84,0xf3,0x9c,
  0,0x7c,0x15,0xcc,0x9f,0xff];
 // The loader reads all ROM descriptors in bank 82.
 const slot=0x17fe0;
 reserve(slot,stream);
 const hook=0x1bb5f;
 if([0x22,0xc7,0xbf,0xa4].some((v,i)=>out[hook+i]!==v))
  throw Error('Cara ou coroa: entrada incompatível.');
  const digits=[0x0b,0xa9,0,0,0x5b,0xa9,0x96,0,0x85,0];
 for(const [source,target] of [[0xd982,0x7000],[0xda44,0x7100],[0xd982,0x7080],[0xda44,0x7180]])
  digits.push(0xa9,...words(source),0xa2,0xc0,0,0xa0,...words(target),0x22,0x37,0x8e,0x80);
 digits.push(0x2b,0x6b);
 reserve(0x177780,digits);
 reserve(0x177ec0,[0x22,0xc7,0xbf,0xa4,0x22,0x80,0xf7,0xae,0xa2,0xe0,0xff,0x22,0x27,0xb5,0x80,
  0x22,0xcb,0x91,0xa4,0x6b]);
 out.set([0x22,0xc0,0xfe,0xae],hook);

}
