import {drawPreviewButtonFooter} from './deluxe-preview-button-footer.mjs';
import {designFontFamily} from './deluxe-design-fonts.mjs';
import {deluxeTeamAbbreviation} from './deluxe-team-abbreviation.mjs';

export const SECTORS=[['gk','GK'],['df','DF'],['mf','MF'],['fw','FW']];
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
// Preview estimates only: mean of valid 1–10 player attributes, grouped by
// natural position (hybrids contribute to both sectors). Not the SNES formula.
export function teamSectorRatings(players){
 const sectors={gk:[],df:[],mf:[],fw:[]};
 for(const player of players){
  const vals=Object.values(player.skills??{}).filter(n=>Number.isFinite(n)&&n>=1&&n<=10);
  if(!vals.length)continue;
  const average=vals.reduce((a,b)=>a+b,0)/vals.length;
  const pos=player.naturalPosition,keys=player.isGoalkeeper||pos===1?['gk']:pos===2?['df']:pos===3?['df','mf']:pos===4?['mf']:pos===5?['mf','fw']:pos===6?['fw']:[];
  for(const key of keys)sectors[key].push(average);
 }
 return Object.fromEntries(Object.entries(sectors).map(([k,v])=>[k,v.length?Math.round(v.reduce((a,b)=>a+b,0)/v.length*10):null]));
}
export const SELECTION_LAYERS={
 group:{x:128,y:16,size:12,align:'center'},title:{x:128,y:44,size:16,align:'center'},
 identity:{x:128,y:87,size:64,align:'center'},gk:{x:128,y:130,size:10,align:'center'},
 df:{x:128,y:146,size:10,align:'center'},mf:{x:128,y:162,size:10,align:'center'},fw:{x:128,y:178,size:10,align:'center'},
 position:{x:128,y:195,size:10,align:'center'},footer:{x:128,y:211,size:9,align:'center'}
};
export function renderSelectionDesign(ctx,model,d,{image=null,artwork=null,getArtwork=()=>null}={}){
 const p=d.palette,custom=d.layout==='personalizada',hits=[];
 const rect=(x,y,w,h,fill,stroke)=>{ctx.fillStyle=fill;ctx.fillRect(x,y,w,h);if(stroke){ctx.strokeStyle=stroke;ctx.strokeRect(x+.5,y+.5,w-1,h-1);}};
 const pos=(key,over={})=>({...SELECTION_LAYERS[key],...over,...(custom?d.positions[key]:{})});
 const register=(key,x,y,w,h,action)=>hits.push({key,x,y,w,h,action});
 function label(key,value,over={},maxW=232,color=p.text){
  const q=pos(key,over);let size=clamp(Math.round(q.size*d.size/100),6,40);
  if(key==='footer'){const r=drawPreviewButtonFooter(ctx,value,{...q,size,maxWidth:maxW,font:d.font,shadow:d.shadow,color,shadowColor:p.shadow});if(r){register(key,r.left,r.top,r.width,r.height);return;}}
  ctx.font='bold '+size+'px '+designFontFamily(d.font);
  while(ctx.measureText(value).width>maxW&&size>6){size--;ctx.font='bold '+size+'px '+designFontFamily(d.font);}
  ctx.textAlign=q.align;ctx.textBaseline='middle';if(d.shadow){ctx.fillStyle=p.shadow;ctx.fillText(value,q.x+1,q.y+1,maxW);}ctx.fillStyle=color;ctx.fillText(value,q.x,q.y,maxW);
  const w=Math.min(maxW,Math.max(8,ctx.measureText(value).width));register(key,q.x-(q.align==='center'?w/2:q.align==='right'?w:0),q.y-size/2,w,size+2);
 }
 function picture(key,source,over={}){
  const q=pos(key,over),w=q.size,h=source?Math.min(w,w*source.height/source.width):w,actualW=source?Math.min(w,w*source.width/source.height):w;
  const x=q.x-(q.align==='center'?actualW/2:q.align==='right'?actualW:0),y=q.y-h/2;
  if(source&&source.width>0&&source.height>0)ctx.drawImage(source,x,y,actualW,h);else label(key,'Sem imagem',{...q,size:9},w,p.text);
  register(key,x,y,actualW,h);
 }
 function stat(key,name,value,over={}){
  const q=pos(key,over),w=over.width??120,h=clamp(Math.round(q.size*d.size/100),6,14),x=q.x-(q.align==='center'?w/2:q.align==='right'?w:0),y=q.y;
  ctx.font='bold '+h+'px '+designFontFamily(d.font);ctx.textBaseline='middle';ctx.textAlign='left';ctx.fillStyle=p.text;ctx.fillText(name,x,y,25);
  rect(x+25,y-4,w-48,8,p.panel,p.border);if(value!==null&&value!==undefined)rect(x+26,y-3,(w-50)*clamp(value,0,100)/100,6,p[key]);ctx.textAlign='right';ctx.fillStyle=p.text;ctx.fillText(value==null?'—':String(value),x+w,y,23);register(key,x,y-h/2,w,h+2);
 }
 function control(key,txt,x,y,w,h){
  rect(x,y,w,h,p.header,p.border);ctx.font='bold 11px '+designFontFamily(d.font);ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=p.icon;
  const left=key==='prevGroup'||key==='prevTeam',group=w===26,cx=x+w/2+(group?(left?4:-4):0),cy=y+h/2;
  for(let i=0;i<7;i++)ctx.fillRect(Math.round(cx)+(left?i-3:3-i),Math.round(cy)-i,1,i*2+1);
  if(group)ctx.fillText(left?'L':'R',x+w/2+(left?-7:7),cy,8);register(key,x,y,w,h,key);
 }
 rect(0,0,256,224,p.background);
 if(custom&&image){const r=d.fit==='cover'?Math.max(256/image.width,224/image.height):Math.min(256/image.width,224/image.height),w=d.fit==='stretch'?256:image.width*r,h=d.fit==='stretch'?224:image.height*r;ctx.drawImage(image,(256-w)/2,(224-h)/2,w,h);}
 if(!custom){if(d.theme==='estadio'){ctx.strokeStyle=p.border;ctx.globalAlpha=.25;ctx.strokeRect(8,8,240,208);ctx.beginPath();ctx.arc(128,112,44,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1;}else if(d.theme==='placar'||d.theme==='transmissao'){ctx.fillStyle=p.header;ctx.globalAlpha=.4;for(let y=0;y<224;y+=8)ctx.fillRect(0,y,256,1);ctx.globalAlpha=1;}
  rect(29,5,198,22,p.header,p.border);rect(13,31,230,26,p.header,p.border);}
 label('group',model.group.name,{},184,p.title);label('title',model.team.name,{},220,p.title);
 const layout=d.layout;
 if(layout==='grade-destaque'){
  picture('identity',artwork,{x:58,y:96,size:70});SECTORS.forEach(([k,t],i)=>stat(k,t,model.ratings[k],{x:177,y:72+i*16,width:114}));
  const n=model.group.teams.length,w=Math.min(40,240/n),x0=(256-n*w)/2;
  model.group.teams.forEach((t,i)=>{const x=x0+i*w;rect(x,128,w-1,52,t.projectSlot===model.team.projectSlot?p.accent:p.panel,p.border);
   const art=getArtwork(t);if(art&&art.width>0&&art.height>0){const r=Math.min(24/art.width,24/art.height);ctx.drawImage(art,Math.round(x+(w-art.width*r)/2),Math.round(132+(24-art.height*r)/2),Math.round(art.width*r),Math.round(art.height*r));}
   ctx.font='bold '+clamp(Math.round(10*d.size/100),7,14)+'px '+designFontFamily(d.font);ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=t.projectSlot===model.team.projectSlot?p.selected:p.text;ctx.fillText(deluxeTeamAbbreviation(t),x+w/2,166,w-5);register('team-'+i,x+1,127,w-2,53,t.projectSlot);
  });
 }else if(layout==='minimal-horizontal'){
  picture('identity',artwork,{x:63,y:116,size:82});SECTORS.forEach(([k,t],i)=>stat(k,t,model.ratings[k],{x:177,y:79+i*24,width:118}));
 }else {
  picture('identity',artwork);SECTORS.forEach(([k,t])=>stat(k,t,model.ratings[k]));
 }
 const n=model.group.teams.length,idx=model.group.teams.findIndex(t=>t.projectSlot===model.team.projectSlot);
 label('position',(idx+1)+' / '+n,{},146,p.accent);label('footer',model.footer,{},240,p.text);
 // Fixed navigation zones remain available in every layout, even custom.
 control('prevGroup','L ◀',3,5,26,22);control('nextGroup','▶ R',227,5,26,22);
 control('prevTeam','◀',3,185,22,19);control('nextTeam','▶',231,185,22,19);
 return hits;
}

// Separate from the native layout card: selecting a draft never changes applied ROM options.
