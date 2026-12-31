// The native bracket owns scrolling, flags, trophy and advancement.
// Wallpaper and palettes, plus optional new panel geometry, before native fade-in.
import {cupGroupVisual,cupGroupColors,cupGroupPalette,validateCupGroupVisual,compileCupPaletteWords} from './deluxe-cup-group-visual.mjs';
import {DESIGN_SCREENS,effectiveDesign} from './deluxe-screen-designs.mjs';
export function copyCupBracketStyle(changes,id){
 if(!Object.hasOwn(DESIGN_SCREENS,id))throw Error('Tela de origem inválida.');
 const source=effectiveDesign(changes,id),current=cupBracketVisual(changes);
 return {...current,style:current.style==='original'?'clean':current.style,theme:source.theme,inherit:false,colors:Object.fromEntries(['background','panel','border'].map(k=>[k,source.palette[k]]))};
}
export const CUP_BRACKET_FADE_CALL=0x85d329;
export const CUP_BRACKET_FADE_ORIGINAL=Object.freeze([0x22,0x70,0x86,0x85]);
export const CUP_BRACKET_WORKSPACE=0x1c00;
const asGroup=c=>({...c,cupGroupVisual:c.cupBracketVisual});
export const cupBracketVisual=c=>cupGroupVisual(asGroup(c));
export const cupBracketColors=c=>cupGroupColors(asGroup(c));
export const CUP_BRACKET_GEOMETRIES=Object.freeze({original:'Retângulos nativos',rounded:'Cartões com cantos arredondados',underline:'Cartões com linha inferior'});
export const cupBracketGeometry=c=>c.cupBracketVisual?.geometry??'original';
export const cupBracketVisualActive=c=>cupBracketVisual(c).style!=='original'||cupBracketGeometry(c)!=='original';
export function validateCupBracketVisual(v){
 try{if(v===undefined)return;const {geometry,...visual}=v;validateCupGroupVisual(visual,{},1,{});if(geometry!==undefined&&!Object.hasOwn(CUP_BRACKET_GEOMETRIES,geometry)||Object.keys(v.colors).some(k=>!['background','panel','border'].includes(k)))throw Error();}
 catch{throw Error('Copa do Mundo: configuração visual do chaveamento inválida.');}
}
export function cupBracketPalette(c){
 if(cupBracketVisual(c).style==='original')return [];
 const p=cupBracketColors(c),words=cupGroupPalette(asGroup(c)).filter(([i])=>i===0||i>=0x11&&i<=0x1f);
 const shade=(hex,t)=>[1,3,5].reduce((v,i,k)=>v|(Math.round(parseInt(hex.slice(i,i+2),16)*t*31/255)<<(5*k)),0);
 // Captured native BG palette 7: 71–77 are the empty matchup
 // panels; 78–7e are the connector lines. Preserve 7f and every OBJ.
 for(const [i,k,t] of [[0x71,'border',1],[0x72,'panel',1],[0x73,'border',.72],[0x74,'border',.35],[0x75,'panel',1],[0x76,'panel',.87],[0x77,'panel',.72]])words.push([i,shade(p[k],t)]);
 for(let i=0x78;i<=0x7e;i++)words.push([i,shade(p.border,cupBracketVisual(c).style==='contrast'?1:1-(i-0x78)*.09)]);
 return words;
}
// Four original-pattern slots: left/top, middle/top, left/bottom,
// middle/bottom. The native map mirrors the left edge for the right side.
// All connectors (39–50), text and flags are untouched.
export function cupBracketGeometryTiles(geometry){
 if(geometry==='original')return new Uint8Array();
 if(!Object.hasOwn(CUP_BRACKET_GEOMETRIES,geometry))throw Error('Geometria do chaveamento inválida.');
 const out=new Uint8Array(128);
 for(let t=0;t<4;t++)for(let y=0;y<8;y++)for(let x=0;x<8;x++){
  const row=y+(t>=2?8:0),left=t%2===0,edge=Math.min(row,15-row);
  let color=0;
  if(geometry==='underline'){
   if(row===14)color=1;
   if(row===15)color=4;
  }else{
   const inset=[3,2,1,0][Math.min(edge,3)];
   if(!left||x>=inset)color=edge===0||left&&x===inset?1:row<8?2:6;
  }
  const at=t*32+y*2;
  for(let p=0;p<4;p++)if(color&(1<<p))out[at+(p>>1)*16+(p&1)]|=1<<(7-x);
 }
 return out;
}
const word=n=>[n&255,n>>>8&255],long=n=>[...word(n),n>>>16&255];
function geometryDma(source){
 // Native VBlank queue: $48 points at its next 10-byte record.
 // Match the bounds used by the verified competition-presentation hook.
 const code=[0xda,0xaf,0x48,0,0x7e,0xc9,0,0x32,0xb0,3,0x82,0,0,0xc9,0xf6,0x35,0x90,3,0x82,0,0,0xaa];
 for(const [i,v]of [0x80|((source>>>16)<<8),0x1801,0x2230,source&65535,128].entries())code.push(0xa9,...word(v),0x9f,...long(0x7e0000+i*2));
 code.push(0x8a,0x18,0x69,10,0,0x8f,0x48,0,0x7e);
 for(const at of [11,19])code.splice(at,2,...word(code.length-at-2));
 code.push(0xfa);
 return code;
}
export function compileCupBracketFade(changes,codeCpu=0){
 const prefix=[0x08,0xc2,0x20,0x48,...compileCupPaletteWords(cupBracketPalette(changes))],tail=[0x68,0x28,0x5c,...CUP_BRACKET_FADE_ORIGINAL.slice(1)];
 const tiles=cupBracketGeometryTiles(cupBracketGeometry(changes));
 if(!tiles.length)return Uint8Array.from([...prefix,...tail]);
 if(!codeCpu)throw Error('Geometria do chaveamento: endereço da rotina necessário.');
 const data=codeCpu+prefix.length+geometryDma(0).length+tail.length;
 if((data>>>16)!==(codeCpu>>>16)||(data&65535)+tiles.length>65536)throw Error('Geometria do chaveamento: dados atravessam banco.');
 return Uint8Array.from([...prefix,...geometryDma(data),...tail,...tiles]);
}
