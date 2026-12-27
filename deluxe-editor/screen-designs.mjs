import {designModel,designColumns,nextDesignSelection,renderDesign,textLayers} from '../src/core/deluxe-menu-design-renderer.mjs';
export {designModel,designColumns,nextDesignSelection,renderDesign};
import {createDesignFontSelect} from './design-font-select.mjs';
import {DESIGN_SCREENS,MATCH_DESIGN_SCREENS,SHARED_NATIVE_DESIGNS,DESIGN_PALETTES,COLOR_LABELS,screenDesign,effectiveDesign,writeScreenDesign,resetScreenDesign,playerCountLimit} from '../src/core/deluxe-screen-designs.mjs';
import {deluxeScreenModel,deluxeScreenScene} from '../src/core/deluxe-screen-scenes.mjs';
import {deluxeMainMenuScene} from '../src/core/deluxe-main-menu-scene.mjs';
import {deluxeTeamFlag} from '../src/core/deluxe-team-preview.mjs';
import {DELUXE_TEAMS} from '../src/core/deluxe-team-catalog.mjs';
import {readDeluxeStadiumData} from '../src/core/deluxe-stadium-data.mjs';
import {splitRom} from '../src/core/deluxe-project.mjs';

const names={'original':'Original','personalizada':'Personalizada','duas-colunas':'Duas colunas',lateral:'Painel lateral',lista:'Lista vertical','tres-colunas':'Três colunas',grade:'Grade',faixa:'Faixa horizontal',confronto:'Confronto',comparativo:'Comparativo',compacto:'Compacto','painel-lateral':'Painel lateral','estadio-destaque':'Estádio em destaque',transmissao:'Transmissão',ficha:'Ficha da partida'};
const themeNames={estadio:'Estádio',transmissao:'Transmissão',arcade:'Arcade',classico:'Clássico',placar:'Placar'};
export function installScreenDesigns({getProject,getFile,onStatus,drawNative=()=>false}){
 const instances=new Map();
 const make=(tag,text)=>{const e=document.createElement(tag);if(text)e.textContent=text;return e;};
 for(const [id,s] of Object.entries(DESIGN_SCREENS)){
  const host=document.getElementById('design'+id);if(!host)continue;
  const match=Object.hasOwn(MATCH_DESIGN_SCREENS,id),shared=SHARED_NATIVE_DESIGNS.includes(id),nativeMode=layout=>shared&&['original','optimized'].includes(layout);
  const prefix=id==='01'?'menu':match?'screen'+MATCH_DESIGN_SCREENS[id].split('-').map(s=>s[0].toUpperCase()+s.slice(1)).join(''):'screenOpenGame';
  const card=make(shared?'div':'details');card.className=shared?'unified-design-controls':'card design-card';card.open=true;if(!shared)card.append(make('summary','Layout e cores · '+s.title));
  const body=make('div');body.className=shared?'':'card-body';card.append(body);(shared?document.getElementById(prefix+'DesignControls')??host:host).append(card);
  const grid=make('div');grid.className=shared?'design-grid unified-design-grid':'design-grid';body.append(grid);const controls=make('div'),view=make('div');grid.append(controls,view);
  const field=(label,el,parent=controls)=>{const l=make('label',label);l.append(el);parent.append(l);return el;};
  const select=(label,opts,parent)=>{const e=make('select');for(const [v,t]of opts){const o=make('option',t);o.value=v;e.append(o);}return field(label,e,parent);};
  const layout=select('Layout', [['original','Original'],...(shared?[['optimized','Otimizada']]:[]),...s.layouts.map(k=>[k,names[k]]),['personalizada','Personalizada']],shared?host:controls);
  const theme=select('Tema',Object.entries(themeNames));const inherit=make('input');inherit.type='checkbox';if(id!=='01')field('Herdar cores do menu principal',inherit);
  const fonts=field('Fonte',createDesignFontSelect());fonts.parentElement.append(make('small','Usa a fonte instalada no computador ou o padrão do grupo.'));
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
  const simulation=make('div');simulation.className='design-simulation';if(match)controls.append(simulation);
  const sim={},simControls={};const simField=(key,label,values,initial)=>{const el=select(label,values.map((v,i)=>[String(i),v]),simulation);el.value=String(initial);simControls[key]=el;sim[key]=initial;el.onchange=()=>{sim[key]=Number(el.value);refresh();};};
  if(id==='06'){for(const side of ['home','away']){const name=side==='home'?'1P':'CPU';simField(side+'Condition','Condição · '+name,['1','2','3','4','5'],2);simField(side+'Keeper','Nível do goleiro · '+name,['1','2','3','4','5'],2);}simField('swap','Controles',['1P × CPU','CPU × 1P'],0);simField('homeCount','Jogadores · 1P',['7','8','9','10','11'],4);simField('awayCount','Jogadores · CPU',['7','8','9','10','11'],4);}
  if(['08','09'].includes(id)){simField('stadium','Estádio na simulação',['Japão','E.U.A.','Espanha','Itália','Inglaterra','Alemanha','Brasil','Nigéria'],1);simField('weather','Clima na simulação',['Neve','Sol','Chuva'],1);}
  if(id==='09'){simField('referee','Árbitro na simulação',['Heinz','Carlos','Hasega','Cachorro'],3);simField('duration','Minutos por tempo na simulação',['3','5','7','1'],1);}
  const teamSelects={};if(['06','07','09'].includes(id))for(const [key,label]of [['homeTeam','Equipe 1 na simulação'],['awayTeam','Equipe 2 na simulação']]){const e=select(label,[],simulation);teamSelects[key]=e;e.onchange=()=>{sim[key]=Number(e.value);refresh();};}
  let activeProject=null,image=null,imageSrc=null,hit=[],model=null,drag=null;
  const current=()=>screenDesign(getProject()?.changes,id);
  const update=patch=>{const p=getProject();if(!p)return;try{writeScreenDesign(p.changes,id,{...current(),...patch});refresh();if(id==='01')for(const [key,other]of instances)if(key!=='01')other.refresh();onStatus(nativeMode(current().layout)?'Modo de prévia selecionado. Os ajustes nativos do projeto continuam disponíveis.':match?'Design salvo no projeto em edição. Layout novo ainda não implementado na ROM.':'Design salvo no projeto em edição. Será aplicado ao gerar a ROM.');}catch(e){onStatus(e.message);}};
  function position(){const l=textLayers(model).find(l=>l.id===layer.value);return l?{...l,...current().positions[l.id]}:null;}
  function syncPosition(){const p=position();for(const [k,e]of Object.entries(coords))e.value=p?.[k]??'';align.value=p?.align??'center';}
  function draw(){const p=getProject();if(!p){canvas.getContext('2d').clearRect(0,0,256,224);return;}const d=effectiveDesign(p.changes,id),ctx=canvas.getContext('2d');model=designModel(id,d.layout==='original'&&shared?{changes:{}}:p,Number(selected.value)||0,context?.value,sim);hit=[];
   if(nativeMode(d.layout)){try{if(drawNative(id,d.layout))return;if(match)return;const rom=splitRom(getFile()).rom,scene=id==='01'?deluxeMainMenuScene(rom,d.layout==='original'?undefined:p.changes.mainMenu,model.selected):deluxeScreenScene(rom,'open-game',d.layout==='original'?{changes:{}}:p,model.selected);const frame=ctx.createImageData(256,224);frame.data.set(scene.rgba);ctx.putImageData(frame,0,0);return;}catch(e){notice.textContent='Prévia nativa indisponível: '+e.message;return;}}
   if(shared)drawNative(id,'experimental');
   if(['08','09'].includes(id)){try{const data=readDeluxeStadiumData(splitRom(getFile()).rom,model.stadium),art=make('canvas');art.width=data.imageWidth;art.height=data.imageHeight;const ac=art.getContext('2d'),frame=ac.createImageData(art.width,art.height);frame.data.set(data.rgba);ac.putImageData(frame,0,0);model.stadiumImage=art;}catch{}}

   if(match&&['06','07','09'].includes(id)){try{const rom=splitRom(getFile()).rom;model.teamImages=model.teamIds.map(i=>{const flag=deluxeTeamFlag(rom,p,i),a=make('canvas');a.width=flag.width;a.height=flag.height;const ac=a.getContext('2d'),frame=ac.createImageData(a.width,a.height);flag.pixels.forEach((index,j)=>{const c=flag.colors[index]??0;frame.data.set([c&31,c>>5&31,c>>10&31].map(v=>(v<<3)|(v>>2)).concat(255),j*4);});ac.putImageData(frame,0,0);return a;});}catch{}}
   hit=renderDesign(ctx,id,model,d,image);
  }
  function refresh(){const p=getProject(),d=current();if(p!==activeProject){activeProject=p;selected.value='0';if(p){const ts=p.changes.structure?.teams??DELUXE_TEAMS.map(name=>({name}));for(const [key,e]of Object.entries(teamSelects)){const i=ts.findIndex(t=>(key==='homeTeam'?/^(BRASIL|BRAZIL)$/i:/^(INGLATERRA|ENGLAND)$/i).test(t.name));sim[key]=i<0?(key==='homeTeam'?0:1):i;e.replaceChildren();ts.forEach((t,i)=>{const o=make('option',t.name);o.value=String(i);e.append(o);});e.value=String(sim[key]);}}}for(const el of controls.querySelectorAll('input,select,button'))el.disabled=!p;layout.disabled=!p;reset.disabled=selected.disabled=!p;if(context)context.disabled=!p;if(!p){draw();return;}
   layout.value=d.layout;theme.value=d.theme;inherit.checked=d.inherit;fonts.value=d.font;size.value=d.size;shadow.checked=d.shadow;fit.value=d.fit;custom.hidden=d.layout!=='personalizada';const effective=effectiveDesign(p.changes,id);for(const [k,e]of Object.entries(colorInputs))e.value=effective.palette[k];const native=nativeMode(d.layout);for(const e of [theme,inherit,fonts,size,shadow,resetColors,...Object.values(colorInputs)])e.disabled=native;if(shared){for(const el of controls.children)if(el!==layout.parentElement&&el!==custom)el.hidden=native;const nativeControls=document.getElementById(prefix+'NativeControls');if(nativeControls)nativeControls.hidden=d.layout!=='optimized';const scale=document.getElementById('menuScale');if(id==='01'&&scale){scale.parentElement.hidden=d.layout!=='optimized';}}
   const prev=Number(selected.value)||0;model=designModel(id,d.layout==='original'&&shared?{changes:{}}:p,0,context?.value,sim);selected.replaceChildren();model.items.forEach((t,i)=>{const o=make('option',t);o.value=i;selected.append(o);});selected.value=String(Math.min(prev,Math.max(0,model.items.length-1)));selected.parentElement.hidden=!model.items.length||(id==='06'&&native)||(id==='08'&&!model.hourEnabled&&!native);
   model=designModel(id,d.layout==='original'&&shared?{changes:{}}:p,Number(selected.value)||0,context?.value,sim);const previous=layer.value;layer.replaceChildren();for(const l of textLayers(model)){const o=make('option',l.text);o.value=l.id;layer.append(o);}if([...layer.options].some(o=>o.value===previous))layer.value=previous;syncPosition();
   const columns=designColumns(id,d.layout,model.items.length);navigationHint.textContent=d.layout==='personalizada'||(id==='01'&&d.layout==='original')||columns>1&&columns<model.items.length?'Na prévia: use as setas para mudar a opção.':columns>1?'Na prévia: ← / → para mudar a opção.':'Na prévia: ↑ / ↓ para mudar a opção.';
   if(match){simulation.hidden=native;navigationHint.textContent=native?'':id==='06'||id==='07'?'Selecione uma opção na prévia com as setas ou o seletor.':'Use os campos de simulação para comparar a composição.';}
   notice.textContent=native?d.layout==='original'?'Original: referência da ROM-base, sem as alterações do projeto.':'Otimizada: prévia nativa com os textos e ajustes do projeto.':d.layout==='original'?'Original preservado na ROM. Seleção representada apenas de forma esquemática nesta etapa.':match?'Rascunho visual: salvo no projeto. A ROM ainda usa o layout nativo e os ajustes implementados.':'Design experimental: será aplicado ao gerar a ROM. Valide no emulador.';
   if(imageSrc!==d.image){imageSrc=d.image;image=null;if(d.image){const img=new Image();img.onload=()=>{if(imageSrc===d.image){image=img;draw();}};img.src=d.image;}}draw();
  }
  layout.onchange=()=>update({layout:layout.value});theme.onchange=()=>update({theme:theme.value});inherit.onchange=()=>update({inherit:inherit.checked});fonts.onchange=()=>update({font:fonts.value});size.oninput=()=>update({size:Number(size.value)});shadow.onchange=()=>update({shadow:shadow.checked});fit.onchange=()=>update({fit:fit.value});
  for(const [k,e]of Object.entries(colorInputs))e.oninput=()=>update({colors:{...current().colors,[k]:e.value}});
  clearImage.onclick=()=>update({image:null});resetColors.onclick=()=>update({colors:{}});resetPositions.onclick=()=>update({positions:{}});reset.onclick=()=>{resetScreenDesign(getProject().changes,id);if(shared)writeScreenDesign(getProject().changes,id,{...screenDesign({},id),layout:'original'});refresh();if(id==='01')for(const other of instances.values())other.refresh();};
  selected.onchange=refresh;if(context)context.onchange=refresh;layer.onchange=syncPosition;
  function movePosition(patch){const old=position();if(!old)return;update({positions:{...current().positions,[old.id]:{x:old.x,y:old.y,size:old.size,align:old.align,...patch}}});}
  for(const [k,e]of Object.entries(coords))e.onchange=()=>{if(e.value!=='')movePosition({[k]:Math.max(Number(e.min),Math.min(Number(e.max),Math.round(Number(e.value))))});};align.onchange=()=>movePosition({align:align.value});
  upload.onchange=async()=>{const f=upload.files[0],p=getProject();if(!f||!p)return;try{const img=await createImageBitmap(f),c=make('canvas');const r=Math.min(1,256/img.width,224/img.height);c.width=Math.max(1,Math.round(img.width*r));c.height=Math.max(1,Math.round(img.height*r));c.getContext('2d').drawImage(img,0,0,c.width,c.height);img.close();if(getProject()===p)update({image:c.toDataURL('image/png')});}catch(e){onStatus('Imagem não importada: '+e.message);}finally{upload.value='';}};
  const point=e=>{const b=canvas.getBoundingClientRect();return {x:(e.clientX-b.left)*256/b.width,y:(e.clientY-b.top)*224/b.height};};
  canvas.onpointerdown=e=>{if(!getProject())return;const q=point(e),l=[...hit].reverse().find(l=>q.x>=l.left&&q.x<=l.left+l.width&&q.y>=l.top&&q.y<=l.top+l.height);if(l&&current().layout!=='personalizada'){if(id==='08'&&/^row[1-3]$/.test(l.id)){sim.weather=Number(l.id.slice(3))-1;simControls.weather.value=String(sim.weather);refresh();return;}if(id==='08'&&l.id==='row0'){sim.stadium=(sim.stadium+(q.x<l.x?7:1))%8;simControls.stadium.value=String(sim.stadium);refresh();return;}if(/^item(?:[0-9]|1[01])$/.test(l.id)){selected.value=l.id.slice(4);refresh();}return;}if(l){layer.value=l.id;syncPosition();drag={dx:q.x-l.x,dy:q.y-l.y};canvas.setPointerCapture(e.pointerId);}};
  canvas.onpointermove=e=>{if(!drag)return;const q=point(e);movePosition({x:Math.max(0,Math.min(256,Math.round(q.x-drag.dx))),y:Math.max(0,Math.min(224,Math.round(q.y-drag.dy)))});};canvas.onpointerup=canvas.onpointercancel=()=>{drag=null;};canvas.onkeydown=e=>{if(!model?.items.length||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();const next=nextDesignSelection(id,current().layout,model.items.length,Number(selected.value),e.key);if(next!==Number(selected.value)){selected.value=String(next);refresh();}};
  instances.set(id,{refresh,draw});refresh();
 }
 return {render(){for(const instance of instances.values())instance.refresh();},draw(id){const instance=instances.get(id);if(!instance)return false;instance.refresh();return true;}};
}
