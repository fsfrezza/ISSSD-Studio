import {COMPETITION_PRESENTATIONS,competitionPresentation,competitionPresentationColors,competitionPresentationPalette,validateCompetitionPresentation,competitionExitLabel,competitionExitPixels} from '../src/core/deluxe-competition-presentation.mjs';
import {cupRgbHex} from '../src/core/deluxe-cup-group-visual.mjs';
const themes={estadio:'Estádio',transmissao:'Transmissão',arcade:'Arcade',classico:'Clássico',placar:'Placar'};
const names={background:'Fundo',border:'Borda',text:'Texto principal',shadow:'Sombra do texto'};
export function drawCompetitionPresentation(ctx,changes,id){
 const v=competitionPresentation(changes,id),palette=new Map(competitionPresentationPalette(changes,id)),color=(i,original)=>palette.has(i)?cupRgbHex(palette.get(i)):original;
 ctx.fillStyle=color(id==='menu'?0x18:0,id==='menu'?'#3150cd':'#000000');ctx.fillRect(0,0,256,224);
 const text=(t,x,y,size,col)=>{ctx.fillStyle=col;ctx.font='bold '+size+'px monospace';ctx.textBaseline='middle';ctx.textAlign='center';ctx.fillText(t,x,y);};
 if(id==='menu'){
  if(v.style!=='clean'){ctx.fillStyle=color(0x1c,'#2444ad');for(let y=0;y<224;y+=24)for(let x=(y/24%2)*24-24;x<256;x+=48)ctx.fillRect(x,y,24,12);}
  ctx.fillStyle='#041638';ctx.fillRect(57,65,142,30);ctx.strokeStyle=color(0x7e,'#00f6ff');ctx.strokeRect(57.5,65.5,141,29);ctx.strokeStyle=color(0x7f,'#3110ac');ctx.strokeRect(59.5,67.5,137,25);
  text('TABELA TORNEIO',128,80,12,'#ffff00');const pix=competitionExitPixels(competitionExitLabel(changes));ctx.fillStyle='#f5e8ac';for(let i=0;i<pix.length;i++)if(pix[i])ctx.fillRect(224+i%24,8+(i/24|0),1,1);
 }else{
  // The native photograph is not reproduced; this rectangle reserves its
  // actual area. Only the background and principal message palette change.
  ctx.strokeStyle='#fff';ctx.strokeRect(60.5,12.5,135,103);text('FOTO ORIGINAL',128,65,11,'#ddd');
  text('NÃO DESISTA!!',129,138,12,color(3,'#d5304a'));text('NÃO DESISTA!!',128,137,12,color(1,'#ffff08'));
  text('FIM DE JOGO',129,161,12,color(3,'#d5304a'));text('FIM DE JOGO',128,160,12,color(1,'#ffff08'));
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
 const style=select(controls,'Composição',id==='menu'?{original:'Original',textured:'Tema com textura',clean:'Tema limpo'}:{original:'Original',clean:'Tema personalizado'});
 const theme=select(controls,'Tema',themes),inherit=make('input');inherit.type='checkbox';field(controls,'Herdar cores do menu principal',inherit);
 const inputs={};for(const k of s.fields){const e=make('input');e.type='color';inputs[k]=field(controls,names[k],e);}
 const exit=make('input');if(id==='menu'){exit.type='text';exit.maxLength=5;field(controls,'Texto do botão de saída',exit);}
 const reset=make('button','Restaurar cores do tema');reset.type='button';controls.append(reset);
 const info=make('p');info.className='hint';controls.append(info);
 const wrap=make('div');wrap.className='preview-wrap';const canvas=make('canvas');canvas.width=256;canvas.height=224;canvas.setAttribute('aria-label','Simulação da composição de '+s.title);wrap.append(canvas);preview.append(wrap);
 const hint=make('p','Prévia esquemática em 256 × 224: as imagens, textos, movimento, efeitos e controles originais são preservados na ROM.');hint.className='hint';preview.append(hint);
 function refresh(){const v=competitionPresentation(changes,id),original=v.style==='original';style.value=v.style;theme.value=v.theme;inherit.checked=v.inherit;theme.disabled=original||v.inherit;inherit.disabled=reset.disabled=original;
  for(const [k,e]of Object.entries(inputs)){e.value=competitionPresentationColors(changes,id)[k];e.disabled=original;}
  if(id==='menu')exit.value=competitionExitLabel(changes);
  info.textContent=changes.championshipPots||changes.megaCup?'Aplicação nas competições configuradas no projeto: Copa do Mundo e Liga Mundial.':'Configure ao menos uma das competições para aplicar na ROM.';
  drawCompetitionPresentation(canvas.getContext('2d'),changes,id);
 }
 function update(patch){const v={...competitionPresentation(changes,id),...patch},next={...changes.competitionVisuals,[id]:v};validateCompetitionPresentation(next);changes.competitionVisuals=next;refresh();onChange();}
 exit.onchange=()=>{const value=exit.value.trim().toUpperCase();if(/^[A-Z]{1,5}$/.test(value))update({exitLabel:value});else refresh();};
 style.onchange=()=>update({style:style.value});theme.onchange=()=>update({theme:theme.value,colors:{}});inherit.onchange=()=>update({inherit:inherit.checked,colors:{}});reset.onclick=()=>update({colors:{}});for(const [k,e]of Object.entries(inputs))e.oninput=()=>update({colors:{...competitionPresentation(changes,id).colors,[k]:e.value}});refresh();
}
