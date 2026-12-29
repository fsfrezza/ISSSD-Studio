import {trainingDesignModel,isTrainingDesign} from './deluxe-training-designs.mjs';
import {PRIORITY_IDS,priorityScreenModel,drawPriorityDesign} from './deluxe-priority-designs.mjs';
import {hudOptions,HUD_FONT_SCALE_KEYS} from './deluxe-hud-options.mjs';
import {drawPreviewButtonFooter} from './deluxe-preview-button-footer.mjs';
import {designFontFamily} from './deluxe-design-fonts.mjs';
import {matchDesignModel,drawMatchDesign} from './deluxe-match-screen-designs.mjs';
import {drawConditionFaces} from './deluxe-condition-preview.mjs';
import {matchHudModel,drawMatchHud,drawHudIdentity} from './deluxe-match-hud-designs.mjs';
import {playerCountLimit,MATCH_DESIGN_SCREENS,MATCH_HUD_DESIGNS,isMatchDesign} from './deluxe-screen-designs.mjs';
import {PLUS_MAIN_MENU_IDS,PLUS_MAIN_MENU_ORIGINAL} from './deluxe-main-menu.mjs';
import {deluxeScreenModel} from './deluxe-screen-scenes.mjs';
// Native friendly controller assignment, in its native row-major order.
// Nine native choices, with the controller requirements tested by the game.
export const FRIENDLY_CONTROL_ITEMS=Object.freeze(['1P × CPU','1P × 2P','1P + 2P × CPU','1P + 3P × 2P','1P + 2P + 3P × CPU','1P + 3P + 4P × 2P','1P + 2P + 3P + 4P × CPU','1P + 3P × 2P + 4P','CPU × CPU']);
export const FRIENDLY_CONTROL_MINIMUM=Object.freeze([1,2,2,3,3,4,4,4,0]);
// Row-major grid. Wrap only within the same row/column, never diagonally.
export function gridNavigation(count,columns,index,key){
 const row=Math.floor(index/columns),col=index%columns;
 if(key==='ArrowLeft'||key==='ArrowRight'){
  const width=Math.min(columns,count-row*columns);
  return row*columns+(col+(key==='ArrowLeft'?-1:1)+width)%width;
 }
 if(key!=='ArrowUp'&&key!=='ArrowDown')return index;
 const rows=Math.floor((count-1-col)/columns)+1;
 return ((row+(key==='ArrowUp'?-1:1)+rows)%rows)*columns+col;
}
export function friendlyControlNavigation(index,key){return gridNavigation(9,2,index,key);}
export function designModel(id,project,selected=0,context='league',sim={}){
 if(isTrainingDesign(id))return trainingDesignModel(id,project,selected);
 if(PRIORITY_IDS.includes(id))return priorityScreenModel(id,project,selected,sim);
 if(MATCH_HUD_DESIGNS.includes(id))return matchHudModel(id,project,selected,sim);
 if(Object.hasOwn(MATCH_DESIGN_SCREENS,id))return matchDesignModel(id,project,selected,sim);
 const c=project?.changes??{},footer='A: '+(c.buttonLabels?.confirm??'CONFIRMA')+'    B: '+(c.buttonLabels?.cancel??'CANCELA');
 if(id==='01')return {title:'MENU PRINCIPAL',footer,items:PLUS_MAIN_MENU_IDS.map(key=>(c.mainMenu?.texts?.[key]??PLUS_MAIN_MENU_ORIGINAL[key]).replace(/\n/g,' ')),selected};
 if(id==='02'){const {values:v}=deluxeScreenModel('open-game',project,selected);return {title:'JOGATINA',footer,items:[v.friendly,v.league,v.tournament],description:[v.friendlyHelp,v.leagueHelp,v.tournamentHelp][selected],selected};}
 if(id==='04'&&context==='friendly')return {title:'DISTRIBUIÇÃO DOS CONTROLES',footer,items:[...FRIENDLY_CONTROL_ITEMS],selected:Math.min(selected,8),friendly:true,connected:Math.max(1,Math.min(4,sim.connected??2))};
 if(id==='04'){const count=playerCountLimit(context);return {title:'NÚMERO DE JOGADORES',footer,items:Array.from({length:count},(_,i)=>String(i+1)),selected:Math.min(selected,count-1)};}
 throw Error('Design de tela não disponível: '+id);
}
export function textLayers(model){
 if(model.layers)return model.layers;
 const out=[{id:'title',text:model.title,x:128,y:23,size:15,align:'center'}];
 model.items.forEach((t,i)=>out.push({id:'item'+i,text:t,x:128,y:59+i*(model.training?27:model.items.length>4?17:35),size:11,align:'center',active:i===model.selected}));
 if(model.description)out.push({id:'description',text:model.description,x:128,y:174,size:10,align:'center'});
 if(model.items.length)out.push({id:'footer',text:model.footer??'A: CONFIRMA    B: CANCELA',x:128,y:211,size:9,align:'center'});
 return out;
}
function words(ctx,t,max){const arr=t.split(/\s+/),lines=[];let l='';for(const w of arr){const q=l?l+' '+w:w;if(l&&ctx.measureText(q).width>max){lines.push(l);l=w;}else l=q;}if(l)lines.push(l);return lines;}
// The renderer and simulated directional navigation share the same grid dimensions.
export function designColumns(id,layout,count){
 if(id==='scenarios')return ['quatro-colunas','jornal'].includes(layout)?4:3;
 if(id==='07'&&layout==='duas-colunas')return 2;
 if(id==='01'&&['duas-colunas','original','optimized'].includes(layout))return 2;
 if(id==='04'&&layout==='grade')return Math.ceil(count/2);
 if(layout==='tres-colunas'||layout==='faixa')return count;
 return 1;
}
export function nextDesignSelection(id,layout,count,index,key){
 if(!count||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(key))return index;
 if(id==='scenarios'){const columns=designColumns(id,layout,12);if(index===12)return key==='ArrowDown'?0:key==='ArrowUp'?12-columns:index;if(key==='ArrowDown'&&index>=12-columns)return 12;if(key==='ArrowUp'&&index<columns)return 12;return gridNavigation(12,columns,index,key);}
 if(id==='07'&&layout==='duas-colunas'&&index<(count===11?11:10))return gridNavigation(count===11?11:Math.min(count,10),2,index,key);
 if(isMatchDesign(id)||layout==='personalizada')return (index+(['ArrowLeft','ArrowUp'].includes(key)?-1:1)+count)%count;
 return gridNavigation(count,designColumns(id,layout,count),index,key);
}
export function renderDesign(ctx,id,model,d,image){
 const p=d.palette,layout=d.layout,custom=layout==='personalizada',layers=textLayers(model),drawn=[];
 const box=(x,y,w,h,fill=p.panel,stroke=p.border)=>{ctx.fillStyle=fill;ctx.fillRect(x,y,w,h);ctx.strokeStyle=stroke;ctx.strokeRect(x+.5,y+.5,w-1,h-1);};
 function label(layer,max=240,maxH=Infinity){
  let q=custom?{...layer,...d.positions[layer.id]}:layer;
  if(custom&&id==='scoreboard'){const right=['clock','period','phase'].includes(q.id),lo=right?198:4,hi=right?254:112;max=Math.min(max,hi-lo);const half=max/2;q={...q,align:'center',x:Math.max(lo+half,Math.min(hi-half,q.x)),y:q.id==='phase'?Math.max(8,Math.min(11,q.y)):right&&hudOptions(d.hud).phaseVisibility==='show'?Math.max(21,Math.min(23,q.y)):Math.max(11,Math.min(23,q.y)),size:q.size};maxH=Math.min(maxH,20);}
  if(q.condition!==undefined){const bounds=drawConditionFaces(ctx,q.x,q.y,Math.min(max,custom?Math.max(48,q.size*9.6):96),Math.min(maxH,custom?q.size*2:24),q.condition,model.animationPhase??0,p.accent,model.conditionAtlas,q.reverseCondition,id==='06'&&!custom);drawn.push({...q,...bounds});return;}
  const hud=id==='scoreboard'?hudOptions(d.hud):null,isClock=q.id==='clock',isTeam=/^team[12]$/.test(q.id);
  const scale=hud?(hud[HUD_FONT_SCALE_KEYS[q.id]]??100)/100:1;
  let size=Math.round((hud&&isTeam&&hud.teamStyle==='condensed'?Math.min(8,q.size):q.size)*d.size/100*scale),lines;
  const color=q.color??(q.disabled?p.border:q.active?(custom?p.accent:p.selected):q.id==='title'?p.title:p.text);
  if(q.id==='footer'){const r=drawPreviewButtonFooter(ctx,q.text,{...q,size,maxWidth:max,font:d.font,shadow:d.shadow,color,shadowColor:p.shadow});if(r){drawn.push({...q,...r});return;}}
  if(hud&&isClock&&hud.clockStyle==='digital'){
   // Scale the seven segments themselves, snapping all edges to the native pixel grid.
   const chars=String(q.text),digits=[...chars].filter(c=>c!==':').length,colons=chars.length-digits;
   let h=Math.max(5,Math.min(Math.round(size*1.1),maxH-(d.shadow?1:0))),digitWidth,space,colonWidth,total;
   do{digitWidth=Math.max(3,Math.round(h*.45));space=Math.max(1,Math.round(h/11));colonWidth=Math.max(1,Math.round(h*2/11));total=digits*digitWidth+colons*colonWidth+(chars.length-1)*space;if(total<=max-(d.shadow?1:0)||h<=5)break;h--;}while(true);
   const x0=Math.round(q.x-total/2),y0=Math.round(q.y-h/2),t=Math.max(1,Math.round(h/11)),mid=Math.floor((h-t)/2),upper=Math.max(1,mid-t),lower=Math.max(1,h-mid-2*t);
   const advance=c=>(c===':'?colonWidth:digitWidth)+space;
   const segments=[[t,0,Math.max(1,digitWidth-2*t),t],[digitWidth-t,t,t,upper],[digitWidth-t,mid+t,t,lower],[t,h-t,Math.max(1,digitWidth-2*t),t],[0,mid+t,t,lower],[0,t,t,upper],[t,mid,Math.max(1,digitWidth-2*t),t]],masks=[63,6,91,79,102,109,125,7,127,111];
   const paint=(dx,dy,c)=>{ctx.fillStyle=c;let x=x0+dx;for(const c of chars){const y=y0+dy;if(c===':'){ctx.fillRect(x,y+Math.floor(h*.3),t,t);ctx.fillRect(x,y+Math.floor(h*.7),t,t);}else{const mask=masks[Number(c)];segments.forEach(([a,b,w,h],j)=>{if(mask&(1<<j))ctx.fillRect(x+a,y+b,w,h);});}x+=advance(c);}};
   if(d.shadow)paint(1,1,p.shadow);paint(0,0,color);drawn.push({...q,left:x0,top:y0,width:total,height:h,renderedSize:h});return;
  }
  const font=hud&&(isClock&&hud.clockStyle==='mono'||isTeam&&hud.teamStyle==='mono')?'monospace':hud&&isTeam&&hud.teamStyle==='condensed'?'Arial':d.font;
  if(hud)size=Math.max(4,Math.min(size,maxH-(d.shadow?1:0)));
  do{ctx.font='bold '+size+'px '+designFontFamily(font);lines=hud||q.singleLine?[String(q.text)]:words(ctx,q.text,max);if((lines.length*(size+2)-2<=maxH&&lines.every(l=>ctx.measureText(l).width<=max-(hud&&d.shadow?1:0)))||size<=(hud?4:6))break;size--;}while(true);
  ctx.textAlign=q.align;ctx.textBaseline='middle';
  const y=Number.isFinite(maxH)?q.y-(lines.length-1)*(size+2)/2:q.y;
  if(d.shadow&&q.shadow!==false){ctx.fillStyle=p.shadow;lines.forEach((t,i)=>ctx.fillText(t,q.x+1,y+1+i*(size+2),max));}
  ctx.fillStyle=color;lines.forEach((t,i)=>ctx.fillText(t,q.x,y+i*(size+2),max));
  const width=Math.min(max,Math.max(...lines.map(t=>ctx.measureText(t).width),8));drawn.push({...q,left:q.align==='center'?q.x-width/2:q.align==='right'?q.x-width:q.x,top:y-size/2,width,height:lines.length*(size+2)-2,renderedSize:size});
 }
 ctx.fillStyle=p.background;ctx.fillRect(0,0,256,224);
 if(id==='scoreboard'||id==='match-statistics'&&layout==='original'){model.customHudImage=image;drawMatchHud(ctx,id,model,d,box,label);return drawn;}
 if(custom){if(image){const w=image.width,h=image.height,r=d.fit==='cover'?Math.max(256/w,224/h):Math.min(256/w,224/h);ctx.drawImage(image,d.fit==='stretch'?0:(256-w*r)/2,d.fit==='stretch'?0:(224-h*r)/2,d.fit==='stretch'?256:w*r,d.fit==='stretch'?224:h*r);}if(model.stadiumImage){ctx.imageSmoothingEnabled=false;ctx.drawImage(model.stadiumImage,id==='09'?32:96,id==='09'?76:62,64,48);}if(id==='match-intro'){drawHudIdentity(ctx,model,0,64,78,80,54);drawHudIdentity(ctx,model,1,192,78,80,54);}layers.forEach(l=>label(l));return drawn;}
 // Geometric motifs are new artwork, never a captured game screen.
 if(d.theme==='estadio'&&id!=='06'){ctx.strokeStyle=p.border;ctx.globalAlpha=.25;ctx.strokeRect(9,9,238,206);ctx.beginPath();ctx.moveTo(128,9);ctx.lineTo(128,215);ctx.stroke();ctx.beginPath();ctx.arc(128,112,46,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1;}
 else if(d.theme==='transmissao'){for(let i=0;i<224;i+=12){ctx.fillStyle=p.header;ctx.globalAlpha=.22;ctx.fillRect(0,i,256,2);}ctx.globalAlpha=1;}
 else if(d.theme==='arcade'){ctx.fillStyle=p.border;ctx.globalAlpha=.2;for(let x=0;x<256;x+=16)for(let y=0;y<224;y+=16)ctx.fillRect(x,y,2,2);ctx.globalAlpha=1;}
 else if(d.theme==='placar'){ctx.fillStyle=p.header;for(let y=0;y<224;y+=5)ctx.fillRect(0,y,256,1);}
 if(PRIORITY_IDS.includes(id)){drawPriorityDesign(ctx,id,model,d,box,label,drawn);return drawn;}
 if(model.friendly){
  box(8,8,240,30,p.header);label(layers[0],231,24);
  // Match the native directional geometry: two columns, five rows,
  // last left card CPU × CPU. No controller count or confirmation is faked.
  const items=layers.filter(l=>l.id.startsWith('item'));
  items.forEach((l,i)=>{
   const col=i%2,row=Math.floor(i/2),x=8+col*122,y=44+row*31,w=118,h=27;
   const [home,away]=l.text.split(' × '),disabled=FRIENDLY_CONTROL_MINIMUM[i]>model.connected;
   box(x,y,w,h,l.active&&!disabled?p.accent:p.panel,l.active?p.accent:p.border);
   if(i===0||i===1||i===8){label({...l,disabled,text:home+' X '+away,x:x+w/2,y:y+h/2,size:11,singleLine:true},w-6,h-4);}
   else{label({...l,disabled,text:home,x:x+w/2,y:y+7,size:10,singleLine:true},w-6,12);label({...l,disabled,text:'X '+away,x:x+w/2,y:y+19,size:10,singleLine:true},w-6,12);Object.assign(drawn.at(-2),{left:x,top:y,width:w,height:h});}
   Object.assign(drawn.at(-1),{left:x,top:y,width:w,height:h});
  });label({id:'description',text:model.connected+(model.connected===1?' CONTROLE':' CONTROLES'),x:191,y:182,size:10,align:'center'},112,24);label(layers.at(-1),240,18);return drawn;
 }
 if(MATCH_HUD_DESIGNS.includes(id)){drawMatchHud(ctx,id,model,d,box,label);return drawn;}
 if(Object.hasOwn(MATCH_DESIGN_SCREENS,id)){drawMatchDesign(ctx,id,model,d,box,label);return drawn;}
 box(8,8,240,30,p.header);label(layers[0],231,24);
 const items=layers.filter(l=>l.id.startsWith('item')),n=items.length,maxH=model.description?103:147;
 const cols=designColumns(id,layout,n),rows=Math.ceil(n/cols);
 let left=12,top=49,areaW=232,areaH=maxH;
 if(layout==='lateral'){areaW=125;top=54;areaH=140;box(145,54,99,136,p.header);const detail=layers.find(l=>l.id==='description');if(detail)label({...detail,x:194.5,y:122,size:12},83,120);}
 if(id==='01'&&layout==='lista'){top=43;areaH=157;left=28;areaW=200;}
 if(layout==='faixa'){top=92;areaH=43;}
 if(layout==='tres-colunas'){top=68;areaH=70;}
 if(id==='04'&&layout==='lista'){top=45;areaH=155;left=68;areaW=120;}
 if(id==='04'&&layout==='grade'){top=62;areaH=110;}

 const w=areaW/cols,h=Math.min(layout==='tres-colunas'?70:id==='04'&&layout==='grade'?55:38,areaH/rows),gap=4;
 items.forEach((l,i)=>{const col=i%cols,row=Math.floor(i/cols),x=left+col*w,y=top+row*h;box(x,y,w-gap,h-gap,l.active?p.accent:p.panel,l.active?p.title:p.border);if(d.theme==='placar'&&w>40){ctx.fillStyle=l.active?p.selected:p.icon;ctx.fillRect(x+3,y+4,3,h-gap-8);}label({...l,x:x+(w-gap)/2,y:y+(h-gap)/2,size:id==='04'&&layout==='grade'?20:id==='04'&&layout==='faixa'?14:n>5?10:12},w-gap-(d.theme==='placar'&&w>40?13:5),h-gap-5);const hit=drawn.at(-1);if(hit)Object.assign(hit,{left:x,top:y,width:w-gap,height:h-gap});});
 if(model.description&&!(layout==='lateral'&&(id==='02'||isTrainingDesign(id)))){box(12,158,232,42,p.header);label({...layers.find(l=>l.id==='description'),y:179},220,34);}
 const f=layers.find(l=>l.id==='footer');if(f)label(f,240,18);return drawn;
}
