import {lowerOptions,miniGlyph,positionTiles} from '../src/core/deluxe-lower-hud.mjs';

export function installMatchHuds(getProject,redraw,status){
 const root=document.getElementById('matchHuds');
 if(!root)return ()=>{};
 const names=document.getElementById('internalNames');
 const fields=[...root.querySelectorAll('[data-lower]')];
 const sample=root.querySelector('[data-sample]');
 if(!sample||!names)return ()=>{};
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
  names.checked=!!p.changes.internalNames;
  position.value=!p.changes.lowerHud||v.position==='native'?'native':v.position?'on':'off';
  for(const el of fields){
   const value=v[el.dataset.lower];
   if(isTag(el.dataset.lower))el.disabled=position.value!=='on';
   if(el.type==='checkbox')el.checked=value;else el.value=String(value);
  }
  controls.disabled=!v.compact||!v.visible;
  note.textContent=!v.visible?'Os nomes ficam ocultos. O número continua visível.':
   v.compact&&v.limit>8&&!names.checked?'O exemplo usa nomes longos. Ative o editor interno em Melhorias para gravar mais de 8 caracteres na ROM.':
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
  commit();
 });
 names.addEventListener('change',()=>{
  const p=getProject();if(!p)return;
  if(names.checked){
   p.changes.internalNames=true;
   p.changes.lowerHud??={compact:true,limit:12,position:false};
  }else delete p.changes.internalNames;
  commit();
 });
 sample.addEventListener('input',redraw);
 root.querySelector('[data-reset]').onclick=()=>{const p=getProject();if(p){delete p.changes.lowerHud;commit();}};
 root.querySelector('[data-enable]').onclick=()=>document.querySelector('[data-page="improvements"]').click();
 root.drawBottom=(ctx,changes)=>{
  if(!changes.lowerHud||!picture.naturalWidth)return;
  const v=lowerOptions(changes);
  ctx.save();ctx.imageSmoothingEnabled=false;
  // The lower area comes from a live match with the two HUD windows disabled.
  const top=(changes.screenDesigns?.scoreboard?.layout??'original')==='original'?0:34;
  ctx.drawImage(picture,0,top,256,224-top,0,top,256,224-top);
  ctx.fillStyle='rgba(110,135,202,.60)';
  if(v.radarBack)ctx.fillRect(128-v.radarWidth/2,159,v.radarWidth,56);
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
  if(v.back){
   ctx.fillRect(8,191,120-(v.radarBack?v.radarWidth/2:0),16);
   ctx.fillRect(128+(v.radarBack?v.radarWidth/2:0),191,121-(v.radarBack?v.radarWidth/2:0),16);
  }
  if(v.visible){
   const labels=[sample.value||'ALBUQUERQUE','FERNANDES'];
   labels.forEach((s,side)=>{
    const left=side?176:16;
    if(!v.compact){
     ctx.fillStyle='#fff';ctx.font='bold 12px monospace';ctx.textBaseline='top';
     ctx.fillText(s.slice(0,8),left,193,64);return;
    }
    for(const [i,c] of Array.from(s.slice(0,v.limit)).entries()){
     miniGlyph(c,v).forEach((mask,y)=>{
      for(let x=0;x<3;x++)if(mask&(8>>x)){
       ctx.fillStyle='#000';ctx.fillRect(left+4*i+x+1,199+y,1,1);
       ctx.fillStyle=v.color;ctx.fillRect(left+4*i+x,199+y,1,1);
      }
     });
    }
   });
  }
  ctx.restore();
 };
 return render;
}
