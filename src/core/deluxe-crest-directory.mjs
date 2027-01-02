// Experimental storage directory only. No SNES rendering hook is installed here.
import {encodeCrest4bpp} from './deluxe-crest-4bpp.mjs';
import {deluxeTeamIdentity} from './deluxe-team-identity.mjs';
import {identityEntry} from './deluxe-identity-assets.mjs';
const ENTRY=544, TABLE_SIZE=60*3, BANK=0x8000;
export const CREST_RECORD_BYTES=ENTRY;
export const CREST_DIRECTORY_BYTES=TABLE_SIZE;
const cpu=pc=>0x800000|((pc>>>15)<<16)|0x8000|(pc&0x7fff);
const free=(rom,from,n)=>rom.subarray(from,from+n).every(x=>x===0xff);
// Encode 60 indexed crests (or transparent placeholders) and relocate by bank.
// Does not alter source ROM or share the formation-photo allocation.
export function stageDeluxeCrestDirectory(rom,project,{begin=0x380000,end=0x400000,romSpace}={}){
 if(!(rom instanceof Uint8Array)||rom.length!==0x400000)throw Error('Escudos exigem ROM expandida de 4MB');
 if(begin%BANK||end%BANK||begin<0x200000||end>rom.length||begin>=end)throw Error('Região de escudos inválida');
 const output=rom.slice(),occupied=[],records=[],slots=project.changes.structure?.teams??[];
 if(slots.length>60)throw Error('O projeto excede 60 equipes');
 function allocate(n){
  const reused=romSpace?.take('Escudos',n)??null;
  if(reused!==null){
   if(!free(output,reused,n))throw Error('Espaço da abertura já ocupado.');
   occupied.push([reused,reused+n]);
   return reused;
  }
  for(let bank=begin;bank<end;bank+=BANK){
   for(let at=bank;at+n<=bank+BANK;at+=2){
    if(occupied.some(([s,e])=>at<e&&at+n>s))continue;
    if(free(output,at,n)){occupied.push([at,at+n]);return at;}
   }
  }
  throw Error('Região de escudos insuficiente, sem sobrescrever dados de outros patches');
 }
 const table=new Uint8Array(TABLE_SIZE).fill(0xff);
 for(let slot=0;slot<60;slot++){
  const id=deluxeTeamIdentity(slot,project.changes.structure).plusId;
  const entry=project.changes.identityAssets?.enabled===false?null:identityEntry(project.changes,id);
  const crest=entry?.useCrest!==false?entry?.crest:null;
  if(!crest)continue;
  const {tiles,palette}=encodeCrest4bpp(crest),record=new Uint8Array(ENTRY);
  record.set(tiles);record.set(palette,512);
  const at=allocate(ENTRY),addr=cpu(at);
  output.set(record,at);table.set([addr&255,(addr>>8)&255,(addr>>16)&255],slot*3);
  records.push({slot,id,pc:at,cpu:addr});
 }
 const directoryAt=allocate(TABLE_SIZE);
 output.set(table,directoryAt);
 return {rom:output,directoryPc:directoryAt,directoryCpu:cpu(directoryAt),records,occupied};
}
