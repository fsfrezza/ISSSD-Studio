import {mixedScreenEnabled} from './deluxe-selection-runtime.mjs';

export function applyDeluxeMatchHeaders(out,changes){
 if(!changes.structure||!mixedScreenEnabled(changes.selectionLayoutApplied,'handicapHeader'))return;
 // Swap the narrow sprite names for the tall font already used
 // by the match summary. All condition controls retain their positions.
 const site=0x3b003;
 const native=[0x46,0x58,0x48,0x20,0x32,0x5c,0x20,0x5a,0xa8,0x20,0x50,0x8c,0x20,0x56,0x78,0x20];
 if(native.some((value,index)=>out[site+index]!==value))throw Error('Vantagem: cabeçalho incompatível.');
 const header=[0x30,0x58,0x18,0x20,0x32,0x34,0x20,0x5a,0xd0,0x20,0x50,0xb4,0x20,0x56,0x78,0x35];
 // Copy the script to make room for two tall-name commands.
 const start=0x3afa2,end=0x3b027,copy=0x3fdb0;
 const panel=out.slice(start,site);
 // Shift the condition tiles and labels one row. The controller instructions
 // below the panel stay on their original rows.
 for(const offset of [0x3afb6,0x3afc4,0x3afca,0x3afd0,0x3afd6,0x3afe2,0x3afe9,0x3aff0,0x3aff6]){
  const at=offset-start,value=(panel[at]|panel[at+1]<<8)+0x20;
  panel.set([value&255,value>>8],at);
 }
 const data=Uint8Array.from([...panel,...header,0x34,0x28,0x35,0x54,0xa8,0x35,...out.subarray(site+16,end)]);
 if(out.subarray(copy,copy+data.length).some(value=>value!==0xff))throw Error('Vantagem: reserva ocupada.');
 out.set(data,copy);
 const pointer=0x347e1;
 if(out[pointer]!==0xa2||out[pointer+1]!==0xaf)throw Error('Vantagem: ponteiro incompatível.');
 out.set([copy&255,(copy>>8)&255],pointer);
 // Keep the controller glyph beside the corresponding 1P/2P marker.
 if([0x30,0x1f,0xbf,0x1f].some((value,index)=>out[0x3a08d+index]!==value))
  throw Error('Vantagem: posições dos controles incompatíveis.');
 out.set([0x08,0x1f,0xe8,0x1f],0x3a08d);
 // Move the top edge down one tile row, keeping the bottom in place.
 const rectangle=[0x42,0xd2,0x1d,0x09];
 out.set(rectangle,0x3acb0);
 // The hour cursor relocates the native rectangle table before this step.
 if(out[0x29129+1]===0xa0&&out[0x29129+2]===0xfc)out.set(rectangle,0x3fcd0);
 out[0xd561]+=8;out[0xd564]-=8;
 out[0x323bd]+=8;
 for(const offset of [0x3a077,0x3a079,0x3a050,0x3a067,0x3620f,0x36220,0x3622a])out[offset]+=8;
 for(const offset of [0xdcfa,0xdcfc])out[offset]+=0x20;
}
