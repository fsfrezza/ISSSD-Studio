import {DESIGN_SCREENS} from '../src/core/deluxe-screen-designs.mjs';
import {mountNativePreview} from './native-preview.mjs';
import {copyCupBracketStyle,cupBracketGeometry,CUP_BRACKET_GEOMETRIES,cupBracketVisual,cupBracketColors,cupBracketPalette,validateCupBracketVisual} from '../src/core/deluxe-cup-bracket-visual.mjs';
import {cupRgbHex} from '../src/core/deluxe-cup-group-visual.mjs';
import {splitRom} from '../src/core/deluxe-project.mjs';
import {matchHudArtwork} from '../src/core/deluxe-selection-runtime.mjs';
import {drawIndexedPreview} from '../src/core/deluxe-visual-preview.mjs';
import {championshipTeams} from '../src/core/deluxe-competitions.mjs';

// The two best teams of each simulated group follow the native crossover.
// No draw, result or qualifier from this editor is written into a save.
export function bracketSample(changes){
 const list=championshipTeams(changes),pots=changes.championshipPots??Array.from({length:4},(_,i)=>list.slice(8*i,8*i+8).map(t=>t.id));
 const groups=Array.from({length:8},(_,g)=>[pots[0]?.[g],pots[1]?.[g]].map(id=>list.find(t=>t.id===id)));
 const pairs=[0,4,1,5,2,6,3,7].map((g,i)=>[groups[g][0],groups[[4,0,5,1,6,2,7,3][i]][1]]);
 return pairs;
}
// Deterministic preview only: keep the native paired crossover, then pick
// illustrative winners in adjacent matches. Never write outcomes to the save.
export function bracketStageSample(changes,stage){
 if(!Number.isInteger(stage)||stage<0||stage>3)throw Error('Fase inválida.');
 let pairs=bracketSample(changes);
 for(let n=0;n<stage;n++){const winners=pairs.map((pair,i)=>pair[(i+n)%2]);pairs=Array.from({length:winners.length/2},(_,i)=>winners.slice(2*i,2*i+2));}
 return pairs;
}
export function renderCupBracketEditor(root,project,file,onChange){
 if(!root)return;root.replaceChildren();if(!project||!file)return;
 const changes=project.changes,doc=root.ownerDocument,base=splitRom(file).rom;
 const make=(tag,t)=>{const e=doc.createElement(tag);if(t!==undefined)e.textContent=t;return e;};
 const grid=make('div'),controls=make('div'),preview=make('div');grid.className='design-grid';grid.append(controls,preview);root.append(grid);
 const field=(host,t,e)=>{const l=make('label',t);l.append(e);host.append(l);return e;};
 const select=(host,label,opts)=>{const e=make('select');for(const [id,t]of Object.entries(opts)){const o=make('option',t);o.value=id;e.append(o);}return field(host,label,e);};
 const style=select(controls,'Composição',{original:'Original',textured:'Tema com textura',clean:'Tema limpo',contrast:'Alto contraste'});
 const geometry=select(controls,'Geometria dos cartões',CUP_BRACKET_GEOMETRIES);
 const theme=select(controls,'Tema',{estadio:'Estádio',transmissao:'Transmissão',arcade:'Arcade',classico:'Clássico',placar:'Placar',jornal:'Jornal'});
 const inherit=make('input');inherit.type='checkbox';field(controls,'Herdar cores do menu principal',inherit);
 const inputs={};for(const [k,label] of [['background','Fundo'],['panel','Painéis'],['border','Bordas e conexões']]){const e=make('input');e.type='color';inputs[k]=field(controls,label,e);}
 const source=select(controls,'Copiar cores de outra tela',Object.fromEntries(Object.entries(DESIGN_SCREENS).map(([k,v])=>[k,v.title])));
 const copy=make('button','Copiar estilo');copy.type='button';controls.append(copy);
 const reset=make('button','Restaurar cores do tema');reset.type='button';controls.append(reset);
 const info=make('p');info.className='hint';controls.append(info);
 const stage=select(preview,'Fase de exemplo',{0:'Oitavas de final',1:'Quartas de final',2:'Semifinal',3:'Final'});
 const region=select(preview,'Região do chaveamento (simulação)',{0:'Metade 1',1:'Metade 2'});
 const wrap=make('div');wrap.className='preview-wrap';const canvas=make('canvas');canvas.width=256;canvas.height=224;canvas.setAttribute('aria-label','Simulação de fundo e chaveamento');wrap.append(canvas);preview.append(wrap);
 const hint=make('p','Simulação esquemática em 256 × 224. A ROM mantém os gráficos, nomes, bandeiras, troféu, rolagem e conexões nativas; a escolha modifica o fundo, formato dos cartões e conexões. As posições dos confrontos continuam nativas. Resultados e classificados são ilustrativos.');hint.className='hint';preview.append(hint);
 const invalidateNative=mountNativePreview({host:preview,canvas,project,file,scene:'bracket',phase:()=>Number(stage.value)});
 function draw(){
  const v=cupBracketVisual(changes),pal=new Map(cupBracketPalette(changes)),ctx=canvas.getContext('2d'),color=(i,f)=>pal.has(i)?cupRgbHex(pal.get(i)):f;
  ctx.fillStyle=color(0x18,'#3150cd');ctx.fillRect(0,0,256,224);
  if(v.style==='original'||v.style==='textured'){ctx.fillStyle=color(0x1c,'#2444ad');for(let y=0;y<224;y+=24)for(let x=(y/24%2)*24-24;x<256;x+=48)ctx.fillRect(x,y,24,12);}
  const label=(s,x,y,size=10,col='#fff',max=256)=>{ctx.font='bold '+size+'px monospace';ctx.textBaseline='middle';ctx.textAlign='center';ctx.fillStyle=col;ctx.fillText(s,x,y,max);};
  const assets=new Map(),flag=(t,x,y)=>{if(!t)return;if(!assets.has(t.slot)){try{const f=matchHudArtwork(base,project,t.slot,'flag'),c=doc.createElement('canvas');drawIndexedPreview(c,f,f.colors);assets.set(t.slot,c);}catch{assets.set(t.slot,null);}}const a=assets.get(t.slot);if(a)ctx.drawImage(a,x,y,17,12);};
  const card=(x,y,t)=>{const shape=cupBracketGeometry(changes);ctx.fillStyle=color(0x72,'#e6ceee');ctx.strokeStyle=color(0x71,'#f6e6f6');if(shape==='underline'){ctx.fillStyle=color(0x71,'#f6e6f6');ctx.fillRect(x,y+15,78,2);}else if(shape==='rounded'){ctx.fillRect(x+3,y,72,17);ctx.fillRect(x,y+3,78,11);ctx.strokeRect(x+3.5,y+.5,71,16);}else{ctx.fillRect(x,y,78,17);ctx.strokeRect(x+.5,y+.5,77,16);}ctx.save();ctx.beginPath();ctx.rect(x,y,78,17);ctx.clip();const fill=color(0x72,'#e6ceee'),light=[1,3,5].map(i=>parseInt(fill.slice(i,i+2),16));flag(t,x+3,y+2);label((t?.name??'—').toUpperCase(),x+(t?48:39),y+9,9,(light[0]*.299+light[1]*.587+light[2]*.114)>145?'#17232b':'#fff',t?54:74);ctx.restore();};
  const phase=Number(stage.value),pairs=bracketStageSample(changes,phase);region.disabled=phase>=2;
  label(['OITAVAS','QUARTAS','SEMIFINAL','FINAL'][phase],128,15,12);
  if(phase===3){label('FINAL',128,49,15);card(14,98,pairs[0]?.[0]);card(164,98,pairs[0]?.[1]);label('×',128,106,16);return;}
  const count=phase===0?4:2,start=phase>=2?0:Number(region.value)*count;
  const rows=pairs.slice(start,start+count);
  rows.forEach((pair,i)=>{const y=34+i*44;card(7,y,pair[0]);card(7,y+20,pair[1]);ctx.strokeStyle=color(0x78,'#ffff7b');ctx.beginPath();ctx.moveTo(85,y+8);ctx.lineTo(99,y+8);ctx.lineTo(99,y+28);ctx.lineTo(85,y+28);ctx.moveTo(99,y+18);ctx.lineTo(112,y+18);ctx.stroke();card(112,y+10,null);});
  for(let i=0;i<Math.floor(rows.length/2);i++){const y=52+i*88;ctx.strokeStyle=color(0x78,'#ffff7b');ctx.beginPath();ctx.moveTo(190,y);ctx.lineTo(201,y);ctx.lineTo(201,y+44);ctx.lineTo(190,y+44);ctx.moveTo(201,y+22);ctx.lineTo(243,y+22);ctx.stroke();}
 }
 function refresh(){
  const v=cupBracketVisual(changes);style.value=v.style;geometry.value=cupBracketGeometry(changes);theme.value=v.theme;inherit.checked=v.inherit;for(const [k,e]of Object.entries(inputs)){e.value=cupBracketColors(changes)[k];e.disabled=v.style==='original';}
  theme.disabled=v.style==='original'||v.inherit;inherit.disabled=reset.disabled=v.style==='original';
  info.textContent=changes.championshipPots?'As eliminatórias continuam com os classificados e o avanço nativos.':'Configure os quatro potes da Copa do Mundo para aplicar esta opção.';
 }
 function update(patch){const v={...cupBracketVisual(changes),...patch};validateCupBracketVisual(v);changes.cupBracketVisual=v;refresh();draw();invalidateNative();onChange();}
 copy.onclick=()=>update(copyCupBracketStyle(changes,source.value));style.onchange=()=>update({style:style.value});geometry.onchange=()=>update({geometry:geometry.value});theme.onchange=()=>update({theme:theme.value,colors:{}});inherit.onchange=()=>update({inherit:inherit.checked,colors:{}});for(const [k,e]of Object.entries(inputs))e.oninput=()=>update({colors:{...cupBracketVisual(changes).colors,[k]:e.value}});reset.onclick=()=>update({colors:{}});region.onchange=stage.onchange=()=>{draw();invalidateNative();};refresh();draw();
}
