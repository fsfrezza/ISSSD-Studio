import {drawNativeVerticalPreview,drawNativeStatisticsPreview} from './deluxe-native-hud-preview.mjs';
import {hudSkinEnabled} from './deluxe-hud-skin.mjs';
import {hudOptions,scoreboardClock} from './deluxe-hud-options.mjs';
import {matchPreviewTeams} from './deluxe-match-screen-designs.mjs';
import {MATCH_STATISTICS_FIELDS} from './match-statistics-fields.mjs';
import {screenAdjustmentState} from './deluxe-screen-adjustments.mjs';
import {deluxeTeamAbbreviation,explicitTeamAbbreviation} from './deluxe-team-abbreviation.mjs';
export const STAT_DEMO_VALUES=[[8,5],[3,4],[2,1],[0,0],[1,2],[0,0],[2,3]];
const score=n=>String(Math.min(99,Math.max(0,Math.round(Number(n)||0))));
export function matchHudModel(id,project,selected=0,sim={}){
 const changes=project?.changes??{},team=matchPreviewTeams(project,sim),[home,away]=team.names;
 const original=changes.screenDesigns?.[id]?.layout==='original';
 const labels=Object.fromEntries(MATCH_STATISTICS_FIELDS.map(([k,en])=>[k,original?en:changes.matchStatistics?.[k]??en]));
 const tags=team.ids.map((slot,i)=>deluxeTeamAbbreviation({name:team.names[i],abbreviation:explicitTeamAbbreviation(changes,slot)}));
 const adjustment=k=>screenAdjustmentState(changes,k).draft;
 const nativeTags=team.names.map(name=>String(name).toUpperCase());
 const m={nativeHudSkin:hudSkinEnabled(changes),nativeStatistics:!!changes.structure?.teams?.length&&adjustment('statisticsLayout'),id,home,away,teamIds:team.ids,tags,nativeTags,selected,items:[],layers:[],sim,largeFlags:!original&&adjustment('introFlags'),shortNames:!original&&adjustment(id==='scoreboard'?'teamAbbreviations':'statisticsLayout'),extraTime:!original&&adjustment('extraTimeLabels'),labels};
 const add=(id,text,x,y,size=11,extra={})=>m.layers.push({id,text:String(text),x,y,size,align:'center',...extra});
 if(id==='match-intro'){
  m.items=['Apresentação'];add('team1',home,64,124,15);add('versus','×',128,78,20);add('team2',away,192,124,15);
 }else if(id==='scoreboard'){
  m.items=['1º tempo','2º tempo','1ª prorrogação','2ª prorrogação'];
  const half=selected%2===1?'2T':'1T';
  const hud=hudOptions(changes.screenDesigns?.scoreboard?.hud);
  if(hud.phaseVisibility==='show')add('phase',selected>=2?hud.overtimeLabel:hud.normalTimeLabel,226,10,7);
  const clock=scoreboardClock(changes.screenDesigns?.scoreboard?.hud,selected,sim);
  add('team1',(m.shortNames?tags:nativeTags)[0],22,23,9);add('score1',score(sim.homeScore??2),50,16,12);add('clock',clock,232,14,10);add('period',half,207,14,8);add('score2',score(sim.awayScore??1),68,16,12);add('team2',(m.shortNames?tags:nativeTags)[1],96,23,9);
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
  // Always retain native HUD anchors and the captured match context.
  if(!m.scoreOriginalImage)return;
  ctx.imageSmoothingEnabled=false;ctx.drawImage(m.scoreOriginalImage,0,0,256,224);
  if(l==='original'||!m.scoreCleanImage)return;
  ctx.drawImage(m.scoreCleanImage,0,0,116,34,0,0,116,34);
  ctx.drawImage(m.scoreCleanImage,196,0,60,31,196,0,60,31);
  if(m.nativeHudSkin&&l==='vertical'){drawNativeVerticalPreview(ctx,m,d,flag);return;}
  const o=hudOptions(d.hud),tags=m.shortNames?m.tags:m.nativeTags,stacked=l==='vertical';
  const showFlags=o.identity==='flag'||o.identity==='crest'||o.identity==='auto'&&l!=='compacto';
  const bg=o.backgroundOpacity/100,data=o.dataOpacity/100;
  function shaped(x,y,w,h,shape,fill){
   if(shape==='none')return;
   if(shape==='rect'||typeof ctx.roundRect!=='function'){card(x,y,w,h,fill);return;}
   ctx.beginPath();ctx.roundRect(x+.5,y+.5,w-1,h-1,shape==='oval'?Math.min(w,h)/2:4);ctx.fillStyle=fill;ctx.fill();ctx.strokeStyle=p.border;ctx.stroke();
  }
  ctx.globalAlpha=bg;
  // Fixed anchors: score only in the top-left and clock only in the top-right.
  if(stacked){shaped(4,4,68,28,o.teamShape,p.header);}
  else{
   if(l==='transmissao'||l==='compacto'||l==='personalizada')card(4,4,108,28,p.header);
   shaped(4,4,32,28,o.teamShape,p.panel);shaped(80,4,32,28,o.teamShape,p.panel);
   if(l==='segmentado'||l==='bandeiras')card(36,4,44,28,p.header);
  }
  shaped(198,4,56,26,o.clockShape,p.header);
  if(l==='personalizada'&&m.customHudImage){ctx.drawImage(m.customHudImage,4,4,108,28);ctx.drawImage(m.customHudImage,198,4,56,26);}
  ctx.globalAlpha=data;
  if(stacked){
   const offset=Math.round(5+o.gap/4),y1=18-offset,y2=18+offset,rowHeight=Math.min(12,offset*2-2,2*(y1-4),2*(32-y2));
   if(showFlags){flag(0,13,y1,12,9);flag(1,13,y2,12,9);}
   put('team1',showFlags?34:25,y1,24,rowHeight,9,tags[0]);put('team2',showFlags?34:25,y2,24,rowHeight,9,tags[1]);
   put('score1',58,y1,24,rowHeight,12);put('score2',58,y2,24,rowHeight,12);
   ctx.fillStyle=p.border;
   if(o.divider==='line')ctx.fillRect(48,17,21,1);
   else if(o.divider==='dash')ctx.fillRect(55,17,6,1);
   else if(o.divider==='colon'){ctx.fillRect(55,17,2,1);ctx.fillRect(61,17,2,1);}
  }else{
   if(showFlags){flag(0,20,11,20,10);flag(1,96,11,20,10);}
   put('team1',20,showFlags?24:17,29,12,9,tags[0]);put('team2',96,showFlags?24:17,29,12,9,tags[1]);
   const width=Math.max(14,Math.floor((44-o.gap)/2)),offset=(width+o.gap)/2;
   put('score1',58-offset,17,width,23,13);put('score2',58+offset,17,width,23,13);
   ctx.fillStyle=p.text;
   if(o.divider==='line')ctx.fillRect(57,8,1,18);
   else if(o.divider==='dash')ctx.fillRect(56,16,4,1);
   else if(o.divider==='colon'){ctx.fillRect(57,13,2,2);ctx.fillRect(57,20,2,2);}
  }
  const showPhase=o.phaseVisibility==='show';
  if(showPhase)put('phase',226,10,52,10,7);
  put('period',207,showPhase?22:17,16,showPhase?13:17,8);put('clock',234,showPhase?22:17,37,showPhase?14:21,10);ctx.globalAlpha=1;return;
 }
 if(id==='match-statistics'&&l==='original'){if(m.statsOriginalImage)ctx.drawImage(m.statsOriginalImage,0,0,256,224);return;}
 if(id==='match-statistics'&&l==='tabela'&&m.nativeStatistics&&m.selected!==3&&m.statsOriginalImage&&drawNativeStatisticsPreview(ctx,m,d))return;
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
