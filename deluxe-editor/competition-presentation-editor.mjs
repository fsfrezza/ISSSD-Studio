import {mountNativePreview} from './native-preview.mjs';
import {DELUXE_MENU_SECTIONS,validateMenuTextField,menuFieldCapacityLabel} from '../src/core/deluxe-menu-text.mjs';
import {COMPETITION_PRESENTATIONS,competitionPresentation,competitionPresentationColors,competitionPresentationPalette,validateCompetitionPresentation,competitionExitLabel,competitionExitPixels,competitionPasswordTitle} from '../src/core/deluxe-competition-presentation.mjs';
import {splitRom} from '../src/core/deluxe-project.mjs';
import {nativeMenuGlyphReader} from '../src/core/native-menu-glyphs.mjs';
import {cupRgbHex,normalizeCompetitionHeading} from '../src/core/deluxe-cup-group-visual.mjs';
const themes={estadio:'Estádio',transmissao:'Transmissão',arcade:'Arcade',classico:'Clássico',placar:'Placar'};
const TEXT_FIELDS={defeat:['results-native','data_87d73a'],victory:['results-native','data_87d75a','data_87d769'],password:['password-native','data_87edbd','data_87edd6']};
const fieldsFor=id=>{const [section,...keys]=TEXT_FIELDS[id]??[];return keys.map(k=>[section,DELUXE_MENU_SECTIONS.find(s=>s.id===section).fields.find(f=>f[0]===k)]);};
const fieldValue=(changes,section,f)=>changes.menuTexts?.[section]?.[f[0]]??f[1];
const names={background:'Fundo',border:'Borda',text:'Texto principal',shadow:'Sombra do texto'};
export function drawCompetitionPresentation(ctx,changes,id,readGlyph=null){
 const v=competitionPresentation(changes,id),palette=new Map(competitionPresentationPalette(changes,id)),color=(i,original)=>palette.has(i)?cupRgbHex(palette.get(i)):original;
 ctx.fillStyle=color(id==='menu'?0x18:id==='password'?0x21:0,id==='menu'?'#3150cd':id==='password'?'#301964':'#000000');ctx.fillRect(0,0,256,224);
 const text=(t,x,y,size,col)=>{ctx.fillStyle=col;ctx.font='bold '+size+'px monospace';ctx.textBaseline='middle';ctx.textAlign='center';ctx.fillText(t,x,y);};
 const native=(value,y,colors)=>{const t=normalizeCompetitionHeading(value),x=Math.floor((256-t.length*8)/2);
  Array.from(t).forEach((c,i)=>{let glyph=null;try{glyph=readGlyph?.(c);}catch{}if(!glyph){if(c!==' ')text(c,x+i*8+4,y+8,12,colors[1]);return;}for(let j=0;j<glyph.length;j++)if(glyph[j]){ctx.fillStyle=colors[glyph[j]];ctx.fillRect(x+i*8+j%8,y+(j>>3),1,1);}});};
 if(id==='menu'){
  if(v.style==='original'||v.style==='textured'){ctx.fillStyle=color(0x1c,'#2444ad');for(let y=0;y<224;y+=24)for(let x=(y/24%2)*24-24;x<256;x+=48)ctx.fillRect(x,y,24,12);}
  ctx.fillStyle='#041638';ctx.fillRect(57,65,142,30);ctx.strokeStyle=color(0x7e,'#00f6ff');ctx.strokeRect(57.5,65.5,141,29);ctx.strokeStyle=color(0x7f,'#3110ac');ctx.strokeRect(59.5,67.5,137,25);
  text('TABELA TORNEIO',128,80,12,'#ffff00');const pix=competitionExitPixels(competitionExitLabel(changes));ctx.fillStyle='#f5e8ac';for(let i=0;i<pix.length;i++)if(pix[i])ctx.fillRect(224+i%24,8+(i/24|0),1,1);
 }else if(id==='password'){
  // The emission screen has a header strip, a three-row code matrix,
  // and no resume-menu labels. Position measurements are from a local core.
  ctx.fillStyle='#d2a96c';ctx.fillRect(48,40,160,16);
  native(competitionPasswordTitle(changes),40,['','#fff1bd','#f4a451','#8c3018']);
  ctx.fillStyle='#100c23';ctx.fillRect(30,62,204,60);
  ctx.strokeStyle='#eedc8a';ctx.lineWidth=2;ctx.strokeRect(31,63,202,58);ctx.lineWidth=1;
  for(let row=0;row<3;row++)for(let group=0;group<4;group++)for(let i=0;i<5;i++){
   ctx.fillStyle=row===0?'#d7e5ff':'#ddc46a';ctx.fillRect(39+group*47+i*8,75+row*16,4,4);
  }
  text('FOTO DO ESTÁDIO',128,164,10,'#e6dafa');
 }else if(id==='victory'){
  const values=fieldsFor(id).map(([section,f])=>fieldValue(changes,section,f));
  // Mid-sequence reference: the native image occupies the central strip.
  // End messages are represented separately rather than over the photograph.
  ctx.strokeStyle='#c7ae64';ctx.strokeRect(64.5,78.5,127,95);
  text('FOTO NATIVA',128,126,10,'#e5dba7');
  native(values[0],184,['','#fff','#fff','#777']);
  native(values[1],200,['','#ffff80','#dfbd3e','#a04c20']);
 }else{
  // The native photograph is not reproduced; this rectangle reserves its
  // actual area. Only the background and principal message palette change.
  ctx.fillStyle='#fff';ctx.fillRect(60,12,136,104);
  ctx.fillStyle='#222';ctx.fillRect(64,16,128,96);text('FOTO ORIGINAL',128,65,11,'#ddd');
  const [section,f]=fieldsFor(id)[0],value=fieldValue(changes,section,f);
  const lines=value.includes(' - ')?value.split(' - ').map(t=>t.trim()).filter(Boolean).map((t,i)=>t+(i===0?' -':'')):[value];
  lines.slice(0,2).forEach((line,i)=>native(line,128+i*23,['',color(1,'#ffff08'),color(2,'#ffad18'),color(3,'#d5304a')]));
  text('Créditos originais',128,191,10,'#a9b9ff');
 }
}
export function renderCompetitionPresentationEditor(root,project,file,id,onChange){
 if(!root)return;root.replaceChildren();if(!project||!file)return;
 const changes=project.changes,doc=root.ownerDocument,s=COMPETITION_PRESENTATIONS[id];
 let readGlyph=null;try{readGlyph=nativeMenuGlyphReader(splitRom(file).rom);}catch{}
 const make=(tag,t)=>{const e=doc.createElement(tag);if(t!==undefined)e.textContent=t;return e;};
 const grid=make('div'),controls=make('div'),preview=make('div');grid.className='design-grid';grid.append(controls,preview);root.append(grid);
 const field=(host,t,e)=>{const l=make('label',t);l.append(e);host.append(l);return e;};
 const select=(host,label,opts)=>{const e=make('select');for(const [id,t]of Object.entries(opts)){const o=make('option',t);o.value=id;e.append(o);}return field(host,label,e);};
 const style=select(controls,'Composição',id==='menu'?{original:'Original',textured:'Tema com textura',clean:'Tema limpo',contrast:'Alto contraste'}:id==='victory'?{original:'Original'}:{original:'Original',clean:id==='password'?'Foto com nova tonalidade':'Tema personalizado'});
 const theme=select(controls,'Tema',themes),inherit=make('input');inherit.type='checkbox';field(controls,'Herdar cores do menu principal',inherit);
 const inputs={};for(const k of s.fields){const e=make('input');e.type='color';inputs[k]=field(controls,names[k],e);}
 if(id==='victory'){style.parentElement.hidden=true;theme.parentElement.hidden=true;inherit.parentElement.hidden=true;}
 const hold=['defeat','victory'].includes(id)?select(controls,id==='defeat'?'Espera antes de aceitar controle':'Pausa final da animação',{short:'Curta',original:'Original',long:'Longa'}):null;
 const motion=id==='victory'?select(controls,'Transição da celebração',{original:'Original',fast:'Rápida (2×)',rapid:'Muito rápida (4×)',cut:'Corte direto (sem deslocamento gradual)',stepped:'Movimento em etapas'}):null;
 const nativeTextInputs=[];
 for(const [section,f]of fieldsFor(id)){
  const e=make('input');e.type='text';e.maxLength=f[3].pool.segments[0].original.length;
  field(controls,f[3].label+' · '+menuFieldCapacityLabel(section,f,changes),e);nativeTextInputs.push([section,f,e]);
  const tools=make('div'),pt=make('button','Português'),reset=make('button','Restaurar original');pt.type=reset.type='button';tools.append(pt,reset);controls.append(tools);
  const write=value=>{try{validateMenuTextField(section,f,value,changes);e.setCustomValidity('');const menus=changes.menuTexts??={},items=menus[section]??={};if(value===f[1])delete items[f[0]];else items[f[0]]=value;if(!Object.keys(items).length)delete menus[section];if(!Object.keys(menus).length)delete changes.menuTexts;e.value=value;drawCompetitionPresentation(canvas.getContext('2d'),changes,id,readGlyph);invalidateNative();onChange();}catch(error){e.setCustomValidity(error.message);e.reportValidity();}};
  e.oninput=()=>write(e.value);pt.onclick=()=>write(f[2]);reset.onclick=()=>write(f[1]);
 }
 const passwordTitle=make('input');if(id==='password'){passwordTitle.type='text';passwordTitle.maxLength=18;field(controls,'Título da tela de emissão da senha',passwordTitle);}
 const exit=make('input');if(id==='menu'){exit.type='text';exit.maxLength=5;field(controls,'Texto do botão de saída',exit);}
 const reset=make('button','Restaurar cores do tema');reset.type='button';controls.append(reset);reset.hidden=id==='victory';
 const info=make('p');info.className='hint';controls.append(info);
 const wrap=make('div');wrap.className='preview-wrap';const canvas=make('canvas');canvas.width=256;canvas.height=224;canvas.setAttribute('aria-label','Simulação da composição de '+s.title);wrap.append(canvas);preview.append(wrap);
 const hint=make('p',id==='password'?'Prévia da área de emissão: dimensões e posições medidas no emulador; a fotografia está representada por um espaço reservado. Os outros dois campos pertencem ao menu de retomada.':id==='victory'?'Prévia esquemática: a imagem e a sequência permanecem nativas; a transição do deslocamento, a pausa final e os textos são editáveis.':'Prévia esquemática em 256 × 224 com posições medidas no emulador; imagens nativas representadas por espaços reservados.');hint.className='hint';preview.append(hint);
 const invalidateNative=mountNativePreview({host:preview,canvas,project,file,scene:id});
 function refresh(){const v=competitionPresentation(changes,id),original=v.style==='original';style.value=v.style;theme.value=v.theme;inherit.checked=v.inherit;theme.disabled=original||v.inherit;inherit.disabled=reset.disabled=original;
  for(const [k,e]of Object.entries(inputs)){e.value=competitionPresentationColors(changes,id)[k];e.disabled=original;}
  if(id==='menu')exit.value=competitionExitLabel(changes);
  if(hold)hold.value=v.hold??'original';if(motion)motion.value=v.motion??'original';if(id==='password')passwordTitle.value=competitionPasswordTitle(changes);for(const [section,f,e]of nativeTextInputs)e.value=fieldValue(changes,section,f);
  info.textContent=changes.championshipPots||changes.megaCup?'Aplicação nas competições configuradas no projeto: Copa do Mundo e Liga Mundial.':'Configure ao menos uma das competições para aplicar na ROM.';
  drawCompetitionPresentation(canvas.getContext('2d'),changes,id,readGlyph);
 }
 function update(patch){const v={...competitionPresentation(changes,id),...patch},next={...changes.competitionVisuals,[id]:v};validateCompetitionPresentation(next);changes.competitionVisuals=next;refresh();invalidateNative();onChange();}
 if(hold)hold.onchange=()=>update({hold:hold.value});
 if(motion)motion.onchange=()=>update({motion:motion.value});
 passwordTitle.onchange=()=>{const value=normalizeCompetitionHeading(passwordTitle.value);if(/^[A-Z0-9 !]{1,18}$/.test(value))update({passwordTitle:value});else refresh();};
 exit.onchange=()=>{const value=exit.value.trim().toUpperCase();if(/^[A-Z]{1,5}$/.test(value))update({exitLabel:value});else refresh();};
 style.onchange=()=>update({style:style.value});theme.onchange=()=>update({theme:theme.value,colors:{}});inherit.onchange=()=>update({inherit:inherit.checked,colors:{}});reset.onclick=()=>update({colors:{}});for(const [k,e]of Object.entries(inputs))e.oninput=()=>update({colors:{...competitionPresentation(changes,id).colors,[k]:e.value}});refresh();
}
