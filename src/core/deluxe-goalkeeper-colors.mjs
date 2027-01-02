import {goalkeeperPaletteHelper,goalkeeperSkinHelper} from './deluxe-goalkeeper-palette-helpers.mjs';
import {deluxeVisualRow,deluxePlayerPalette} from './deluxe-visual-preview.mjs';
const cpu=p=>0x800000|((p>>15)<<16)|32768|(p&32767),l=n=>[n&255,n>>8&255,n>>16&255];
export function applyDeluxeGoalkeeperColors(input,base,project,romSpace){if(!Object.values(project.changes.players??{}).some(p=>p.appearance?.colors))return input;const n=project.changes.structure?.teams.length??36,out=new Uint8Array(0x400000).fill(255);out.set(input);const data=new Uint8Array(60*20*22),flags=new Uint8Array(60*20*2);for(let t=0;t<n;t++){const normal=deluxePlayerPalette(deluxeVisualRow(base,project,t),0,true).slice(1);for(let p=0;p<20;p++){const custom=project.changes.players?.[t+':'+p]?.appearance?.colors,colors=custom??normal,at=(t*20+p)*22;if(custom)flags[(t*20+p)*2]=1;colors.forEach((v,i)=>{data[at+i*2]=v&255;data[at+i*2+1]=v>>8;});}}
 const writes=[[0x2a0000,data],[0x2a6800,flags]];
 const addHelper=(site,fallback,bytes)=>{
  const at=romSpace?.take('Goleiros',bytes.length,2)??fallback;
  writes.push([at,bytes],[site,Uint8Array.from([0x22,...l(cpu(at))])]);
 };
 for(const[site,helper,mode]of[[0x5d076,0x2a7200,'side1'],[0x5d090,0x2a7400,'side2'],[0xc78fd,0x2a7600,'preview']]){if([0x22,0xef,0xd0,0x8b].some((v,i)=>out[site+i]!==v))throw Error('Aparência do goleiro: leitor de paleta ocupado');addHelper(site,helper,goalkeeperPaletteHelper(mode));}for(const[site,helper]of[[0x5d081,0x2a7800],[0x5d09b,0x2a7a00],[0xc790c,0x2a7c00]]){if([0x22,0x10,0xd1,0x8b].some((v,i)=>out[site+i]!==v))throw Error('Aparência do goleiro: leitor de pele ocupado');addHelper(site,helper,goalkeeperSkinHelper());}for(const[at,b]of writes){if(at>=0x2a0000&&out.slice(at,at+b.length).some(v=>v!==255))throw Error('Aparência do goleiro: reserva ocupada');out.set(b,at);}out[0x7fd7]=12;return out;
}
