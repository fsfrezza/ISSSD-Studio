import {drawPreviewButtonFooter} from './preview-button-footer.mjs';
import {designFontFamily} from '../src/core/deluxe-design-fonts.mjs';
import {createDesignFontSelect} from './design-font-select.mjs';
import {DESIGN_SCREENS,DESIGN_PALETTES,COLOR_LABELS,screenDesign,effectiveDesign,writeScreenDesign,resetScreenDesign,playerCountLimit} from '../src/core/deluxe-screen-designs.mjs';
import {PLUS_MAIN_MENU_IDS,PLUS_MAIN_MENU_ORIGINAL} from '../src/core/deluxe-main-menu.mjs';
import {deluxeScreenModel,deluxeScreenScene} from '../src/core/deluxe-screen-scenes.mjs';
import {deluxeMainMenuScene} from '../src/core/deluxe-main-menu-scene.mjs';
import {splitRom} from '../src/core/deluxe-project.mjs';

const names={'original':'Original','personalizada':'Personalizada','duas-colunas':'Duas colunas',lateral:'Painel lateral',lista:'Lista vertical','tres-colunas':'Três colunas',grade:'Grade',faixa:'Faixa horizontal'};
const themeNames={estadio:'Estádio',transmissao:'Transmissão',arcade:'Arcade',classico:'Clássico',placar:'Placar'};
export function designModel(id,project,selected=0,context='league'){
 const c=project?.changes??{},footer='A: '+(c.buttonLabels?.confirm??'CONFIRMA')+'    B: '+(c.buttonLabels?.cancel??'CANCELA');
 if(id==='01')return {title:'MENU PRINCIPAL',footer,items:PLUS_MAIN_MENU_IDS.map(key=>(c.mainMenu?.texts?.[key]??PLUS_MAIN_MENU_ORIGINAL[key]).replace(/\n/g,' ')),selected};
 if(id==='02'){const {values:v}=deluxeScreenModel('open-game',project,selected);return {title:'JOGATINA',footer,items:[v.friendly,v.league,v.tournament],description:[v.friendlyHelp,v.leagueHelp,v.tournamentHelp][selected],selected};}
 if(id==='04'){const count=playerCountLimit(context);return {title:'NÚMERO DE JOGADORES',footer,items:Array.from({length:count},(_,i)=>String(i+1)),selected:Math.min(selected,count-1)};}
 throw Error('Design de tela não disponível: '+id);
}
function textLayers(model){
 const out=[{id:'title',text:model.title,x:128,y:23,size:15,align:'center'}];
 model.items.forEach((t,i)=>out.push({id:'item'+i,text:t,x:128,y:59+i*(model.items.length>4?17:35),size:11,align:'center',active:i===model.selected}));
 if(model.description)out.push({id:'description',text:model.description,x:128,y:174,size:10,align:'center'});
 if(model.items.length)out.push({id:'footer',text:model.footer??'A: CONFIRMA    B: CANCELA',x:128,y:211,size:9,align:'center'});
 return out;
}
function words(ctx,t,max){const arr=t.split(/\s+/),lines=[];let l='';for(const w of arr){const q=l?l+' '+w:w;if(l&&ctx.measureText(q).width>max){lines.push(l);l=w;}else l=q;}if(l)lines.push(l);return lines;}
// The renderer and simulated directional navigation share the same grid dimensions.
export function designColumns(id,layout,count){
 if(id==='01'&&['duas-colunas','original','optimized'].includes(layout))return 2;
 if(id==='04'&&layout==='grade')return Math.ceil(count/2);
 if(layout==='tres-colunas'||layout==='faixa')return count;
 return 1;
}
export function nextDesignSelection(id,layout,count,index,key){
 if(!count||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(key))return index;
 if(layout==='personalizada')return (index+(['ArrowLeft','ArrowUp'].includes(key)?-1:1)+count)%count;
 const columns=designColumns(id,layout,count),rows=Math.ceil(count/columns),row=Math.floor(index/columns),col=index%columns;
 if(key==='ArrowLeft'||key==='ArrowRight'){
  if(columns===1)return index;
  const width=Math.min(columns,count-row*columns);
  return row*columns+(col+(key==='ArrowLeft'?-1:1)+width)%width;
 }
 if(rows===1)return index;
 const nextRow=(row+(key==='ArrowUp'?-1:1)+rows)%rows;
 return Math.min(count-1,nextRow*columns+col);
}
export function renderDesign(ctx,id,model,d,image){
 const p=d.palette,layout=d.layout,custom=layout==='personalizada',layers=textLayers(model),drawn=[];
 const box=(x,y,w,h,fill=p.panel,stroke=p.border)=>{ctx.fillStyle=fill;ctx.fillRect(x,y,w,h);ctx.strokeStyle=stroke;ctx.strokeRect(x+.5,y+.5,w-1,h-1);};
 function label(layer,max=240,maxH=Infinity){
  const q=custom?{...layer,...d.positions[layer.id]}:layer;
  let size=Math.round(q.size*d.size/100),lines;
  const color=q.active?(custom?p.accent:p.selected):q.id==='title'?p.title:p.text;
  if(q.id==='footer'){const r=drawPreviewButtonFooter(ctx,q.text,{...q,size,maxWidth:max,font:d.font,shadow:d.shadow,color,shadowColor:p.shadow});if(r){drawn.push({...q,...r});return;}}
  do{ctx.font='bold '+size+'px '+designFontFamily(d.font);lines=words(ctx,q.text,max);if((lines.length*(size+2)-2<=maxH&&lines.every(l=>ctx.measureText(l).width<=max))||size<=6)break;size--;}while(true);
  ctx.textAlign=q.align;ctx.textBaseline='middle';
  const y=Number.isFinite(maxH)?q.y-(lines.length-1)*(size+2)/2:q.y;
  if(d.shadow){ctx.fillStyle=p.shadow;lines.forEach((t,i)=>ctx.fillText(t,q.x+1,y+1+i*(size+2),max));}
  ctx.fillStyle=color;lines.forEach((t,i)=>ctx.fillText(t,q.x,y+i*(size+2),max));
  const width=Math.min(max,Math.max(...lines.map(t=>ctx.measureText(t).width),8));drawn.push({...q,left:q.align==='center'?q.x-width/2:q.align==='right'?q.x-width:q.x,top:y-size/2,width,height:lines.length*(size+2)-2});
 }
 ctx.fillStyle=p.background;ctx.fillRect(0,0,256,224);
 if(custom){if(image){const w=image.width,h=image.height,r=d.fit==='cover'?Math.max(256/w,224/h):Math.min(256/w,224/h);ctx.drawImage(image,d.fit==='stretch'?0:(256-w*r)/2,d.fit==='stretch'?0:(224-h*r)/2,d.fit==='stretch'?256:w*r,d.fit==='stretch'?224:h*r);}layers.forEach(l=>label(l));return drawn;}
 // Geometric motifs are new artwork, never a captured game screen.
 if(d.theme==='estadio'){ctx.strokeStyle=p.border;ctx.globalAlpha=.25;ctx.strokeRect(9,9,238,206);ctx.beginPath();ctx.moveTo(128,9);ctx.lineTo(128,215);ctx.stroke();ctx.beginPath();ctx.arc(128,112,46,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1;}
 else if(d.theme==='transmissao'){for(let i=0;i<224;i+=12){ctx.fillStyle=p.header;ctx.globalAlpha=.22;ctx.fillRect(0,i,256,2);}ctx.globalAlpha=1;}
 else if(d.theme==='arcade'){ctx.fillStyle=p.border;ctx.globalAlpha=.2;for(let x=0;x<256;x+=16)for(let y=0;y<224;y+=16)ctx.fillRect(x,y,2,2);ctx.globalAlpha=1;}
 else if(d.theme==='placar'){ctx.fillStyle=p.header;for(let y=0;y<224;y+=5)ctx.fillRect(0,y,256,1);}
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
 if(model.description&&!(id==='02'&&layout==='lateral')){box(12,158,232,42,p.header);label({...layers.find(l=>l.id==='description'),y:179},220,34);}
 const f=layers.find(l=>l.id==='footer');if(f)label(f,240,18);return drawn;
}

export function installScreenDesigns({getProject,getFile,onStatus,drawNative=()=>false}){
 const instances=new Map();
 const make=(tag,text)=>{const e=document.createElement(tag);if(text)e.textContent=text;return e;};
 for(const [id,s] of Object.entries(DESIGN_SCREENS)){
  const host=document.getElementById('design'+id);if(!host)continue;
  const shared=['01','02'].includes(id),nativeMode=layout=>shared&&['original','optimized'].includes(layout);
  const prefix=id==='01'?'menu':'screenOpenGame';
  const card=make(shared?'div':'details');card.className=shared?'unified-design-controls':'card design-card';card.open=true;if(!shared)card.append(make('summary','Layout e cores · '+s.title));
  const body=make('div');body.className=shared?'':'card-body';card.append(body);(shared?document.getElementById(prefix+'DesignControls')??host:host).append(card);
  const grid=make('div');grid.className=shared?'design-grid unified-design-grid':'design-grid';body.append(grid);const controls=make('div'),view=make('div');grid.append(controls,view);
  const field=(label,el,parent=controls)=>{const l=make('label',label);l.append(el);parent.append(l);return el;};
  const select=(label,opts,parent)=>{const e=make('select');for(const [v,t]of opts){const o=make('option',t);o.value=v;e.append(o);}return field(label,e,parent);};
  const layout=select('Layout', [['original','Original'],...(shared?[['optimized','Otimizada']]:[]),...s.layouts.map(k=>[k,names[k]]),['personalizada','Personalizada']],shared?host:controls);
  const theme=select('Tema',Object.entries(themeNames));const inherit=make('input');inherit.type='checkbox';if(id!=='01')field('Herdar cores do menu principal',inherit);
  const fonts=field('Fonte da prévia',createDesignFontSelect());fonts.parentElement.append(make('small','Usa a fonte instalada no computador ou o padrão do grupo.'));
  const size=make('input');size.type='range';size.min=70;size.max=140;field('Tamanho de fonte (%)',size);const shadow=make('input');shadow.type='checkbox';field('Sombra de texto',shadow);
  const colors=make('div');colors.className='design-colors';controls.append(colors);const colorInputs={};
  for(const [key,name]of Object.entries(COLOR_LABELS)){const e=make('input');e.type='color';colorInputs[key]=field(name,e,colors);}
  const resetColors=make('button','Restaurar cores do tema');resetColors.type='button';controls.append(resetColors);
  const custom=make('div');custom.className='design-custom';controls.append(custom);const upload=make('input');upload.type='file';upload.accept='image/png,image/jpeg,image/webp,image/bmp';field('Imagem de fundo',upload,custom);
  const clearImage=make('button','Remover imagem');clearImage.type='button';custom.append(clearImage);
  custom.append(make('p','Arraste o texto na prévia ou informe X e Y.'));
  const fit=select('Enquadramento',[['contain','Conter'],['cover','Preencher'],['stretch','Esticar']],custom);
  const layer=select('Elemento de texto',[],custom),coords={};for(const [k,l,min,max]of [['x','X',0,256],['y','Y',0,224],['size','Tamanho',6,40]]){const e=make('input');e.type='number';e.min=min;e.max=max;coords[k]=field(l,e,custom);}
  const align=select('Alinhamento',[['left','Esquerda'],['center','Centro'],['right','Direita']],custom);
  const resetPositions=make('button','Restaurar posições');resetPositions.type='button';custom.append(resetPositions);
  const canvas=shared?document.getElementById(prefix+'Preview'):make('canvas');canvas.width=256;canvas.height=224;canvas.tabIndex=0;canvas.setAttribute('aria-label','Prévia personalizável de '+s.title);if(!shared)view.append(canvas);
  const context=id==='04'?select('Contexto da chamada',[['league','Liga Curta · 1 a 6'],['tournament','Torneio Curto · 1 a 8']],view):null;
  const selected=shared?document.getElementById(prefix+'Selection'):select('Seleção simulada',[],view);const navigationHint=make('p');navigationHint.className='hint';view.append(navigationHint);const notice=make('p');notice.className='hint';view.append(notice);const reset=make('button','Restaurar design original');reset.type='button';view.append(reset);
  let activeProject=null,image=null,imageSrc=null,hit=[],model=null,drag=null;
  const current=()=>screenDesign(getProject()?.changes,id);
  const update=patch=>{const p=getProject();if(!p)return;try{writeScreenDesign(p.changes,id,{...current(),...patch});refresh();if(id==='01')for(const [key,other]of instances)if(key!=='01')other.refresh();onStatus(nativeMode(current().layout)?'Modo de prévia selecionado. Os ajustes nativos do projeto continuam disponíveis.':'Design de tela salvo no projeto em edição (prévia; não aplicado à ROM).');}catch(e){onStatus(e.message);}};
  function position(){const l=textLayers(model).find(l=>l.id===layer.value);return l?{...l,...current().positions[l.id]}:null;}
  function syncPosition(){const p=position();for(const [k,e]of Object.entries(coords))e.value=p?.[k]??'';align.value=p?.align??'center';}
  function draw(){const p=getProject();if(!p){canvas.getContext('2d').clearRect(0,0,256,224);return;}const d=effectiveDesign(p.changes,id),ctx=canvas.getContext('2d');model=designModel(id,d.layout==='original'&&shared?{changes:{}}:p,Number(selected.value)||0,context?.value);hit=[];
   if(nativeMode(d.layout)){try{if(drawNative(id,d.layout))return;const rom=splitRom(getFile()).rom,scene=id==='01'?deluxeMainMenuScene(rom,d.layout==='original'?undefined:p.changes.mainMenu,model.selected):deluxeScreenScene(rom,'open-game',d.layout==='original'?{changes:{}}:p,model.selected);const frame=ctx.createImageData(256,224);frame.data.set(scene.rgba);ctx.putImageData(frame,0,0);return;}catch(e){notice.textContent='Prévia nativa indisponível: '+e.message;return;}}
   if(shared)drawNative(id,'experimental');
   hit=renderDesign(ctx,id,model,d,image);
  }
  function refresh(){const p=getProject(),d=current();if(p!==activeProject){activeProject=p;selected.value='0';}for(const el of controls.querySelectorAll('input,select,button'))el.disabled=!p;layout.disabled=!p;reset.disabled=selected.disabled=!p;if(context)context.disabled=!p;if(!p){draw();return;}
   layout.value=d.layout;theme.value=d.theme;inherit.checked=d.inherit;fonts.value=d.font;size.value=d.size;shadow.checked=d.shadow;fit.value=d.fit;custom.hidden=d.layout!=='personalizada';const effective=effectiveDesign(p.changes,id);for(const [k,e]of Object.entries(colorInputs))e.value=effective.palette[k];const native=nativeMode(d.layout);for(const e of [theme,inherit,fonts,size,shadow,resetColors,...Object.values(colorInputs)])e.disabled=native;if(shared){for(const el of controls.children)if(el!==layout.parentElement&&el!==custom)el.hidden=native;const scale=document.getElementById('menuScale');if(id==='01'&&scale){scale.parentElement.hidden=d.layout!=='optimized';}}
   const prev=Number(selected.value)||0;model=designModel(id,d.layout==='original'&&shared?{changes:{}}:p,0,context?.value);selected.replaceChildren();model.items.forEach((t,i)=>{const o=make('option',t);o.value=i;selected.append(o);});selected.value=String(Math.min(prev,Math.max(0,model.items.length-1)));selected.parentElement.hidden=!model.items.length;
   model=designModel(id,d.layout==='original'&&shared?{changes:{}}:p,Number(selected.value)||0,context?.value);const previous=layer.value;layer.replaceChildren();for(const l of textLayers(model)){const o=make('option',l.text);o.value=l.id;layer.append(o);}if([...layer.options].some(o=>o.value===previous))layer.value=previous;syncPosition();
   const columns=designColumns(id,d.layout,model.items.length);navigationHint.textContent=d.layout==='personalizada'||(id==='01'&&d.layout==='original')||columns>1&&columns<model.items.length?'Na prévia: use as setas para mudar a opção.':columns>1?'Na prévia: ← / → para mudar a opção.':'Na prévia: ↑ / ↓ para mudar a opção.';
   notice.textContent=native?d.layout==='original'?'Original: referência da ROM-base, sem as alterações do projeto.':'Otimizada: prévia nativa com os textos e ajustes do projeto.':d.layout==='original'?'Original preservado na ROM. Seleção representada apenas de forma esquemática nesta etapa.':'Design experimental: cores, posições e imagem serão salvas no projeto; ainda não são gravadas na ROM.';
   if(imageSrc!==d.image){imageSrc=d.image;image=null;if(d.image){const img=new Image();img.onload=()=>{if(imageSrc===d.image){image=img;draw();}};img.src=d.image;}}draw();
  }
  layout.onchange=()=>update({layout:layout.value});theme.onchange=()=>update({theme:theme.value});inherit.onchange=()=>update({inherit:inherit.checked});fonts.onchange=()=>update({font:fonts.value});size.oninput=()=>update({size:Number(size.value)});shadow.onchange=()=>update({shadow:shadow.checked});fit.onchange=()=>update({fit:fit.value});
  for(const [k,e]of Object.entries(colorInputs))e.oninput=()=>update({colors:{...current().colors,[k]:e.value}});
  clearImage.onclick=()=>update({image:null});resetColors.onclick=()=>update({colors:{}});resetPositions.onclick=()=>update({positions:{}});reset.onclick=()=>{resetScreenDesign(getProject().changes,id);if(shared)writeScreenDesign(getProject().changes,id,screenDesign({},id));refresh();if(id==='01')for(const other of instances.values())other.refresh();};
  selected.onchange=refresh;if(context)context.onchange=refresh;layer.onchange=syncPosition;
  function movePosition(patch){const old=position();if(!old)return;update({positions:{...current().positions,[old.id]:{x:old.x,y:old.y,size:old.size,align:old.align,...patch}}});}
  for(const [k,e]of Object.entries(coords))e.onchange=()=>{if(e.value!=='')movePosition({[k]:Math.max(Number(e.min),Math.min(Number(e.max),Math.round(Number(e.value))))});};align.onchange=()=>movePosition({align:align.value});
  upload.onchange=async()=>{const f=upload.files[0],p=getProject();if(!f||!p)return;try{const img=await createImageBitmap(f),c=make('canvas');const r=Math.min(1,256/img.width,224/img.height);c.width=Math.max(1,Math.round(img.width*r));c.height=Math.max(1,Math.round(img.height*r));c.getContext('2d').drawImage(img,0,0,c.width,c.height);img.close();if(getProject()===p)update({image:c.toDataURL('image/png')});}catch(e){onStatus('Imagem não importada: '+e.message);}finally{upload.value='';}};
  const point=e=>{const b=canvas.getBoundingClientRect();return {x:(e.clientX-b.left)*256/b.width,y:(e.clientY-b.top)*224/b.height};};
  canvas.onpointerdown=e=>{if(!getProject())return;const q=point(e),l=[...hit].reverse().find(l=>q.x>=l.left&&q.x<=l.left+l.width&&q.y>=l.top&&q.y<=l.top+l.height);if(l&&current().layout!=='personalizada'){if(/^item[0-7]$/.test(l.id)){selected.value=l.id.slice(4);refresh();}return;}if(l){layer.value=l.id;syncPosition();drag={dx:q.x-l.x,dy:q.y-l.y};canvas.setPointerCapture(e.pointerId);}};
  canvas.onpointermove=e=>{if(!drag)return;const q=point(e);movePosition({x:Math.max(0,Math.min(256,Math.round(q.x-drag.dx))),y:Math.max(0,Math.min(224,Math.round(q.y-drag.dy)))});};canvas.onpointerup=canvas.onpointercancel=()=>{drag=null;};canvas.onkeydown=e=>{if(!model?.items.length||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();const next=nextDesignSelection(id,current().layout,model.items.length,Number(selected.value),e.key);if(next!==Number(selected.value)){selected.value=String(next);refresh();}};
  instances.set(id,{refresh,draw});refresh();
 }
 return {render(){for(const instance of instances.values())instance.refresh();},draw(id){const instance=instances.get(id);if(!instance)return false;instance.refresh();return true;}};
}
