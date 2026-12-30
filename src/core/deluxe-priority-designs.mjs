// Visual drafts for interactive menus. Their native gameplay routines remain
// authoritative until a state-aware ROM renderer is implemented.
import {drawRefereeBust} from './deluxe-referee-busts.mjs';
import {DELUXE_MENU_SECTIONS} from './deluxe-menu-text.mjs';
import {readDeluxeScenario,scenarioTeamNames,scenarioDescriptionId,scenarioTextField,scenarioEventLine,scenarioDisplayHeader} from './deluxe-scenarios.mjs';

export const PRIORITY_IDS=['options','rules','scenarios'];
// Initial star ratings observed in the original 12-item selection screen.
export const SCENARIO_STARS=[5,3,4,2,1,2,3,1,3,2,4,5];
const sections=Object.fromEntries(DELUXE_MENU_SECTIONS.map(s=>[s.id,s]));
const text=(changes,id,key)=>changes.menuTexts?.[id+'-native']?.[key]??sections[id+'-native'].fields.find(f=>f[0]===key)?.[1]??'';
const safe=(s)=>String(s??'').replace(/\s+/g,' ').trim();
export function priorityRows(id,c){
 const t=k=>safe(text(c,id,'data_'+k)),exitLabel=safe(c.screenDesigns?.[id]?.exitLabel??'EXIT');
 if(id==='options')return [
  [t('87dde8'),['1','2','3','4','5'],2],
  [t('87ddf2'),c.improvements?.includes('one-minute')?['1','3','5','7']:['3','5','7'],c.improvements?.includes('one-minute')?2:1],
  [t('87de03'),[t('87de08'),t('87de0e')],1],
  [t('87de12'),[],0],[exitLabel,[],0]];
 const onOff=t('87ddaf').split(/\s+/);return [
  [t('87dd89'),onOff,0],[t('87dd8d'),onOff,0],[t('87dd98'),onOff,0],
  ['PRORROGAÇÃO',[t('87dda0'),t('87dda6')],1],
  ['ÁRBITRO',['CARLOS','HEINZ','HASEGAWA','ALEATÓRIO'],1],[exitLabel,[],0]];
}
export function priorityScreenModel(id,project,selected=0,sim={}){
 const c=project?.changes??{},layers=[],footer='A: '+(c.buttonLabels?.confirm??'CONFIRMA')+'    B: '+(c.buttonLabels?.cancel??'CANCELA');
 const add=(id,text,x,y,size=10,extra={})=>layers.push({id,text:String(text),x,y,size,align:'center',...extra});
 const title={options:'OPÇÕES',rules:'REGRAS',scenarios:'CENÁRIOS'}[id];
 add('title',title,128,16,15);
 if(id!=='scenarios'){
  const rows=priorityRows(id,c),items=rows.map(r=>r[0]);
  rows.forEach(([name,choices,initial],i)=>{
   const y=id==='rules'?(i===4?155:i===5?195:42+i*24):45+i*35;
   add('item'+i,name,choices.length?14:128,y,11,{align:choices.length?'left':'center',active:i===selected});
   if(choices.length){const v=Math.max(0,Math.min(choices.length-1,sim['row'+i]??initial));choices.forEach((value,j)=>add('choice'+i+'_'+j,value,id==='rules'&&i===4?12+(j+.5)*232/choices.length:118+(j+.5)*130/choices.length,id==='rules'&&i===4?170:y,10,{active:v===j,singleLine:true}));}
  });
  add('footer',footer,128,211,8);
  return {title,footer,items,rows,values:rows.map((r,i)=>Math.max(0,Math.min(r[1].length-1,sim['row'+i]??r[2]))),selected,layers};
 }
 const exitLabel=safe(c.screenDesigns?.scenarios?.exitLabel??'EXIT');
 const items=Array.from({length:12},(_,i)=>String(i+1)).concat(exitLabel);selected=Math.max(0,Math.min(12,selected));
 items.slice(0,12).forEach((t,i)=>add('item'+i,t,48+i%3*80,40+Math.floor(i/3)*19,10,{active:i===selected}));add('item12',exitLabel,221,16,9,{active:selected===12});
 items.slice(0,12).forEach((_,i)=>add('rating'+i,'★'.repeat(SCENARIO_STARS[i]),70+i%3*80,40+Math.floor(i/3)*19,7));
 const i=selected===12?Math.min(11,sim.lastScenario??0):selected,names=scenarioTeamNames(c.structure);
 const native=sim.base?readDeluxeScenario(sim.base,i):null,edited=sim.scenarioDraft?.index===i?sim.scenarioDraft.value:c.scenarios?.[i],v=edited?{...native,...edited}:native;
 const description=edited?.description??c.menuTexts?.['scenario-native']?.[scenarioDescriptionId(i)]??scenarioTextField(scenarioDescriptionId(i))[1];
 const header=v?scenarioDisplayHeader(v,names):'—';
 add('row0',selected===12?'':header,128,123,11,{singleLine:true});
 add('row1',selected===12?'':v?scenarioEventLine(i,v):'—',128,137,10,{singleLine:true});
 add('description',selected===12?'':safe(description),128,173,9);
 add('footer',footer,128,211,8);
 return {title,footer,items,selected,layers,scenario:v,scenarioIndex:i,stars:SCENARIO_STARS};
}
export function drawPriorityDesign(ctx,id,m,d,box,label,drawn){
 const p=d.palette,by=k=>m.layers.find(l=>l.id===k);
 const put=(k,x,y,w,h,extra={})=>{const a=by(k);if(a)label({...a,x,y,...extra},w,h);};
 const selectedRect=(x,y,w,h,on)=>box(x,y,w,h,on?p.accent:p.panel,on?p.title:p.border);
 if(id==='scenarios'){
  const journal=d.layout==='jornal',columns=['quatro-colunas','jornal'].includes(d.layout)?4:3;
  // Integer, tile-aligned geometry keeps borders and rating glyphs reusable
  // across cells, and leaves a dedicated region for the native description.
  const cw=240/columns,ch=columns===4?24:16,left=8;
  const line=(x,y,w,c=p.border)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,1);};
  box(8,4,240,24,p.header);
  put('title',101,16,181,22,{size:journal?19:16,shadow:!journal});
  if(journal){line(8,28,240,p.title);line(8,30,240,p.title);}
  selectedRect(192,6,54,20,m.selected===12);put('item12',219,16,48,16,{singleLine:true});Object.assign(drawn.at(-1),{left:192,top:6,width:54,height:20});
  // A five-point, five-pixel bitmap star: no font dependence or resampling.
  const star=(x,y,filled,color)=>{const bits=filled?[4,4,31,14,10]:[4,4,27,10,10];ctx.fillStyle=color;bits.forEach((b,dy)=>{for(let dx=0;dx<5;dx++)if(b&(16>>dx))ctx.fillRect(x+dx,y+dy,1,1);});};
  for(let i=0;i<12;i++){
   const x=left+i%columns*cw,y=32+Math.floor(i/columns)*ch,w=cw-2,h=ch-2;
   const active=m.selected===i;
   selectedRect(x,y,w,h,active);
   put('item'+i,x+(columns===4?10:15),y+h/2,20,h-2,{singleLine:true,size:12});
   const gap=columns===4?7:8;
   for(let j=0;j<5;j++)star(x+w-(gap*4+8)+j*gap,y+Math.floor((h-5)/2),j<m.stars[i],j<m.stars[i]?(active?p.selected:p.accent):p.border);
   Object.assign(drawn.at(-1),{left:x,top:y,width:w,height:h});
  }
  const panelY=columns===4?112:104,descriptionY=panelY+38;
  box(8,panelY,240,206-panelY,p.panel);
  box(8,panelY,240,38,p.header);
  put('row0',128,panelY+11,228,18,{size:journal?14:12,singleLine:true});
  put('row1',128,panelY+28,228,14,{size:10,color:journal?p.text:p.icon,singleLine:true});
  if(journal)line(16,descriptionY+2,224,p.title);
  put('description',journal?16:128,(descriptionY+206)/2,224,206-descriptionY-7,{size:10,align:journal?'left':'center',shadow:false});
 }else{
  box(6,5,244,23,p.header);put('title',128,16,238,20);
  const rowH=id==='rules'?24:35;
  m.rows.forEach(([name,choices],i)=>{
   const referee=id==='rules'&&i===4,exit=id==='rules'&&i===5;const y=exit?185:32+i*rowH,h=referee?54:exit?19:rowH-3,active=i===m.selected;
   box(8,y,240,h,p.panel,active?p.accent:p.border);
   if(!choices.length){put('item'+i,128,y+h/2,224,h-4,{color:active?p.accent:p.text,align:'center',singleLine:true});Object.assign(drawn.at(-1),{left:8,top:y,width:240,height:h});return;}
   const compact=d.layout==='compacto',stack=d.layout==='empilhado'||id==='rules'&&i===4;
   const x=stack?12:compact?90:118,w=stack?232:248-x,cell=w/choices.length;if(d.layout==='painel-lateral'&&!stack)box(9,y+1,x-11,h-2,p.header,active?p.accent:p.border);
   put('item'+i,stack?128:14,stack?y+7:y+h/2,stack?226:x-19,stack?12:h-4,{align:stack?'center':'left',color:active?p.accent:p.text,singleLine:true});
   Object.assign(drawn.at(-1),{left:8,top:y,width:240,height:h});
   choices.forEach((value,j)=>{const xx=x+j*cell,yy=stack?y+14:y+4,hh=stack?h-16:h-8,on=m.values[i]===j;selectedRect(xx,yy,cell-2,hh,on);if(referee){const cx=Math.round(xx+(cell-2)/2);ctx.fillStyle=on?p.selected:p.icon;if(j===3){ctx.fillRect(cx-3,yy+4,6,2);ctx.fillRect(cx+2,yy+6,2,5);ctx.fillRect(cx-1,yy+11,5,2);ctx.fillRect(cx-1,yy+16,2,2);}else{drawRefereeBust(ctx,j,cx,yy+2);}}
    label({id:'choice'+i+'_'+j,text:value,x:xx+(cell-2)/2,y:referee?yy+hh-8:yy+hh/2,size:referee?8:10,align:'center',active:on,singleLine:true},cell-5,hh-2);Object.assign(drawn.at(-1),{left:xx,top:yy,width:cell-2,height:hh,priorityRow:i,priorityChoice:j});});
  });
 }
 put('footer',128,id==='scenarios'?215:211,244,13);
}
