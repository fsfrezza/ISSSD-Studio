import {DELUXE_MENU_SECTIONS,validateMenuTextField,menuFieldCapacityLabel} from '../src/core/deluxe-menu-text.mjs';
import {COMPETITION_PRESENTATIONS,competitionPresentation,competitionPresentationColors,competitionPresentationPalette,validateCompetitionPresentation,competitionExitLabel,competitionExitPixels,competitionPasswordTitle} from '../src/core/deluxe-competition-presentation.mjs';
import {cupRgbHex,normalizeCompetitionHeading} from '../src/core/deluxe-cup-group-visual.mjs';
const themes={estadio:'Estádio',transmissao:'Transmissão',arcade:'Arcade',classico:'Clássico',placar:'Placar'};
const TEXT_FIELDS={defeat:['results-native','data_87d73a'],victory:['results-native','data_87d75a','data_87d769'],password:['password-native','data_87edbd','data_87edd6']};
const fieldsFor=id=>{const [section,...keys]=TEXT_FIELDS[id]??[];return keys.map(k=>[section,DELUXE_MENU_SECTIONS.find(s=>s.id===section).fields.find(f=>f[0]===k)]);};
const fieldValue=(changes,section,f)=>changes.menuTexts?.[section]?.[f[0]]??f[1];
const names={background:'Fundo',border:'Borda',text:'Texto principal',shadow:'Sombra do texto'};
export function drawCompetitionPresentation(ctx,changes,id){
 const v=competitionPresentation(changes,id),palette=new Map(competitionPresentationPalette(changes,id)),color=(i,original)=>palette.has(i)?cupRgbHex(palette.get(i)):original;
 ctx.fillStyle=color(id==='menu'?0x18:id==='password'?0x21:0,id==='menu'?'#3150cd':id==='password'?'#301964':'#000000');ctx.fillRect(0,0,256,224);
 const text=(t,x,y,size,col)=>{ctx.fillStyle=col;ctx.font='bold '+size+'px monospace';ctx.textBaseline='middle';ctx.textAlign='center';ctx.fillText(t,x,y);};
 if(id==='menu'){
  if(v.style==='original'||v.style==='textured'){ctx.fillStyle=color(0x1c,'#2444ad');for(let y=0;y<224;y+=24)for(let x=(y/24%2)*24-24;x<256;x+=48)ctx.fillRect(x,y,24,12);}
  ctx.fillStyle='#041638';ctx.fillRect(57,65,142,30);ctx.strokeStyle=color(0x7e,'#00f6ff');ctx.strokeRect(57.5,65.5,141,29);ctx.strokeStyle=color(0x7f,'#3110ac');ctx.strokeRect(59.5,67.5,137,25);
  text('TABELA TORNEIO',128,80,12,'#ffff00');const pix=competitionExitPixels(competitionExitLabel(changes));ctx.fillStyle='#f5e8ac';for(let i=0;i<pix.length;i++)if(pix[i])ctx.fillRect(224+i%24,8+(i/24|0),1,1);
 }else if(id==='password'){
  const values=fieldsFor(id).map(([section,f])=>fieldValue(changes,section,f));
  ctx.strokeStyle='#eedc8a';ctx.strokeRect(26.5,39.5,203,84);
  text(competitionPasswordTitle(changes),128,48,12,'#fff1bd');
  ctx.fillStyle='#100c23';ctx.fillRect(30,64,196,55);
  text('••••  ••••  ••••  ••••',128,83,12,'#fff');
  text('Código de exemplo',128,104,10,'#bbb');
  text(values[0],128,160,11,'#fff');text(values[1],128,181,11,'#fff');
 }else if(id==='victory'){
  const values=fieldsFor(id).map(([section,f])=>fieldValue(changes,section,f));
  ctx.strokeStyle='#c7ae64';ctx.strokeRect(64.5,20.5,127,110);
  text('CELEBRAÇÃO NATIVA',128,75,10,'#e5dba7');
  text(values[0],128,149,12,'#fff');text(values[1],128,174,12,'#ffff80');
 }else{
  // The native photograph is not reproduced; this rectangle reserves its
  // actual area. Only the background and principal message palette change.
  ctx.strokeStyle='#fff';ctx.strokeRect(60.5,12.5,135,103);text('FOTO ORIGINAL',128,65,11,'#ddd');
  const [section,f]=fieldsFor(id)[0],value=fieldValue(changes,section,f);
  const lines=value.includes(' - ')?value.split(' - ').map(t=>t.trim()).filter(Boolean):[value];
  lines.slice(0,2).forEach((line,i)=>{text(line,129,138+i*23,11,color(3,'#d5304a'));text(line,128,137+i*23,11,color(1,'#ffff08'));});
  text('Créditos originais',128,204,10,'#a9b9ff');
 }
}
export function renderCompetitionPresentationEditor(root,project,file,id,onChange){
 if(!root)return;root.replaceChildren();if(!project||!file)return;
 const changes=project.changes,doc=root.ownerDocument,s=COMPETITION_PRESENTATIONS[id];
 const make=(tag,t)=>{const e=doc.createElement(tag);if(t!==undefined)e.textContent=t;return e;};
 const grid=make('div'),controls=make('div'),preview=make('div');grid.className='design-grid';grid.append(controls,preview);root.append(grid);
 const field=(host,t,e)=>{const l=make('label',t);l.append(e);host.append(l);return e;};
 const select=(host,label,opts)=>{const e=make('select');for(const [id,t]of Object.entries(opts)){const o=make('option',t);o.value=id;e.append(o);}return field(host,label,e);};
 const style=select(controls,'Composição',id==='menu'?{original:'Original',textured:'Tema com textura',clean:'Tema limpo',contrast:'Alto contraste'}:id==='victory'?{original:'Original'}:{original:'Original',clean:id==='password'?'Foto com nova tonalidade':'Tema personalizado'});
 const theme=select(controls,'Tema',themes),inherit=make('input');inherit.type='checkbox';field(controls,'Herdar cores do menu principal',inherit);
 const inputs={};for(const k of s.fields){const e=make('input');e.type='color';inputs[k]=field(controls,names[k],e);}
 if(id==='victory'){style.parentElement.hidden=true;theme.parentElement.hidden=true;inherit.parentElement.hidden=true;}
 const hold=['defeat','victory'].includes(id)?select(controls,id==='defeat'?'Espera antes de aceitar controle':'Pausa final da animação',{short:'Curta',original:'Original',long:'Longa'}):null;
 const nativeTextInputs=[];
 for(const [section,f]of fieldsFor(id)){
  const e=make('input');e.type='text';e.maxLength=f[3].pool.segments[0].original.length;
  field(controls,f[3].label+' · '+menuFieldCapacityLabel(section,f,changes),e);nativeTextInputs.push([section,f,e]);
  const tools=make('div'),pt=make('button','Português'),reset=make('button','Restaurar original');pt.type=reset.type='button';tools.append(pt,reset);controls.append(tools);
  const write=value=>{try{validateMenuTextField(section,f,value,changes);e.setCustomValidity('');const menus=changes.menuTexts??={},items=menus[section]??={};if(value===f[1])delete items[f[0]];else items[f[0]]=value;if(!Object.keys(items).length)delete menus[section];if(!Object.keys(menus).length)delete changes.menuTexts;e.value=value;drawCompetitionPresentation(canvas.getContext('2d'),changes,id);onChange();}catch(error){e.setCustomValidity(error.message);e.reportValidity();}};
  e.oninput=()=>write(e.value);pt.onclick=()=>write(f[2]);reset.onclick=()=>write(f[1]);
 }
 const passwordTitle=make('input');if(id==='password'){passwordTitle.type='text';passwordTitle.maxLength=18;field(controls,'Título da tela de emissão da senha',passwordTitle);}
 const exit=make('input');if(id==='menu'){exit.type='text';exit.maxLength=5;field(controls,'Texto do botão de saída',exit);}
 const reset=make('button','Restaurar cores do tema');reset.type='button';controls.append(reset);reset.hidden=id==='victory';
 const info=make('p');info.className='hint';controls.append(info);
 const wrap=make('div');wrap.className='preview-wrap';const canvas=make('canvas');canvas.width=256;canvas.height=224;canvas.setAttribute('aria-label','Simulação da composição de '+s.title);wrap.append(canvas);preview.append(wrap);
 const hint=make('p',id==='password'?'Prévia esquemática: os dois campos editam os textos do menu de retomada; o título da emissão é editável; o código continua nativo.':id==='victory'?'Prévia esquemática: a imagem e a animação permanecem nativas; a duração e os textos são editáveis.':'Prévia esquemática em 256 × 224: imagens e controles nativos preservados.');hint.className='hint';preview.append(hint);
 function refresh(){const v=competitionPresentation(changes,id),original=v.style==='original';style.value=v.style;theme.value=v.theme;inherit.checked=v.inherit;theme.disabled=original||v.inherit;inherit.disabled=reset.disabled=original;
  for(const [k,e]of Object.entries(inputs)){e.value=competitionPresentationColors(changes,id)[k];e.disabled=original;}
  if(id==='menu')exit.value=competitionExitLabel(changes);
  if(hold)hold.value=v.hold??'original';if(id==='password')passwordTitle.value=competitionPasswordTitle(changes);for(const [section,f,e]of nativeTextInputs)e.value=fieldValue(changes,section,f);
  info.textContent=changes.championshipPots||changes.megaCup?'Aplicação nas competições configuradas no projeto: Copa do Mundo e Liga Mundial.':'Configure ao menos uma das competições para aplicar na ROM.';
  drawCompetitionPresentation(canvas.getContext('2d'),changes,id);
 }
 function update(patch){const v={...competitionPresentation(changes,id),...patch},next={...changes.competitionVisuals,[id]:v};validateCompetitionPresentation(next);changes.competitionVisuals=next;refresh();onChange();}
 if(hold)hold.onchange=()=>update({hold:hold.value});
 passwordTitle.onchange=()=>{const value=normalizeCompetitionHeading(passwordTitle.value);if(/^[A-Z0-9 !]{1,18}$/.test(value))update({passwordTitle:value});else refresh();};
 exit.onchange=()=>{const value=exit.value.trim().toUpperCase();if(/^[A-Z]{1,5}$/.test(value))update({exitLabel:value});else refresh();};
 style.onchange=()=>update({style:style.value});theme.onchange=()=>update({theme:theme.value,colors:{}});inherit.onchange=()=>update({inherit:inherit.checked,colors:{}});reset.onclick=()=>update({colors:{}});for(const [k,e]of Object.entries(inputs))e.oninput=()=>update({colors:{...competitionPresentation(changes,id).colors,[k]:e.value}});refresh();
}
