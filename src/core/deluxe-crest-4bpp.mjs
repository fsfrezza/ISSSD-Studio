// Standalone lossless SNES OBJ/BG 4bpp planar codec for a 32x32 indexed crest.
// Does not change any runtime ROM table, VRAM mapping or palette loader.
export const CREST_WIDTH=32;
export const CREST_HEIGHT=32;
export const CREST_TILE_COUNT=16;
export const CREST_BYTES=512;
export const CREST_PALETTE_BYTES=32;

export function encodeCrest4bpp(crest){
 if(!crest||crest.width!==32||crest.height!==32||!Array.isArray(crest.pixels)||crest.pixels.length!==1024||!Array.isArray(crest.colors)||crest.colors.length<2||crest.colors.length>16)throw Error('Escudo 32×32 inválido');
 if(crest.pixels.some(v=>!Number.isInteger(v)||v<0||v>=crest.colors.length)||crest.colors.some(v=>!Number.isInteger(v)||v<0||v>32767))throw Error('Índices ou paleta do escudo inválidos');
 const tiles=new Uint8Array(CREST_BYTES);
 for(let ty=0;ty<4;ty++)for(let tx=0;tx<4;tx++){
  const at=(ty*4+tx)*32;
  for(let y=0;y<8;y++)for(let x=0;x<8;x++){
   const color=crest.pixels[(ty*8+y)*32+tx*8+x],mask=1<<(7-x);
   for(let plane=0;plane<4;plane++)if((color>>plane)&1)tiles[at+(plane>>1)*16+y*2+(plane&1)]|=mask;
  }
 }
 const palette=new Uint8Array(CREST_PALETTE_BYTES);
 for(let i=0;i<crest.colors.length;i++){const v=crest.colors[i];palette[2*i]=v&255;palette[2*i+1]=v>>8;}
 return {tiles,palette};
}

export function decodeCrest4bpp(tiles,palette){
 if(tiles.length!==512||palette.length!==32)throw Error('Dados gráficos 4bpp inválidos');
 const pixels=Array(1024).fill(0);
 for(let ty=0;ty<4;ty++)for(let tx=0;tx<4;tx++){
  const at=(ty*4+tx)*32;
  for(let y=0;y<8;y++)for(let x=0;x<8;x++){
   let v=0;
   for(let plane=0;plane<4;plane++)v|=((tiles[at+(plane>>1)*16+y*2+(plane&1)]>>(7-x))&1)<<plane;
   pixels[(ty*8+y)*32+tx*8+x]=v;
  }
 }
 return {width:32,height:32,pixels,colors:Array.from({length:16},(_,i)=>palette[2*i]|(palette[2*i+1]<<8))};
}
