const number=new Intl.NumberFormat('pt-BR');
const fmt=n=>number.format(n);
const bytes=n=>fmt(n)+' B';
function node(tag,text){
 const el=document.createElement(tag);
 if(text!==undefined)el.textContent=text;
 return el;
}
function metric(title,n,total){
 const card=node('div');
 card.append(node('span',title),node('strong',bytes(n)));
 if(total){
  const bar=node('progress');
  bar.max=total;bar.value=n;bar.setAttribute('aria-label',title);
  card.append(bar);
 }
 return card;
}
export function installSpacePanel(getState){
 const $=id=>document.getElementById(id);
 const panel=$('romSpace');
 if(!panel||typeof window==='undefined'||!window.addEventListener)return ()=>{};
 const status=$('spaceState'),total=$('spaceTotal'),metrics=$('spaceMetrics'),releases=$('spaceReleases'),body=$('spaceRows');
 let lastFile,lastJSON,worker,timer,running=false,version=0;
 function clear(){
  total.textContent='';metrics.replaceChildren();releases.textContent='';body.replaceChildren();
 }
 function draw(data,partial){
  const expanded=data.size>=0x400000;
  total.textContent=bytes(data.free)+' livres para alocação · '+data.size/1048576+' MiB';
  metrics.replaceChildren(metric('Reserva comum livre',data.sharedFree,data.reclaimed),
   metric(expanded?'Expansão livre até 4 MiB':'Disponível se expandir para 4 MiB',data.expansionFree,data.expansionCapacity),
   metric('Maior bloco livre',data.largest));
  if(data.size>0x400000)metrics.append(metric('Áudio exclusivo acima de 4 MiB',data.voiceReservation));
  releases.textContent=data.releases.map(r=>r.label+' +'+bytes(r.bytes)).join('  ·  ');
  if(data.size>0x400000)releases.append(node('p','A área adicional de áudio e espelhamento é exclusiva e não entra no saldo livre.'));
  const rows=data.rows.map(row=>{
   const tr=node('tr');
   tr.append(node('td',row.label),...[row.shared,row.expansion,row.replaced].map(n=>node('td',n?fmt(n):'—')));
   return tr;
  });
  if(!rows.length){
   const tr=node('tr'),td=node('td',partial?'Analisando alterações…':'Nenhuma alteração ocupa espaço.');
   td.colSpan=4;tr.append(td);rows.push(tr);
  }
  body.replaceChildren(...rows);
  status.textContent=partial?'Parcial · calculando gráficos e áudio…':'Atualizado';
  panel.setAttribute('aria-busy',String(partial));
 }
 function update(){
  const {file,project}=getState();
  const json=file&&project?JSON.stringify(project):null;
  if(file===lastFile&&json===lastJSON)return;
  if(running||file!==lastFile||!json){worker?.terminate();worker=null;}
  lastFile=file;lastJSON=json;
  const current=++version;
  running=false;
  panel.hidden=!json;
  clear();
  if(!json)return;
  panel.setAttribute('aria-busy','true');
  status.textContent='Calculando…';
  running=true;
  function finish({partial,report,error}){
   if(current!==version)return;
   if(partial){draw(partial,true);return;}
   running=false;
   if(error){
    worker?.terminate();worker=null;
    clear();panel.setAttribute('aria-busy','false');
    status.textContent='Cálculo indisponível · '+error;lastJSON=undefined;
   }else draw(report,false);
  }
  if(typeof Worker==='undefined'||typeof OffscreenCanvas==='undefined'){
   import('../src/core/deluxe-project.mjs').then(({analyzeDeluxeSpace})=>
    analyzeDeluxeSpace(file,JSON.parse(json),{canvasFactory:(w,h)=>{
     const c=node('canvas');c.width=w;c.height=h;return c;
    }})).then(report=>finish({report})).catch(e=>finish({error:e.message}));
   return;
  }
  try{
   worker??=new Worker(new URL('./space-worker.mjs',import.meta.url),{type:'module'});
   worker.onmessage=e=>finish(e.data);
   worker.onerror=e=>finish({error:e.message||'Falha ao iniciar análise.'});
   worker.onmessageerror=()=>finish({error:'Falha ao receber a análise.'});
   worker.postMessage({file,json});
  }catch(e){finish({error:e.message});}
 }
 function schedule(){
  clearTimeout(timer);timer=setTimeout(update,300);
 }
 for(const event of ['input','change','click','drop','pointerup','keyup']){
  window.addEventListener(event,e=>{
   if(!panel.contains(e.target)&&!e.target.closest?.('nav'))schedule();
  },true);
 }
 // Asynchronous imports and presets finish after their initiating DOM event.
 if(typeof MutationObserver!=='undefined'){
  const observer=new MutationObserver(schedule);
  for(const el of document.querySelectorAll('#status,main [role="status"],main [id$="Status"]')){
   observer.observe(el,{childList:true,characterData:true,subtree:true});
  }
 }
 panel.addEventListener('toggle',()=>{if(panel.open)schedule();});
 schedule();
 return schedule;
}
