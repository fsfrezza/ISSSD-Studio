import {drawPreviewButtonFooter} from './preview-button-footer.mjs';
import {selectionComposition,selectionLayout,SELECTION_COMPOSITIONS} from './selection-layout.mjs';
import {designFontFamily} from '../src/core/deluxe-design-fonts.mjs';
import {createDesignFontSelect} from './design-font-select.mjs';
import {deluxeTeamAbbreviation} from '../src/core/deluxe-team-abbreviation.mjs';
import {DESIGN_PALETTES,COLOR_LABELS,SELECTION_STAT_COLOR_LABELS,screenDesign,effectiveDesign,writeScreenDesign,resetScreenDesign} from '../src/core/deluxe-screen-designs.mjs';
import {identityEntry,identityPreviewChoice} from '../src/core/deluxe-identity-assets.mjs';
import {selectionArtworkChoice,selectionNativeArtwork} from '../src/core/deluxe-selection-runtime.mjs';
import {drawIndexedPreview} from '../src/core/deluxe-visual-preview.mjs';

export const SELECTION_DESIGN_LAYOUTS={original:'Original · foto e bandeiras','minimal-horizontal':'Minimalista horizontal','minimal-vertical':'Minimalista vertical','grade-destaque':'Grade com destaque',personalizada:'Personalizada'};
const THEMES={estadio:'Estádio',transmissao:'Transmissão',arcade:'Arcade',classico:'Clássico',placar:'Placar'};
export const SECTORS=[['gk','GK'],['df','DF'],['mf','MF'],['fw','FW']];
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
// Preview estimates only: mean of valid 1–10 player attributes, grouped by
// natural position (hybrids contribute to both sectors). Not the SNES formula.
export function teamSectorRatings(players){
 const sectors={gk:[],df:[],mf:[],fw:[]};
 for(const player of players){
  const vals=Object.values(player.skills??{}).filter(n=>Number.isFinite(n)&&n>=1&&n<=10);
  if(!vals.length)continue;
  const average=vals.reduce((a,b)=>a+b,0)/vals.length;
  const pos=player.naturalPosition,keys=player.isGoalkeeper||pos===1?['gk']:pos===2?['df']:pos===3?['df','mf']:pos===4?['mf']:pos===5?['mf','fw']:pos===6?['fw']:[];
  for(const key of keys)sectors[key].push(average);
 }
 return Object.fromEntries(Object.entries(sectors).map(([k,v])=>[k,v.length?Math.round(v.reduce((a,b)=>a+b,0)/v.length*10):null]));
}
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
export const SELECTION_LAYERS={
 group:{x:128,y:16,size:12,align:'center'},title:{x:128,y:44,size:16,align:'center'},
 identity:{x:128,y:87,size:64,align:'center'},gk:{x:128,y:130,size:10,align:'center'},
 df:{x:128,y:146,size:10,align:'center'},mf:{x:128,y:162,size:10,align:'center'},fw:{x:128,y:178,size:10,align:'center'},
 position:{x:128,y:195,size:10,align:'center'},footer:{x:128,y:213,size:9,align:'center'}
};
const layerNames={group:'Nome do grupo',title:'Nome da equipe',identity:'Bandeira ou escudo',gk:'Goleiro (barra e texto)',df:'Defesa (barra e texto)',mf:'Meio-campo (barra e texto)',fw:'Ataque (barra e texto)',position:'Posição no grupo',footer:'Confirma / Cancela'};
export function renderSelectionDesign(ctx,model,d,{image=null,artwork=null,getArtwork=()=>null}={}){
 const p=d.palette,custom=d.layout==='personalizada',hits=[];
 const rect=(x,y,w,h,fill,stroke)=>{ctx.fillStyle=fill;ctx.fillRect(x,y,w,h);if(stroke){ctx.strokeStyle=stroke;ctx.strokeRect(x+.5,y+.5,w-1,h-1);}};
 const pos=(key,over={})=>({...SELECTION_LAYERS[key],...over,...(custom?d.positions[key]:{})});
 const register=(key,x,y,w,h,action)=>hits.push({key,x,y,w,h,action});
 function label(key,value,over={},maxW=232,color=p.text){
  const q=pos(key,over);let size=clamp(Math.round(q.size*d.size/100),6,40);
  if(key==='footer'){const r=drawPreviewButtonFooter(ctx,value,{...q,size,maxWidth:maxW,font:d.font,shadow:d.shadow,color,shadowColor:p.shadow});if(r){register(key,r.left,r.top,r.width,r.height);return;}}
  ctx.font='bold '+size+'px '+designFontFamily(d.font);
  while(ctx.measureText(value).width>maxW&&size>6){size--;ctx.font='bold '+size+'px '+designFontFamily(d.font);}
  ctx.textAlign=q.align;ctx.textBaseline='middle';if(d.shadow){ctx.fillStyle=p.shadow;ctx.fillText(value,q.x+1,q.y+1,maxW);}ctx.fillStyle=color;ctx.fillText(value,q.x,q.y,maxW);
  const w=Math.min(maxW,Math.max(8,ctx.measureText(value).width));register(key,q.x-(q.align==='center'?w/2:q.align==='right'?w:0),q.y-size/2,w,size+2);
 }
 function picture(key,source,over={}){
  const q=pos(key,over),w=q.size,h=source?Math.min(w,w*source.height/source.width):w,actualW=source?Math.min(w,w*source.width/source.height):w;
  const x=q.x-(q.align==='center'?actualW/2:q.align==='right'?actualW:0),y=q.y-h/2;
  if(source&&source.width>0&&source.height>0)ctx.drawImage(source,x,y,actualW,h);else label(key,'Sem imagem',{...q,size:9},w,p.text);
  register(key,x,y,actualW,h);
 }
 function stat(key,name,value,over={}){
  const q=pos(key,over),w=over.width??120,h=clamp(Math.round(q.size*d.size/100),6,14),x=q.x-(q.align==='center'?w/2:q.align==='right'?w:0),y=q.y;
  ctx.font='bold '+h+'px '+designFontFamily(d.font);ctx.textBaseline='middle';ctx.textAlign='left';ctx.fillStyle=p.text;ctx.fillText(name,x,y,25);
  rect(x+25,y-4,w-48,8,p.panel,p.border);if(value!==null&&value!==undefined)rect(x+26,y-3,(w-50)*clamp(value,0,100)/100,6,p[key]);ctx.textAlign='right';ctx.fillStyle=p.text;ctx.fillText(value==null?'—':String(value),x+w,y,23);register(key,x,y-h/2,w,h+2);
 }
 function control(key,txt,x,y,w,h){
  rect(x,y,w,h,p.header,p.border);ctx.font='bold 11px '+designFontFamily(d.font);ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=p.icon;ctx.fillText(txt,x+w/2,y+h/2,w-3);register(key,x,y,w,h,key);
 }
 rect(0,0,256,224,p.background);
 if(custom&&image){const r=d.fit==='cover'?Math.max(256/image.width,224/image.height):Math.min(256/image.width,224/image.height),w=d.fit==='stretch'?256:image.width*r,h=d.fit==='stretch'?224:image.height*r;ctx.drawImage(image,(256-w)/2,(224-h)/2,w,h);}
 if(!custom){if(d.theme==='estadio'){ctx.strokeStyle=p.border;ctx.globalAlpha=.25;ctx.strokeRect(8,8,240,208);ctx.beginPath();ctx.arc(128,112,44,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1;}else if(d.theme==='placar'||d.theme==='transmissao'){ctx.fillStyle=p.header;ctx.globalAlpha=.4;for(let y=0;y<224;y+=8)ctx.fillRect(0,y,256,1);ctx.globalAlpha=1;}
  rect(29,5,198,22,p.header,p.border);rect(13,31,230,26,p.header,p.border);}
 label('group',model.group.name,{},184,p.title);label('title',model.team.name,{},220,p.title);
 const layout=d.layout;
 if(layout==='grade-destaque'){
  picture('identity',artwork,{x:58,y:96,size:70});SECTORS.forEach(([k,t],i)=>stat(k,t,model.ratings[k],{x:177,y:72+i*16,width:114}));
  const n=model.group.teams.length,w=Math.min(39,232/n),x0=(256-n*w)/2;
  model.group.teams.forEach((t,i)=>{const x=x0+i*w;rect(x+1,127,w-2,53,t.projectSlot===model.team.projectSlot?p.accent:p.panel,p.border);
   const art=getArtwork(t);if(art&&art.width>0&&art.height>0){const r=Math.min((w-8)/art.width,27/art.height);ctx.drawImage(art,x+(w-art.width*r)/2,131+(27-art.height*r)/2,art.width*r,art.height*r);}
   ctx.font='bold 10px '+designFontFamily(d.font);ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=t.projectSlot===model.team.projectSlot?p.selected:p.text;ctx.fillText(deluxeTeamAbbreviation(t),x+w/2,166,w-5);register('team-'+i,x+1,127,w-2,53,t.projectSlot);
  });
 }else if(layout==='minimal-horizontal'){
  picture('identity',artwork,{x:63,y:116,size:82});SECTORS.forEach(([k,t],i)=>stat(k,t,model.ratings[k],{x:177,y:79+i*24,width:118}));
 }else {
  picture('identity',artwork);SECTORS.forEach(([k,t])=>stat(k,t,model.ratings[k]));
 }
 const n=model.group.teams.length,idx=model.group.teams.findIndex(t=>t.projectSlot===model.team.projectSlot);
 label('position',(idx+1)+' / '+n,{},146,p.accent);label('footer',model.footer,{},240,p.text);
 // Fixed navigation zones remain available in every layout, even custom.
 control('prevGroup','L ◀',3,5,26,22);control('nextGroup','▶ R',227,5,26,22);
 control('prevTeam','◀',3,185,22,19);control('nextTeam','▶',231,185,22,19);
 return hits;
}

// Separate from the native layout card: selecting a draft never changes applied ROM options.
export function installSelectionDesignEditor(root,{getProject,groups,teamSlot,getFlag,getPlayers,onSelectTeam,onStatus,mountNative=null,onApplyGrade=null}){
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
  const d=current();applyingGrade=true;gradeError=null;applyGrade.disabled=true;layout.disabled=true;identity.disabled=true;applyGrade.textContent='Verificando ROM…';
  gradeMessage('progress','Verificando a grade com siglas e gerando uma ROM de teste em memória. Aguarde…');onStatus(gradeFeedback.textContent);
  try{
   // Give the browser a chance to paint the progress message before building.
   await new Promise(resolve=>setTimeout(resolve,0));
   await onApplyGrade({mode:'mixed',secondaryFlag:false,flagAboveCrest:true,nativeArtwork:false,gridLabels:true,designIdentity:d.identity});
   onStatus('Grade horizontal, siglas e paleta experimental preparadas. Gere a ROM para testar; fonte e demais elementos continuam nativos.');
  }catch(e){gradeError='Não foi possível implementar na ROM: '+e.message;onStatus(gradeError);}
  finally{applyingGrade=false;layout.disabled=false;identity.disabled=false;refresh();}
 });view.append(gradeFeedback);
 button(body,'Restaurar design nativo',()=>{resetScreenDesign(getProject().changes,'05');refresh();onStatus('Design experimental da seleção removido; opções nativas preservadas.');});
 let slot=teamSlot,hits=[],drag=null,image=null,imageSrc=null;
 const current=()=>screenDesign(getProject().changes,'05');
 function update(patch){try{writeScreenDesign(getProject().changes,'05',{...current(),...patch});refresh();onStatus('Design da seleção salvo no projeto em edição (prévia; não aplicado à ROM).');}catch(e){onStatus(e.message);}}
 function activeGroups(){return visibleSelectionGroups(groups,getProject().changes,unlocked.checked);}
 function navigate(action){slot=navigateSelection(activeGroups(),slot,action);draw();}
 function artwork(team,d){const chosen=selectionIdentityChoice(getProject().changes,team,d.identity);if(chosen.artwork){const c=make('canvas');drawIndexedPreview(c,chosen.artwork,chosen.artwork.colors);return c;}return chosen.kind==='flag'?getFlag(team.projectSlot):null;}
 function draw(){
  if(current().layout==='original')return;
  const ctx=canvas.getContext('2d'),d=effectiveDesign(getProject().changes,'05'),g=activeGroups();
  let group=g.find(v=>v.teams.some(t=>t.projectSlot===slot));if(!group){group=g[0];slot=group?.teams[0].projectSlot??null;}
  if(!group){ctx.clearRect(0,0,256,224);hits=[];live.textContent='Nenhum grupo disponível.';return;}
  const team=group.teams.find(t=>t.projectSlot===slot);let ratings;try{ratings=teamSectorRatings(getPlayers(slot));}catch{ratings={gk:null,df:null,mf:null,fw:null};}
  hits=renderSelectionDesign(ctx,{group,team,ratings,footer:'A: CONFIRMAR  B: CANCELAR'},d,{image,artwork:artwork(team,d),getArtwork:t=>artwork(t,d)});
  live.textContent=group.name+' · '+team.name+' ('+(group.teams.indexOf(team)+1)+'/'+group.teams.length+')';
 }
 function position(){return {...SELECTION_LAYERS[layer.value],...current().positions[layer.value]};}
 function syncPosition(){const p=position();coords.size.max=layer.value==='identity'?112:40;for(const [k,e] of Object.entries(coords))e.value=p[k];align.value=p.align;}
 function move(patch){update({positions:{...current().positions,[layer.value]:{...position(),...patch}}});}
 function refresh(){
  const d=current(),effective=effectiveDesign(getProject().changes,'05'),native=d.layout==='original';const nativeChoice=selectionComposition(selectionLayout(getProject()));layout.value=native&&mountNative?(nativeChoice==='classic'?'original':nativeChoice):d.layout;grid.hidden=native;nativeHost.hidden=!native||!mountNative;custom.hidden=d.layout!=='personalizada';
  const grade=d.layout==='grade-destaque'&&!!onApplyGrade,applied=getProject().changes.selectionLayoutApplied,gradeApplied=grade&&applied?.gridLabels===true&&(applied.designIdentity??'auto')===d.identity;
  applyGrade.hidden=!grade;gradeFeedback.hidden=!grade;applyGrade.disabled=applyingGrade;applyGrade.textContent=applyingGrade?'Verificando ROM…':gradeApplied&&!gradeError?'Reaplicar na ROM':'Implementar na ROM (experimental)';
  if(!applyingGrade)gradeMessage(gradeError?'error':gradeApplied?'success':'pending',gradeError??(gradeApplied?'✓ Grade horizontal e paleta parcial: implementação experimental preparada no projeto. Clique em Gerar ROM para testar.':'Ainda não aplicada à ROM. Clique em Implementar na ROM.'));
  romNote.textContent=grade?(gradeApplied?'Grade horizontal com siglas preparada. ':'')+'ROM experimental: seis equipes em uma linha, cursor e identidade acompanhando a seleção; cores de fundo, contorno e barras parcialmente convertidas. A fonte, os textos, o painel superior e o rodapé ainda usam a geometria nativa. A prévia é o design-alvo, não a imagem real da ROM.':'Rascunho salvo no projeto; este layout ainda não é gravado na ROM.';
  theme.value=d.theme;theme.disabled=d.inherit;inherit.checked=d.inherit;identity.value=d.identity;font.value=d.font;size.value=d.size;shadow.checked=d.shadow;fit.value=d.fit;
  for(const [k,e] of Object.entries(colorInputs)){e.value=effective.palette[k];e.parentElement.hidden=(k==='selected'&&d.layout!=='grade-destaque')||(k==='shadow'&&!d.shadow);}
  syncPosition();
  if(imageSrc!==d.image){imageSrc=d.image;image=null;if(d.image){const img=new Image();img.onload=()=>{if(imageSrc===d.image){image=img;draw();}};img.onerror=()=>onStatus('Imagem de fundo inválida. Importe outra.');img.src=d.image;}}
  draw();
 }
 layout.onchange=()=>{gradeError=null;const choice=layout.value;if(mountNative&&Object.hasOwn(nativeChoices,choice)){try{writeScreenDesign(getProject().changes,'05',{...current(),layout:'original'});nativeEditor.setChoice(nativeChoices[choice]);refresh();onStatus('Layout nativo selecionado. Implemente na ROM para aplicar.');}catch(e){onStatus(e.message);}}else update({layout:choice});};theme.onchange=()=>update({theme:theme.value});inherit.onchange=()=>update({inherit:inherit.checked});identity.onchange=()=>{gradeError=null;update({identity:identity.value});};
 font.onchange=()=>update({font:font.value});size.oninput=()=>update({size:Number(size.value)});shadow.onchange=()=>update({shadow:shadow.checked});fit.onchange=()=>update({fit:fit.value});
 for(const [k,e] of Object.entries(colorInputs))e.oninput=()=>update({colors:{...current().colors,[k]:e.value}});
 unlocked.onchange=draw;layer.onchange=syncPosition;align.onchange=()=>move({align:align.value});
 for(const [k,e] of Object.entries(coords))e.onchange=()=>{if(e.value!=='')move({[k]:clamp(Math.round(Number(e.value)),Number(e.min),Number(e.max))});};
 upload.onchange=async()=>{const file=upload.files[0],p=getProject();if(!file)return;try{const img=await createImageBitmap(file),c=make('canvas');const r=Math.min(1,256/img.width,224/img.height);c.width=Math.max(1,Math.round(img.width*r));c.height=Math.max(1,Math.round(img.height*r));c.getContext('2d').drawImage(img,0,0,c.width,c.height);img.close();if(p===getProject()&&card.isConnected)update({image:c.toDataURL('image/png')});}catch(e){onStatus('Imagem não importada: '+e.message);}finally{upload.value='';}};
 const point=e=>{const b=canvas.getBoundingClientRect();return {x:(e.clientX-b.left)*256/b.width,y:(e.clientY-b.top)*224/b.height};};
 canvas.onpointerdown=e=>{const q=point(e),h=[...hits].reverse().find(h=>q.x>=h.x&&q.x<=h.x+h.w&&q.y>=h.y&&q.y<=h.y+h.h);if(!h)return;if(typeof h.action==='number'){slot=h.action;draw();return;}if(h.action){navigate(h.action);return;}if(current().layout==='personalizada'&&Object.hasOwn(SELECTION_LAYERS,h.key)){layer.value=h.key;syncPosition();const p=position();drag={dx:q.x-p.x,dy:q.y-p.y};canvas.setPointerCapture(e.pointerId);}};
 canvas.onpointermove=e=>{if(drag){const q=point(e);move({x:clamp(Math.round(q.x-drag.dx),0,256),y:clamp(Math.round(q.y-drag.dy),0,224)});}};canvas.onpointerup=canvas.onpointercancel=()=>{drag=null;};
 canvas.onkeydown=e=>{const action={ArrowLeft:'prevTeam',ArrowRight:'nextTeam',ArrowUp:'prevTeam',ArrowDown:'nextTeam',l:'prevGroup',r:'nextGroup',PageUp:'prevGroup',PageDown:'nextGroup'}[e.key.length===1?e.key.toLowerCase():e.key];if(action){e.preventDefault();navigate(action);}else if(['a','enter'].includes(e.key.toLowerCase())){e.preventDefault();if(slot!==null)onSelectTeam(slot);}else if(['b','escape'].includes(e.key.toLowerCase())){e.preventDefault();slot=teamSlot;draw();}};
 refresh();
 return {refresh};
}
