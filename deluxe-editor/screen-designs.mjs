import {DESIGN_SCREENS,DESIGN_PALETTES,COLOR_LABELS,screenDesign,effectiveDesign,writeScreenDesign,resetScreenDesign,playerCountLimit} from '../src/core/deluxe-screen-designs.mjs';
import {PLUS_MAIN_MENU_IDS,PLUS_MAIN_MENU_ORIGINAL} from '../src/core/deluxe-main-menu.mjs';
import {deluxeScreenModel,deluxeScreenScene} from '../src/core/deluxe-screen-scenes.mjs';
import {deluxeMainMenuScene} from '../src/core/deluxe-main-menu-scene.mjs';
import {splitRom} from '../src/core/deluxe-project.mjs';

const names={'original':'Original','personalizada':'Personalizada','duas-colunas':'Duas colunas',lateral:'Painel lateral',cartoes:'Cartões',classico:'Composição clássica',placar:'Placar',lista:'Lista vertical','tres-colunas':'Três colunas',grade:'Grade',abas:'Abas com detalhe',letreiro:'Letreiro',faixa:'Faixa horizontal',painel:'Painel de seleção'};
const themeNames={estadio:'Estádio',transmissao:'Transmissão',arcade:'Arcade',classico:'Clássico',placar:'Placar'};
export function designModel(id,project,selected=0,context='league'){
 const c=project?.changes??{},footer='A: '+(c.buttonLabels?.confirm??'CONFIRMA')+'    B: '+(c.buttonLabels?.cancel??'CANCELA');
 if(id==='01')return {title:'MENU PRINCIPAL',footer,items:PLUS_MAIN_MENU_IDS.map(key=>(c.mainMenu?.texts?.[key]??PLUS_MAIN_MENU_ORIGINAL[key]).replace(/\n/g,' ')),selected};
 if(id==='02'){const {values:v}=deluxeScreenModel('open-game',project,selected);return {title:'JOGATINA',footer,items:[v.friendly,v.league,v.tournament],description:[v.friendlyHelp,v.leagueHelp,v.tournamentHelp][selected],selected};}
 if(id==='04'){const count=playerCountLimit(context);return {title:'NÚMERO DE JOGADORES',footer,items:Array.from({length:count},(_,i)=>String(i+1)),selected:Math.min(selected,count-1)};}
 return {title:id==='03'?'LIGA CURTA':'TORNEIO CURTO',items:[],selected:0};
}
function textLayers(model){
 const out=[{id:'title',text:model.title,x:128,y:23,size:15,align:'center'}];
 model.items.forEach((t,i)=>out.push({id:'item'+i,text:t,x:128,y:59+i*(model.items.length>4?17:35),size:11,align:'center',active:i===model.selected}));
 if(model.description)out.push({id:'description',text:model.description,x:128,y:174,size:10,align:'center'});
 if(model.items.length)out.push({id:'footer',text:model.footer??'A: CONFIRMA    B: CANCELA',x:128,y:211,size:9,align:'center'});
 return out;
}
function words(ctx,t,max){const arr=t.split(/\s+/),lines=[];let l='';for(const w of arr){const q=l?l+' '+w:w;if(l&&ctx.measureText(q).width>max){lines.push(l);l=w;}else l=q;}if(l)lines.push(l);return lines;}
export function renderDesign(ctx,id,model,d,image){
 const p=d.palette,layout=d.layout,custom=layout==='personalizada',layers=textLayers(model),drawn=[];
 const box=(x,y,w,h,fill=p.panel,stroke=p.border)=>{ctx.fillStyle=fill;ctx.fillRect(x,y,w,h);ctx.strokeStyle=stroke;ctx.strokeRect(x+.5,y+.5,w-1,h-1);};
 function label(layer,max=240){let q=custom?{...layer,...d.positions[layer.id]}:layer;let size=Math.round(q.size*d.size/100);ctx.font='bold '+size+'px '+d.font;ctx.textAlign=q.align;ctx.textBaseline='middle';const color=q.active?(custom?p.accent:p.selected):q.id==='title'?p.title:p.text;const lines=words(ctx,q.text,max);if(lines.length===1){while(ctx.measureText(lines[0]).width>max&&size>6){size--;ctx.font='bold '+size+'px '+d.font;}}
  if(d.shadow){ctx.fillStyle=p.shadow;lines.forEach((t,i)=>ctx.fillText(t,q.x+1,q.y+1+i*(size+2),max));}ctx.fillStyle=color;lines.forEach((t,i)=>ctx.fillText(t,q.x,q.y+i*(size+2),max));const width=Math.min(max,Math.max(...lines.map(t=>ctx.measureText(t).width),8));drawn.push({...q,left:q.align==='center'?q.x-width/2:q.align==='right'?q.x-width:q.x,top:q.y-size/2,width,height:lines.length*(size+2)});}
 ctx.fillStyle=p.background;ctx.fillRect(0,0,256,224);
 if(custom){if(image){const w=image.width,h=image.height,r=d.fit==='cover'?Math.max(256/w,224/h):Math.min(256/w,224/h);ctx.drawImage(image,d.fit==='stretch'?0:(256-w*r)/2,d.fit==='stretch'?0:(224-h*r)/2,d.fit==='stretch'?256:w*r,d.fit==='stretch'?224:h*r);}layers.forEach(l=>label(l));return drawn;}
 // Geometric motifs are new artwork, never a captured game screen.
 if(d.theme==='estadio'){ctx.strokeStyle=p.border;ctx.globalAlpha=.25;ctx.strokeRect(9,9,238,206);ctx.beginPath();ctx.moveTo(128,9);ctx.lineTo(128,215);ctx.stroke();ctx.beginPath();ctx.arc(128,112,46,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1;}
 else if(d.theme==='transmissao'){for(let i=0;i<224;i+=12){ctx.fillStyle=p.header;ctx.globalAlpha=.22;ctx.fillRect(0,i,256,2);}ctx.globalAlpha=1;}
 else if(d.theme==='arcade'){ctx.fillStyle=p.border;ctx.globalAlpha=.2;for(let x=0;x<256;x+=16)for(let y=0;y<224;y+=16)ctx.fillRect(x,y,2,2);ctx.globalAlpha=1;}
 else if(d.theme==='placar'){ctx.fillStyle=p.header;for(let y=0;y<224;y+=5)ctx.fillRect(0,y,256,1);}
 if(!model.items.length){
  if(d.theme==='estadio'){box(13,76,230,72,p.header,p.accent);ctx.fillStyle=p.icon;ctx.fillRect(22,82,212,2);ctx.fillRect(22,140,212,2);}
  else if(d.theme==='transmissao'){box(0,78,256,68,p.header,p.border);ctx.fillStyle=p.accent;ctx.fillRect(0,78,256,5);ctx.fillRect(0,141,256,5);}
  else if(d.theme==='arcade'){box(10,64,236,96,p.shadow,p.accent);box(17,71,222,82,p.header,p.border);}
  else if(d.theme==='classico'){box(24,77,208,70,p.panel,p.icon);ctx.strokeStyle=p.accent;ctx.strokeRect(28,81,200,62);}
  else{box(8,85,240,54,p.header,p.border);ctx.fillStyle=p.accent;ctx.fillRect(8,85,240,3);ctx.fillRect(8,136,240,3);}
  label({...layers[0],y:112,size:25},207);return drawn;
 }
 box(8,8,240,30,p.header);label(layers[0],231);
 const items=layers.filter(l=>l.id.startsWith('item')),n=items.length,maxH=model.description?103:147;
 let cols=1,rows=n;
 if(['duas-colunas','cartoes','grade','placar'].includes(layout)){cols=id==='04'&&layout==='grade'?4:2;rows=Math.ceil(n/cols);}
 if(['tres-colunas','faixa','abas'].includes(layout)){cols=n;rows=1;}
 let left=12,top=49,areaW=232,areaH=maxH;
 if(layout==='lateral'){areaW=125;box(145,49,99,maxH,p.header);label({...layers[0],x:194,y:83,size:12},90);}
 if(layout==='painel'){areaH=68;cols=4;rows=Math.ceil(n/cols);box(62,124,132,72,p.header,p.accent);label({...items[model.selected],id:'highlight',x:128,y:160,size:36,active:false});}
 if(layout==='classico'){left=44;areaW=168;}
 if(layout==='cartoes'){left=19;areaW=218;top=49;}
 if(layout==='placar'){left=28;areaW=200;top=55;areaH=130;}
 if(layout==='abas'){top=48;areaH=30;}
 if(layout==='faixa'){top=92;areaH=43;}
 if(layout==='tres-colunas'){top=68;areaH=70;}
 if(id==='02'&&layout==='grade'){top=49;rows=2;}
 if(id==='04'&&layout==='duas-colunas'){top=52;areaH=146;}
 if(id==='04'&&layout==='lista'){top=45;areaH=155;}

 const w=areaW/cols,h=Math.min(layout==='tres-colunas'?70:38,areaH/rows),gap=layout==='cartoes'?8:4;
 items.forEach((l,i)=>{const col=i%cols,row=Math.floor(i/cols),x=left+col*w+(id==='02'&&layout==='grade'&&i===2?w/2:0),y=top+row*h;box(x,y,w-gap,h-gap,l.active?p.accent:p.panel,l.active?p.title:p.border);if(layout==='placar'){ctx.fillStyle=l.active?p.selected:p.icon;ctx.fillRect(x+3,y+4,3,h-gap-8);}label({...l,x:x+(w-gap)/2,y:y+(h-gap)/2,size:n>5?10:12},w-gap-5);});
 if(model.description){const y=layout==='abas'?92:158,h=layout==='abas'?108:42;box(12,y,232,h,p.header);if(layout==='abas'){label({...items[model.selected],x:128,y:119,size:18,active:false},220);}label({...layers.find(l=>l.id==='description'),y:layout==='abas'?153:170},220);}
 const f=layers.find(l=>l.id==='footer');if(f)label(f,240);return drawn;
}

export function installScreenDesigns({getProject,getFile,onStatus}){
 const instances=new Map();
 const make=(tag,text)=>{const e=document.createElement(tag);if(text)e.textContent=text;return e;};
 for(const [id,s] of Object.entries(DESIGN_SCREENS)){
  const host=document.getElementById('design'+id);if(!host)continue;
  const card=make('details');card.className='card design-card';card.open=true;card.append(make('summary','Layout e cores · '+s.title));
  const body=make('div');body.className='card-body';card.append(body);host.append(card);
  const grid=make('div');grid.className='design-grid';body.append(grid);const controls=make('div'),view=make('div');grid.append(controls,view);
  const field=(label,el,parent=controls)=>{const l=make('label',label);l.append(el);parent.append(l);return el;};
  const select=(label,opts,parent)=>{const e=make('select');for(const [v,t]of opts){const o=make('option',t);o.value=v;e.append(o);}return field(label,e,parent);};
  const layout=select('Layout', [['original','Original'],...s.layouts.map(k=>[k,names[k]]),['personalizada','Personalizada']]);
  const theme=select('Tema',Object.entries(themeNames));const inherit=make('input');inherit.type='checkbox';if(id!=='01')field('Herdar cores do menu principal',inherit);
  const fonts=select('Fonte da prévia',[['sans-serif','Sem serifa'],['monospace','Monoespaçada'],['serif','Serifada']]);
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
  const canvas=make('canvas');canvas.width=256;canvas.height=224;canvas.tabIndex=0;canvas.setAttribute('aria-label','Prévia personalizável de '+s.title);view.append(canvas);
  const context=id==='04'?select('Contexto da chamada',[['league','Liga Curta · 1 a 6'],['tournament','Torneio Curto · 1 a 8']],view):null;
  const selected=select('Seleção simulada',[],view);const notice=make('p');notice.className='hint';view.append(notice);const reset=make('button','Restaurar design original');reset.type='button';view.append(reset);
  let activeProject=null,image=null,imageSrc=null,hit=[],model=null,drag=null;
  const current=()=>screenDesign(getProject()?.changes,id);
  const update=patch=>{const p=getProject();if(!p)return;try{writeScreenDesign(p.changes,id,{...current(),...patch});refresh();if(id==='01')for(const [key,other]of instances)if(key!=='01')other.refresh();onStatus('Design de tela salvo no projeto em edição (prévia; não aplicado à ROM).');}catch(e){onStatus(e.message);}};
  function position(){const l=textLayers(model).find(l=>l.id===layer.value);return l?{...l,...current().positions[l.id]}:null;}
  function syncPosition(){const p=position();for(const [k,e]of Object.entries(coords))e.value=p?.[k]??'';align.value=p?.align??'center';}
  function draw(){const p=getProject();if(!p){canvas.getContext('2d').clearRect(0,0,256,224);return;}const d=effectiveDesign(p.changes,id),ctx=canvas.getContext('2d');model=designModel(id,p,Number(selected.value)||0,context?.value);hit=[];
   if(d.layout==='original'&&['01','02'].includes(id)){try{const rom=splitRom(getFile()).rom,scene=id==='01'?deluxeMainMenuScene(rom,p.changes.mainMenu,model.selected):deluxeScreenScene(rom,'open-game',p,model.selected);const frame=ctx.createImageData(256,224);frame.data.set(scene.rgba);ctx.putImageData(frame,0,0);return;}catch(e){notice.textContent='Prévia nativa indisponível: '+e.message;}}
   hit=renderDesign(ctx,id,model,d,image);
  }
  function refresh(){const p=getProject(),d=current();if(p!==activeProject){activeProject=p;selected.value='0';}for(const el of controls.querySelectorAll('input,select,button'))el.disabled=!p;reset.disabled=selected.disabled=!p;if(context)context.disabled=!p;if(!p){draw();return;}
   layout.value=d.layout;theme.value=d.theme;inherit.checked=d.inherit;fonts.value=d.font;size.value=d.size;shadow.checked=d.shadow;fit.value=d.fit;custom.hidden=d.layout!=='personalizada';const effective=effectiveDesign(p.changes,id);for(const [k,e]of Object.entries(colorInputs))e.value=effective.palette[k];const native=d.layout==='original'&&['01','02'].includes(id);for(const e of [theme,inherit,fonts,size,shadow,resetColors,...Object.values(colorInputs)])e.disabled=native;
   const prev=Number(selected.value)||0;model=designModel(id,p,0,context?.value);selected.replaceChildren();model.items.forEach((t,i)=>{const o=make('option',t);o.value=i;selected.append(o);});selected.value=String(Math.min(prev,Math.max(0,model.items.length-1)));selected.parentElement.hidden=!model.items.length;
   model=designModel(id,p,Number(selected.value)||0,context?.value);const previous=layer.value;layer.replaceChildren();for(const l of textLayers(model)){const o=make('option',l.text);o.value=l.id;layer.append(o);}if([...layer.options].some(o=>o.value===previous))layer.value=previous;syncPosition();
   notice.textContent=d.layout==='original'?(['01','02'].includes(id)?'Original: usa o renderizador já existente. Para alterar as cores, escolha outro layout.':'Original preservado na ROM. Letreiro/seleção representados apenas de forma esquemática nesta etapa.'):'Design experimental: cores, posições e imagem serão salvas no projeto; ainda não são gravadas na ROM.';
   if(imageSrc!==d.image){imageSrc=d.image;image=null;if(d.image){const img=new Image();img.onload=()=>{if(imageSrc===d.image){image=img;draw();}};img.src=d.image;}}draw();
  }
  layout.onchange=()=>update({layout:layout.value});theme.onchange=()=>update({theme:theme.value});inherit.onchange=()=>update({inherit:inherit.checked});fonts.onchange=()=>update({font:fonts.value});size.oninput=()=>update({size:Number(size.value)});shadow.onchange=()=>update({shadow:shadow.checked});fit.onchange=()=>update({fit:fit.value});
  for(const [k,e]of Object.entries(colorInputs))e.oninput=()=>update({colors:{...current().colors,[k]:e.value}});
  clearImage.onclick=()=>update({image:null});resetColors.onclick=()=>update({colors:{}});resetPositions.onclick=()=>update({positions:{}});reset.onclick=()=>{resetScreenDesign(getProject().changes,id);refresh();if(id==='01')for(const other of instances.values())other.refresh();};
  selected.onchange=refresh;if(context)context.onchange=refresh;layer.onchange=syncPosition;
  function movePosition(patch){const old=position();if(!old)return;update({positions:{...current().positions,[old.id]:{x:old.x,y:old.y,size:old.size,align:old.align,...patch}}});}
  for(const [k,e]of Object.entries(coords))e.onchange=()=>{if(e.value!=='')movePosition({[k]:Math.max(Number(e.min),Math.min(Number(e.max),Math.round(Number(e.value))))});};align.onchange=()=>movePosition({align:align.value});
  upload.onchange=async()=>{const f=upload.files[0],p=getProject();if(!f||!p)return;try{const img=await createImageBitmap(f),c=make('canvas');const r=Math.min(1,256/img.width,224/img.height);c.width=Math.max(1,Math.round(img.width*r));c.height=Math.max(1,Math.round(img.height*r));c.getContext('2d').drawImage(img,0,0,c.width,c.height);img.close();if(getProject()===p)update({image:c.toDataURL('image/png')});}catch(e){onStatus('Imagem não importada: '+e.message);}finally{upload.value='';}};
  const point=e=>{const b=canvas.getBoundingClientRect();return {x:(e.clientX-b.left)*256/b.width,y:(e.clientY-b.top)*224/b.height};};
  canvas.onpointerdown=e=>{if(!getProject())return;const q=point(e),l=[...hit].reverse().find(l=>q.x>=l.left&&q.x<=l.left+l.width&&q.y>=l.top&&q.y<=l.top+l.height);if(l&&current().layout!=='personalizada'){if(/^item[0-7]$/.test(l.id)){selected.value=l.id.slice(4);refresh();}return;}if(l){layer.value=l.id;syncPosition();drag={dx:q.x-l.x,dy:q.y-l.y};canvas.setPointerCapture(e.pointerId);}};
  canvas.onpointermove=e=>{if(!drag)return;const q=point(e);movePosition({x:Math.max(0,Math.min(256,Math.round(q.x-drag.dx))),y:Math.max(0,Math.min(224,Math.round(q.y-drag.dy)))});};canvas.onpointerup=canvas.onpointercancel=()=>{drag=null;};canvas.onkeydown=e=>{if(!model?.items.length||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();const n=model.items.length,step=['ArrowLeft','ArrowUp'].includes(e.key)?-1:1;selected.value=String((Number(selected.value)+step+n)%n);refresh();};
  instances.set(id,{refresh,draw});refresh();
 }
 return {render(){for(const instance of instances.values())instance.refresh();},draw(id){instances.get(id)?.refresh();}};
}
