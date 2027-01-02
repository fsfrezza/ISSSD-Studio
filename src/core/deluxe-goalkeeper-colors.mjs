import {goalkeeperPaletteHelper,goalkeeperSkinHelper} from './deluxe-goalkeeper-palette-helpers.mjs';
import {deluxeVisualRow,deluxePlayerPalette} from './deluxe-visual-preview.mjs';
const cpu=p=>0x800000|((p>>15)<<16)|32768|(p&32767),l=n=>[n&255,n>>8&255,n>>16&255];
export function applyDeluxeGoalkeeperColors(input,base,project,romSpace){if(!Object.values(project.changes.players??{}).some(p=>p.appearance?.colors))return input;const n=project.changes.structure?.teams.length??36,out=new Uint8Array(0x400000).fill(255);out.set(input);
 // Each directory word stores a bank-relative offset and a custom-colors bit.
 const data=[],flags=new Uint8Array(60*20*2),offsets=new Map();
 for(let t=0;t<n;t++){
  const normal=deluxePlayerPalette(deluxeVisualRow(base,project,t),0,true).slice(1);
  for(let p=0;p<20;p++){
   const custom=project.changes.players?.[t+':'+p]?.appearance?.colors;
   const colors=custom??normal,key=colors.join(','),at=(t*20+p)*2;
   if(!offsets.has(key)){
    offsets.set(key,data.length);
    for(let i=0;i<11;i++)data.push(colors[i]&255,colors[i]>>8);
   }
   const offset=offsets.get(key);
   flags[at]=offset&255;flags[at+1]=(offset>>8)|(custom?128:0);
  }
 }
 const start=0x2a6800-data.length;
 if(start<0x2a4a00)throw Error('Paletas de goleiro excedem a reserva disponível.');
 for(let i=0;i<n*40;i+=2){
  const ptr=(flags[i]|flags[i+1]<<8)+(start&32767);
  flags[i]=ptr&255;flags[i+1]=ptr>>8;
 }
 const writes=[[start,Uint8Array.from(data)],[0x2a6800,flags]];
 const addHelper=(site,fallback,bytes)=>{
  const at=romSpace?.take('Goleiros',bytes.length,2)??fallback;
  writes.push([at,bytes],[site,Uint8Array.from([0x22,...l(cpu(at))])]);
 };
 for(const[site,helper,mode]of[[0x5d076,0x2a7200,'side1'],[0x5d090,0x2a7400,'side2'],[0xc78fd,0x2a7600,'preview']]){if([0x22,0xef,0xd0,0x8b].some((v,i)=>out[site+i]!==v))throw Error('Aparência do goleiro: leitor de paleta ocupado');addHelper(site,helper,goalkeeperPaletteHelper(mode));}for(const[site,helper]of[[0x5d081,0x2a7800],[0x5d09b,0x2a7a00],[0xc790c,0x2a7c00]]){if([0x22,0x10,0xd1,0x8b].some((v,i)=>out[site+i]!==v))throw Error('Aparência do goleiro: leitor de pele ocupado');addHelper(site,helper,goalkeeperSkinHelper());}for(const[at,b]of writes){if(at>=0x2a0000&&out.slice(at,at+b.length).some(v=>v!==255))throw Error('Aparência do goleiro: reserva ocupada');out.set(b,at);}out[0x7fd7]=12;return out;
}
