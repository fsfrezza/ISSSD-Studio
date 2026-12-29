import {cupBracketVisual,cupBracketColors,cupBracketPalette,validateCupBracketVisual} from '../src/core/deluxe-cup-bracket-visual.mjs';
import {cupRgbHex} from '../src/core/deluxe-cup-group-visual.mjs';
import {championshipTeams} from '../src/core/deluxe-competitions.mjs';

// The two best teams of each simulated group follow the native crossover.
// No draw, result or qualifier from this editor is written into a save.
export function bracketSample(changes){
 const list=championshipTeams(changes),pots=changes.championshipPots??Array.from({length:4},(_,i)=>list.slice(8*i,8*i+8).map(t=>t.id));
 const groups=Array.from({length:8},(_,g)=>[pots[0]?.[g],pots[1]?.[g]].map(id=>list.find(t=>t.id===id)));
 const pairs=[0,4,1,5,2,6,3,7].map((g,i)=>[groups[g][0],groups[[4,0,5,1,6,2,7,3][i]][1]]);
 return pairs;
}
export function renderCupBracketEditor(root,project,file,onChange){
 if(!root)return;root.replaceChildren();if(!project||!file)return;
 const changes=project.changes,doc=root.ownerDocument;
 const make=(tag,t)=>{const e=doc.createElement(tag);if(t!==undefined)e.textContent=t;return e;};
 const grid=make('div'),controls=make('div'),preview=make('div');grid.className='design-grid';grid.append(controls,preview);root.append(grid);
 const field=(host,t,e)=>{const l=make('label',t);l.append(e);host.append(l);return e;};
 const select=(host,label,opts)=>{const e=make('select');for(const [id,t]of Object.entries(opts)){const o=make('option',t);o.value=id;e.append(o);}return field(host,label,e);};
 const style=select(controls,'Composição',{original:'Original',textured:'Tema com textura',clean:'Tema limpo'});
 const theme=select(controls,'Tema',{estadio:'Estádio',transmissao:'Transmissão',arcade:'Arcade',classico:'Clássico',placar:'Placar'});
 const inherit=make('input');inherit.type='checkbox';field(controls,'Herdar cores do menu principal',inherit);
 const inputs={};for(const [k,label] of [['background','Fundo'],['panel','Painéis'],['border','Bordas e conexões']]){const e=make('input');e.type='color';inputs[k]=field(controls,label,e);}
 const reset=make('button','Restaurar cores do tema');reset.type='button';controls.append(reset);
 const info=make('p');info.className='hint';controls.append(info);
 const region=select(preview,'Região do chaveamento (simulação)',{0:'Metade 1',1:'Metade 2',2:'Final'});
 const wrap=make('div');wrap.className='preview-wrap';const canvas=make('canvas');canvas.width=256;canvas.height=224;canvas.setAttribute('aria-label','Simulação de fundo e chaveamento');wrap.append(canvas);preview.append(wrap);
 const hint=make('p','Simulação esquemática em 256 × 224. A ROM mantém os gráficos, nomes, bandeiras, troféu, rolagem e conexões nativas; a escolha modifica o fundo, painéis e conexões. Resultados e classificados são ilustrativos.');hint.className='hint';preview.append(hint);
 function draw(){
  const v=cupBracketVisual(changes),pal=new Map(cupBracketPalette(changes)),ctx=canvas.getContext('2d'),color=(i,f)=>pal.has(i)?cupRgbHex(pal.get(i)):f;
  ctx.fillStyle=color(0x18,'#3150cd');ctx.fillRect(0,0,256,224);
  if(v.style!=='clean'){ctx.fillStyle=color(0x1c,'#2444ad');for(let y=0;y<224;y+=24)for(let x=(y/24%2)*24-24;x<256;x+=48)ctx.fillRect(x,y,24,12);}
  const label=(s,x,y,size=10,col='#fff',max=256)=>{ctx.font='bold '+size+'px monospace';ctx.textBaseline='middle';ctx.textAlign='center';ctx.fillStyle=col;ctx.fillText(s,x,y,max);};
  const card=(x,y,t)=>{ctx.fillStyle=color(0x72,'#e6ceee');ctx.fillRect(x,y,78,17);ctx.strokeStyle=color(0x71,'#f6e6f6');ctx.strokeRect(x+.5,y+.5,77,16);ctx.save();ctx.beginPath();ctx.rect(x,y,78,17);ctx.clip();const fill=color(0x72,'#e6ceee'),light=[1,3,5].map(i=>parseInt(fill.slice(i,i+2),16));label((t?.name??'—').toUpperCase(),x+39,y+9,9,(light[0]*.299+light[1]*.587+light[2]*.114)>145?'#17232b':'#fff',74);ctx.restore();};
  label('COPA DO MUNDO',128,15,12);
  if(region.value==='2'){label('FINAL',128,49,15);card(14,98,null);card(164,98,null);label('×',128,106,16);return;}
  const rows=bracketSample(changes).slice(Number(region.value)*4,Number(region.value)*4+4);
  rows.forEach((pair,i)=>{const y=34+i*44;card(7,y,pair[0]);card(7,y+20,pair[1]);ctx.strokeStyle=color(0x78,'#ffff7b');ctx.beginPath();ctx.moveTo(85,y+8);ctx.lineTo(99,y+8);ctx.lineTo(99,y+28);ctx.lineTo(85,y+28);ctx.moveTo(99,y+18);ctx.lineTo(112,y+18);ctx.stroke();card(112,y+10,null);});
  for(let i=0;i<2;i++){const y=52+i*88;ctx.strokeStyle=color(0x78,'#ffff7b');ctx.beginPath();ctx.moveTo(190,y);ctx.lineTo(201,y);ctx.lineTo(201,y+44);ctx.lineTo(190,y+44);ctx.moveTo(201,y+22);ctx.lineTo(243,y+22);ctx.stroke();}
 }
 function refresh(){
  const v=cupBracketVisual(changes);style.value=v.style;theme.value=v.theme;inherit.checked=v.inherit;for(const [k,e]of Object.entries(inputs)){e.value=cupBracketColors(changes)[k];e.disabled=v.style==='original';}
  theme.disabled=v.style==='original'||v.inherit;inherit.disabled=reset.disabled=v.style==='original';
  info.textContent=changes.championshipPots?'As eliminatórias continuam com os classificados e o avanço nativos.':'Configure os quatro potes da Copa do Mundo para aplicar esta opção.';
 }
 function update(patch){const v={...cupBracketVisual(changes),...patch};validateCupBracketVisual(v);changes.cupBracketVisual=v;refresh();draw();onChange();}
 style.onchange=()=>update({style:style.value});theme.onchange=()=>update({theme:theme.value,colors:{}});inherit.onchange=()=>update({inherit:inherit.checked,colors:{}});for(const [k,e]of Object.entries(inputs))e.oninput=()=>update({colors:{...cupBracketVisual(changes).colors,[k]:e.value}});reset.onclick=()=>update({colors:{}});region.onchange=draw;refresh();draw();
}
