// Plus helper generators adapted to sixty Deluxe slots and a nonoverlapping flag table.
const cpu=p=>((128+(p>>>15))<<16)|32768|(p&32767),word=v=>[v&255,v>>>8&255],long=v=>[...word(v),v>>>16&255];
export const GOALKEEPER_SKIN_FLAGS=0x2A6800;
class Code{constructor(){this.b=[];this.labels={};this.refs=[];}put(...v){this.b.push(...v);return this;}label(n){this.labels[n]=this.b.length;return this;}branch(op,n){if(op!==0x80)this.put(({0xD0:0xF0,0xF0:0xD0,0x90:0xB0,0xB0:0x90})[op],3);this.put(0x82);this.refs.push([this.b.length,n]);return this.put(0,0);}finish(){for(const[at,n]of this.refs){const d=this.labels[n]-at-2;this.b[at]=d&255;this.b[at+1]=d>>8&255;}return Uint8Array.from(this.b);}}
export function goalkeeperPaletteHelper(mode){
 if(!['side1','side2','preview'].includes(mode))throw Error('Modo inválido.');const c=new Code();
 // Keep native args and flags. The original caller's PHD in Skills is 16,S below these saves.
 c.put(0x8B,0xDA,0x5A,0x08,0x48,0xD8,0xAA,0xBF,...long(0x819176),0x48,0xA3,8,0x29,255,0,0xC9,120,0).branch(0xB0,'invalid');
 // Native X is teamId*2. X*10 = teamId*20, without touching live WRAM scratch.
 c.put(0x0A,0x48,0x0A,0x0A,0x18,0x63,1,0xFA,0x48);
 if(mode==='preview')c.put(0xA3,16,0x18,0x69,0x34,0,0xAA,0xBF,...long(0x7E0000));else c.put(0xAF,...long(mode==='side1'?0x7E3F90:0x7E3FA4));
 c.put(0x29,31,0,0xC9,20,0).branch(0xB0,'invalidTeam').put(0x18,0x63,1,0xFA);
 // Resolve the shared palette and restore bit 15 for LoROM addressing.
 c.put(0x0A,0xAA,0xBF,...long(cpu(GOALKEEPER_SKIN_FLAGS)),0x09,0,0x80,0xAA,0x7A,0x68,0x28,0xF4,0xD4,0,0xAB,0x28,0xA9,21,0,0x54,0x7E,0xD4,0x7A,0xFA,0xAB,0x6B);
 c.label('invalidTeam').put(0x68);c.label('invalid').put(0x68,0x68,0x28,0x7A,0xFA,0xAB,0x5C,0xEF,0xD0,0x8B);
 const data=c.finish();if(data.length>512)throw Error('Helper excede reserva.');return data;
}
// Run the native skin routine first: it also changes registers, flags and DP
// scratch used by the caller. Then reapply an explicit palette while retaining
// the exact post-native context. Merely skipping the call violates that ABI.
export function goalkeeperSkinHelper(){const c=new Code();
 // Original args X/Y/A, native call, then post-native P/DB/X/Y/A.
 c.put(0xDA,0x5A,0x48,0x22,0x10,0xD1,0x8B,0x08,0x8B,0xDA,0x5A,0x48,0xD8,
  0xA3,13,0x29,255,0,0xC9,120,0).branch(0xB0,'done');
 c.put(0x0A,0x48,0x0A,0x0A,0x18,0x63,1,0xFA,0x48,0xA3,11,0x29,255,0,0xC9,20,0).branch(0xB0,'drop');
 c.put(0x18,0x63,1,0xFA,0x48,0x0A,0xAA,0xBF,...long(cpu(GOALKEEPER_SKIN_FLAGS)),0x89,0,0x80).branch(0xF0,'drop');
 // Original Y is the side offset (0/4); native destinations are 30/34.
 c.put(0xA3,13,0x18,0x69,0x30,0,0xAA,0xBF,...long(0x819176),0x48,0xA3,3,
  0x0A,0xAA,0xBF,...long(cpu(GOALKEEPER_SKIN_FLAGS)),0x09,0,0x80,0xAA,0x7A,0x68,0xF4,0xD4,0,0xAB,0x28,0xA9,21,0,0x54,0x7E,0xD4).branch(0x80,'done');
 c.label('drop').put(0x68);c.label('done');
 // Compact the saved post-native frame over the six bytes of original args.
 // Copy backwards so overlapping source words remain intact; no WRAM scratch.
 for(const offset of[7,5,3,1])c.put(0xA3,offset,0x83,offset+6);
 c.put(0x68,0x68,0x68,0x68,0x7A,0xFA,0xAB,0x28,0x6B);
 const data=c.finish();if(data.length>512)throw Error('Helper de pele excede reserva.');return data;
}
