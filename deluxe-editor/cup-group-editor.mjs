import {mountNativePreview} from './native-preview.mjs';
import {cupGroupVisual,cupGroupColors,cupGroupPalette,cupRgbHex,CUP_GROUP_STYLES,CUP_GROUP_COLOR_NAMES,validateCupGroupVisual,cupTableLabels,competitionNamePalette,cupHeadings,CUP_HEADING_LIMITS,normalizeCompetitionHeading} from '../src/core/deluxe-cup-group-visual.mjs';
import {championshipTeams} from '../src/core/deluxe-competitions.mjs';
import {splitRom} from '../src/core/deluxe-project.mjs';
import {nativeMenuGlyphReader} from '../src/core/native-menu-glyphs.mjs';
import {matchHudArtwork} from '../src/core/deluxe-selection-runtime.mjs';
import {drawIndexedPreview} from '../src/core/deluxe-visual-preview.mjs';

const themes={estadio:'Estádio',transmissao:'Transmissão',arcade:'Arcade',classico:'Clássico',placar:'Placar'};
const schedule=[[[0,1],[2,3]],[[0,2],[1,3]],[[0,3],[1,2]]];
// Synthetic data for the preview only. The actual schedule and tie-breaks
// remain in the game. Each sample group contains one team from every pot.
export function cupGroupSample(changes,group,completed){
 const list=championshipTeams(changes),pots=changes.championshipPots??Array.from({length:4},(_,i)=>list.slice(i*8,i*8+8).map(t=>t.id));
 const teams=pots.map(p=>list.find(t=>t.id===p[group])).filter(Boolean);
 const records=teams.map((t,i)=>({...t,index:i,w:0,l:0,d:0,p:0})),matrix=Array.from({length:4},()=>Array(4).fill(''));
 for(let r=0;r<completed;r++)for(const [a,b]of schedule[r]){
  if(!records[a]||!records[b])continue;
  const outcome=(r+a===2&&a!==0)?0:a===0?1:(r+b)%2?1:-1;
  if(outcome===0){records[a].d++;records[b].d++;records[a].p++;records[b].p++;matrix[a][b]=matrix[b][a]='−';}
  else{const w=outcome===1?a:b,l=outcome===1?b:a;records[w].w++;records[w].p+=3;records[l].l++;matrix[w][l]='○';matrix[l][w]='×';}
 }
 return {teams,records:[...records].sort((a,b)=>b.p-a.p||a.index-b.index),matrix,next:completed<3?schedule[completed][0]:null};
}
const originalColors={background:'#3150cd',panel:'#00286a',border:'#f6ee9c',text:'#eeffff',accent:'#b49d39',shadow:'#293039'};
export function renderCupGroupPreview(ctx,base,project,{group=0,completed=0,view='matrix',original=false}={}){
 const changes=project.changes,v=original?{style:'original'}:cupGroupVisual(changes),themed=v.style!=='original',colors=themed?cupGroupColors(changes):originalColors;
 const pal=new Map(themed?cupGroupPalette(changes):[]),color=(idx,fallback)=>pal.has(idx)?cupRgbHex(pal.get(idx)):fallback;
 const sample=cupGroupSample(changes,group,completed),readGlyph=nativeMenuGlyphReader(base);
 ctx.imageSmoothingEnabled=false;ctx.fillStyle=color(0x18,colors.background);ctx.fillRect(0,0,256,224);
 if(v.style==='textured'||v.style==='original'){
  // A neutral pattern conveys the textured palette without embedding game
  // artwork in the editor. The actual ROM wallpaper is retained.
  ctx.fillStyle=color(0x1c,'#1030a4');for(let y=0;y<224;y+=24)for(let x=(y/24%2)*24-24;x<256;x+=48)ctx.fillRect(x,y,24,12);
 }
 const panel=(x,y,w,h,fill=color(0x48,colors.panel))=>{ctx.fillStyle=fill;ctx.fillRect(x,y,w,h);ctx.strokeStyle=color(0x7b,colors.border);ctx.lineWidth=1;ctx.strokeRect(x+.5,y+.5,w-1,h-1);};
 const text=(s,x,y,size=11,col=color(1,colors.text),align='center')=>{ctx.fillStyle=col;ctx.font='bold '+size+'px monospace';ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillText(s,x,y);};
 const native=(s,x,y)=>{
  for(const [i,c]of Array.from(s).entries()){
   const glyph=readGlyph(c);if(!glyph)continue;
   for(let j=0;j<glyph.length;j++)if(glyph[j]){ctx.fillStyle=color(glyph[j],glyph[j]===3?colors.shadow:colors.text);ctx.fillRect(x+i*8+j%8,y+(j>>3),1,1);}
  }
 };
 const images=new Map(),flag=(team,x,y,w=24,h=16)=>{
  if(!team)return;
  if(!images.has(team.slot)){
   try{const f=matchHudArtwork(base,project,team.slot,'flag'),canvas=ctx.canvas.ownerDocument.createElement('canvas');drawIndexedPreview(canvas,f,f.colors);images.set(team.slot,canvas);}catch{images.set(team.slot,null);}
  }
  const a=images.get(team.slot);if(a)ctx.drawImage(a,x,y,w,h);else text('—',x+w/2,y+h/2,9);
 };
 const headings=cupHeadings(changes);
 if(themed)native(headings.title,Math.floor((256-headings.title.length*8)/2),8);else text(headings.title,8,16,13,'#ffffff','left');
 panel(14,46,108,38);
 const phase=themed?headings.phase:headings.title;native(phase,14+Math.floor((108-phase.length*8)/2),48);
 native('GRUPO '+String.fromCharCode(65+group),40,64);
 const rows=view==='standings'?sample.records:sample.teams;
 rows.forEach((team,i)=>{
  const y=86+i*24;panel(14,y,108,20);flag(team,22,y+2,24,16);
  const name=team.name.toUpperCase();ctx.save();ctx.beginPath();ctx.rect(46,y,74,20);ctx.clip();text(name,47,y+10,11,cupRgbHex(new Map(competitionNamePalette(changes)).get(0xda)),'left');ctx.restore();
  if(team.index===0||team.id===sample.teams[0]?.id)text('1P',130,y+10,10,'#ffff00');
 });
 if(view==='matrix'){
  sample.teams.forEach((t,i)=>{const x=126+i*32;panel(x,62,28,20);flag(t,x+2,64);});
  for(let y=0;y<4;y++)for(let x=0;x<4;x++){const left=126+x*32,top=86+y*24;panel(left,top,28,20,x===y?color(0x7c,colors.accent):color(0x48,colors.panel));text(sample.matrix[y][x],left+14,top+10,14);}
 }else{
  Object.values(cupTableLabels(changes)).forEach((t,i)=>{panel(150+i*24,62,20,20);text(t,160+i*24,72,12);});
  sample.records.forEach((r,i)=>[r.p,r.w,r.d,r.l].forEach((n,j)=>{panel(150+j*24,86+i*24,20,20);text(String(n),160+j*24,96+i*24,12);}));
 }
 if(sample.next){text('PRÓX. JOGO',82,192,11);flag(sample.teams[sample.next[0]],128,184);text('VS',161,192,10);flag(sample.teams[sample.next[1]],170,184);}
}
export function renderCupGroupEditor(root,project,file,onChange){
 if(!root)return;root.replaceChildren();if(!project||!file)return;
 const doc=root.ownerDocument,changes=project.changes,base=splitRom(file).rom;
 const make=(tag,t)=>{const e=doc.createElement(tag);if(t!==undefined)e.textContent=t;return e;};
 const grid=make('div'),controls=make('div'),preview=make('div');grid.className='design-grid';grid.append(controls,preview);root.append(grid);
 const field=(host,t,e)=>{const l=make('label',t);l.append(e);host.append(l);return e;};
 const select=(host,label,opts)=>{const e=make('select');for(const [id,t]of Object.entries(opts)){const o=make('option',t);o.value=id;e.append(o);}return field(host,label,e);};
 const style=select(controls,'Composição',CUP_GROUP_STYLES),theme=select(controls,'Tema',themes);
 const inherit=make('input');inherit.type='checkbox';field(controls,'Herdar cores do menu principal',inherit);
 const colorGrid=make('div');colorGrid.className='design-colors';controls.append(colorGrid);
 const inputs={};for(const [k,t]of Object.entries(CUP_GROUP_COLOR_NAMES)){const e=make('input');e.type='color';inputs[k]=field(colorGrid,t,e);}
 const labels={};for(const [k,caption] of Object.entries({points:'Pontos',wins:'Vitórias',draws:'Empates',losses:'Derrotas'})){const e=make('input');e.type='text';e.maxLength=1;labels[k]=field(controls,'Coluna · '+caption,e);}
 const headingInputs={};for(const [k,caption]of Object.entries({title:'Título da competição',phase:'Título da fase'})){const e=make('input');e.type='text';e.maxLength=CUP_HEADING_LIMITS[k];headingInputs[k]=field(controls,caption,e);}
 const restore=make('button','Restaurar cores do tema');restore.type='button';controls.append(restore);
 const info=make('p');info.className='hint';controls.append(info);
 const group=select(preview,'Grupo de exemplo',Object.fromEntries(Array.from({length:8},(_,i)=>[i,'Grupo '+String.fromCharCode(65+i)])));
 const stage=select(preview,'Resultados simulados',{'0':'Antes da primeira rodada','1':'Depois da primeira rodada','2':'Depois da segunda rodada','3':'Fim da fase de grupos'});
 const view=select(preview,'Visualização',{matrix:'Confrontos',standings:'Classificação'});
 view.value='standings';
 const wrap=make('div');wrap.className='preview-wrap';const canvas=make('canvas');canvas.width=256;canvas.height=224;canvas.setAttribute('aria-label','Prévia de composição da tabela da Copa do Mundo');wrap.append(canvas);preview.append(wrap);
 const caption=make('p','Prévia de composição em 256 × 224, com paleta quantizada do SNES e equipes do projeto. A simulação não altera o sorteio nem reproduz todos os sprites e texturas nativos.');caption.className='hint';preview.append(caption);
 const invalidateNative=mountNativePreview({host:preview,canvas,project,file,scene:'group'});
 function refresh(){
  const v=cupGroupVisual(changes),p=cupGroupColors(changes);style.value=v.style;theme.value=v.theme;inherit.checked=v.inherit;
  const native=v.style==='original';theme.disabled=native||v.inherit;inherit.disabled=native;restore.disabled=false;
  for(const[k,e]of Object.entries(inputs)){e.value=p[k];e.disabled=native&&k!=='teamName';}
  for(const[k,e]of Object.entries(labels))e.value=cupTableLabels(changes)[k];
  for(const[k,e]of Object.entries(headingInputs)){e.value=cupHeadings(changes)[k];e.disabled=native&&k==='phase';}
  info.textContent=changes.championshipPots?(native?'Preserva a disposição nativa, com grupo e confrontos corrigidos.':'Aplica a faixa de título e as cores nas duas visualizações da Copa. Preserva a fonte e as bandeiras nativas.'):'Configure os quatro potes na aba Copa do Mundo para aplicar a composição na ROM.';
 }
 function draw(){try{renderCupGroupPreview(canvas.getContext('2d'),base,project,{group:Number(group.value),completed:Number(stage.value),view:view.value});}catch(e){caption.textContent='Prévia indisponível: '+e.message;}}
 function update(patch){const v={...cupGroupVisual(changes),...patch};validateCupGroupVisual(v);changes.cupGroupVisual=v;refresh();draw();invalidateNative();onChange();}
 style.onchange=()=>update({style:style.value});const nameColor=()=>{const v=cupGroupVisual(changes).colors.teamName;return v?{teamName:v}:{};};theme.onchange=()=>update({theme:theme.value,colors:nameColor()});inherit.onchange=()=>update({inherit:inherit.checked,colors:nameColor()});restore.onclick=()=>update({colors:{}});
 for(const[k,e]of Object.entries(inputs))e.oninput=()=>update({colors:{...cupGroupVisual(changes).colors,[k]:e.value}});
 for(const[k,e]of Object.entries(labels))e.onchange=()=>{const val=e.value.toUpperCase().trim();if(/^[A-Z]$/.test(val))update({labels:{...cupTableLabels(changes),[k]:val}});else refresh();};
 for(const[k,e]of Object.entries(headingInputs))e.onchange=()=>{const value=normalizeCompetitionHeading(e.value);if(/^[A-Z0-9 ]+$/.test(value)&&value.length<=CUP_HEADING_LIMITS[k])update({headings:{...cupHeadings(changes),[k]:value}});else refresh();};
 group.onchange=stage.onchange=view.onchange=()=>{draw();invalidateNative();};refresh();draw();
}
