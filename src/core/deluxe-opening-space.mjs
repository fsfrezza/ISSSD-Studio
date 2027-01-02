// Headerless Deluxe USA offsets. Only audited graphics streams belong here.
// Each tuple identifies its loader pointer, LoROM offset and compressed size.
const konami=[
 [0x104ec,0x10f969,499],[0x104f1,0x12fee9,43],[0x104f6,0x12ff14,36]
];
const international=[[0x11b79,0x10ed19,406]];
// The later animated letters also use the logo tiles.
const shared=[[0x11b6a,0x10e527,2034],[0x11b6f,0x137062,946]];
const soccer=[
 [0x11b74,0x16044d,91],[0x11b7e,0x10f6e7,363],
 [0x11b8d,0x137ca7,706],[0x11b92,0x16ff3a,48],
 [0x11c80,0x10eeaf,2104],[0x11c86,0x1604a8,149],[0x11c8c,0x10f852,279],
 [0x11bb3,0x160614,1023],[0x11bb8,0x16053d,215],[0x11bbd,0x161c48,322],
 [0x11bd7,0x161842,100],[0x11bdf,0x14e200,1146],[0x11be4,0x161d8a,161],
 [0x11be9,0x14e67a,410],[0x11bee,0x14e67a,410],
 [0x11c96,0x161bc2,134],[0x11c9c,0x1618a6,796]
];
// Consecutive stadium animation frames, loaded by the $82:9CA1 descriptor.
let frame=0x1635d1,pointer=0x11ca6;
for(const size of [1212,1196,1145,1028,983,1031,1163,1142,1150,1116,1179,1180,1083,997,868,1204,3455,1088,1128]){
 if(pointer===0x11d06)frame=0x14e814;
 soccer.push([pointer,frame,size]);
 frame+=size;pointer+=6;
}

export function reclaimOpeningSpace(out,base,hidden,releases){
 const remove=new Set(),blocks=new Map();
 const check=(at,n)=>{
  if(at+n>base.length||out.subarray(at,at+n).some((v,i)=>v!==base[at+i]))
   throw Error('Abertura: conflito na ROM em '+at.toString(16));
 };
 function release(list,label){
  let bytes=0;
  for(const [ptr,at,size] of list){
   check(ptr,3);check(at,size);
   const address=base[ptr]|base[ptr+1]<<8|base[ptr+2]<<16;
   if(address!==(0x808000|((at>>>15)<<16)|(at&32767))||
      ((base[at]|base[at+1]<<8)&32767)!==size)
    throw Error('Abertura: bloco incompatível em '+at.toString(16));
   if(!blocks.has(at))bytes+=size;
   remove.add(ptr);blocks.set(at,size);
  }
  releases?.push({label,bytes});
 }
 if(hidden.konami)release(konami,'Konami');
 if(hidden.international)release(international,'International');
 if(hidden['we-love-soccer'])release(soccer,'We Love Soccer');
 if(hidden.international&&hidden['we-love-soccer'])release(shared,'Gráficos compartilhados');

 // Compact lists still used by other screens. Retire unreachable lists entirely.
 for(const [start,end,step,retired] of [
  [0x104e8,0x10504,5,false],[0x11b66,0x11baa,5,false],
  [0x11c03,0x11c90,6,false],[0x11baa,0x11bc1,5,true],
  [0x11bd3,0x11bdb,5,true],[0x11bdb,0x11bf2,5,true],
  [0x11c91,0x11ca0,6,true],[0x11ca1,0x11d16,6,true]
 ]){
  const kept=[];
  for(let i=start+2;i<end-1;i+=step)
   if(!remove.has(i+step-3))kept.push(...base.subarray(i,i+step));
  if(kept.length===end-start-3)continue;
  check(start,end-start);
  out.fill(255,start,end);
  if(!retired)out.set([base[start],base[start+1],...kept,255],start);
 }
 const ranges=[];
 for(const [at,size] of [...blocks].sort(([a],[b])=>a-b)){
  out.fill(255,at,at+size);
  const prev=ranges.at(-1);
  if(prev&&prev.end===at&&(prev.start>>15)===(at>>15))prev.end+=size;
  else ranges.push({start:at,end:at+size});
 }
 return ranges;
}
