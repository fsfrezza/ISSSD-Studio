// One ledger per export. Never discover space by scanning for FF inside payloads.
export class RomSpace {
 constructor(ranges=[]){
  this.ranges=ranges.map(r=>({...r})).sort((a,b)=>a.start-b.start);
  let previous=0;
  for(const {start,end} of this.ranges){
   if(!Number.isInteger(start)||!Number.isInteger(end)||start<previous||start>=end||
      end>0x400000||(start>>>15)!==((end-1)>>>15))throw Error('Intervalo de ROM inválido.');
   previous=end;
  }
  this.reclaimed=this.free;
  this.allocations=[];
 }
 get free(){return this.ranges.reduce((n,r)=>n+r.end-r.start,0);}
 take(owner,size,alignment=1){
  if(!Number.isInteger(size)||size<0||!Number.isInteger(alignment)||alignment<1)throw Error('Reserva de ROM inválida.');
  if(!size)return null;
  let best,at;
  for(const r of this.ranges){
   const pos=Math.ceil(r.start/alignment)*alignment;
   if(pos+size>r.end)continue;
   if(!best||r.end-r.start<best.end-best.start){best=r;at=pos;}
  }
  if(!best)return null;
  if(at>best.start)this.ranges.push({start:best.start,end:at});
  best.start=at+size;
  this.allocations.push({owner,start:at,end:at+size});
  return at;
 }
 // A failed packing strategy must not consume reservations in the next attempt.
 attempt(fn){
  const ranges=this.ranges.map(r=>({...r})),count=this.allocations.length;
  try{return fn();}
  catch(error){this.ranges=ranges;this.allocations.length=count;throw error;}
 }
 summary(){
  return {reclaimed:this.reclaimed,free:this.free,allocations:this.allocations,
   ranges:this.ranges.filter(r=>r.start<r.end).sort((a,b)=>a.start-b.start)};
 }
}
