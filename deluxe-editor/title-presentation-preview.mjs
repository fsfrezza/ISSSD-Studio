import {nativeTitleStyle} from '../src/core/deluxe-title-native-style.mjs';
import {TITLE_LAYOUTS,TITLE_EFFECTS,titlePresentation,titlePresentationPalette,titleTimeline,titleTrackAt,hasTitlePresentationDraft,animateTitleStripe,titleStripeContinuous} from '../src/core/deluxe-title-presentation.mjs';
import {effectiveDesign} from '../src/core/deluxe-screen-designs.mjs';
import {designFontFamily} from '../src/core/deluxe-design-fonts.mjs';
import {createDesignFontSelect} from './design-font-select.mjs';
import {titleCreditRows,readTitlePalettes} from '../src/core/deluxe-title-screen.mjs';
import {renderTitleComposer,createTitleComposer} from '../src/core/deluxe-title-composer.mjs';
import {deluxeMainMenuScene} from '../src/core/deluxe-main-menu-scene.mjs';
import {designModel,renderDesign} from '../src/core/deluxe-menu-design-renderer.mjs';
import {titleCompositePixels} from '../src/core/deluxe-title-background.mjs';

const rgb=v=>[0,5,10].map(s=>Math.round((v>>s&31)*255/31));
const hex=rgb=>'#'+rgb.map(v=>v.toString(16).padStart(2,'0')).join('');
const put=(ctx,rgba)=>{const im=ctx.createImageData(256,224);im.data.set(rgba);ctx.putImageData(im,0,0);};
const canvas=()=>{const c=document.createElement('canvas');c.width=256;c.height=224;return c;};
export function drawTitleCredits(ctx,base,changes,d,palette,index=null,opacity=1){
 const nativeStyle=d.layout==='current'&&d.font==='native'&&d.size===100?nativeTitleStyle(base,{titleScreen:changes,titlePresentation:{...d,theme:'original',colors:{...d.colors,...(d.theme!=='original'?{text:palette.text,background:palette.background,shadow:palette.shadow}: {})}}}):null;
 const nativePalette=nativeStyle?.palettes?.text??changes.palettes?.text??readTitlePalettes(base).find(p=>p.id==='text').colors;
 const override=d.theme!=='original'||d.colors.text!==undefined;
 const rows=titleCreditRows(base,changes,nativeStyle?.creditStyle);
 for(const [i,row]of rows.entries()){
  if(index!==null&&index!==i)continue;const {x,y}=d.credits[i],scale=d.size/100;
  ctx.save();ctx.globalAlpha=opacity;ctx.fillStyle=palette.text;
  if(d.font==='native'){
   for(const char of row.chars){if(!char.tile)continue;const tile=char.tile;
    for(let py=0;py<8;py++)for(let px=0;px<8;px++){
     const v=[0,1,16,17].reduce((n,k,p)=>n|((tile[py*2+k]>>(7-px)&1)<<p),0);if(!v)continue;
     const xx=Math.round(x+(char.x+px)*scale),yy=Math.round(y+(py-4)*scale),w=Math.max(1,Math.round(scale));
     if(d.shadow&&!nativeStyle){ctx.fillStyle=palette.shadow;ctx.fillRect(xx+1,yy+1,w,w);}
     ctx.fillStyle=override&&!nativeStyle?palette.text:hex(rgb(nativePalette[v]));ctx.fillRect(xx,yy,w,w);
    }
   }
  }else{
   ctx.font='bold '+Math.round(9*scale)+'px '+designFontFamily(d.font);ctx.textAlign='center';ctx.textBaseline='middle';
   if(d.shadow){ctx.fillStyle=palette.shadow;ctx.fillText(row.text,x+1,y+1,248);}
   ctx.fillStyle=palette.text;ctx.fillText(row.text,x,y,248);
  }
  ctx.restore();
 }
}
export function titlePreviewPalette(base,changes,d){
 const palettes=readTitlePalettes(base),bg=changes.titleScreen?.palettes?.stripe??palettes.find(p=>p.id==='stripe').colors,colors=changes.titleScreen?.palettes?.text??palettes.find(p=>p.id==='text').colors;
 return titlePresentationPalette(changes,d,hex(rgb(bg[0])),hex(rgb(colors[15])));
}
export function installTitlePresentation({host,playHost,getProject,getBase,getModel,onPatch,onLayout,onRedraw,onStatus}){
 const el=(tag,t)=>{const e=document.createElement(tag);if(t)e.textContent=t;return e;};
 const controls=new Map(),field=(label,e,parent=host)=>{const l=el('label',label);l.append(e);parent.append(l);return e;};
 function select(key,label,options){const e=el('select');for(const [v,t]of Object.entries(options)){const o=el('option',t);o.value=v;e.append(o);}controls.set(key,e);field(label,e);e.onchange=()=>key==='layout'?onLayout(e.value):onPatch({[key]:e.value});return e;}
 function number(key,label,min,max,step=1){const e=el('input');e.type='number';e.min=min;e.max=max;e.step=step;controls.set(key,e);field(label,e);e.onchange=()=>{if(e.value!=='')onPatch({[key]:Math.max(min,Math.min(max,Math.round(Number(e.value))))});};return e;}
 select('layout','Disposição das fotos',TITLE_LAYOUTS);
 select('theme','Tema do título',{original:'Original',inherit:'Herdar do menu principal',estadio:'Estádio',transmissao:'Transmissão',arcade:'Arcade',classico:'Clássico',placar:'Placar'});
 const font=createDesignFontSelect(),native=el('option','Fonte nativa do jogo');native.value='native';font.prepend(native);controls.set('font',font);field('Fonte dos créditos',font);font.onchange=()=>onPatch({font:font.value});
 number('size','Tamanho dos créditos (%)',70,140);
 const shadow=el('input');shadow.type='checkbox';controls.set('shadow',shadow);field('Sombra dos créditos',shadow);shadow.onchange=()=>onPatch({shadow:shadow.checked});
 const colorBox=el('div');colorBox.className='title-vcolors';host.append(colorBox);const colorFields={};
 for(const [key,label]of Object.entries({background:'Fundo',text:'Créditos',shadow:'Sombra',border:'Moldura'})){const e=el('input');e.type='color';field(label,e,colorBox);colorFields[key]=e;e.oninput=()=>onPatch({colors:{...titlePresentation(getProject().changes).colors,[key]:e.value}});}
 const resetColors=el('button','Restaurar cores do tema');resetColors.type='button';host.append(resetColors);resetColors.onclick=()=>onPatch({colors:{}});
 const effects=el('div');effects.className='title-effects';host.append(effects);const effectFields={};
 for(const [key,opts]of Object.entries(TITLE_EFFECTS)){const e=el('select');for(const [v,t]of Object.entries(opts)){const o=el('option',t);o.value=v;e.append(o);}effectFields[key]=e;field({photos:'Animação das fotos',stripe:'Efeito da faixa',logo:'Entrada do título',ball:'Entrada da bola',credits:'Entrada dos créditos',transition:'Transição ao menu'}[key],e,effects);e.onchange=()=>onPatch({effects:{...titlePresentation(getProject().changes).effects,[key]:e.value}});}
 number('speed','Velocidade (%)',50,200);number('hold','Pausa final (ms)',0,5000,100);
 const skip=el('input');skip.type='checkbox';controls.set('skip',skip);field('Permitir pular com START',skip);skip.onchange=()=>onPatch({skip:skip.checked});
 const creditPositions=el('div');creditPositions.className='title-vcolors';host.append(creditPositions);const pos=[];
 for(let i=0;i<2;i++)for(const k of ['x','y']){const e=el('input');e.type='number';e.min=0;e.max=k==='x'?255:223;field('Crédito '+(i+1)+' · '+k.toUpperCase(),e,creditPositions);pos.push({i,k,e});e.onchange=()=>{const d=titlePresentation(getProject().changes);d.credits[i][k]=Math.max(0,Math.min(Number(e.max),Math.round(Number(e.value))));onPatch({credits:d.credits});};}
 const imageInput=el('input');imageInput.type='file';imageInput.accept='image/png,image/jpeg,image/webp,image/bmp';field('Fundo personalizado',imageInput);const fit=select('fit','Enquadramento do fundo',{contain:'Conter',cover:'Preencher',stretch:'Esticar'});const clear=el('button','Remover fundo personalizado');clear.type='button';host.append(clear);clear.onclick=()=>onPatch({image:null});
 const help=el('p');help.className='hint title-presentation-hint';host.append(help);
 let image=null,imageSrc=null;
 imageInput.onchange=async()=>{const p=getProject(),f=imageInput.files?.[0];if(!p||!f)return;let bitmap;try{bitmap=await createImageBitmap(f);const c=canvas(),r=Math.min(1,256/bitmap.width,224/bitmap.height);c.width=Math.max(1,Math.round(bitmap.width*r));c.height=Math.max(1,Math.round(bitmap.height*r));c.getContext('2d').drawImage(bitmap,0,0,c.width,c.height);if(getProject()===p)onPatch({image:c.toDataURL('image/png')});}catch(e){onStatus('Fundo não importado: '+e.message);}finally{bitmap?.close();imageInput.value='';}};
 const play=el('button','▶ Reproduzir apresentação'),pause=el('button','Pausar'),start=el('button','Simular START'),finish=el('button','Ver tela final'),slider=el('input'),clock=el('span');for(const b of [play,pause,start,finish])b.type='button';slider.type='range';slider.min=0;slider.step=10;slider.setAttribute('aria-label','Tempo da apresentação');playHost.append(play,pause,start,finish,slider,clock);
 let raf=0,time=null,started=0,transitionAt=null,layers=null,menuCanvas=null;
 const stop=()=>{if(raf)cancelAnimationFrame(raf);raf=0;};
 function resetPlayback(){stop();time=null;transitionAt=null;layers=null;menuCanvas=null;}
 function redraw(){onRedraw();}
 function loop(ts){if(!getProject()){resetPlayback();return;}time=Math.max(0,ts-started);redraw();const t=titleTimeline(titlePresentation(getProject().changes));if(transitionAt!==null?time<transitionAt+t.transitionDuration:time<t.total||titleStripeContinuous(titlePresentation(getProject().changes).effects.stripe)&&getModel()?.elements.some(e=>e.role==='stripe'&&e.visible&&e.opacity))raf=requestAnimationFrame(loop);else{raf=0;}}
 play.onclick=()=>{resetPlayback();time=0;started=performance.now();raf=requestAnimationFrame(loop);redraw();};
 pause.onclick=()=>stop();finish.onclick=()=>{resetPlayback();redraw();};slider.oninput=()=>{stop();transitionAt=null;time=Number(slider.value);redraw();};
 start.onclick=()=>{const d=titlePresentation(getProject().changes),t=titleTimeline(d);if(time!==null&&time<t.finish&&!d.skip)return;stop();time=Math.max(0,time??t.finish);transitionAt=time;started=performance.now()-time;raf=requestAnimationFrame(loop);redraw();};
 function refresh(){
  const p=getProject(),d=titlePresentation(p?.changes);for(const e of [...controls.values(),...Object.values(colorFields),...Object.values(effectFields),...pos.map(k=>k.e),imageInput,clear,resetColors,play,pause,start,finish,slider])e.disabled=!p;
  if(!p){resetPlayback();return;}
  for(const [key,e]of controls){if(e.type==='checkbox')e.checked=d[key];else e.value=d[key];}
  for(const [k,e]of Object.entries(effectFields))e.value=d.effects[k];for(const q of pos)q.e.value=d.credits[q.i][q.k];const palette=titlePreviewPalette(getBase(),p.changes,d);for(const [k,e]of Object.entries(colorFields))e.value=palette[k];
  fit.disabled=!d.image;clear.disabled=!d.image;
  help.textContent=hasTitlePresentationDraft(p.changes)?'Nova apresentação salva como rascunho. As animações, o novo layout e o tema ainda não são executados pela ROM; a composição nativa permanece disponível.':'Modelo atual: as cores compatíveis dos créditos e do fundo são aplicadas na geração da ROM. A chama clássica é uma animação de entrada da faixa; a tela final fica estática. A prévia da entrada é aproximada.';
  if(imageSrc!==d.image){imageSrc=d.image;image=null;if(d.image){const src=d.image,im=new Image();im.onload=()=>{if(imageSrc===src){image=im;redraw();}};im.src=src;}}
 }
 function drawBackground(ctx,d,palette){ctx.fillStyle=palette.background;ctx.fillRect(0,0,256,224);
  if(image){const r=d.fit==='cover'?Math.max(256/image.width,224/image.height):Math.min(256/image.width,224/image.height),w=d.fit==='stretch'?256:image.width*r,h=d.fit==='stretch'?224:image.height*r;ctx.imageSmoothingEnabled=false;ctx.drawImage(image,(256-w)/2,(224-h)/2,w,h);}
  if(d.theme!=='original'||d.colors.border){ctx.strokeStyle=palette.border;ctx.globalAlpha=.45;ctx.strokeRect(7.5,7.5,241,209);ctx.globalAlpha=1;}
 }
 function photoFrame(ctx,d,palette,e){if(!['panels','focus'].includes(d.layout)||!e.role.startsWith('photo')||!e.visible||e.photoStyle)return;ctx.save();ctx.strokeStyle=palette.border;if(e.maskPoints){ctx.beginPath();e.maskPoints.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.stroke();}else ctx.strokeRect(e.clipX-.5,e.clipY-.5,e.clipW+1,e.clipH+1);ctx.restore();}
 function paint(ctx,model,base,changes,frame,reference=false){
  const d=titlePresentation(changes),palette=titlePreviewPalette(base,changes,d),timeline=titleTimeline(d),animated=time!==null;
  slider.max=Math.round(timeline.total);slider.value=Math.min(timeline.total,time??timeline.total);clock.textContent=time!==null&&time>=timeline.total&&transitionAt===null&&titleStripeContinuous(d.effects.stripe)?'Tela final · faixa animada':((time??timeline.total)/1000).toFixed(1)+' s';start.disabled=animated&&time<timeline.finish&&!d.skip;
  drawBackground(ctx,d,palette);
  if(reference&&!animated){const c=canvas();put(c.getContext('2d'),titleCompositePixels(base).rgba);ctx.save();ctx.globalAlpha=.25;ctx.drawImage(c,0,0);ctx.restore();}
  if(!animated){
   for(const e of model.elements)photoFrame(ctx,d,palette,e);
   // Prepared native frame is opaque; preserve it only for the original theme.
   // Otherwise use the independent layers so the selected backdrop is visible.
   if(model.prepared&&!hasTitlePresentationDraft(changes)&&!reference)put(ctx,frame.rgba);
   else{const c=canvas();put(c.getContext('2d'),model.prepared?renderTitleComposer(model).rgba:frame.rgba);ctx.drawImage(c,0,0);}
   drawTitleCredits(ctx,base,changes.titleScreen??{},d,palette);return;
  }
  if(!layers){const playbackModel=model.prepared&&d.layout==='current'?createTitleComposer(base,changes.titleScreen):model;layers=playbackModel.elements.filter(e=>e.visible&&e.opacity).slice().sort((a,b)=>a.priority-b.priority).map(e=>{const c=canvas(),rgba=renderTitleComposer(playbackModel,{onlyId:e.id,photoBorder:d.layout==='current'&&!!changes.titleScreen?.photoBorder}).rgba;put(c.getContext('2d'),rgba);return {e,c,rgba,phase:-1};});}
  for(const layer of layers){const {e,c,rgba}=layer,{effect,progress:p}=titleTrackAt(timeline,e.role,time);if(p<=0)continue;ctx.save();ctx.imageSmoothingEnabled=false;
   if(e.role==='stripe'){const start=timeline.tracks.find(t=>t.role==='stripe').start,phase=Math.floor(Math.max(0,time-start)*d.speed/100/40)*40;const nativeFinished=effect==='native'&&p>=1,framePhase=nativeFinished?-2:phase;if(effect!=='none'&&framePhase!==layer.phase){put(c.getContext('2d'),nativeFinished?rgba:animateTitleStripe(rgba,effect,phase));layer.phase=framePhase;}ctx.globalAlpha=effect==='none'?1:p;}
   else if(['fade','shine','native'].includes(effect))ctx.globalAlpha=p;
   if(effect==='slide'){const dx=(e.x+e.width/2<128?-1:1)*256*(1-p);ctx.translate(Math.round(dx),0);}
   if(effect==='vertical')ctx.translate(0,Math.round(-224*(1-p)));
   if(effect==='zoom'||effect==='spin'){const x=e.x+e.width/2,y=e.y+e.height/2;ctx.translate(x,y);if(effect==='spin')ctx.rotate((1-p)*Math.PI*2);else ctx.scale(Math.max(.05,p),Math.max(.05,p));ctx.translate(-x,-y);}
   if(effect==='reveal'||effect==='blocks'){ctx.beginPath();if(effect==='reveal')ctx.rect(e.clipX,e.clipY,Math.round(e.clipW*p),e.clipH);else for(let by=0;by<Math.ceil(e.clipH/8);by++)for(let bx=0;bx<Math.ceil(e.clipW/8);bx++)if(((bx+by*13)%17)/17<p)ctx.rect(e.clipX+bx*8,e.clipY+by*8,8,8);ctx.clip();}
   photoFrame(ctx,d,palette,e);ctx.drawImage(c,0,0);ctx.restore();
   if(e.role!=='stripe'&&effect==='shine'&&p<1){ctx.save();ctx.globalAlpha=Math.sin(p*Math.PI)*.55;ctx.globalCompositeOperation='source-over';const x=e.x+e.width*p,y=e.y+e.height/2;ctx.strokeStyle='#fff4b0';ctx.beginPath();ctx.moveTo(x-5,y);ctx.lineTo(x+5,y);ctx.moveTo(x,y-5);ctx.lineTo(x,y+5);ctx.stroke();ctx.restore();}
  }
  const credit=titleTrackAt(timeline,'credits',time);if(credit.progress>0){if(credit.effect==='sequence'){drawTitleCredits(ctx,base,changes.titleScreen??{},d,palette,0,Math.min(1,credit.progress*2));if(credit.progress>.5)drawTitleCredits(ctx,base,changes.titleScreen??{},d,palette,1,credit.progress*2-1);}else drawTitleCredits(ctx,base,changes.titleScreen??{},d,palette,null,credit.effect==='none'?1:credit.progress);}
  if(transitionAt!==null){const p=Math.min(1,(time-transitionAt)/timeline.transitionDuration);if(!menuCanvas){menuCanvas=canvas();const mc=menuCanvas.getContext('2d'),md=effectiveDesign(changes,'01');if(['original','optimized'].includes(md.layout))put(mc,deluxeMainMenuScene(base,md.layout==='original'?undefined:changes.mainMenu,0).rgba);else{renderDesign(mc,'01',designModel('01',{changes}),md,null);if(md.image){const target=menuCanvas,im=new Image();im.onload=()=>{if(target===menuCanvas){renderDesign(mc,'01',designModel('01',{changes}),md,im);redraw();}};im.src=md.image;}}}ctx.save();if(d.effects.transition==='horizontal'||d.effects.transition==='vertical'){ctx.beginPath();if(d.effects.transition==='horizontal')ctx.rect(0,0,256*p,224);else ctx.rect(0,112-112*p,256,224*p);ctx.clip();}else ctx.globalAlpha=p;ctx.drawImage(menuCanvas,0,0);ctx.restore();}
 }
 return {refresh,paint,resetPlayback,play:()=>play.onclick(),isPlaying:()=>time!==null};
}
