import {drawHudFace} from '../src/core/deluxe-hud-faces.mjs';
import {lowerWindowTable,hudColors,stretch,lowerOptions,miniGlyph,wideGlyph,positionTiles} from '../src/core/deluxe-lower-hud.mjs';

export function installMatchHuds(getProject,redraw,status,refreshPlayers=()=>{}){
 const root=document.getElementById('matchHuds');
 if(!root)return ()=>{};
 const names=document.getElementById('internalNames');
 const faces=document.getElementById('conditionFaces');
 faces?.addEventListener('change',()=>{
  const p=getProject();if(!p)return;
  if(faces.checked)p.changes.conditionFaces=true;
  else delete p.changes.conditionFaces;
  commit();
 });
 const backgrounds={nameOpacity:'back',radarOpacity:'radarBack'};
 const fields=[...root.querySelectorAll('[data-lower]')];
 const sample=root.querySelector('[data-sample]');
 if(!sample||!names)return ()=>{};
 const mood=root.querySelector('[data-mood]');
 mood.addEventListener('input',redraw);
 const controls=root.querySelector('[data-type]');
 const position=root.querySelector('[data-position]');
 const isTag=k=>['gk','df','mf','fw'].includes(k);
 const note=root.querySelector('[data-note]');
 const picture=new Image();
 picture.onload=()=>{if(getProject())redraw();};
 picture.src=new URL('./assets/screens/hud-match.png',import.meta.url).href;
 function render(){
  const p=getProject();if(!p)return;
  const v=lowerOptions(p.changes);
  if(faces)faces.checked=!!p.changes.conditionFaces;
  names.checked=!!p.changes.internalNames;
  position.value=!p.changes.lowerHud||v.position==='native'?'native':v.position?'on':'off';
  const inverted=v.invert&&v.shadowMode!=='none';
  root.querySelector('[data-ink-label]').textContent=inverted?'Cor da sombra':'Cor da letra';
  root.querySelector('[data-shadow-label]').textContent=inverted?'Cor da letra':'Cor da sombra';
  mood.disabled=!faces?.checked&&v.shadowMode!=='dynamic';
  for(const el of fields){
   const k=el.dataset.lower;
   const value=backgrounds[k]&&!v[backgrounds[k]]?0:v[k];
   if(backgrounds[k])el.nextElementSibling.textContent=value+'%';
   if(el.dataset.lower==='shadow')el.disabled=v.shadowMode!=='fixed';
   if(el.dataset.lower==='invert')el.disabled=v.shadowMode==='none';
   if(el.dataset.lower==='font')el.disabled=v.size===12;
   if(isTag(el.dataset.lower))el.disabled=position.value!=='on';
   if(el.type==='checkbox')el.checked=value;else el.value=String(value);
  }
  controls.disabled=!v.compact||!v.visible;
  note.textContent=!v.visible?'Os nomes ficam ocultos. O número continua visível.':
   v.compact&&v.limit>8&&!names.checked?'Os nomes longos são preservados mesmo com o teclado da ROM desativado.':
   v.compact&&v.size===12?'Estádio automática usa 8 × 12 px até 8 caracteres e 5 × 8 px para nomes maiores.':
   v.compact?'As letras são desenhadas em pixels, em caixa alta.':'A fonte original do jogo exibe até oito caracteres.';
 }
 function commit(){
  render();redraw();status('HUDs atualizados no projeto. Salve o projeto ou gere a ROM.');
 }
 position.addEventListener('change',()=>{
  const p=getProject();if(!p)return;
  p.changes.lowerHud={...p.changes.lowerHud,position:position.value==='native'?'native':position.value==='on'};
  commit();
 });
 for(const el of fields)el.addEventListener(isTag(el.dataset.lower)?'change':'input',()=>{
  const p=getProject();if(!p)return;
  const key=el.dataset.lower;
  if(isTag(key)){
   el.value=el.value.trim().toUpperCase();
   if(!/^[A-Z]{1,3}$/.test(el.value)){render();status('Use uma a três letras de A a Z para a sigla.');return;}
  }
  const value=el.type==='checkbox'?el.checked:typeof lowerOptions({})[key]==='number'?Number(el.value):el.value;
  p.changes.lowerHud={...p.changes.lowerHud,[key]:value};
  if(backgrounds[key])p.changes.lowerHud[backgrounds[key]]=value>0;
  for(const [slider,toggle] of Object.entries(backgrounds))
   if(key===toggle&&value&&p.changes.lowerHud[slider]===0)p.changes.lowerHud[slider]=100;
  commit();
 });
 names.addEventListener('change',()=>{
  const p=getProject();if(!p)return;
  if(names.checked){
   p.changes.internalNames=true;
   p.changes.lowerHud??={compact:true,limit:12,size:12,position:false};
  }else{
   delete p.changes.internalNames;
  }
  refreshPlayers();
  commit();
 });
 sample.addEventListener('input',redraw);
 root.querySelector('[data-reset]').onclick=()=>{const p=getProject();if(p){delete p.changes.lowerHud;commit();}};
 root.querySelector('[data-enable]').onclick=()=>document.querySelector('[data-page="improvements"]').click();
 root.drawBottom=(ctx,changes)=>{
  if(!picture.naturalWidth)return;
  function drawFaces(){
   if(!changes.conditionFaces)return;
   const phase=Math.floor(performance.now()/90)%12;
   drawHudFace(ctx,Number(mood.value),phase,0);
   drawHudFace(ctx,Number(mood.value),phase,1);
  }
  if(!changes.lowerHud){drawFaces();return;}
  const v=lowerOptions(changes);
  ctx.save();ctx.imageSmoothingEnabled=false;
  // The lower area comes from a live match with the two HUD windows disabled.
  const top=(changes.screenDesigns?.scoreboard?.layout??'original')==='original'?0:34;
  ctx.drawImage(picture,0,top,256,224-top,0,top,256,224-top);
  ctx.fillStyle='rgba(110,135,202,.60)';
  const rows=lowerWindowTable(v);
  for(let y=0;y<56;y++)for(const x of [11+4*y,13+4*y]){
   if(rows[x]<=rows[x+1])ctx.fillRect(rows[x],159+y,rows[x+1]-rows[x]+1,1);
  }
  if(v.position){
   const tiles=positionTiles(v.position==='native'?'FW':v.fw);
   for(const x of [16,176])for(let y=0;y<8;y++)for(let i=0;i<16;i++){
    const k=(i>>3)*16+y*2,mask=128>>(i&7);
    if((tiles[k]|tiles[k+1])&mask){
     ctx.fillStyle=tiles[k+1]&mask?'white':'#3036ff';
     ctx.fillRect(x+i,207+y,1,1);
    }
   }
  }
  if(v.visible){
   const labels=[sample.value||'ALBUQUERQUE','FERNANDES'];
   labels.forEach((s,side)=>{
    const letters=Array.from(s.trim().slice(0,v.limit));
    const tall=v.size===12,wide=tall||v.font==='wide',step=tall&&letters.length<=8?8:wide?5:4;
    const [ink,shadow]=hudColors(v,Number(mood.value));
    const inset=step===5?2:0;
    const left=side?240-inset-step*letters.length:16+inset;
    if(!v.compact){
     ctx.fillStyle='#fff';ctx.font='bold 12px monospace';ctx.textBaseline='top';
     ctx.textAlign=side?"right":"left";ctx.fillText(s.slice(0,8),side?240:16,193,64);return;
    }
    for(const [i,c] of letters.entries()){
     const glyph=(wide?wideGlyph:miniGlyph)(c,tall?{...v,size:8}:v);
     for(let y=0;y<(step===8?12:8);y++){
      let mask=glyph[step===8?Math.round(y*7/11):y];
      if(step===8)mask=stretch(mask);
      for(let x=0;x<step;x++)if(mask&((wide?128:8)>>x)){
       const top=(step===8?195:tall?197:199)+y;
       if(v.shadowMode!=='none'){ctx.fillStyle=shadow;ctx.fillRect(left+step*i+x+1,top,1,1);}
       ctx.fillStyle=ink;ctx.fillRect(left+step*i+x,top,1,1);
      }
     }
    }
   });
  }
  drawFaces();
  ctx.restore();
 };
 if(typeof window!=='undefined'&&faces){
  window.setInterval(()=>{
   if(faces.checked&&root.getClientRects().length&&!document.hidden&&getProject())redraw();
  },90);
 }
 return render;
}
