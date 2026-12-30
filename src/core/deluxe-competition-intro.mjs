// Reuse the native competition-opening task and its confirmation/fade.
// The custom artwork is rendered at SNES resolution by the shared menu atlas.
import {DESIGN_FONT_VALUES,designFontFamily} from './deluxe-design-fonts.mjs';
import {DESIGN_PALETTES} from './deluxe-screen-designs.mjs';
import {rasterCanvas,encodeGradeFrame} from './deluxe-grade-scene.mjs';
export const INTRO_TYPES={cup:{title:'COPA DO MUNDO',mask:4},league:{title:'LIGA MUNDIAL',mask:32}};
export const INTRO_LAYOUTS={original:'Original (animação do jogo)',banner:'Faixa central',minimal:'Minimalista',panel:'Painel emoldurado'};
export const INTRO_COLORS={background:'Fundo',header:'Faixa',border:'Bordas',title:'Título',shadow:'Sombra'};
export const COMPETITION_INTRO_SCENE={id:'competition-intro',owner:16,entry:0x9521,bank:0x8b,fadeCall:0x9537,tasks:[0x953c],offset:1306,count:2,nativeNavigation:true};
export function competitionIntro(changes,id){
 if(!Object.hasOwn(INTRO_TYPES,id))throw Error('Competição inválida.');
 return {layout:'banner',title:INTRO_TYPES[id].title,theme:'estadio',inherit:true,colors:{},font:changes.screenDesigns?.['01']?.font??'sans-serif',size:100,shadow:true,...changes.competitionIntro?.[id]};
}
export function validateCompetitionIntro(value){
 if(value===undefined)return;
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Abertura de competição inválida.');
 for(const [id,v] of Object.entries(value)){
  if(!Object.hasOwn(INTRO_TYPES,id)||!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).some(k=>!['layout','title','theme','inherit','colors','font','size','shadow'].includes(k))||!Object.hasOwn(INTRO_LAYOUTS,v.layout)||typeof v.title!=='string'||!v.title.trim()||v.title.length>24||!/^[\p{L}\p{N} .!&\-]+$/u.test(v.title)||!Object.hasOwn(DESIGN_PALETTES,v.theme)||typeof v.inherit!=='boolean'||(v.font!==undefined&&!DESIGN_FONT_VALUES.includes(v.font))||(v.size!==undefined&&(!Number.isInteger(v.size)||v.size<60||v.size>140))||(v.shadow!==undefined&&typeof v.shadow!=='boolean')||!v.colors||typeof v.colors!=='object'||Array.isArray(v.colors)||Object.entries(v.colors).some(([k,c])=>!Object.hasOwn(INTRO_COLORS,k)||typeof c!=='string'||!/^#[0-9a-f]{6}$/i.test(c)))throw Error('Abertura de competição inválida: '+id);
 }
}
export function competitionIntroMask(changes){
 return Object.entries(INTRO_TYPES).reduce((mask,[id,v])=>mask|((id==='cup'?changes.championshipPots:changes.megaCup)&&competitionIntro(changes,id).layout!=='original'?v.mask:0),0);
}
export function competitionIntroPalette(changes,id){
 const v=competitionIntro(changes,id),menu=changes.screenDesigns?.['01'];
 return {...DESIGN_PALETTES[v.inherit?(menu?.theme??v.theme):v.theme],...(v.inherit?menu?.colors:{}),...v.colors};
}
export function drawCompetitionIntro(ctx,changes,id){
 const v=competitionIntro(changes,id),p=competitionIntroPalette(changes,id),rect=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h);};
 rect(0,0,256,224,p.background);
 if(v.layout==='original')return;
 if(v.layout==='banner'){rect(0,77,256,70,p.header);rect(0,77,256,2,p.border);rect(0,145,256,2,p.border);}
 else if(v.layout==='panel'){rect(9,55,238,114,p.border);rect(11,57,234,110,p.header);rect(16,62,224,100,p.background);}
 else {rect(44,132,168,2,p.border);}
 const text=v.title.toUpperCase(),size=Math.max(9,Math.min(30,Math.floor(228/(text.length*.62)),Math.round((v.layout==='minimal'?20:22)*v.size/100)));
 ctx.font='bold '+size+'px '+designFontFamily(v.font);ctx.textAlign='center';ctx.textBaseline='middle';
 if(v.shadow){ctx.fillStyle=p.shadow;ctx.fillText(text,129,113,232);}ctx.fillStyle=p.title;ctx.fillText(text,128,112,232);
}
export function competitionIntroFrames(project,{canvasFactory}={}){
 const changes=project.changes,mask=competitionIntroMask(changes),frames=[];
 for(const [i,[id,v]] of Object.entries(INTRO_TYPES).entries()){
  if(!(mask&v.mask))continue;
  const ctx=rasterCanvas(canvasFactory);drawCompetitionIntro(ctx,changes,id);
  frames[COMPETITION_INTRO_SCENE.offset+i]=encodeGradeFrame({rgba:ctx.getImageData(0,0,256,224).data,sources:[],design:{palette:competitionIntroPalette(changes,id)}});
 }
 return frames;
}
