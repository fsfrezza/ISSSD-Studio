// Presentation drafts are separate from the native title writer. Their layout,
// assets and timing are persisted without overwriting a prepared native title.
import {validateTitleComposer} from './deluxe-title-composer.mjs';
import {DESIGN_PALETTES,effectiveDesign} from './deluxe-screen-designs.mjs';
import {DESIGN_FONT_VALUES} from './deluxe-design-fonts.mjs';
export const TITLE_LAYOUTS={current:'Atual · leque clássico',panels:'Painéis cinematográficos',focus:'Destaque central',panorama:'Faixa panorâmica',minimal:'Minimalista',custom:'Personalizada'};
export const TITLE_EFFECTS={
 photos:{classic:'Sequencial clássico',center:'Do centro para fora',edges:'Das extremidades para o centro',slide:'Entrada lateral',simultaneous:'Simultânea',fade:'Fade individual',blocks:'Revelação em blocos',none:'Sem animação'},
 stripe:{native:'Chama clássica',none:'Estática',pulse:'Pulsante',wave:'Ondulante',shine:'Brilho deslizante'},
 logo:{native:'Original',fade:'Fade',slide:'Entrada lateral',vertical:'Entrada vertical',zoom:'Aproximação',reveal:'Revelação progressiva',none:'Fixo'},
 ball:{native:'Original',fade:'Fade',spin:'Rotação',shine:'Brilho dourado',slide:'Entrada lateral',zoom:'Aproximação',none:'Fixa'},
 credits:{native:'Original',fade:'Fade',sequence:'Uma linha por vez',none:'Fixos'},
 transition:{native:'Original',fade:'Fade',horizontal:'Revelação horizontal',vertical:'Abertura vertical'}
};
export const TITLE_PRESENTATION_DEFAULT={layout:'current',theme:'original',colors:{},font:'native',size:100,shadow:false,credits:[{x:128,y:197},{x:128,y:206}],effects:{photos:'classic',stripe:'native',logo:'native',ball:'native',credits:'native',transition:'native'},speed:100,hold:1200,skip:true,image:null,fit:'contain',draftLayout:null,draft:null};
export const titlePresentation=changes=>({...structuredClone(TITLE_PRESENTATION_DEFAULT),...changes?.titlePresentation,effects:{...TITLE_PRESENTATION_DEFAULT.effects,...changes?.titlePresentation?.effects}});
const color=v=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v);
export function validateTitlePresentation(d){
 if(d===undefined)return;
 if(!d||Array.isArray(d)||Object.keys(d).some(k=>!Object.hasOwn(TITLE_PRESENTATION_DEFAULT,k))||!Object.hasOwn(TITLE_LAYOUTS,d.layout)||!['original','inherit',...Object.keys(DESIGN_PALETTES)].includes(d.theme))throw Error('Apresentação do título inválida.');
 if(!d.colors||Array.isArray(d.colors)||Object.entries(d.colors).some(([k,v])=>!['background','text','shadow','border'].includes(k)||!color(v)))throw Error('Cores da apresentação inválidas.');
 if(!['native',...DESIGN_FONT_VALUES].includes(d.font)||!Number.isInteger(d.size)||d.size<70||d.size>140||typeof d.shadow!=='boolean'||!Number.isInteger(d.speed)||d.speed<50||d.speed>200||!Number.isInteger(d.hold)||d.hold<0||d.hold>5000||typeof d.skip!=='boolean')throw Error('Configuração de apresentação inválida.');
 if(!Array.isArray(d.credits)||d.credits.length!==2||d.credits.some(p=>!p||Object.keys(p).some(k=>!['x','y'].includes(k))||!Number.isInteger(p.x)||p.x<0||p.x>255||!Number.isInteger(p.y)||p.y<0||p.y>223))throw Error('Posição dos créditos inválida.');
 if(!d.effects||Object.keys(d.effects).some(k=>!Object.hasOwn(TITLE_EFFECTS,k))||Object.entries(TITLE_EFFECTS).some(([k,v])=>!Object.hasOwn(v,d.effects[k]??(k==='stripe'?'native':undefined))))throw Error('Efeito de título inválido.');
 if(!['contain','cover','stretch'].includes(d.fit)||d.image!==null&&(typeof d.image!=='string'||d.image.length>500000||!/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(d.image)))throw Error('Fundo personalizado inválido.');
 if(d.draftLayout!==null&&(!Object.hasOwn(TITLE_LAYOUTS,d.draftLayout)||d.draftLayout==='current')||!!d.draft!==!!d.draftLayout||d.layout!=='current'&&d.draftLayout!==d.layout)throw Error('Layout de título inconsistente.');
 if(d.draft){validateTitleComposer(d.draft);if(d.draft.prepared)throw Error('Um novo layout ainda não pode ser marcado como aplicado.');}
 return d;
}
export function titlePresentationPalette(changes,d,nativeBackground='#f7ffff',nativeText='#000000'){
 const palette=d.theme==='original'?{background:nativeBackground,text:nativeText,shadow:'#101010',border:'#768c99'}:d.theme==='inherit'?effectiveDesign(changes,'01').palette:DESIGN_PALETTES[d.theme];
 return {...palette,...d.colors};
}
export function hasTitlePresentationDraft(changes){
 const d=changes?.titlePresentation;if(!d)return false;
 const p=titlePresentationPalette(changes,d),borderRequested=d.theme!=='original'||Object.hasOwn(d.colors,'border');
 return d.layout!=='current'||d.font!=='native'||d.size!==100||d.image!==null||d.speed!==100||d.hold!==1200||!d.skip||borderRequested&&p.border.toLowerCase()!==p.background.toLowerCase()||JSON.stringify(d.credits)!==JSON.stringify(TITLE_PRESENTATION_DEFAULT.credits)||Object.entries(d.effects).some(([k,v])=>v!==TITLE_PRESENTATION_DEFAULT.effects[k]);
}
const photoIndex=e=>/^photo[1-5]$/.test(e.role)?Number(e.role.slice(5))-1:-1;
function fitPhoto(e,a,x,y,w,h){
 const r=Math.max(.05,Math.min(8,w/a.width,h/a.height));e.width=Math.max(1,Math.round(a.width*r));e.height=Math.max(1,Math.round(a.height*r));
 e.x=Math.round(x+(w-e.width)/2);e.y=Math.round(y+(h-e.height)/2);e.scaleX=Math.max(5,Math.min(800,e.width/a.width*100));e.scaleY=Math.max(5,Math.min(800,e.height/a.height*100));
 e.clipX=x;e.clipY=y;e.clipW=w;e.clipH=h;e.maskPoints=null;e.rotationX=e.rotationY=e.rotationZ=0;
}
const layouts={
 panels:[[10,112,46,78],[58,112,46,78],[106,112,46,78],[154,112,46,78],[202,112,44,78]],
 focus:[[6,129,43,60],[51,121,42,68],[95,105,66,87],[163,121,42,68],[207,129,43,60]],
 panorama:[[8,129,48,61],[56,129,48,61],[104,129,48,61],[152,129,48,61],[200,129,48,61]]
};
// Use the actual imported source images (including their alpha), never
// reconstruct missing parts of an original cropped photograph.
export function createTitleLayoutModel(source,layout,native=source){
 const s=structuredClone(source);s.prepared=false;delete s.beforeNative;
 if(layout==='custom')return s;
 for(const e of s.elements){const i=photoIndex(e);if(i<0){
  const ref=native.elements.find(q=>q.id===e.id);if(ref){for(const k of ['x','y','clipX','clipY','clipW','clipH','maskPoints'])e[k]=structuredClone(ref[k]);}
  if(layout==='minimal'){const dy=43;e.y=Math.min(448,e.y+dy);e.clipY=Math.min(223,e.clipY+dy);e.clipH=Math.min(e.clipH,224-e.clipY);if(e.maskPoints)e.maskPoints=e.maskPoints.map(([x,y])=>[x,Math.min(223,y+dy)]);}
  continue;
 }
  if(layout==='minimal'){e.visible=false;continue;}
  if(layouts[layout]){e.visible=true;fitPhoto(e,s.assets[e.assetKey],...layouts[layout][i]);}
 }
 validateTitleComposer(s);return s;
}
export function chooseTitleLayout(d,native,layout,active){
 if(!Object.hasOwn(TITLE_LAYOUTS,layout))throw Error('Layout inválido.');
 const next=structuredClone(d);
 if(d.layout!=='current'&&active){next.draft=structuredClone(active);next.draft.prepared=false;delete next.draft.beforeNative;next.draftLayout=d.layout;}
 if(layout!=='current'&&next.draftLayout!==layout){
  // Preserve imported artwork when switching among presets, but use native
  // composition as the starting reference if there is no alternative draft.
  const source=next.draft??native;
  next.draft=createTitleLayoutModel(source,layout,native);next.draftLayout=layout;
 }
 next.layout=layout;validateTitlePresentation(next);return next;
}
export function titleTimeline(d){
 const order=d.effects.photos==='center'?[2,1,3,0,4]:d.effects.photos==='edges'?[0,4,1,3,2]:[0,1,2,3,4];
 const together=['simultaneous','none'].includes(d.effects.photos),photos=order.map((i,n)=>({role:'photo'+(i+1),start:together?0:n*300,duration:d.effects.photos==='none'?0:420,effect:d.effects.photos}));
 const end=d.layout==='minimal'?0:Math.max(...photos.map(p=>p.start+p.duration));
 const add=(role,start,effect,duration)=>({role,start,effect,duration:effect==='none'?0:duration});
 const logo=add('logo',end+100,d.effects.logo,480),stripe=add('stripe',end+100,d.effects.stripe??'native',360),ball=add('ball',logo.start+logo.duration+80,d.effects.ball,550),credits=add('credits',ball.start+ball.duration+100,d.effects.credits,600);
 const scale=100/d.speed,finish=(credits.start+credits.duration)*scale;
 return {tracks:[...photos,stripe,logo,ball,credits].map(p=>({...p,start:p.start*scale,duration:p.duration*scale})),finish,total:finish+d.hold,transitionDuration:450*scale};
}
export function titleTrackAt(timeline,role,time){
 const track=timeline.tracks.find(t=>t.role===role);
 if(!track)return {effect:'none',progress:1};
 return {effect:track.effect,progress:time<track.start?0:track.duration===0?1:Math.min(1,(time-track.start)/track.duration)};
}

// The classical native flame reveals the stripe once, rather than
// animating indefinitely on the final title. Only alternative effects loop.
export const titleStripeContinuous=effect=>['pulse','wave','shine'].includes(effect);
// Simulated modulation. Work on existing stripe pixels only;
// opacity, silhouette, position and base hue never change. Native flame
// timing/palette writes remain the ROM's own routine.
export function animateTitleStripe(rgba,effect,elapsed,width=256,height=224){
 if(effect==='none')return rgba;
 const result=rgba.slice(),t=elapsed/1000,tau=Math.PI*2;
 const pulse=.89+.16*Math.sin(t*tau/1.2);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const i=(y*width+x)*4;if(!rgba[i+3])continue;let factor=1;
  if(effect==='pulse')factor=pulse;
  else if(effect==='wave')factor=.9+.22*Math.sin(x/18-t*tau*1.1);
  else if(effect==='shine'){const beam=((t*132)%(width+90))-45;factor=1+.38*Math.exp(-(((x-beam)/19)**2));}
  else if(effect==='native'){const band=Math.floor(x/3),row=Math.floor(y/3);factor=.94+.16*Math.sin(band*.46-row*.53-t*tau*1.65)+.11*Math.sin(band*.92+row*.71-t*tau*2.4);}
  for(let c=0;c<3;c++)result[i+c]=Math.max(0,Math.min(255,Math.round(rgba[i+c]*factor)));
 }
 return result;
}
