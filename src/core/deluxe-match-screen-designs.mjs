// Visual drafts only: use the same native text fields and existing stadium art.
import {deluxeScreenModel} from './deluxe-screen-scenes.mjs';
import {MATCH_DESIGN_SCREENS} from './deluxe-screen-designs.mjs';
import {DELUXE_TEAMS} from './deluxe-team-catalog.mjs';
import {yardsToMeters} from './deluxe-stadium-data.mjs';
const dimensions=[[114,74],[118,82],[126,90],[130,82],[122,82],[122,74],[114,90],[138,90]];
const split=s=>String(s??'').split('\n').map(t=>t.trim());
const text=(id,text,x,y,size=11,extra={})=>({id,text:String(text??''),x,y,size,align:'center',...extra});
export const matchPreviewTeams=(p,sim)=>{const t=p?.changes?.structure?.teams??DELUXE_TEAMS.map(name=>({name}));const find=(regex,fallback)=>{const i=t.findIndex(t=>regex.test(t.name));return i<0?fallback:i;};const ids=[sim.homeTeam??find(/^(BRASIL|BRAZIL)$/i,0),sim.awayTeam??find(/^(INGLATERRA|ENGLAND)$/i,1)];return {ids,names:ids.map(i=>t[i]?.name??'—')};};
export function matchDesignModel(id,project,selected=0,sim={}){
 const s=deluxeScreenModel(MATCH_DESIGN_SCREENS[id],project,id==='06'?0:selected),v=s.values,c=project?.changes??{},team=matchPreviewTeams(project,sim),[home,away]=team.names;
 const footer='A: '+(s.buttonLabels.confirm)+'    B: '+s.buttonLabels.cancel;
 const stadium=Math.min(7,Math.max(0,Number(sim.stadium??1))),weather=Math.min(2,Math.max(0,Number(sim.weather??1)));
 const unit=s.stadiumUnits==='meters'?'m':'yd',dim=dimensions[stadium].map(n=>unit==='m'?yardsToMeters(n):n).join(' × ')+' '+unit;
 const fieldDimensions=dimensions[stadium].map(n=>unit==='m'?yardsToMeters(n):n);
 const country=split(v.data_87ca9b)[stadium]??'',climate=split(v.data_87ca80),hour=['ALEATÓRIO','13:00','16:00','19:00'];
 const model={id,selected,footer,sim,stadium,home,away,teamIds:team.ids,dim,country,climate,weather,hour,items:[],layers:[],hourEnabled:c.improvements?.includes('match-hour')??false};
 const add=(...args)=>model.layers.push(text(...args));
 if(id==='06'){
  model.title=v.data_87c811;model.items=[s.handicapLabels.condition,s.handicapLabels.numberPlayers,s.handicapLabels.goalkeeperSkill];
  add('title',model.title,128,19,15);add('team1',home,74,48,11);add('team2',away,182,48,11);add('versus','×',128,48,13);add('control1',sim.swap?'':'◀ CONTROLE',64,60,8);add('control2',sim.swap?'CONTROLE ▶':'',192,60,8);
  const counts=split(v.data_87c875);
  model.items.forEach((label,i)=>{const y=70+i*32;add('item'+i,label,128,y,10,{active:i===selected});add('left'+i,i===1?counts[sim.homeCount??4]:i===0?'Condição · 1P':String((sim.homeKeeper??2)+1)+' / 5',46,y+12,10,i===0?{condition:sim.homeCondition??5}:{});add('right'+i,i===1?counts[sim.awayCount??4]:i===0?'Condição · CPU':String((sim.awayKeeper??2)+1)+' / 5',210,y+12,10,i===0?{condition:sim.awayCondition??5,reverseCondition:true}:{});});
  add('description',v.data_87c884.replace(/\n/g,' '),128,180,9);
  // Weak/strong are both selectable native extremes.
  add('row0',s.handicapLabels.weak+' ↔ '+s.handicapLabels.strong,128,165,8);
 }else if(id==='07'){
  model.title=sim.halftime?'INTERVALO':'PRÉ-PARTIDA';model.items=s.config.choices.map(k=>s.labels[k]);add('title',model.title,128,19,15);
  add('team1',home,60,43,11);add('team2',away,196,43,11);add('versus','×',128,43,13);
  if(sim.halftime)model.items=model.items.slice(0,8);
  else if(sim.knockout)model.items=[...model.items.slice(0,10),'CHAVEAMENTO'];
  const visible=sim.halftime?Array.from({length:8},(_,i)=>i):sim.knockout?Array.from({length:11},(_,i)=>i):selected>=10?[selected]:Array.from({length:10},(_,i)=>i);
  visible.forEach((i,k)=>add('item'+i,model.items[i],128,63+k*13,10,{active:i===selected}));
 }else if(id==='08'){
  model.title=v.data_87ca36;model.items=s.config.choiceLabels;
  add('title',model.title,128,19,15);add('stadium',country,128,49,14);
  add('dimensions',dim,128,125,11);model.fieldDimensions=fieldDimensions;model.unit=unit;add('row0','◀  '+(stadium+1)+' / 8  ▶',128,137,10);
  climate.forEach((w,i)=>add('row'+(i+1),w,44+i*84,158,11,{active:i===weather}));
  if(model.hourEnabled)add('hour','HORÁRIO: '+hour[selected],128,186,11);
 }else{
  model.title=v[selected===2?'data_87ca67':'data_87ca57'];model.items=s.config.choiceLabels;
  add('title',model.title,128,19,15);add('team1',home,62,47,13);add('versus','×',128,47,13);add('team2',away,194,47,13);
  add('stadium',String(v.data_87cad3??'').trim().replace(/[:\s]+$/,'')+': '+country,187,87,12);add('dimensions',dim,187,113,10);
  add('weather',v.data_87ca77+': '+climate[weather],128,141,11);
  add('judge','JUIZ: '+['HEINZ','CARLOS','HASEGA','CACHORRO'][sim.referee??3],128,157,11);
  add('duration','DURAÇÃO: '+[3,5,7,1][sim.duration??1]+' min.',128,173,11);
  add('hour',v.data_87cada+' '+hour[selected+1],128,189,11);
 }
 add('footer',footer,128,207,9);
 return model;
}

// Layout geometry expressed in native 256×224 pixels. label() also records
// interactive bounds and applies the shared font, color and custom positions.
export function preMatchCard(layout,index,knockout=false){const cols=layout==='duas-colunas'?2:1,w=layout==='painel-lateral'?148:240/cols,h=cols===2?24:(knockout?13:14),x=8+(index%cols)*w,y=(cols===2?(knockout?56:64):59)+Math.floor(index/cols)*h;return {x,y,w,h,markerX:Math.floor((x+w-12)/8)*8,markerY:Math.round((y+(h-8)/2)/8)*8};}
export function drawPreMatchMarker(ctx,x,y,p){ctx.fillStyle=p.icon;ctx.fillRect(x,y,8,8);ctx.fillStyle=p.selected;for(const [dx,dy,w,h] of [[2,1,4,1],[5,2,1,2],[2,4,4,1],[2,5,1,1],[2,6,4,1]])ctx.fillRect(x+dx,y+dy,w,h);}
export function drawMatchDesign(ctx,id,m,d,box,label){
 const p=d.palette,l=d.layout,by=key=>m.layers.find(t=>t.id===key);
 const put=(key,x,y,w,h,size,active)=>{const q=by(key);if(q)label({...q,x,y,...(size?{size}:{}),...(active===undefined?{}:{active}),...(id==='06'&&key.startsWith('item')?{active:false,color:p.text}:{}),...(id==='06'&&/^(left|right)[12]$/.test(key)?{shadow:false,singleLine:true}: {})},w,h);};
 const card=(x,y,w,h,active=false)=>box(x,y,w,h,active?p.accent:p.panel,active?p.title:p.border);
 const flags=(y)=>{if(m.teamImages?.length){ctx.imageSmoothingEnabled=false;for(let i=0;i<2;i++)if(m.teamImages[i])ctx.drawImage(m.teamImages[i],i?226:12,y,18,12);}};
 const field=(x,y,w,h)=>{if(m.stadiumImage){ctx.imageSmoothingEnabled=false;ctx.drawImage(m.stadiumImage,x,y,w,h);}};
 box(8,7,240,27,p.header);put('title',128,20,234,22);
 if(id==='06'){
  const compact=l==='compacto',comparison=l==='comparativo';
  const focus=(x,y,w,h,on)=>{if(on){ctx.strokeStyle=p.accent;ctx.strokeRect(x+.5,y+.5,w-1,h-1);}};
  card(8,38,240,18);flags(42);put('team1',74,48,84,14);put('versus',128,48,16,14);put('team2',182,48,84,14);
  put('control1',64,60,112,8);put('control2',192,60,112,8);
  for(let i=0;i<3;i++){
   const y=64+i*32,active=i===m.selected,other=i===(m.sim.secondaryCursor??m.selected);
   if(i===0){
    card(8,64,96,32);card(152,64,96,32);ctx.fillStyle=p.panel;ctx.fillRect(8,64,96,32);ctx.fillRect(152,64,96,32);card(104,64,48,32);focus(104,64,48,32,active||other);
    // The face grid starts at y72, exactly aligned to the native tiles.
    label({...by('item0'),x:128,y:80,size:8,active:false,color:p.text},46,28);put('left0',56,82,96,24);put('right0',200,82,96,24);continue;
   }
   if(comparison){card(8,y,240,32);put('item'+i,128,y+7,220,12,8);card(8,y+8,72,24);card(176,y+8,72,24);focus(8,y+8,72,24,active);focus(176,y+8,72,24,other);put('left'+i,44,y+20,68,20,8,false);put('right'+i,212,y+20,68,20,8,false);}
   else if(compact){card(8,y,240,32);card(8,y,72,32);card(176,y,72,32);focus(8,y,72,32,active);focus(176,y,72,32,other);put('left'+i,44,y+16,68,24,8,false);put('item'+i,128,y+16,92,24,9);put('right'+i,212,y+16,68,24,8,false);}
   else {card(8,y,72,32);card(176,y,72,32);focus(8,y,72,32,active);focus(176,y,72,32,other);card(80,y,96,32);put('left'+i,44,y+16,68,24,8,false);put('item'+i,128,y+16,88,24,9);put('right'+i,212,y+16,68,24,8,false);}
  }
  put('row0',128,172,230,12);put('description',128,188,232,29,9);
 }else if(id==='07'){
  card(8,38,240,18);flags(42);put('team1',74,48,84,14);put('versus',128,48,16,14);put('team2',182,48,84,14);
  const list=m.layers.filter(q=>q.id.startsWith('item')),cols=l==='duas-colunas'?2:1,side=l==='painel-lateral';
  list.forEach((q,k)=>{const {x,y,w,h,markerX,markerY}=preMatchCard(l,k,!!m.sim.knockout);card(x,y,w-3,h-1,q.active);put(q.id,x+(w-16)/2,y+(h-1)/2,w-22,h-2,cols===2?10:side?7:9);if(m.sim.secondaryCursor===Number(q.id.slice(4)))drawPreMatchMarker(ctx,markerX,markerY,p);});
  if(side){card(160,59,88,140);const q=list.find(q=>q.active);if(q){const help=['Iniciar a partida','Escolher os jogadores','Alterar a formação','Ajustar a estratégia','Configurar a marcação','Configurar os botões','Trocar o controle','Definir participantes','Editar habilidades','Alterar uniformes','Iniciar o treino','Iniciar o cenário'];label({id:'description',text:m.sim.knockout&&m.selected===10?'Consultar o chaveamento':help[m.selected],x:204,y:127,size:8,align:'center'},78,125);}}
 }else if(id==='08'){
  if(l==='painel-lateral'){card(8,40,112,105);field(16,48,96,72);put('row0',64,132,104,16);card(126,40,122,105);put('stadium',187,57,114,24);box(133,73,108,30,p.header);label({id:'length',text:'COMPRIMENTO',x:187,y:81,size:8,align:'center'},102,12);label({id:'value0',text:m.fieldDimensions[0]+' '+m.unit,x:187,y:94,size:14,align:'center'},102,16);box(133,108,108,30,p.header);label({id:'width',text:'LARGURA',x:187,y:116,size:8,align:'center'},102,12);label({id:'value1',text:m.fieldDimensions[1]+' '+m.unit,x:187,y:129,size:14,align:'center'},102,16);}
  else if(l==='compacto'){card(8,40,240,100);field(12,48,96,72);put('stadium',179,64,126,36);put('dimensions',179,96,126,22);put('row0',179,121,126,16);}
  else{card(8,39,240,107);put('stadium',128,50,226,20);field(80,62,96,72);put('dimensions',42,98,65,31,9);put('row0',214,98,65,22,9);}
  for(let i=0;i<3;i++){card(8+i*81,151,78,23,i===m.weather);put('row'+(i+1),47+i*81,162.5,72,18);}
  if(m.hourEnabled){card(40,180,176,19);put('hour',128,190,170,16);}
  if(m.sim.focus!==undefined){ctx.strokeStyle=p.accent;if(m.sim.focus===0)ctx.strokeRect(8.5,39.5,239,105);if(m.sim.focus===1)ctx.strokeRect(7.5,149.5,241,24);if(m.sim.focus===2&&m.hourEnabled)ctx.strokeRect(39.5,179.5,177,20);}
 }else{
  card(8,38,240,18);flags(42);put('team1',74,48,84,14);put('versus',128,48,16,14);put('team2',182,48,84,14);
  card(8,69,112,62);card(126,69,122,62);field(32,76,64,48);
  put('stadium',187,87,112,28,12);put('dimensions',187,113,110,20,10);
  ['weather','judge','duration','hour'].forEach((k,i)=>{const two=l==='ficha',w=two?118:240,x=8+(two?i%2*122:0),y=136+(two?Math.floor(i/2)*32:i*16);card(x,y,w,two?29:15);put(k,x+w/2,y+(two?14.5:7.5),w-8,two?24:14,10);});
 }
 put('footer',128,id==='06'?204:207,240,16);
}
