// Experimental reusable head placement geometry. No editor/ROM writer calls
// this yet: validate the CPU/DMA path before changing supported hair IDs.
import {composeBodyHead} from './plus-bald-player-base.mjs';
const NONE=0xffff;
const planeOffsets=[0,1,16,17];
function checkPixels(pixels,length,label){
 if(pixels?.length!==length||Array.from(pixels).some(v=>!Number.isInteger(v)||v<0||v>15))throw Error(label+' inválido');
}
function pixelAddresses(record){
 const top=record.top/32,tiles=(record.top+record.bottom)/32,width=record.mounted?16:64;
 const height=record.mounted?48:Math.ceil(tiles/8)*8;
 if(!Number.isInteger(top)||!Number.isInteger(tiles)||top<0||tiles<top||record.top+record.bottom+4>=NONE/8)throw Error('Geometria do corpo inválida');
 const map=new Uint16Array(width*height).fill(NONE);
 for(let t=0;t<tiles;t++)for(let y=0;y<8;y++)for(let x=0;x<8;x++){
  const [py,px]=record.mounted?[((t%6)>>1)*16+(t>=6?8:0)+y,t%2*8+x]:[Math.floor(t/8)*8+y,t%8*8+x];
  const byte=t*32+(t<top?2:4)+2*y;
  map[py*width+px]=byte*8+7-x;
 }
 return map;
}
function sourceIndex(i,flip){
 const x=i&7,y=i>>3;
 return (flip&0x80?7-y:y)*8+(flip&0x40?7-x:x);
}
// A map is indexed in native draw order, not flipped source order. Use
// the existing composer as the placement oracle, including priority where
// multiple body tiles overlap and the fallback to transparent body pixels.
export function hairOverlayGeometry(record,pose,baldPixels){
 const addresses=pixelAddresses(record);
 checkPixels(baldPixels,addresses.length,'Corpo');
 const map=new Uint16Array(64).fill(NONE);
 if(!pose.head)return {map,frame:-1,flip:0};
 if(!Number.isInteger(pose.frame)||pose.frame<0||pose.frame>=24)throw Error('Quadro do cabelo inválido');
 const flip=pose.head[3]&0xc0,marker=new Uint8Array(64);
 for(let i=0;i<64;i++){
  const src=sourceIndex(i,flip);
  marker[src]=14;const a=composeBodyHead(record,pose,baldPixels,marker);
  marker[src]=15;const b=composeBodyHead(record,pose,baldPixels,marker);
  marker[src]=0;
  let target=-1;
  for(let at=0;at<a.length;at++)if(a[at]!==b[at]){
   if(target!==-1)throw Error('Um pixel de cabeça atingiu múltiplos destinos');
   target=at;
  }
  if(target!==-1){
   if(addresses[target]===NONE)throw Error('Destino fora dos tiles do corpo');
   map[i]=addresses[target];
  }
 }
 return {map,frame:pose.frame,flip};
}
// Apply directly to a copy of the 4bpp body block with its existing length
// headers. A transparent hair pixel leaves all four body planes untouched.
export function applyHairOverlayGeometry(block,geometry,head){
 if(!(block instanceof Uint8Array)||block.length<4)throw Error('Bloco do corpo inválido');
 checkPixels(head,64,'Cabelo');
 if(!(geometry?.map instanceof Uint16Array)||geometry.map.length!==64||![0,0x40,0x80,0xc0].includes(geometry.flip))throw Error('Mapa de cabeça inválido');
 const out=block.slice(),top=out[0]|out[1]<<8;
 if(top+4>out.length||top%32)throw Error('Cabeçalho superior inválido');
 const bottom=out[top+2]|out[top+3]<<8;
 if(bottom%32||top+bottom+4!==out.length)throw Error('Cabeçalho inferior inválido');
 for(let i=0;i<64;i++){
  const key=geometry.map[i],v=head[sourceIndex(i,geometry.flip)];
  if(key===NONE||v===0)continue;
  const byte=key>>3,bit=1<<(key&7),start=byte<top+2?2:top+4,end=byte<top+2?top+2:out.length;
  if(byte<start||byte+17>=end||(byte-start)%32>14||(byte-start)%2)throw Error('Destino planar inválido');
  for(let p=0;p<4;p++){
   const at=byte+planeOffsets[p];
   out[at]=(out[at]&~bit)|((v>>p&1)?bit:0);
  }
 }
 return out;
}
// Maps depend on the current body geometry, not style or hair color. The
// descriptor remains separate from the 24-frame hair catalog. No ROM bytes
// or assets are emitted; the caller can measure the prospective footprint.
export function planHairOverlayCatalog(records,poses,getBaldPixels){
 const bodies=new Map(records.map(r=>[r.id,r])),bodyPixels=new Map(),maps=[],seen=new Map(),descriptors=[];
 for(const pose of poses){
  const record=bodies.get(pose.body);
  if(!record)throw Error('Corpo não cadastrado: '+pose.body);
  if(!bodyPixels.has(record.id))bodyPixels.set(record.id,getBaldPixels(record));
  const geometry=hairOverlayGeometry(record,pose,bodyPixels.get(record.id));
  const key=geometry.map.join(',');
  let mapId=seen.get(key);
  if(mapId===undefined){mapId=maps.length;seen.set(key,mapId);maps.push(geometry.map);}
  descriptors.push({id:pose.id,mapId,frame:geometry.frame,flip:geometry.flip});
 }
 if(maps.length>=NONE)throw Error('Catálogo de mapas excedido');
 return {maps,descriptors,mapBytes:maps.length*128,descriptorBytes:descriptors.length*5};
}

// Run format for the eventual CPU implementation: each run stores source
// start (0..63), count-1 and direction (bit 7), and packed first destination.
// 0xFF denotes raw 64-word geometry where runs would cost more. No entry
// crosses a transparent destination gap, and draw order is retained.
export function encodeHairGeometryMap(map){
 if(!(map instanceof Uint16Array)||map.length!==64)throw Error('Mapa de cabeça inválido');
 const runs=[];
 for(let i=0;i<64;){
  if(map[i]===NONE){i++;continue;}
  const start=i,key=map[i],step=i+1<64&&map[i+1]===key-1?-1:1;
  i++;
  while(i<64&&map[i]!==NONE&&map[i]===key+(i-start)*step)i++;
  runs.push(start,(i-start-1)|(step<0?128:0),key&255,key>>8);
 }
 if(runs.length>=128)return Uint8Array.from([255,...Array.from(map,v=>[v&255,v>>8]).flat()]);
 return Uint8Array.from([runs.length/4,...runs]);
}
export function decodeHairGeometryMap(bytes){
 if(!(bytes instanceof Uint8Array)||!bytes.length)throw Error('Mapa compactado inválido');
 const map=new Uint16Array(64).fill(NONE),count=bytes[0];
 if(count===255){
  if(bytes.length!==129)throw Error('Mapa bruto inválido');
  for(let i=0;i<64;i++)map[i]=bytes[1+i*2]|bytes[2+i*2]<<8;
  return map;
 }
 if(bytes.length!==1+count*4)throw Error('Tamanho de mapa inválido');
 let next=0;
 for(let i=0;i<count;i++){
  const at=1+i*4,start=bytes[at],control=bytes[at+1],len=(control&63)+1,step=control&128?-1:1,key=bytes[at+2]|bytes[at+3]<<8;
  if(control&64||start<next||start+len>64||key===NONE||key+(len-1)*step<0||key+(len-1)*step>=NONE)throw Error('Trecho de mapa inválido');
  for(let j=0;j<len;j++)map[start+j]=key+j*step;
  next=start+len;
 }
 return map;
}
export function compactHairOverlayCatalog(plan){
 const parts=plan.maps.map(encodeHairGeometryMap);
 const bytes=parts.reduce((n,p)=>n+p.length,0);
 if(bytes>65535)throw Error('Mapas compactados excedem índice de 16 bits');
 const directory=new Uint16Array(parts.length+1),data=new Uint8Array(bytes);
 let at=0;
 for(const [i,part] of parts.entries()){
  directory[i]=at;data.set(part,at);at+=part.length;
 }
 directory[parts.length]=at;
 return {directory,data,bytes:directory.byteLength+data.length};
}
