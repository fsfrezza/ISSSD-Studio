import {GRADE_BADGE,gradeParticipantColor,gradeBadgePixels} from './deluxe-grade-participant.mjs';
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
// SNES tiles have indexed RGB colours, not subpixel alpha. Snap the
// coverage mask to opaque/transparent pixels before quantizing the palette;
// this keeps the chosen system font but avoids muddy antialiased edges.
export function snapGradeTextMask(image,color,threshold=112){
 const rgb=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16));
 for(let i=0;i<image.data.length;i+=4){const on=image.data[i+3]>=threshold;image.data[i]=rgb[0];image.data[i+1]=rgb[1];image.data[i+2]=rgb[2];image.data[i+3]=on?255:0;}
 return image;
}
function crispGradeText(ctx,createCanvas){
 if(!createCanvas)return ctx.fillText.bind(ctx);
 const mask=createCanvas(256,224),m=mask.getContext('2d',{willReadFrequently:true});
 if(!m?.getImageData||!m.putImageData||!m.clearRect||!ctx.drawImage)return ctx.fillText.bind(ctx);
 return (value,x,y,maxWidth)=>{
  const color=ctx.fillStyle;if(typeof color!=='string'||!/^#[0-9a-f]{6}$/i.test(color))return ctx.fillText(value,x,y,maxWidth);
  x=Math.round(x);y=Math.round(y);m.font=ctx.font;m.textAlign=ctx.textAlign;m.textBaseline=ctx.textBaseline;m.fillStyle='#ffffff';
  const size=Number(/(\d+)px/.exec(ctx.font)?.[1]??12),width=Math.ceil(Math.min(m.measureText(value).width,maxWidth??256)),left=ctx.textAlign==='center'?x-width/2:ctx.textAlign==='right'||ctx.textAlign==='end'?x-width:x;
  const x0=Math.max(0,Math.floor(left-size)),y0=Math.max(0,y-size*2),x1=Math.min(256,Math.ceil(left+width+size)),y1=Math.min(224,y+size*2);
  if(x1<=x0||y1<=y0)return;
  m.clearRect(x0,y0,x1-x0,y1-y0);if(maxWidth===undefined)m.fillText(value,x,y);else m.fillText(value,x,y,maxWidth);
  const pixels=snapGradeTextMask(m.getImageData(x0,y0,x1-x0,y1-y0),color);m.putImageData(pixels,x0,y0);
  ctx.drawImage(mask,x0,y0,x1-x0,y1-y0,x0,y0,x1-x0,y1-y0);
 };
}
// Native-size data glyphs: deliberately drawn on a 5 × 9 grid instead of
// thresholding tiny outline-font glyphs. Every stroke is an integer pixel.
const DATA_GLYPHS=Object.freeze({
 '0':[14,17,17,17,17,17,17,17,14],'1':[4,12,4,4,4,4,4,4,14],
 '2':[14,17,1,1,2,4,8,16,31],'3':[30,1,1,1,14,1,1,1,30],
 '4':[2,6,10,10,18,31,2,2,2],'5':[31,16,16,16,30,1,1,1,30],
 '6':[14,16,16,16,30,17,17,17,14],'7':[31,1,2,2,4,4,8,8,8],
 '8':[14,17,17,17,14,17,17,17,14],'9':[14,17,17,17,15,1,1,1,14],
 G:[14,17,16,16,19,17,17,17,14],K:[17,18,20,24,16,24,20,18,17],
 D:[30,17,17,17,17,17,17,17,30],F:[31,16,16,16,30,16,16,16,16],
 M:[17,27,21,21,17,17,17,17,17],W:[17,17,17,17,17,21,21,27,17],
 '—':[0,0,0,0,31,0,0,0,0],
});
export function drawGradeDataText(ctx,value,x,y,{size=12,align='left',color}={}){
 const glyphs=[...String(value)].map(c=>DATA_GLYPHS[c]);
 if(!glyphs.length||glyphs.some(g=>!g))return false;
 const h=size<=10?7:size>=14?11:9;
 // Only duplicate vertical stem rows for the larger font; horizontal
 // strokes stay single-pixel and the counters stay open at every size.
 const rows=h===7?[0,1,3,4,5,7,8]:h===11?[0,1,1,2,3,4,5,6,7,7,8]:[0,1,2,3,4,5,6,7,8];
 const width=glyphs.length*6-1,left=Math.round(x-(align==='right'?width:align==='center'?width/2:0)),top=Math.round(y-h/2);
 ctx.fillStyle=color;
 glyphs.forEach((g,i)=>rows.forEach((r,j)=>{for(let k=0;k<5;k++)if(g[r]&(16>>k))ctx.fillRect(left+i*6+k,top+j,1,1);}));
 return true;
}
export function renderSelectionDesign(ctx,model,d,{image=null,artwork=null,getArtwork=()=>null,createTextCanvas=null}={}){
 const p=d.layout==='grade-destaque'&&model.participant!==undefined?{...d.palette,background:gradeParticipantColor(d.palette.background,model.participant)}:d.palette,custom=d.layout==='personalizada',grade=d.layout==='grade-destaque',hits=[];
 const compactDecorations=grade&&model.compactDecorations!==false;
 const fillText=grade?crispGradeText(ctx,createTextCanvas):ctx.fillText.bind(ctx);
 // Small bold outline fonts merge at 256 px. Use the regular face, still
 // respecting the chosen family and snapping its coverage to native pixels.
 const fontSpec=size=>(grade?'normal ':'bold ')+size+'px '+designFontFamily(d.font);
 const rect=(x,y,w,h,fill,stroke)=>{ctx.fillStyle=fill;ctx.fillRect(x,y,w,h);if(stroke){ctx.strokeStyle=stroke;ctx.strokeRect(x+.5,y+.5,w-1,h-1);}};
 const pos=(key,over={})=>({...SELECTION_LAYERS[key],...over,...(custom?d.positions[key]:{})});
 const register=(key,x,y,w,h,action)=>hits.push({key,x,y,w,h,action});
 function label(key,value,over={},maxW=232,color=p.text){
  const q=pos(key,over);let size=clamp(Math.round(q.size*d.size/100),6,40);
  if(key==='footer'){const r=drawPreviewButtonFooter(grade?{set font(v){ctx.font=v;},set textAlign(v){ctx.textAlign=v;},set textBaseline(v){ctx.textBaseline=v;},set fillStyle(v){ctx.fillStyle=v;},measureText:v=>ctx.measureText(v),fillText}:ctx,value,{...q,size,maxWidth:maxW,font:d.font,weight:grade?'normal':'bold',shadow:d.shadow,color,shadowColor:p.shadow});if(r){register(key,r.left,r.top,r.width,r.height);return;}}
  ctx.font=fontSpec(size);
  while(ctx.measureText(value).width>maxW&&size>6){size--;ctx.font=fontSpec(size);}
  ctx.textAlign=q.align;ctx.textBaseline='middle';if(d.shadow){ctx.fillStyle=p.shadow;fillText(value,q.x+1,q.y+1,maxW);}ctx.fillStyle=color;fillText(value,q.x,q.y,maxW);
  const w=Math.min(maxW,Math.max(8,ctx.measureText(value).width));register(key,q.x-(q.align==='center'?w/2:q.align==='right'?w:0),q.y-size/2,w,size+2);
 }
 function picture(key,source,over={}){
  const q=pos(key,over),w=q.size,h=source?Math.min(w,w*source.height/source.width):w,actualW=source?Math.min(w,w*source.width/source.height):w;
  const x=q.x-(q.align==='center'?actualW/2:q.align==='right'?actualW:0),y=q.y-h/2;
  if(source&&source.width>0&&source.height>0)ctx.drawImage(source,...(grade?[Math.round(x),Math.round(y),Math.round(actualW),Math.round(h)]:[x,y,actualW,h]));else label(key,'Sem imagem',{...q,size:9},w,p.text);
  register(key,x,y,actualW,h);
 }
 function stat(key,name,value,over={}){
  const q=pos(key,over),w=over.width??120,h=clamp(Math.round(q.size*d.size/100),6,14),x=q.x-(q.align==='center'?w/2:q.align==='right'?w:0),y=q.y;
  ctx.font=fontSpec(h);ctx.textBaseline='middle';ctx.textAlign='left';ctx.fillStyle=p.text;if(!grade||!drawGradeDataText(ctx,name,x,y,{size:h,align:'left',color:p.text}))fillText(name,x,y,25);
  rect(x+25,y-4,w-48,8,p.panel,p.border);if(value!==null&&value!==undefined)rect(x+26,y-3,Math.round((w-50)*clamp(value,0,100)/100),6,p[key]);ctx.textAlign='right';ctx.fillStyle=p.text;const number=value==null?'—':String(value);if(!grade||!drawGradeDataText(ctx,number,x+w,y,{size:h,align:'right',color:p.text}))fillText(number,x+w,y,23);register(key,x,y-h/2,w,h+2);
 }
 function control(key,txt,x,y,w,h){
  rect(x,y,w,h,p.header,p.border);ctx.font=fontSpec(11);ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=p.icon;
  const left=key==='prevGroup'||key==='prevTeam',group=w===26,cx=x+w/2+(group?(left?4:-4):0),cy=y+h/2;
  for(let i=0;i<7;i++)ctx.fillRect(Math.round(cx)+(left?i-3:3-i),Math.round(cy)-i,1,i*2+1);
  if(group)fillText(left?'L':'R',x+w/2+(left?-7:7),cy,8);register(key,x,y,w,h,key);
 }
 rect(0,0,256,224,p.background);
 if(custom&&image){const r=d.fit==='cover'?Math.max(256/image.width,224/image.height):Math.min(256/image.width,224/image.height),w=d.fit==='stretch'?256:image.width*r,h=d.fit==='stretch'?224:image.height*r;ctx.drawImage(image,(256-w)/2,(224-h)/2,w,h);}
 if(!custom){if(d.theme==='estadio'){ctx.strokeStyle=p.border;ctx.globalAlpha=.25;if(!compactDecorations){ctx.strokeRect(8,8,240,208);ctx.beginPath();ctx.arc(128,112,44,0,Math.PI*2);ctx.stroke();}ctx.globalAlpha=1;}else if(d.theme==='placar'||d.theme==='transmissao'){ctx.fillStyle=p.header;ctx.globalAlpha=.4;for(let y=0;y<224;y+=8)ctx.fillRect(0,y,256,1);ctx.globalAlpha=1;}
  rect(29,5,198,22,p.header,p.border);rect(13,31,230,26,p.header,p.border);}
 label('group',model.group.name,grade?{size:compactDecorations?12:14}:{},184,p.title);label('title',model.team.name,grade?{size:compactDecorations?14:17}:{},220,p.title);
 const layout=d.layout;
 if(layout==='grade-destaque'){
  picture('identity',artwork,{x:55,y:91,size:artwork&&artwork.width===artwork.height?64:76});SECTORS.forEach(([k,t],i)=>stat(k,t,model.ratings[k],{x:174,y:71+i*14,width:110,size:12}));
  const n=model.group.teams.length,w=Math.min(40,240/n),x0=(256-n*w)/2;
  model.group.teams.forEach((t,i)=>{const x=x0+i*w;rect(x,128,w-1,52,t.projectSlot===model.team.projectSlot?p.accent:p.panel,p.border);
   const art=getArtwork(t);if(art&&art.width>0&&art.height>0){const square=art.width===art.height,limit=square?16:24,r=Math.min(limit/art.width,limit/art.height);const ax=Math.round(x+(w-art.width*r)/2);ctx.drawImage(art,ax,Math.round(132+(24-art.height*r)/2),Math.round(art.width*r),Math.round(art.height*r));}
   ctx.font=fontSpec(clamp(Math.round(12*d.size/100),7,14));ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=t.projectSlot===model.team.projectSlot?p.selected:p.text;fillText(deluxeTeamAbbreviation(t),x+w/2,166,w-5);register('team-'+i,x+1,127,w-2,53,t.projectSlot);
  });
 }else if(layout==='minimal-horizontal'){
  picture('identity',artwork,{x:63,y:116,size:82});SECTORS.forEach(([k,t],i)=>stat(k,t,model.ratings[k],{x:177,y:79+i*24,width:118}));
 }else {
  picture('identity',artwork);SECTORS.forEach(([k,t])=>stat(k,t,model.ratings[k]));
 }
 const n=model.group.teams.length,idx=model.group.teams.findIndex(t=>t.projectSlot===model.team.projectSlot);
 label('position',(idx+1)+' / '+n,grade?{size:12}:{},146,p.accent);label('footer',model.footer,grade?{size:11}:{},240,p.text);
 // Fixed navigation zones remain available in every layout, even custom.
 control('prevGroup','L ◀',3,5,26,22);control('nextGroup','▶ R',227,5,26,22);
 control('prevTeam','◀',3,185,22,19);control('nextTeam','▶',231,185,22,19);
 if(grade&&model.participant!==undefined){
  const {x,y}=GRADE_BADGE;rect(x,y,16,8,p.header);ctx.fillStyle=p.title;
  gradeBadgePixels(model.participant).forEach((v,i)=>{if(v)ctx.fillRect(x+i%16,y+(i>>4),1,1);});
 }
 return hits;
}

// Separate from the native layout card: selecting a draft never changes applied ROM options.
