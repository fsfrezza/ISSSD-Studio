import {konamiLzCompress,konamiLzDecompress} from './konami-lz.mjs';
import {TITLE_FONT_ROWS} from './title-font-glyphs.mjs';
export const TITLE_FONT_DESCRIPTOR=0x1199a,TITLE_FONT_RESERVE=0x1fe000;
export function titleGlyphTile(char,custom={}){const rows=custom[char]??TITLE_FONT_ROWS[char];if(!Array.isArray(rows)||rows.length!==8||rows.some(v=>!Number.isInteger(v)||v<0||v>255))throw Error('Fonte: desenho indisponível para '+char+'. Digite esse caractere no Editor para gerar o desenho.');const out=new Uint8Array(32);for(let y=0;y<8;y++)for(let plane=0;plane<4;plane++)out[(plane>>1)*16+y*2+(plane&1)]=rows[y];return out;}
export function styleTitleCreditTile(tile,{foreground=false,shadow=false}={}){
 const pixels=new Uint8Array(64),result=new Uint8Array(32);
 for(let y=0;y<8;y++)for(let x=0;x<8;x++)for(let plane=0;plane<4;plane++)pixels[y*8+x]|=((tile[(plane>>1)*16+y*2+(plane&1)]>>(7-x))&1)<<plane;
 for(let y=0;y<8;y++)for(let x=0;x<8;x++){const v=pixels[y*8+x],value=v?(foreground?1:v):shadow&&x>0&&y>0&&pixels[(y-1)*8+x-1]?2:0;for(let plane=0;plane<4;plane++)if(value&(1<<plane))result[(plane>>1)*16+y*2+(plane&1)]|=1<<(7-x);}
 return result;
}
export function applyTitleFont(out,base,texts,stock,custom={},style,romSpace){const chars=[...new Set(texts.flatMap(t=>[...t]).filter(c=>c!==' '))];if(chars.length>31)throw Error('A fonte da abertura comporta até 31 caracteres diferentes somando as duas linhas.');const used=new Set(chars.map(c=>stock[c]).filter(c=>c!==undefined)),free=Array.from({length:31},(_,i)=>224+i).filter(i=>!used.has(i)&&!(i>=0xf4&&i<=0xfb)),map={...stock},extra=chars.filter(c=>stock[c]===undefined);if(extra.length>free.length)throw Error('A fonte possui 31 slots, incluindo os reservados para PRESS START. Reduza os caracteres diferentes dos rodapés.');
 if(!extra.length&&!style?.foreground&&!style?.shadow)return map;
 const ptr=base[TITLE_FONT_DESCRIPTOR]|base[TITLE_FONT_DESCRIPTOR+1]<<8|base[TITLE_FONT_DESCRIPTOR+2]<<16,pc=((ptr>>>16)&127)*32768+(ptr&32767),native=konamiLzDecompress(base,pc);if(native.data.length!==992)throw Error('Fonte original não reconhecida');const data=native.data.slice();extra.forEach((c,i)=>{map[c]=free[i];data.set(titleGlyphTile(c,custom),(free[i]-224)*32);});if(style?.foreground||style?.shadow)for(const c of chars){const i=(map[c]-224)*32;data.set(styleTitleCreditTile(data.slice(i,i+32),style),i);}
 const packed=konamiLzCompress(data),check=konamiLzDecompress(packed).data;if(!data.every((v,i)=>v===check[i]))throw Error('Falha na conversão da fonte');let dest=pc;
 if(packed.length>native.compressedSize){dest=romSpace?.take('Fonte do título',packed.length)??TITLE_FONT_RESERVE;if(dest===TITLE_FONT_RESERVE&&(packed.length>2048||!base.slice(dest,dest+2048).every(v=>v===255)))throw Error('Fonte ampliada: reserva de espaço ocupada');const address=((dest>>>15)|128)<<16|(dest&32767)|32768;for(let i=0;i<3;i++)out[TITLE_FONT_DESCRIPTOR+i]=address>>>(i*8)&255;}
 out.set(packed,dest);return map;}
