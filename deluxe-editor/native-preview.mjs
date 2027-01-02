import {buildDeluxeProject} from '../src/core/deluxe-project.mjs';
// Local-only capture. The ROM is compiled using the same builder as the
// export action, but remains in memory and is sent only to localhost.
export function nativePreviewBytes(rom){
 if(!(rom instanceof Uint8Array))throw Error('ROM compilada inválida.');
 const offset=rom.length%0x8000===512?512:0;
 if(![0x200000,0x400000,0x800000].includes(rom.length-offset))throw Error('A captura exige uma ROM de 2, 4 ou 8 MB.');
 return rom.subarray(offset);
}
export function mountNativePreview({host,canvas,project,file,getProject=()=>project,getFile=()=>file,scene,phase=()=>0,autoRefresh=true}){
 const doc=host.ownerDocument,make=(tag,t)=>{const e=doc.createElement(tag);if(t!==undefined)e.textContent=t;return e;};
 const button=make('button','Capturar no SNES');button.type='button';
 const back=make('button','Voltar à prévia editável');back.type='button';back.hidden=true;
 const hint=make('p','Captura real opcional: requer o núcleo Snes9x local, configurado no servidor.');hint.className='hint';
 const image=make('img');image.alt='Quadro capturado diretamente do SNES emulado';image.width=256;image.height=224;image.hidden=true;image.style.imageRendering='pixelated';image.style.width='100%';image.style.height='auto';
 const play=make('button','Reproduzir sequência');play.type='button';play.hidden=true;
 const frame=make('select');frame.hidden=true;frame.setAttribute('aria-label','Quadro da celebração');
 const auto=make('input');auto.type='checkbox';const autoLabel=make('label','Atualizar captura automaticamente após alterações');autoLabel.append(auto);
 canvas.parentElement.append(image);host.append(button,back,play,frame,autoLabel,hint);autoLabel.hidden=!autoRefresh;
 let generation=0,data=null,running=false,timer=null,refreshTimer=null,pending=false;
 function schedule(){if(!auto.checked||host.isConnected===false)return;pending=true;if(refreshTimer!==null)clearTimeout(refreshTimer);refreshTimer=setTimeout(()=>{refreshTimer=null;if(host.isConnected===false||!auto.checked){pending=false;return;}if(!running){pending=false;button.onclick();}},1200);}
 function stop(){if(timer!==null)clearInterval(timer);timer=null;play.textContent='Reproduzir sequência';}
 function restore(message){stop();generation++;data=null;image.hidden=true;image.removeAttribute('src');canvas.hidden=false;back.hidden=frame.hidden=play.hidden=true;if(message)hint.textContent=message;}
 function display(){if(!data)return;const f=data.frames[Number(frame.value)||0];if(!f)return;image.src='data:image/png;base64,'+f.png;image.hidden=false;canvas.hidden=true;back.hidden=false;}
 button.onclick=async()=>{
  if(running)return;
  pending=false;const id=++generation;running=true;button.disabled=true;hint.textContent='Compilando e iniciando a captura real…';
  try{
   const api='/api/native-preview';
   const availability=await fetch(api,{cache:'no-store'}).then(r=>r.json());
   if(!availability.available)throw Error('Configure ISSSD_SNES_CORE com o núcleo Snes9x libretro e reinicie o servidor.');
   const p=Number(phase()),current=getProject(),base=getFile();if(!current||!base)throw Error('Abra a ROM e o projeto antes de capturar.');const built=await buildDeluxeProject(base,structuredClone(current));
   if(id!==generation)return;
   if(['password','defeat','victory','menu','bracket','group'].includes(scene)&&!built.championshipApplied)throw Error('Configure e aplique a Copa do Mundo para capturar essa tela.');
   const res=await fetch(api+'?scene='+encodeURIComponent(scene)+'&phase='+p,{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:nativePreviewBytes(built.rom)});
   const value=await res.json();
   if(!res.ok)throw Error(value.error||'Falha na captura.');
   if(id!==generation)return;
   if(value.scene!==scene||!value.frames?.length)throw Error('Resposta de captura inválida.');
   data=value;frame.replaceChildren();for(const [i,f]of value.frames.entries()){const o=make('option','Quadro '+(i+1)+' · '+((f.frame-value.frames[0].frame)/60).toFixed(1)+' s');o.value=String(i);frame.append(o);}frame.value='0';frame.hidden=play.hidden=value.frames.length<=1;
   display();hint.textContent='Imagem real da ROM compilada, em uma rota de exemplo. A captura não altera o projeto.';
  }catch(e){if(id===generation){restore('Captura indisponível: '+e.message);}}
  finally{running=false;button.disabled=false;if(pending)schedule();}
 };
 frame.onchange=()=>{stop();display();};
 play.onclick=()=>{if(!data||data.frames.length<2)return;if(timer!==null){stop();return;}frame.value='0';display();play.textContent='Pausar sequência';timer=setInterval(()=>{if(host.isConnected===false||!data){stop();return;}const next=Number(frame.value)+1;if(next>=data.frames.length){stop();return;}frame.value=String(next);display();},Math.max(100,(data.sampleInterval||60)*1000/60));};back.onclick=()=>{auto.checked=false;pending=false;restore('Prévia editável. Capture novamente para ver a ROM atual.');};
 auto.onchange=()=>{if(auto.checked)schedule();else{pending=false;if(refreshTimer!==null)clearTimeout(refreshTimer);refreshTimer=null;}};
 return ()=>{restore('Configuração alterada. Capture novamente para ver a ROM atual.');schedule();};
}
