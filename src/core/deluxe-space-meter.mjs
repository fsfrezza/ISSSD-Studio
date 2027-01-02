import {gradeFreeSpans} from './deluxe-grade-runtime.mjs';

const nativeSize=0x200000;
const capacity=spans=>spans.reduce((n,s)=>n+s.end-s.start,0);
const largest=spans=>spans.reduce((n,s)=>Math.max(n,s.end-s.start),0);

// Measure the same guarded LoROM regions the scene packer can actually use.
// FF inside a record is not a free block. A bank may also require padding.
export function createSpaceMeter(initial,pool,releases=[]){
 const rows=new Map(),snapshot=new Uint8Array(0x400000).fill(255);
 snapshot.set(initial);
 const previous=new Uint32Array(snapshot.buffer);
 const nativeRegions=[];
 let cursor=0;
 for(const {start,end} of pool.summary().ranges){
  nativeRegions.push([cursor,start]);cursor=end;
 }
 nativeRegions.push([cursor,nativeSize]);
 let spans=gradeFreeSpans(initial),expansionFree=capacity(spans);
 const expansionCapacity=expansionFree;
 let lastFree=pool.free;
 function record(label,out){
  let replaced=0;
  const current=new Uint32Array(out.buffer,out.byteOffset,Math.min(out.length,snapshot.length)/4);
  for(const [start,end] of nativeRegions){
   let i=start;
   while(i<end&&(i&3)){if(snapshot[i]!==out[i])replaced++;i++;}
   for(;i+4<=end;i+=4){
    if(previous[i>>>2]===current[i>>>2])continue;
    for(let j=i;j<i+4;j++)if(snapshot[j]!==out[j])replaced++;
   }
   while(i<end){if(snapshot[i]!==out[i])replaced++;i++;}
  }
  let expansion=0;
  for(let i=nativeSize/4;i<current.length;i++){
   if(current[i]===previous[i])continue;
   spans=gradeFreeSpans(out);
   const next=capacity(spans);
   expansion=expansionFree-next;expansionFree=next;
   break;
  }
  snapshot.set(out.subarray(0,snapshot.length));
  const shared=lastFree-pool.free;lastFree=pool.free;
  if(!shared&&!expansion&&!replaced)return;
  const row=rows.get(label)??{label,shared:0,expansion:0,replaced:0};
  row.shared+=shared;row.expansion+=expansion;row.replaced+=replaced;
  rows.set(label,row);
 }
 function report(size){
  const common=pool.summary(),expanded=size>=0x400000;
  const free=common.free+(expanded?expansionFree:0);
  return {size,free,releases,voiceReservation:pool.voiceReservation??0,capacity:common.reclaimed+(expanded?expansionCapacity:0),
   largest:Math.max(largest(common.ranges),expanded?largest(spans):0),
   sharedFree:common.free,reclaimed:common.reclaimed,expansionFree,expansionCapacity,
   rows:[...rows.values()].sort((a,b)=>b.shared+b.expansion-a.shared-a.expansion||b.replaced-a.replaced)};
 }
 return {record,report};
}
