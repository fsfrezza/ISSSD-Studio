import {mountNativePreview} from './native-preview.mjs';
import {GRADE_PARTICIPANTS} from '../src/core/deluxe-grade-participant.mjs';
import {renderSelectionDesign,teamSectorRatings,SELECTION_LAYERS} from '../src/core/deluxe-grade-renderer.mjs';
export {renderSelectionDesign,teamSectorRatings,SELECTION_LAYERS,SECTORS} from '../src/core/deluxe-grade-renderer.mjs';
import {selectionComposition,selectionLayout,SELECTION_COMPOSITIONS} from './selection-layout.mjs';
import {createDesignFontSelect} from './design-font-select.mjs';
import {GRADE_FLAG_SOURCES,GRADE_COMPOSITIONS,DESIGN_PALETTES,COLOR_LABELS,SELECTION_STAT_COLOR_LABELS,screenDesign,effectiveDesign,writeScreenDesign,resetScreenDesign} from '../src/core/deluxe-screen-designs.mjs';
import {identityEntry,identityPreviewChoice} from '../src/core/deluxe-identity-assets.mjs';
import {selectionArtworkChoice,selectionNativeArtwork} from '../src/core/deluxe-selection-runtime.mjs';
import {drawIndexedPreview} from '../src/core/deluxe-visual-preview.mjs';

export const SELECTION_DESIGN_LAYOUTS={original:'Original · foto e bandeiras','minimal-horizontal':'Minimalista horizontal','minimal-vertical':'Minimalista vertical','grade-destaque':'Grade com destaque',personalizada:'Personalizada'};
const THEMES={estadio:'Estádio',transmissao:'Transmissão',arcade:'Arcade',classico:'Clássico',placar:'Placar'};
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
export function visibleSelectionGroups(groups,changes,unlocked=false){
 const secret=changes.structure?.secret?groups.length-1:-1;
 return groups.map((group,index)=>({...group,index})).filter(g=>g.teams.length&&!changes.hiddenGroups?.includes(g.index)&&(g.index!==secret||unlocked));
}
export function navigateSelection(groups,slot,action){
 if(!groups.length)return null;
 let gi=groups.findIndex(g=>g.teams.some(t=>t.projectSlot===slot));if(gi<0)return groups[0].teams[0].projectSlot;
 const group=groups[gi],ti=group.teams.findIndex(t=>t.projectSlot===slot);
 if(action==='prevGroup'||action==='nextGroup'){const target=groups[(gi+(action==='prevGroup'?-1:1)+groups.length)%groups.length];return target.teams[Math.min(ti,target.teams.length-1)].projectSlot;}
 return group.teams[(ti+(action==='prevTeam'?-1:1)+group.teams.length)%group.teams.length].projectSlot;
}
export function selectionIdentityChoice(changes,team,requested='auto'){
 const entry=changes.identityAssets?.enabled!==false?identityEntry(changes,team.plusId):null;
 const nativeLayout=changes.selectionLayout??changes.selectionLayoutApplied;
 const nativeCrest=selectionNativeArtwork(nativeLayout,team.plusId,'crest');
 const nativeFlag=selectionNativeArtwork(nativeLayout,team.plusId,'flag');
 const crest=nativeCrest??entry?.crest;
 const wanted=requested==='auto'?selectionArtworkChoice(changes,team.plusId):requested;
 const kind=identityPreviewChoice({useCrest:nativeCrest?true:entry?.useCrest,useFlag:nativeFlag?true:entry?.useFlag,hasCrest:!!crest,requested:wanted==='none'?'auto':wanted});
 return kind==='crest'?{kind,artwork:crest}:kind==='flag'?{kind,...(nativeFlag?{artwork:nativeFlag}:{})}:{kind:'none'};

}
const layerNames={group:'Nome do grupo',title:'Nome da equipe',identity:'Bandeira ou escudo',gk:'Goleiro (barra e texto)',df:'Defesa (barra e texto)',mf:'Meio-campo (barra e texto)',fw:'Ataque (barra e texto)',position:'Posição no grupo',footer:'Confirma / Cancela'};
export function installSelectionDesignEditor(root,{getProject,getFile=null,groups,teamSlot,getFlag,getGradeArtwork=null,getPlayers,onSelectTeam,onStatus,mountNative=null,onApplyGrade=null}){
 const make=(tag,content)=>{const e=document.createElement(tag);if(content)e.textContent=content;return e;};
 const card=make('details');card.className='card design-card';card.open=true;
 card.append(make('summary','Layout e prévia da seleção de equipes'));
 const body=make('div');body.className='card-body';card.append(body);root.append(card);
 const field=(parent,label,e)=>{const l=make('label',label);l.append(e);parent.append(l);return e;};
 const select=(parent,label,opts)=>{const e=make('select');for(const [v,t] of Object.entries(opts)){const o=make('option',t);o.value=v;e.append(o);}return field(parent,label,e);};
 const button=(parent,label,action)=>{const b=make('button',label);b.type='button';b.onclick=action;parent.append(b);return b;};
 const check=(parent,label)=>{const e=make('input');e.type='checkbox';return field(parent,label,e);};
 const nativeChoices={original:'classic',optimized:'optimized',mixed:'mixed','flag-grid':'flag-grid'};
 const choices=mountNative?{original:SELECTION_COMPOSITIONS.classic,optimized:SELECTION_COMPOSITIONS.optimized,mixed:SELECTION_COMPOSITIONS.mixed,'flag-grid':SELECTION_COMPOSITIONS['flag-grid'],...Object.fromEntries(Object.entries(SELECTION_DESIGN_LAYOUTS).filter(([k])=>k!=='original'))}:SELECTION_DESIGN_LAYOUTS;
 const layout=select(body,'Layout',choices);
 const nativeHost=make('div');nativeHost.className='selection-native-card';body.append(nativeHost);const nativeEditor=mountNative?.(nativeHost);
 const grid=make('div');grid.className='design-grid';body.append(grid);
 const controls=make('div'),view=make('div');grid.append(controls,view);
 const theme=select(controls,'Tema',THEMES),inherit=check(controls,'Herdar cores do menu principal');
 const identity=select(controls,'Identidade visual',{auto:'Preferências da equipe',flag:'Bandeira (ou escudo disponível)',crest:'Escudo (ou bandeira disponível)'});
 const composition=select(controls,'Composição das imagens',GRADE_COMPOSITIONS);
 const flagSource=select(controls,'Origem das bandeiras',GRADE_FLAG_SOURCES);
 flagSource.parentElement.append(make('small','Imagens personalizadas da grade têm prioridade. Clubes e equipes especiais mantêm as bandeiras do projeto.'));
 const font=field(controls,'Fonte',createDesignFontSelect());font.parentElement.append(make('small','Usa a fonte instalada no computador ou o padrão do grupo.'));
 const size=make('input');size.type='range';size.min=70;size.max=140;field(controls,'Tamanho da fonte (%)',size);
 const shadow=check(controls,'Sombra do texto');
 const colors=make('div');colors.className='design-colors';controls.append(colors);
 const colorInputs={};for(const [k,l] of Object.entries({...COLOR_LABELS,...SELECTION_STAT_COLOR_LABELS})){const e=make('input');e.type='color';colorInputs[k]=field(colors,l,e);}
 button(controls,'Restaurar cores do tema',()=>update({colors:{}}));
 const custom=make('div');custom.className='design-custom';controls.append(custom);
 const upload=make('input');upload.type='file';upload.accept='image/png,image/jpeg,image/webp,image/bmp';field(custom,'Imagem de fundo',upload);
 button(custom,'Remover imagem',()=>update({image:null}));
 const fit=select(custom,'Enquadramento',{contain:'Conter',cover:'Preencher',stretch:'Esticar'});
 const layer=select(custom,'Elemento',layerNames),coords={};
 for(const [k,l,min,max] of [['x','X',0,256],['y','Y',0,224],['size','Tamanho',6,40]]){const e=make('input');e.type='number';e.min=min;e.max=max;coords[k]=field(custom,l,e);}
 const align=select(custom,'Alinhamento',{left:'Esquerda',center:'Centro',right:'Direita'});
 button(custom,'Restaurar posições',()=>update({positions:{}}));custom.append(make('small','Arraste os elementos ou ajuste suas coordenadas. As setas de navegação permanecem fixas.'));
 const canvas=make('canvas');canvas.width=256;canvas.height=224;canvas.tabIndex=0;canvas.setAttribute('aria-label','Prévia interativa da seleção de equipes');view.append(canvas);
 const invalidateNative=getFile?mountNativePreview({host:view,canvas,getProject,getFile,scene:'teams',autoRefresh:false}):()=>{};
 const participant=select(view,'Simular jogador ativo',Object.fromEntries(GRADE_PARTICIPANTS.map((label,i)=>[i,label])));
 const unlocked=check(view,'Simular desbloqueio do grupo secreto');unlocked.parentElement.hidden=!getProject().changes.structure?.secret;
 const nav=make('div');nav.className='selection-design-nav';view.append(nav);
 const actions={prevGroup:'L · Grupo anterior',nextGroup:'R · Próximo grupo',prevTeam:'← Equipe anterior',nextTeam:'→ Próxima equipe'};
 for(const [k,l] of Object.entries(actions))button(nav,l,()=>navigate(k));
 button(nav,'A · Confirmar equipe',()=>{if(slot!==null)onSelectTeam(slot);});
 button(nav,'B · Cancelar seleção',()=>{slot=teamSlot;draw();});
 const live=make('p');live.setAttribute('aria-live','polite');view.append(live);
 view.append(make('small','Setas: equipe · L/R ou Page Up/Down: grupo · A/Enter: confirmar · B/Esc: cancelar.'));
 view.append(make('small','Estatísticas estimadas a partir dos atributos do elenco, em escala de 0 a 100. Não são a fórmula nativa da ROM.'));
 const romNote=make('p');view.append(romNote);
 const gradeFeedback=make('p');gradeFeedback.className='selection-apply-feedback';gradeFeedback.setAttribute('role','status');gradeFeedback.setAttribute('aria-live','polite');
 let applyingGrade=false,gradeError=null;
 function gradeMessage(kind,message){gradeFeedback.setAttribute('data-kind',kind);gradeFeedback.textContent=message;}
 const applyGrade=button(view,'Implementar na ROM (experimental)',async()=>{
  if(applyingGrade||!onApplyGrade||current().layout!=='grade-destaque')return;
  const d=current();applyingGrade=true;gradeError=null;applyGrade.disabled=true;layout.disabled=true;identity.disabled=true;composition.disabled=true;flagSource.disabled=true;applyGrade.textContent='Verificando ROM…';
  gradeMessage('progress','Verificando a grade com siglas e gerando uma ROM de teste em memória. Aguarde…');onStatus(gradeFeedback.textContent);
  try{
   // Give the browser a chance to paint the progress message before building.
   await new Promise(resolve=>setTimeout(resolve,0));
   await onApplyGrade({mode:'mixed',secondaryFlag:false,flagAboveCrest:true,nativeArtwork:false,gridLabels:true,designIdentity:d.identity});
   onStatus('Composição completa da grade preparada. Gere a ROM para testar no emulador.');
  }catch(e){gradeError='Não foi possível implementar na ROM: '+e.message;onStatus(gradeError);}
  finally{applyingGrade=false;layout.disabled=false;identity.disabled=false;composition.disabled=false;flagSource.disabled=false;refresh();}
 });view.append(gradeFeedback);
 button(body,'Restaurar design nativo',()=>{resetScreenDesign(getProject().changes,'05');if(getProject().changes.selectionLayoutApplied?.gridLabels)delete getProject().changes.selectionLayoutApplied;refresh();onStatus('Design experimental da seleção removido; opções nativas preservadas.');});
 let slot=teamSlot,hits=[],drag=null,image=null,imageSrc=null;
 const current=()=>screenDesign(getProject().changes,'05');
 function update(patch){try{writeScreenDesign(getProject().changes,'05',{...current(),...patch});refresh();onStatus(current().layout==='grade-destaque'&&getProject().changes.selectionLayoutApplied?.gridLabels?'Design salvo no projeto; será usado ao gerar a ROM.':'Design da seleção salvo no projeto em edição (prévia; não aplicado à ROM).');}catch(e){onStatus(e.message);}}
 function activeGroups(){return visibleSelectionGroups(groups,getProject().changes,unlocked.checked);}
 function navigate(action){slot=navigateSelection(activeGroups(),slot,action);draw();}
 function artwork(team,d,area='highlight',selected=false){if(d.layout==='grade-destaque'&&getGradeArtwork)return getGradeArtwork(team.projectSlot,d,area,selected);const chosen=selectionIdentityChoice(getProject().changes,team,d.identity);if(chosen.artwork){const c=make('canvas');drawIndexedPreview(c,chosen.artwork,chosen.artwork.colors);return c;}return chosen.kind==='flag'?getFlag(team.projectSlot):null;}
 function draw(){
  if(current().layout==='original')return;
  const ctx=canvas.getContext('2d'),d=effectiveDesign(getProject().changes,'05'),g=activeGroups();ctx.imageSmoothingEnabled=false;
  let group=g.find(v=>v.teams.some(t=>t.projectSlot===slot));if(!group){group=g[0];slot=group?.teams[0].projectSlot??null;}
  if(!group){ctx.clearRect(0,0,256,224);hits=[];live.textContent='Nenhum grupo disponível.';return;}
  const team=group.teams.find(t=>t.projectSlot===slot);let ratings;try{ratings=teamSectorRatings(getPlayers(slot));}catch{ratings={gk:null,df:null,mf:null,fw:null};}
  hits=renderSelectionDesign(ctx,{group,team,ratings,participant:Number(participant.value),footer:'A: CONFIRMAR  B: CANCELAR'},d,{image,artwork:artwork(team,d),getArtwork:t=>artwork(t,d,'grid',t.projectSlot===team.projectSlot),createTextCanvas:(w,h)=>{const c=make('canvas');c.width=w;c.height=h;return c;}});
  live.textContent=group.name+' · '+team.name+' ('+(group.teams.indexOf(team)+1)+'/'+group.teams.length+')';
 }
 function position(){return {...SELECTION_LAYERS[layer.value],...current().positions[layer.value]};}
 function syncPosition(){const p=position();coords.size.max=layer.value==='identity'?112:40;for(const [k,e] of Object.entries(coords))e.value=p[k];align.value=p.align;}
 function move(patch){update({positions:{...current().positions,[layer.value]:{...position(),...patch}}});}
 function refresh(){
  invalidateNative();
  const d=current(),effective=effectiveDesign(getProject().changes,'05'),native=d.layout==='original';const nativeChoice=selectionComposition(selectionLayout(getProject()));layout.value=native&&mountNative?(nativeChoice==='classic'?'original':nativeChoice):d.layout;grid.hidden=native;nativeHost.hidden=!native||!mountNative;custom.hidden=d.layout!=='personalizada';
  const grade=d.layout==='grade-destaque'&&!!onApplyGrade,applied=getProject().changes.selectionLayoutApplied,gradeApplied=grade&&applied?.gridLabels===true;
  applyGrade.hidden=!grade;gradeFeedback.hidden=!grade;applyGrade.disabled=applyingGrade;applyGrade.textContent=applyingGrade?'Verificando ROM…':gradeApplied&&!gradeError?'Reaplicar na ROM':'Implementar na ROM (experimental)';
  if(!applyingGrade)gradeMessage(gradeError?'error':gradeApplied?'success':'pending',gradeError??(gradeApplied?'✓ Grade completa: implementação experimental preparada no projeto. Clique em Gerar ROM para testar.':'Ainda não aplicada à ROM. Clique em Implementar na ROM.'));
  romNote.textContent=grade?(gradeApplied?'Grade horizontal com siglas preparada. ':'')+'ROM experimental: composição completa, identidade, navegação, textos, fonte instalada e cores convertidos para a resolução e paletas do SNES. Valide no emulador.':'Rascunho salvo no projeto; este layout ainda não é gravado na ROM.';
  participant.parentElement.hidden=d.layout!=='grade-destaque';
  const gradeIdentity=d.layout==='grade-destaque';
  identity.parentElement.hidden=gradeIdentity;composition.parentElement.hidden=!gradeIdentity;composition.value=d.gradeComposition??'crest-flag';flagSource.parentElement.hidden=!gradeIdentity||d.gradeComposition==='crest-crest';flagSource.value=d.gradeFlagSource??'reference';
  for(const option of identity.children){if(option.value==='flag')option.textContent=gradeIdentity?'Bandeira (nesta tela)':'Bandeira (ou escudo disponível)';if(option.value==='crest')option.textContent=gradeIdentity?'Escudo (se disponível)':'Escudo (ou bandeira disponível)';}
  theme.value=d.theme;theme.disabled=d.inherit;inherit.checked=d.inherit;identity.value=d.identity;font.value=d.font;size.value=d.size;shadow.checked=d.shadow;fit.value=d.fit;
  for(const [k,e] of Object.entries(colorInputs)){e.value=effective.palette[k];e.parentElement.hidden=(k==='selected'&&d.layout!=='grade-destaque')||(k==='shadow'&&!d.shadow);}
  syncPosition();
  if(imageSrc!==d.image){imageSrc=d.image;image=null;if(d.image){const img=new Image();img.onload=()=>{if(imageSrc===d.image){image=img;draw();}};img.onerror=()=>onStatus('Imagem de fundo inválida. Importe outra.');img.src=d.image;}}
  draw();
 }
 layout.onchange=()=>{gradeError=null;const choice=layout.value;if(mountNative&&Object.hasOwn(nativeChoices,choice)){try{writeScreenDesign(getProject().changes,'05',{...current(),layout:'original'});nativeEditor.setChoice(nativeChoices[choice]);refresh();onStatus('Layout nativo selecionado. Implemente na ROM para aplicar.');}catch(e){onStatus(e.message);}}else update({layout:choice});};theme.onchange=()=>update({theme:theme.value});inherit.onchange=()=>update({inherit:inherit.checked});identity.onchange=()=>{gradeError=null;update({identity:identity.value});};
 flagSource.onchange=()=>{gradeError=null;update({gradeFlagSource:flagSource.value});};
 composition.onchange=()=>{gradeError=null;update({gradeComposition:composition.value});};
 font.onchange=()=>update({font:font.value});size.oninput=()=>update({size:Number(size.value)});shadow.onchange=()=>update({shadow:shadow.checked});fit.onchange=()=>update({fit:fit.value});
 for(const [k,e] of Object.entries(colorInputs))e.oninput=()=>update({colors:{...current().colors,[k]:e.value}});
 participant.onchange=draw;unlocked.onchange=draw;layer.onchange=syncPosition;align.onchange=()=>move({align:align.value});
 for(const [k,e] of Object.entries(coords))e.onchange=()=>{if(e.value!=='')move({[k]:clamp(Math.round(Number(e.value)),Number(e.min),Number(e.max))});};
 upload.onchange=async()=>{const file=upload.files[0],p=getProject();if(!file)return;try{const img=await createImageBitmap(file),c=make('canvas');const r=Math.min(1,256/img.width,224/img.height);c.width=Math.max(1,Math.round(img.width*r));c.height=Math.max(1,Math.round(img.height*r));c.getContext('2d').drawImage(img,0,0,c.width,c.height);img.close();if(p===getProject()&&card.isConnected)update({image:c.toDataURL('image/png')});}catch(e){onStatus('Imagem não importada: '+e.message);}finally{upload.value='';}};
 const point=e=>{const b=canvas.getBoundingClientRect();return {x:(e.clientX-b.left)*256/b.width,y:(e.clientY-b.top)*224/b.height};};
 canvas.onpointerdown=e=>{const q=point(e),h=[...hits].reverse().find(h=>q.x>=h.x&&q.x<=h.x+h.w&&q.y>=h.y&&q.y<=h.y+h.h);if(!h)return;if(typeof h.action==='number'){slot=h.action;draw();return;}if(h.action){navigate(h.action);return;}if(current().layout==='personalizada'&&Object.hasOwn(SELECTION_LAYERS,h.key)){layer.value=h.key;syncPosition();const p=position();drag={dx:q.x-p.x,dy:q.y-p.y};canvas.setPointerCapture(e.pointerId);}};
 canvas.onpointermove=e=>{if(drag){const q=point(e);move({x:clamp(Math.round(q.x-drag.dx),0,256),y:clamp(Math.round(q.y-drag.dy),0,224)});}};canvas.onpointerup=canvas.onpointercancel=()=>{drag=null;};
 canvas.onkeydown=e=>{const action={ArrowLeft:'prevTeam',ArrowRight:'nextTeam',ArrowUp:'prevTeam',ArrowDown:'nextTeam',l:'prevGroup',r:'nextGroup',PageUp:'prevGroup',PageDown:'nextGroup'}[e.key.length===1?e.key.toLowerCase():e.key];if(action){e.preventDefault();navigate(action);}else if(['a','enter'].includes(e.key.toLowerCase())){e.preventDefault();if(slot!==null)onSelectTeam(slot);}else if(['b','escape'].includes(e.key.toLowerCase())){e.preventDefault();slot=teamSlot;draw();}};
 refresh();
 return {refresh};
}
