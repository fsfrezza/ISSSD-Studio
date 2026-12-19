// Experimental DMA layout plan for a 32x32 4bpp crest inside the selection
// screen's existing OBJ tile region. This is NOT a 65816 ROM hook.
// SNES OBJ 16x16 uses tile-row stride 16; each 8x8 tile is 32 bytes in 4bpp.
import {encodeCrest4bpp, CREST_BYTES} from './deluxe-crest-4bpp.mjs';

export const SELECTION_CREST_TILE_BASE_WORD=0x7400;
export const SELECTION_CREST_VRAM_WORD_STRIDE=0x100;
export const SELECTION_CREST_DMA_ROW_BYTES=128;

export function crestVramDmaPlan(crest,{baseWord=SELECTION_CREST_TILE_BASE_WORD}={}){
 if(!Number.isInteger(baseWord)||baseWord<0||baseWord+3*SELECTION_CREST_VRAM_WORD_STRIDE+64>0x8000)throw Error('Destino de VRAM fora do limite');
 const {tiles,palette}=encodeCrest4bpp(crest);
 if(tiles.length!==CREST_BYTES)throw Error('Escudo 4bpp incompleto');
 const rows=Array.from({length:4},(_,y)=>({
  sourceOffset:y*SELECTION_CREST_DMA_ROW_BYTES,
  vramWord:baseWord+y*SELECTION_CREST_VRAM_WORD_STRIDE,
  bytes:tiles.slice(y*SELECTION_CREST_DMA_ROW_BYTES,(y+1)*SELECTION_CREST_DMA_ROW_BYTES)
 }));
 return {rows,palette};
}

// Emulate the four transfers to prove the tile address layout independent of
// any SNES emulator or future 65816 implementation.
export function simulateCrestVram(plan,{baseWord=SELECTION_CREST_TILE_BASE_WORD}={}){
 const memory=new Uint8Array(0x10000);
 for(const row of plan.rows){
  const at=row.vramWord*2;
  if(row.bytes.length!==128||at+128>memory.length)throw Error('DMA inválido');
  memory.set(row.bytes,at);
 }
 // Read the sparse destination tile rows back into the original packed 512B.
 const packed=new Uint8Array(CREST_BYTES);
 for(let y=0;y<4;y++){
  const at=(baseWord+y*SELECTION_CREST_VRAM_WORD_STRIDE)*2;
  packed.set(memory.subarray(at,at+128),y*128);
 }
 return {memory,packed};
}
