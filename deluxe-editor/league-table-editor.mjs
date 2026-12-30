import {leagueVisual,leagueColors,leaguePalette,leagueRoundLabel,validateLeagueVisual,leagueTableLabels,leagueHeadings,LEAGUE_HEADING_LIMITS} from '../src/core/deluxe-league-visual.mjs';
import {CUP_GROUP_COLOR_NAMES,cupRgbHex,competitionNamePalette,normalizeCompetitionHeading} from '../src/core/deluxe-cup-group-visual.mjs';
import {championshipTeams,megaCupFormatSummary} from '../src/core/deluxe-competitions.mjs';
import {compileExpandedMegaCupCalendar,megaCupScheduledMatch} from '../src/core/deluxe-megacup-calendar.mjs';
import {megaCupStandingsReference} from '../src/core/deluxe-megacup-standings.mjs';
import {splitRom} from '../src/core/deluxe-project.mjs';
import {matchHudArtwork} from '../src/core/deluxe-selection-runtime.mjs';
import {drawIndexedPreview} from '../src/core/deluxe-visual-preview.mjs';

const styles={original:'Original (ROM)',textured:'Painéis com textura',clean:'Painéis limpos',contrast:'Alto contraste'};
const themes={estadio:'Estádio',transmissao:'Transmissão',arcade:'Arcade',classico:'Clássico',placar:'Placar'};
const views={fixtures:'Jogos da rodada',results:'Resultados da rodada',standings:'Classificação'};
const originalColors={background:'#3150cd',panel:'#00286a',border:'#f6ee9c',text:'#eeffff',accent:'#b49d39',shadow:'#293039'};
export function leagueTableSample(changes,round=1,playerSlot){
 const cal=compileExpandedMegaCupCalendar(changes),n=cal.teams.length,total=(n-1)*cal.legs,teamList=championshipTeams(changes);
 const teams=new Map(teamList.map(t=>[t.slot*2,t])),player=teams.has(playerSlot*2)?playerSlot*2:cal.teams[0];
 if(!Number.isInteger(round)||round<1||round>total)throw Error('Rodada inválida.');
 const records=new Uint16Array(60),pairings=r=>{
  const first=cal.orders[r%(n-1)]*n,row=Array.from(cal.fixtures.slice(first,first+n));
  return Array.from({length:n/2},(_,i)=>{const pair=row.slice(2*i,2*i+2);return r>=n-1?pair.reverse():pair;});
 };
 // Preview only; scores and ranking are simulated, not saved to the project.
 const score=(a,b,r)=>{const ga=(a/2+r+1)%4,gb=(b/2+r*3)%3;return ga===gb?[ga+1,gb]:[ga,gb];};
 for(let r=0;r<round;r++)for(const [a,b]of pairings(r)){
  const [ga,gb]=score(a,b,r);
  if(ga>gb){records[a/2]+=256;records[b/2]++;}else if(gb>ga){records[b/2]+=256;records[a/2]++;}
 }
 const {sorted,ranks}=megaCupStandingsReference(cal.teams,records,player);
 return {total,player,teams,
  matches:pairings(round-1).map(([a,b])=>({a:teams.get(a),b:teams.get(b),score:score(a,b,round-1),selected:a===player||b===player})),
  standings:sorted.map((id,i)=>({team:teams.get(id),rank:ranks[i],wins:records[id/2]>>>8,losses:records[id/2]&255,selected:id===player})),
  next:round<total?megaCupScheduledMatch(cal,0,round,player).map(id=>teams.get(id)):null};
}
export function renderLeaguePreview(ctx,base,project,{view='standings',round=1,page=0,playerSlot}={}){
 const sample=leagueTableSample(project.changes,round,playerSlot),visual=leagueVisual(project.changes),themed=visual.style!=='original',p=themed?leagueColors(project.changes):originalColors;
 const pal=new Map(leaguePalette(project.changes)),color=(i,f)=>pal.has(i)?cupRgbHex(pal.get(i)):f;
 const bg=color(0x18,p.background),panel=color(0x48,p.panel),border=color(0x7b,p.border),textColor=color(1,p.text),shadow=color(3,p.shadow),accent=color(0x7c,p.accent);
 ctx.imageSmoothingEnabled=false;ctx.fillStyle=bg;ctx.fillRect(0,0,256,224);
 if(visual.style==='original'||visual.style==='textured'){ctx.fillStyle=color(0x1c,'#1839aa');for(let y=0;y<224;y+=32)for(let x=(y/32%2)*32-32;x<256;x+=64)ctx.fillRect(x,y,32,12);}
 const box=(x,y,w,h)=>{ctx.fillStyle=panel;ctx.fillRect(x,y,w,h);ctx.strokeStyle=border;ctx.strokeRect(x+.5,y+.5,w-1,h-1);};
 const text=(s,x,y,size=11,fill=textColor,align='center',width=undefined)=>{
  ctx.font='bold '+size+'px monospace';ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillStyle=shadow;ctx.fillText(s,x+1,y+1,...(width===undefined?[]:[width]));ctx.fillStyle=fill;ctx.fillText(s,x,y,...(width===undefined?[]:[width]));
 };
 const artwork=new Map(),flag=(team,x,y,w=24,h=16)=>{
  if(!team)return;if(!artwork.has(team.slot)){
   try{const f=matchHudArtwork(base,project,team.slot,'flag'),c=ctx.canvas.ownerDocument.createElement('canvas');drawIndexedPreview(c,f,f.colors);artwork.set(team.slot,c);}catch{artwork.set(team.slot,null);}
  }
  const a=artwork.get(team.slot);if(a)ctx.drawImage(a,x,y,w,h);
 };
 const teamName=(t,x,y,w,align='left')=>text(t.name.toUpperCase(),x,y,12,cupRgbHex(new Map(competitionNamePalette({cupGroupVisual:project.changes.leagueVisual})).get(0xda)),align,w);
 const headings=leagueHeadings(project.changes);
 if(view==='standings'){
  text(headings.title,192,15,12);
  box(14,16,116,36);text(headings.standings,72,25,10,textColor,'center',110);
  text(leagueRoundLabel(round,sample.total,project.changes),72,42,11,textColor,'center',112);
  box(158,30,36,19);box(206,30,36,19);text(leagueTableLabels(project.changes).wins,176,40);text(leagueTableLabels(project.changes).losses,224,40);
  sample.standings.slice(page*6,page*6+6).forEach((s,i)=>{
   const y=55+i*24;box(14,y,116,19);box(158,y,36,19);box(206,y,36,19);
   text(String(s.rank),25,y+10,11,s.selected?'#ffff00':textColor);flag(s.team,32,y+2);teamName(s.team,56,y+10,70);
   text(String(s.wins),176,y+10,12);text(String(s.losses),224,y+10,12);
  });
  if(sample.next){text('PROX. JOGO',82,208,11);flag(sample.next[0],126,200);text('VS',158,208);flag(sample.next[1],166,200);}
 }else{
  text(headings.title,themed?128:190,16,12);
  text(leagueRoundLabel(round,sample.total,project.changes),128,40,11,textColor,'center',220);
  text(headings[view],128,56,11,textColor,'center',230);
  sample.matches.slice(page*3,page*3+3).forEach((m,i)=>{
   const y=64+i*48;ctx.fillStyle=panel;ctx.fillRect(23,y,210,17);flag(m.a,24,y);flag(m.b,209,y);
   teamName(m.a,49,y+8,70);text('VS',128,y+8);teamName(m.b,207,y+8,70,'right');
   if(view==='results')text(m.score.join(' - '),128,y+25,14,m.selected?accent:textColor);
  });
 }
 if(page>0)text('◀',10,209,12,'#ffff80');if(page+1<Math.ceil(view==='standings'?sample.standings.length/6:sample.matches.length/3))text('▶',246,209,12,'#ffff80');
}
export function renderLeagueTableEditor(root,project,file,onChange){
 if(!root)return;root.replaceChildren();if(!project||!file)return;
 const doc=root.ownerDocument,c=project.changes,base=splitRom(file).rom;
 const el=(tag,t)=>{const e=doc.createElement(tag);if(t!==undefined)e.textContent=t;return e;};
 const grid=el('div'),controls=el('div'),preview=el('div');grid.className='design-grid';grid.append(controls,preview);root.append(grid);
 const field=(host,t,e)=>{const l=el('label',t);l.append(e);host.append(l);return e;};
 const select=(host,t,items)=>{const e=el('select');for(const [id,name]of Object.entries(items)){const o=el('option',name);o.value=id;e.append(o);}return field(host,t,e);};
 const style=select(controls,'Composição',styles),theme=select(controls,'Tema',themes);
 const inherit=el('input');inherit.type='checkbox';field(controls,'Herdar cores do menu principal',inherit);
 const colors=el('div');colors.className='design-colors';controls.append(colors);
 const inputs={};for(const [k,t]of Object.entries(CUP_GROUP_COLOR_NAMES)){if(k==='accent')continue;const input=el('input');input.type='color';inputs[k]=field(colors,t,input);}
 const labels={};for(const [k,caption] of Object.entries({wins:'Vitórias',losses:'Derrotas'})){const e=el('input');e.type='text';e.maxLength=4;labels[k]=field(controls,'Coluna · '+caption,e);}
 const headingInputs={};for(const [k,caption]of Object.entries({title:'Título da competição',standings:'Classificação',fixtures:'Jogos da rodada',results:'Resultados',round:'Rodada'})){const e=el('input');e.type='text';e.maxLength=LEAGUE_HEADING_LIMITS[k];headingInputs[k]=field(controls,caption,e);}
 const restore=el('button','Restaurar cores do tema');restore.type='button';controls.append(restore);
 const info=el('p');info.className='hint';controls.append(info);
 const view=select(preview,'Visualização',views);view.value='standings';
 const {rounds,teams}=megaCupFormatSummary(c);
 const round=select(preview,'Rodada de exemplo',Object.fromEntries(Array.from({length:rounds},(_,i)=>[i+1,(i+1)+' / '+rounds])));
 const page=select(preview,'Página de exemplo',Object.fromEntries(Array.from({length:Math.ceil(teams/6)},(_,i)=>[i,(i+1)+' / '+Math.ceil(teams/6)])));
 const player=select(preview,'Equipe controlada (exemplo)',Object.fromEntries(championshipTeams(c).map(t=>[t.slot,t.name])));
 const canvas=el('canvas');canvas.width=256;canvas.height=224;canvas.setAttribute('aria-label','Prévia da Liga Mundial');preview.append(canvas);
 const caption=el('p','Prévia 256 × 224 com bandeiras do projeto, resultados simulados e cores RGB555. Os nomes e efeitos nativos não são reproduzidos pixel a pixel.');caption.className='hint';preview.append(caption);
 function refresh(){
  const v=leagueVisual(c),p=leagueColors(c),native=v.style==='original';style.value=v.style;theme.value=v.theme;inherit.checked=v.inherit;
  theme.disabled=native||v.inherit;inherit.disabled=native;restore.disabled=false;
  Object.entries(inputs).forEach(([k,e])=>{e.value=p[k];e.disabled=native&&k!=='teamName';});
  for(const[k,e]of Object.entries(labels))e.value=leagueTableLabels(c)[k];
  for(const[k,e]of Object.entries(headingInputs))e.value=leagueHeadings(c)[k];
  info.textContent=!c.megaCup?'Defina o formato na aba Liga Mundial para aplicar a composição na ROM.':native?'Preserva as três tabelas nativas.':'Aplica o mesmo tema às três telas, com rótulos em português, mantendo a fonte e as bandeiras nativas.';
 }
 function draw(){try{renderLeaguePreview(canvas.getContext('2d'),base,project,{view:view.value,round:Number(round.value||1),page:Number(page.value||0),playerSlot:Number(player.value)});}catch(e){caption.textContent='Prévia indisponível: '+e.message;}}
 function update(patch){const v={...leagueVisual(c),...patch};validateLeagueVisual(v);c.leagueVisual=v;refresh();draw();onChange();}
 style.onchange=()=>update({style:style.value});const nameColor=()=>{const v=leagueVisual(c).colors.teamName;return v?{teamName:v}:{};};theme.onchange=()=>update({theme:theme.value,colors:nameColor()});inherit.onchange=()=>update({inherit:inherit.checked,colors:nameColor()});restore.onclick=()=>update({colors:{}});
 for(const[k,e]of Object.entries(inputs))e.oninput=()=>update({colors:{...leagueVisual(c).colors,[k]:e.value}});
 for(const[k,e]of Object.entries(labels))e.onchange=()=>{const val=e.value.toUpperCase().trim();if(/^[A-Z]{1,4}$/.test(val))update({labels:{...leagueTableLabels(c),[k]:val}});else refresh();};
 for(const[k,e]of Object.entries(headingInputs))e.onchange=()=>{const value=normalizeCompetitionHeading(e.value);if(/^[A-Z0-9 ]+$/.test(value)&&value.length<=LEAGUE_HEADING_LIMITS[k])update({headings:{...leagueHeadings(c),[k]:value}});else refresh();};
 function updatePages(){const count=Math.ceil(teams/6),previous=Number(page.value);page.replaceChildren();for(let i=0;i<count;i++){const o=el('option',(i+1)+' / '+count);o.value=i;page.append(o);}page.value=String(Math.min(previous,count-1));draw();}
 view.onchange=updatePages;round.onchange=page.onchange=player.onchange=draw;refresh();draw();
}
