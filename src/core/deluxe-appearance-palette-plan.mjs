// Prototype of exact OBJ palette allocation for visible outfield players.
// Never spend the keeper/number/referee/effects palettes (4..7).
// A full palette is the key, not just the skin; this preserves both kits.
const valid=p=>Array.isArray(p)&&p.length===16&&p.every(v=>Number.isInteger(v)&&v>=0&&v<32768);
const key=p=>p.slice(1).join(','); // index 0 is transparent on OBJ
export function planVisibleAppearance(requests,previous=Array(4).fill(null)){
 if(!Array.isArray(previous)||previous.length!==4||previous.some(p=>p!==null&&!valid(p)))throw Error('Paletas anteriores inválidas.');
 const groups=new Map(),ids=new Set();
 for(const {id,palette} of requests){
  if(typeof id!=='string'||!id||ids.has(id)||!valid(palette))throw Error('Perfil visual inválido ou repetido.');
  ids.add(id);const k=key(palette);if(!groups.has(k))groups.set(k,{palette:palette.slice(),ids:[]});groups.get(k).ids.push(id);
 }
 if(groups.size>4)return {ok:false,required:groups.size,capacity:4,assignments:[],uploads:[]};
 const used=new Set(),assigned=new Map(),slots=previous.map(p=>p?.slice()??null);
 // Retain previous exact assignments before claiming unused slots.
 for(const [k,g] of groups){const i=slots.findIndex((p,j)=>p&&!used.has(j)&&key(p)===k);if(i!==-1){assigned.set(k,i);used.add(i);}}
 const uploads=[];
 for(const [k,g]of groups){if(assigned.has(k))continue;const i=slots.findIndex((_,j)=>!used.has(j));used.add(i);assigned.set(k,i);slots[i]=g.palette;uploads.push({slot:i,words:g.palette.slice()});}
 return {ok:true,required:groups.size,capacity:4,assignments:[...groups].flatMap(([k,g])=>g.ids.map(id=>({id,slot:assigned.get(k)}))),uploads,slots};
}
export function remapOutfieldObjAttribute(attribute,slot){
 if(!Number.isInteger(attribute)||attribute<0||attribute>255||!Number.isInteger(slot)||slot<0||slot>=4)throw Error('Atributo OBJ inválido.');
 // OBJ number/keeper/referee/etc. must stay untouched even for the same actor.
 return ((attribute>>1)&7)<4?(attribute&0xf1)|(slot<<1):attribute;
}
