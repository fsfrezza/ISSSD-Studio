import {PLUS_MAIN_MENU_GLYPHS} from './plus-main-menu-renderer.mjs';
import {screenAdjustmentEnabled} from './deluxe-screen-adjustments.mjs';
import {deluxeTeamAbbreviation} from './deluxe-team-abbreviation.mjs';
import {renderDeluxeTeamAbbreviation} from './deluxe-team-visuals.mjs';
import {effectiveDesign} from './deluxe-screen-designs.mjs';
import {hudPaletteMix,hudTextMask,hudTiles} from './deluxe-hud-raster.mjs';

const word=value=>[value&255,value>>8&255];
const guard=(out,at,data)=>{
 if(at+data.length>out.length||out.subarray(at,at+data.length).some(value=>value!==255))
  throw Error('Estatísticas: reserva ocupada em '+at.toString(16));
 out.set(data,at);
};
const dma=(source,count,target)=>[0xa9,...word(source),0xa2,...word(count),0xa0,...word(target),0x22,0x37,0x8e,0x80];
const preserveBank=[0xa5,0,0x48];
const restoreBank=[0x68,0x85,0];
const setBank=bank=>[0xa9,bank,0,0x85,0];

function applyExtraTime(out){
 const loader=0x5a365,original=[...out.subarray(loader,loader+4)];
 if(original[0]!==0x22)throw Error('Estatísticas: carregador incompatível.');
 // BG3 tile $71 is the first slot after the twelve tall abbreviation tiles.
 const suffixTile=0x71;
 const suffix=Uint8Array.from(['1P','2P'].flatMap(([half,letter])=>{
  const pixels=PLUS_MAIN_MENU_GLYPHS[half].map((row,y)=>
   (row<<15)|(PLUS_MAIN_MENU_GLYPHS[letter][y]<<9));
  return [16,8,0].flatMap(shift=>pixels.flatMap((row,y)=>{
   const shadow=((row>>1)|(pixels[y-1]??0))&~row;
   return [row>>shift&255,shadow>>shift&255];
  }));
 }));
 guard(out,0x57900,suffix);
 guard(out,0x57970,[...original,...preserveBank,...setBank(0x8a),
  ...dma(0xf900,suffix.length,0x5000+suffixTile*8),...restoreBank,0x6b]);
 out.set([0x22,0x70,0xf9,0x8a],loader);
 // Periods 2 and 3 are the two extra-time halves. Replace their label
 // in the queued row, leaving the native separator and clock in place.
 const at=0x120db4;
 if([0xa9,0,0,0x22,0x17,0x8e,0x80].some((v,i)=>out[at+i]!==v))
  throw Error('Histórico de gols: marcador do período incompatível.');
 const draw=[];
 for(let tile=0;tile<3;tile++){
  draw.push(0xa5,0x18,0x89,0,0x10,0xf0,5,0xa9,suffixTile+3+tile,0x20,
   0x80,3,0xa9,suffixTile+tile,0x20,0x22,0x17,0x8e,0x80);
 }
 const rewind=[0xa5,0x4a,0x38,0xe9,6,0,0x85,0x4a];
 // Labels come from the native three-cell period descriptors, including
 // translated descriptors that use a blank in the third cell.
 guard(out,0x579a0,[0xa5,0x18,0x89,0,0x20,0xf0,rewind.length+draw.length,
  ...rewind,...draw,0xa9,0,0,0x5c,0x17,0x8e,0x80]);
 out.set([0x22,0xa0,0xf9,0x8a,0xea,0xea,0xea],at);
}

export function applyDeluxeStatisticsSides(out,changes,themedHeader=false,options){
 if(!changes.structure)return;
 if(screenAdjustmentEnabled(changes,'extraTimeLabels'))applyExtraTime(out);
 if(!screenAdjustmentEnabled(changes,'statisticsLayout'))return;
 const table=options?.romSpace?.take('Siglas',128*128,2)??0x2a0800;
 const bank=128|(table>>>15);
 // Each team has three 8-pixel cells per row. Repeat scanlines to match
 // the two rows occupied by its flag. The fourth cell is padding.
 const records=new Uint8Array(128*128),d=effectiveDesign(changes,'match-statistics'),p=d.palette;
 const header=hudPaletteMix(p.header,[p.panel,p.text,p.shadow]);
 for(const [team,entry] of changes.structure.teams.entries()){
  if(themedHeader){
   const mask=hudTextMask(deluxeTeamAbbreviation(entry),24,16,Math.min(14,Math.round(d.size/10)),d.font,options?.canvasFactory),pixels=new Uint8Array(24*16);
   for(let y=0;y<16;y++)for(let x=0;x<24;x++){const i=y*24+x,shade=d.shadow&&(x>0&&mask[i-1]||y>0&&mask[i-24]);pixels[i]=mask[i]?2:shade?3:header(x,y);}
   records.set(hudTiles(pixels,24,16),team*128);continue;
  }
  const small=renderDeluxeTeamAbbreviation(deluxeTeamAbbreviation(entry));
  for(let y=0;y<16;y++)for(let x=0;x<3;x++){
   const source=x*16+(y>>1)*2,target=team*128+((y>>3)*3+x)*16+(y&7)*2;
   const bits=(small[source]<<8)|small[source+16];
   const outline=(small[source+1]<<8)|small[source+17];
   const ink=bits>>3&255;
   records[target]=themedHeader?~ink&255:ink;
   records[target+1]=themedHeader?ink:outline>>3&255;
  }
 }
 guard(out,table,records);
 const code=[...preserveBank,...setBank(bank)];
 const vram=0x5328,firstTile=(vram-0x5000)>>3;
 for(const [side,x] of [5,24].entries()){
  // Use the same home/away ordering as the native statistics header.
  const first=side===0?0x0d:0x0e,other=side===0?0x0e:0x0d;
  code.push(0xad,0xa4,0x0d,0x30,5,0xad,0xa0,first,0x80,3,0xad,0xa0,other);
  // Team number is stored doubled; shift by six to address 128-byte records.
  code.push(0x29,0xfe,0,...Array(6).fill(0x0a),0x18,0x69,...word(0x8000|(table&32767)),
   0xa2,96,0,0xa0,...word(vram+side*48),0x22,0x37,0x8e,0x80);
  for(let y=0;y<2;y++){
   code.push(0xa0,...word(0x5840+x+y*32),0x22,0xe8,0x8d,0x80);
   for(let c=0;c<3;c++)code.push(0xa9,firstTile+side*6+y*3+c,themedHeader?0x2c:0x20,0x22,0x17,0x8e,0x80);
   code.push(0x22,0x22,0x8e,0x80);
  }
 }
 code.push(...restoreBank,0xa9,0x63,0,0x6b);
 const codeAt=options?.romSpace?.take('Siglas',code.length,2)??0x2a4800;
 guard(out,codeAt,code);
 if([0x20,0xa8,0xa5,0xa9,0x63,0].some((v,i)=>out[0x5a385+i]!==v))
  throw Error('Estatísticas: cabeçalho incompatível.');
 out.set([0x22,...word(0x8000|(codeAt&32767)),128|(codeAt>>>15),0xea,0xea],0x5a385);
 out.set([0x18,0xe8],0x5a8ed);
 // Keep all three digits available and move the units under the team abbreviation.
 for(const [at,original,column] of [[0x5a62a,0xa7,0xa4],[0x5a64f,0xb5,0xb8]]){
  if(out[at]!==0xa9||out[at+1]!==original||out[at+2]!==0x58)
   throw Error('Estatísticas: coluna numérica incompatível.');
  out[at+1]=column;
 }
}
