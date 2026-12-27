import {matchPreviewTeams} from './deluxe-match-screen-designs.mjs';
import {MATCH_STATISTICS_FIELDS} from './match-statistics-fields.mjs';
import {screenAdjustmentState} from './deluxe-screen-adjustments.mjs';
import {deluxeTeamAbbreviation,explicitTeamAbbreviation} from './deluxe-team-abbreviation.mjs';
export const STAT_DEMO_VALUES=[[8,5],[3,4],[2,1],[0,0],[1,2],[0,0],[2,3]];
const score=n=>String(Math.min(99,Math.max(0,Math.round(Number(n)||0))));
const time=n=>String(Math.min(59,Math.max(0,Math.round(Number(n)||0)))).padStart(2,'0');
export function matchHudModel(id,project,selected=0,sim={}){
 const changes=project?.changes??{},team=matchPreviewTeams(project,sim),[home,away]=team.names;
 const original=changes.screenDesigns?.[id]?.layout==='original';
 const labels=Object.fromEntries(MATCH_STATISTICS_FIELDS.map(([k,en])=>[k,original?en:changes.matchStatistics?.[k]??en]));
 const tags=team.ids.map((slot,i)=>deluxeTeamAbbreviation({name:team.names[i],abbreviation:explicitTeamAbbreviation(changes,slot)}));
 const adjustment=k=>screenAdjustmentState(changes,k).draft;
 const nativeTags=team.names.map(name=>deluxeTeamAbbreviation({name}));
 const m={id,home,away,teamIds:team.ids,tags,nativeTags,selected,items:[],layers:[],sim,largeFlags:!original&&adjustment('introFlags'),shortNames:!original&&adjustment(id==='scoreboard'?'teamAbbreviations':'statisticsLayout'),extraTime:!original&&adjustment('extraTimeLabels'),labels};
 const add=(id,text,x,y,size=11,extra={})=>m.layers.push({id,text:String(text),x,y,size,align:'center',...extra});
 if(id==='match-intro'){
  m.items=['Apresentação'];add('team1',home,64,124,15);add('versus','×',128,78,20);add('team2',away,192,124,15);
 }else if(id==='scoreboard'){
  m.items=['1º tempo','2º tempo','1ª prorrogação','2ª prorrogação'];
  const half=['1T','2T','1P','2P'][selected]??'1T';
  const clock=String(Math.min(120,Math.max(0,Number(sim.minute??12)))).padStart(2,'0')+':'+time(sim.second??34);
  add('team1',tags[0],42,18,10);add('score1',score(sim.homeScore??2),84,18,13);add('clock',clock,128,18,11);add('period',half,128,31,9);add('score2',score(sim.awayScore??1),172,18,13);add('team2',tags[1],214,18,10);
 }else{
  m.items=['Intervalo','Fim da partida','Fim da prorrogação','Histórico de gols'];
  add('title',['INTERVALO','FIM DA PARTIDA','FIM DA PRORROGAÇÃO','HISTÓRICO DE GOLS'][selected]??'ESTATÍSTICAS',128,20,14);
  add('team1',home,54,46,11);add('team2',away,202,46,11);
  add('score1',score(sim.homeScore??2),96,65,15);add('versus','×',128,65,11);add('score2',score(sim.awayScore??1),160,65,15);
  if(selected===3){
   const first=labels.firstHalf,second=labels.secondHalf,third=m.extraTime?'1P':first+' (P)';
   [[''+first+' · 12:34',home],[''+second+' · 32:18',away],[third+' · 04:20',home+' · '+labels.ownGoal]].forEach(([t,n],i)=>{add('row'+i,t,51,98+i*30,10);add('value'+i,n,161,98+i*30,11);});
  }else{
   MATCH_STATISTICS_FIELDS.slice(0,7).forEach(([k],i)=>{const y=88+i*17;add('item'+i,labels[k],128,y,10);add('left'+i,score(sim['homeStat'+i]??STAT_DEMO_VALUES[i][0]),34,y,11);add('right'+i,score(sim['awayStat'+i]??STAT_DEMO_VALUES[i][1]),222,y,11);});
  }
 }
 return m;
}
export function drawScoreboardField(ctx){
 // Neutral schematic match context, not a screenshot of another game.
 ctx.fillStyle='#306f40';ctx.fillRect(0,0,256,224);
 for(let i=0;i<8;i++){ctx.fillStyle=i%2?'#337944':'#306f40';ctx.fillRect(i*32,0,32,224);}
 ctx.strokeStyle='#a9c89a';ctx.strokeRect(11.5,48.5,233,155);ctx.strokeRect(79.5,48.5,97,38);ctx.strokeRect(79.5,165.5,97,38);ctx.fillStyle='#a9c89a';ctx.fillRect(12,125,232,1);ctx.beginPath();ctx.arc(128,125,24,0,Math.PI*2);ctx.stroke();
}
export function drawHudIdentity(ctx,m,index,x,y,w,h,phase=0){
 const image=m.teamImages?.[index];if(!image)return;
 ctx.imageSmoothingEnabled=false;const scale=Math.min(w/image.width,h/image.height),iw=Math.round(image.width*scale),ih=Math.round(image.height*scale);
 ctx.drawImage(image,Math.round(x-iw/2),Math.round(y-ih/2),iw,ih);
}
export function drawMatchHud(ctx,id,m,d,box,label){
 const p=d.palette,l=d.layout,by=k=>m.layers.find(q=>q.id===k);
 const put=(k,x,y,w,h,size,t)=>{const q=by(k);if(q)label({...q,x,y,...(size?{size}:{}),...(t===undefined?{}:{text:t})},w,h);};
 const card=(x,y,w,h,fill=p.panel)=>box(x,y,w,h,fill,p.border);
 const flag=(i,x,y,w,h)=>drawHudIdentity(ctx,m,i,x,y,w,h);
 if(id==='match-intro'){
  const large=l==='optimized'?m.largeFlags:l!=='original';
  if(l==='vertical'){card(37,12,182,89);flag(0,128,44,72,48);put('team1',128,82,170,24,15);put('versus',128,112,42,18,16);card(37,123,182,89);flag(1,128,155,72,48);put('team2',128,193,170,24,15);}
  else if(l==='faixa'){card(8,64,240,96);flag(0,54,103,82,54);flag(1,202,103,82,54);put('team1',64,143,112,24,13);put('versus',128,103,30,26,18);put('team2',192,143,112,24,13);}
  else{const y=large?67:82,w=large?80:56,h=large?54:38;if(l==='confronto'){card(8,38,110,132);card(138,38,110,132);}flag(0,64,y,w,h);flag(1,192,y,w,h);put('team1',64,large?118:116,108,30,14);put('versus',128,y,26,28,18);put('team2',192,large?118:116,108,30,14);}
  return;
 }
 if(id==='scoreboard'){
  drawScoreboardField(ctx);
  const tags=(l==='original'||l==='optimized'&&!m.shortNames)?m.nativeTags:m.tags;
  if(l==='separado'){card(8,8,96,25);card(152,8,96,25);card(107,8,42,37,p.header);flag(0,19,20,16,10);flag(1,237,20,16,10);put('team1',48,20,38,21,10,tags[0]);put('score1',86,20,25,21,15);put('score2',170,20,25,21,15);put('team2',207,20,38,21,10,tags[1]);put('clock',128,18,40,18,10);put('period',128,35,40,15,9);return;}
  const small=['compacto','canto-esquerdo','canto-direito','original','optimized'].includes(l),w=small?184:240,x=l==='canto-esquerdo'?8:l==='canto-direito'?248-w:(256-w)/2,y=l==='inferior'?183:8,h=small?31:36;
  card(x,y,w,h,p.header);const center=x+w/2,off=small?67:82,scoreOff=small?36:43;
  if(!small){flag(0,x+12,y+13,18,12);flag(1,x+w-12,y+13,18,12);}
  put('team1',center-off,y+13,small?36:55,22,11,tags[0]);put('score1',center-scoreOff,y+13,25,23,14);put('clock',center,y+12,small?42:62,20,11);put('period',center,y+h-8,46,13,9);put('score2',center+scoreOff,y+13,25,23,14);put('team2',center+off,y+13,small?36:55,22,11,tags[1]);return;
 }
 // End-of-half / end-of-match statistics. No in-game overlay or fake possession statistic.
 card(8,7,240,27,p.header);put('title',128,20,230,24,14);
 card(8,39,240,36);flag(0,21,51,20,13);flag(1,235,51,20,13);
 const short=m.shortNames||l==='compacto';put('team1',71,51,80,20,11,short?m.tags[0]:m.home);put('team2',185,51,80,20,11,short?m.tags[1]:m.away);
 put('score1',96,66,38,18,15);put('versus',128,66,26,18,11);put('score2',160,66,38,18,15);
 if(m.selected===3){for(let i=0;i<3;i++){const y=84+i*34;card(8,y,240,30);put('row'+i,53,y+15,83,24);put('value'+i,167,y+15,148,24);}return;}
 const bars=l==='barras',table=l==='tabela'||l==='original'||l==='optimized',compact=l==='compacto',rh=bars?19:17;
 for(let i=0;i<7;i++){
  const y=79+i*rh,a=Number(by('left'+i)?.text),b=Number(by('right'+i)?.text),sum=a+b;
  if(table){card(8,y,240,rh,p.panel);box(8,y,43,rh,p.header);box(205,y,43,rh,p.header);}
  else if(!compact)card(8,y,240,rh-2);
  if(bars&&sum){const vw=76;ctx.fillStyle=p.icon;ctx.fillRect(49,y+rh-5,Math.round(vw*a/sum),2);ctx.fillStyle=p.accent;ctx.fillRect(207-Math.round(vw*b/sum),y+rh-5,Math.round(vw*b/sum),2);}
  put('left'+i,30,y+rh/2,36,rh-1,11);put('item'+i,128,y+(bars?7:rh/2),146,bars?12:rh-1,10);put('right'+i,226,y+rh/2,36,rh-1,11);
 }
}
