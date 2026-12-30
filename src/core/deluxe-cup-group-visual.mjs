// Native group-table style. The four-team matrix and standings remain the
// original state machine. BG palettes and the name-only OBJ palette entries
// are edited independently; flag palettes and other scenes are untouched.
import {DESIGN_PALETTES} from './deluxe-screen-designs.mjs';
export const CUP_GROUP_STYLES={original:'Original corrigida',textured:'Painéis com textura',clean:'Painéis limpos',contrast:'Alto contraste'};
export const CUP_GROUP_COLOR_NAMES={background:'Fundo',panel:'Painéis',border:'Bordas',text:'Textos da tabela',accent:'Destaque',shadow:'Sombra dos textos',teamName:'Nomes das equipes'};
export const CUP_GROUP_VISUAL_DEFAULT=Object.freeze({style:'original',theme:'estadio',inherit:false,colors:{},labels:undefined,headings:undefined});
export const CUP_TABLE_LABELS=Object.freeze({points:'P',wins:'V',draws:'E',losses:'D'});
export const cupTableLabels=c=>({...CUP_TABLE_LABELS,...c.cupGroupVisual?.labels});
export function validateTableLabels(labels,defaults,max){
 if(labels===undefined)return;
 if(!labels||typeof labels!=='object'||Array.isArray(labels)||Object.entries(labels).some(([k,v])=>!Object.hasOwn(defaults,k)||typeof v!=='string'||v.length<1||v.length>max||!/^[A-Z]+$/.test(v)))throw Error('Rótulo de classificação inválido.');
}
export const CUP_HEADINGS=Object.freeze({title:'COPA DO MUNDO',phase:'FASE GRUPOS'});
export const CUP_HEADING_LIMITS=Object.freeze({title:13,phase:13});
export const cupHeadings=c=>({...CUP_HEADINGS,...c.cupGroupVisual?.headings});
export const normalizeCompetitionHeading=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase();
export function validateHeadings(headings,limits){
 if(headings===undefined)return;
 if(!headings||typeof headings!=='object'||Array.isArray(headings)||Object.entries(headings).some(([k,v])=>!Object.hasOwn(limits,k)||typeof v!=='string'||v.length<1||v.length>limits[k]||!/^[A-Z0-9 ]+$/.test(v)||!v.trim()))throw Error('Cabeçalho de competição inválido.');
}
export function validateCupGroupVisual(v,labels=CUP_TABLE_LABELS,max=1,headingLimits=CUP_HEADING_LIMITS){
 if(v===undefined)return;
 if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).some(k=>!Object.hasOwn(CUP_GROUP_VISUAL_DEFAULT,k))||!Object.hasOwn(CUP_GROUP_STYLES,v.style)||!Object.hasOwn(DESIGN_PALETTES,v.theme)||typeof v.inherit!=='boolean'||!v.colors||typeof v.colors!=='object'||Array.isArray(v.colors)||Object.entries(v.colors).some(([k,c])=>!Object.hasOwn(CUP_GROUP_COLOR_NAMES,k)||typeof c!=='string'||!/^#[0-9a-f]{6}$/i.test(c)))throw Error('Copa do Mundo: configuração visual da fase de grupos inválida.');
 validateTableLabels(v.labels,labels,max);validateHeadings(v.headings,headingLimits);
}
export function cupGroupVisual(changes){return {...CUP_GROUP_VISUAL_DEFAULT,...changes.cupGroupVisual,colors:{...changes.cupGroupVisual?.colors}};}
export function cupGroupColors(changes){
 const v=cupGroupVisual(changes),root=changes.screenDesigns?.['01'],theme=v.inherit?(root?.theme??'estadio'):v.theme;
 return Object.fromEntries(Object.keys(CUP_GROUP_COLOR_NAMES).map(k=>[k,v.colors[k]??(k==='teamName'?'#ffffff':(v.inherit?root?.colors?.[k]:null)??DESIGN_PALETTES[theme][k])]));
}
const components=s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16));
const rgb555=(r,g,b)=>Math.round(r*31/255)|(Math.round(g*31/255)<<5)|(Math.round(b*31/255)<<10);
const shade=(s,t)=>rgb555(...components(s).map(v=>Math.round(v*t)));
export const cupRgbHex=v=>'#'+[0,5,10].map(i=>Math.round(((v>>>i)&31)*255/31).toString(16).padStart(2,'0')).join('');
export const cupGroupVisualActive=changes=>cupGroupVisual(changes).style!=='original';
export function cupGroupPalette(changes){
 const v=cupGroupVisual(changes);
 if(v.style==='original')return [];
 const p=cupGroupColors(changes),entries=new Map(),set=(i,c,t=1)=>entries.set(i,shade(c,t));
 // BG1 wallpaper palette. Flat mode deliberately removes its pattern
 // without changing the logo sprites or the layer layout.
 for(let i=0x11;i<=0x1f;i++)set(i,p.background,v.style==='textured'?1-(i-0x11)*.035:1);
 set(0,p.background);
 // BG2 blue panel fill and name/score frames; maintain selected gradient.
 for(const start of [0x40,0x50,0x60]){
  for(let i=1;i<=7;i++)set(start+i,p.panel, v.style==='textured'?1-(i-1)*.045:1);
  set(start+8,p.panel);
 }
 // The common 2bpp overlay uses palette 0 for the text and its shadow.
 set(1,p.text);set(2,p.text,.76);set(3,p.shadow);
 // Native gold frames (palette 7), and the shaded selection cells.
 for(let i=0x71;i<=0x77;i++)set(i,p.border,v.style==='contrast'?1:1-(i-0x71)*.065);
 for(let i=0x78;i<=0x7b;i++)set(i,p.border,v.style==='contrast'?1:1-(i-0x78)*.045);
 for(let i=0x7c;i<=0x7f;i++)set(i,p.accent,1-(i-0x7c)*.12);
 return [...entries];
}
// OBJ palette 5 is assigned by the native name objects, independently of flags.
// Preserve contrast between the native letter, outline and drop shadow.
export function competitionNamePalette(changes){
 const c=cupGroupColors(changes).teamName;
 return [[0xd8,shade(c,.75)],[0xd9,shade(c,.32)],[0xda,shade(c,1)],[0xdb,shade(c,.20)]];
}
// Both palette shadow banks receive the same colors before the fade.
export function compileCupGroupPalette(changes){
 return compileCupPaletteWords(cupGroupPalette(changes));
}
export function compileCupPaletteWords(words){
 const code=[],word=n=>[n&255,n>>>8&255];
 for(const[i,v]of words){
  code.push(0xa9,...word(v));
  for(const base of [0x2c00,0x2e00])code.push(0x8f,...word(base+i*2),0x7e);
 }
 // Request native palette DMA during VBlank. The screen task has its own
 // direct page; address the shared flag explicitly.
 if(words.length)code.push(0xaf,0x40,0,0x7e,0x09,0,0x80,0x8f,0x40,0,0x7e);
 return code;
}
