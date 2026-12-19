import {normalizeSelectionCrest} from '../src/core/deluxe-selection-grid.mjs';
import {identityEntry} from '../src/core/deluxe-identity-assets.mjs';
import {MIXED_SCREEN_OPTIONS,selectionArtworkChoice,selectionGridCrest,selectionNativeArtwork,selectionFlagPoster,scaleSelectionPoster,usesFlagAboveCrest} from '../src/core/deluxe-selection-runtime.mjs';
import {drawIndexedPreview} from '../src/core/deluxe-visual-preview.mjs';
// Three selection-screen compositions share one statistics component.
export const SELECTION_MODES = Object.freeze({classic:'Clássico',optimized:'Otimizado',mixed:'Misto'});
export const STAT_ROWS = Object.freeze([
  {id:'GK',color:'#a552d8',label:'Goleiro'},
  {id:'DF',color:'#28b94d',label:'Defesa'},
  {id:'MF',color:'#f1d342',label:'Meio-campo'},
  {id:'FW',color:'#ed4657',label:'Ataque'},
]);
export function selectionLayout(project){
 const data=project?.changes?.selectionLayout??{};
 return {mode:Object.hasOwn(SELECTION_MODES,data.mode)?data.mode:'classic',secondaryFlag:data.secondaryFlag!==false,flagAboveCrest:data.flagAboveCrest===true,nativeArtwork:data.nativeArtwork===true,...Object.fromEntries(Object.keys(MIXED_SCREEN_OPTIONS).filter(k=>typeof data[k]==='boolean').map(k=>[k,data[k]]))};
}
export function updateSelectionLayout(project,patch){
 const next=structuredClone(project);
 next.changes.selectionLayout={...selectionLayout(project),...patch};
 if(!Object.hasOwn(SELECTION_MODES,next.changes.selectionLayout.mode))throw Error('Modo de seleção inválido.');
 return next;
}
export function renderSelectionLayoutEditor(root,{project,onChange,onApply,teamName='EQUIPE',teamId,teamSlot,groupTeams=[],getFlag=()=>null,onSelectTeam=()=>{},flagCanvas=null,flagArtwork=null,photoCanvas=null}){
 const doc=root.ownerDocument,el=(tag,cls,text)=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
 const wrap=el('section','selection-layout-setup'),heading=el('h3',null,'Tela de seleção de equipes'),intro=el('p','hint','Na ROM, os modos Otimizado e Misto exibem os escudos cadastrados na grade, com bandeiras para as demais equipes.'),picker=el('select'),label=el('label',null,'Layout da seleção ');
 for(const [value,name] of Object.entries(SELECTION_MODES)){const option=el('option',null,name);option.value=value;picker.append(option);}picker.value=selectionLayout(project).mode;label.append(picker);
 const secondary=el('label'),check=el('input');check.type='checkbox';check.checked=selectionLayout(project).secondaryFlag;secondary.append(check,doc.createTextNode(' Exibir bandeira ao lado do nome no modo Misto'));
 const arrangement=el('label'),flagAbove=el('input');flagAbove.type='checkbox';flagAbove.checked=selectionLayout(project).flagAboveCrest===true;
 arrangement.append(flagAbove,doc.createTextNode(' Bandeira no painel superior e escudos na grade'));
 const native=el('label'),nativeCheck=el('input');nativeCheck.type='checkbox';nativeCheck.checked=selectionLayout(project).nativeArtwork;
 native.append(nativeCheck,doc.createTextNode(' Usar imagens nativas do Editor'));
 const optional=el('fieldset'),legend=el('legend',null,'Ajustes em outras telas');
 optional.append(legend);
 const screenOptions=Object.entries(MIXED_SCREEN_OPTIONS).map(([key,caption])=>{
   const box=el('input'),label=el('label');
   box.type='checkbox';
   box.checked=selectionLayout(project)[key]??(usesFlagAboveCrest(project.changes.selectionLayoutApplied)&&project.changes.selectionLayoutApplied[key]!==false);
   label.append(box,doc.createTextNode(' '+caption));optional.append(label);
   return [key,box];
 });
 const preview=el('div','selection-layout-preview'),status=el('p','hint');
 status.setAttribute('role','status');
 const apply=el('button',null,'Implementar na ROM');apply.type='button';
 let applied=project.changes.selectionLayoutApplied;
 const current=()=>({mode:picker.value,secondaryFlag:check.checked,flagAboveCrest:flagAbove.checked,nativeArtwork:nativeCheck.checked,...Object.fromEntries(screenOptions.map(([key,box])=>[key,box.checked]))});
 const describe=()=>{
   const layout=current();
   const flagAboveCrest=usesFlagAboveCrest(layout);
   const pending=applied?.mode!==layout.mode||
     (layout.mode==='mixed'&&(usesFlagAboveCrest(applied)!==flagAboveCrest||
       (flagAboveCrest?(applied?.nativeArtwork===true)!==layout.nativeArtwork:applied?.secondaryFlag!==layout.secondaryFlag)))||
     (flagAboveCrest&&screenOptions.some(([key,box])=>box.checked!==(applied?.[key]!==false)));
   status.textContent=pending?'Prévia selecionada. Clique em Implementar na ROM para usar esta opção na próxima exportação.':'Layout '+SELECTION_MODES[applied.mode]+' aplicado. Salve o projeto ou gere a ROM.';
 };
 const repaint=()=>{
   const layout=current(),mode=layout.mode,flagAboveCrest=usesFlagAboveCrest(layout);preview.replaceChildren();preview.dataset.layout=mode;preview.dataset.flagAboveCrest=String(flagAboveCrest);
   const top=el('div','selection-layout-top'),large=el('div','selection-layout-main'),information=el('div','selection-layout-information'),header=el('div','selection-layout-name',teamName);
   const copyCanvas=(source,cls)=>{
     if(!source||source.width<=1||source.height<=1)return null;
     const canvas=el('canvas',cls);canvas.width=source.width;canvas.height=source.height;
     canvas.getContext('2d').drawImage(source,0,0);
     return canvas;
   };
   const artworkCanvas=(artwork,cls)=>{
     const canvas=el('canvas',cls);
     drawIndexedPreview(canvas,artwork,artwork.colors);
     return canvas;
   };
   let pict;
   if(mode==='classic')pict=copyCanvas(photoCanvas,'selection-layout-image');
   else{
     const choice=flagAboveCrest?'flag':selectionArtworkChoice(project.changes,teamId);
     const artwork=choice==='crest'?identityEntry(project.changes,teamId).crest:selectionNativeArtwork(layout,teamId,'flag')??(flagAboveCrest?flagArtwork:null);
     if(artwork)pict=artworkCanvas(flagAboveCrest?scaleSelectionPoster(selectionFlagPoster(artwork)):artwork,'selection-layout-image');
     else if(choice==='flag')pict=copyCanvas(flagCanvas,'selection-layout-image');
   }
   large.append(pict??el('span',null,'Imagem indisponível'));
   if(mode==='mixed'&&!flagAboveCrest&&check.checked){
     const flag=copyCanvas(flagCanvas,'selection-layout-smallflag');
     if(flag)header.append(flag);
   }
   information.append(header,el('div','selection-layout-formation','FORMAÇÃO · dados originais do jogo'));
   // One statistics renderer regardless of the selected layout.
   const stats=el('div','selection-layout-stats'),title=el('strong',null,'TEAM STATISTICS');stats.append(title);
   for(const item of STAT_ROWS){const row=el('div','selection-layout-stat-row'),key=el('span',null,item.id),track=el('div','selection-layout-track'),bar=el('div','selection-layout-bar');bar.style.backgroundColor=item.color;bar.style.width='65%';track.append(bar);row.append(key,track);stats.append(row);}
   stats.append(el('small','selection-layout-demo','Barras ilustrativas; os valores da ROM não são alterados.'));
   information.append(stats);top.append(large,information);preview.append(top);
   const bottom=el('div','selection-layout-bottom');
   for(const team of groupTeams){
     const cell=el('button','selection-layout-team-icon');
     cell.type='button';
     cell.title=team.name;
     cell.setAttribute('aria-label',team.name);
     cell.setAttribute('aria-pressed',String(team.projectSlot===teamSlot));
     const crest=mode==='classic'?null:selectionGridCrest(project.changes,team.plusId,layout);
     const showFlag=mode==='classic'||flagAboveCrest||selectionArtworkChoice(project.changes,team.plusId)==='flag';
     const icon=crest?artworkCanvas(flagAboveCrest?normalizeSelectionCrest(crest):crest,'selection-layout-grid-image')
       :showFlag?copyCanvas(getFlag(team.projectSlot),'selection-layout-grid-image'):null;
     if(icon)cell.append(icon);
     if(mode==='classic')cell.append(el('span',null,team.name));
     cell.onclick=()=>onSelectTeam(team.projectSlot);
     bottom.append(cell);
   }
   preview.append(bottom);
   arrangement.hidden=mode!=='mixed';
   secondary.hidden=mode!=='mixed'||flagAboveCrest;
   native.hidden=optional.hidden=!flagAboveCrest;
 };
 const save=()=>{onChange(updateSelectionLayout(project,current()));repaint();describe();};
 picker.addEventListener('change',save);check.addEventListener('change',save);flagAbove.addEventListener('change',save);nativeCheck.addEventListener('change',save);
 for(const [,box] of screenOptions)box.addEventListener('change',save);
 apply.onclick=async()=>{
   const layout=current();
   apply.disabled=picker.disabled=check.disabled=flagAbove.disabled=nativeCheck.disabled=true;
   status.textContent='Verificando a aplicação na ROM…';
   try{await onApply(layout);applied=layout;describe();}
   catch(error){status.textContent=error.message;}
   finally{apply.disabled=picker.disabled=check.disabled=flagAbove.disabled=nativeCheck.disabled=false;}
 };
 wrap.append(heading,intro,label,secondary,arrangement,native,optional,preview);
 if(onApply)wrap.append(apply);
 wrap.append(status);root.append(wrap);repaint();describe();return wrap;
}
