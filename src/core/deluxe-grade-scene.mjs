// Custom selection screen. The browser and ROM export use the same layout
// composition; the headless CLI uses a deterministic bitmap-font fallback.
import {renderSelectionDesign,teamSectorRatings} from './deluxe-grade-renderer.mjs';
import {effectiveDesign} from './deluxe-screen-designs.mjs';
import {deluxeGroupView} from './deluxe-team-identity.mjs';
import {gradeDisplayArtwork} from './deluxe-grade-artwork.mjs';
import {gradeAreaArtwork} from './deluxe-selection-runtime.mjs';
import {readDeluxePlayer} from './deluxe-players.mjs';
import {PLUS_MAIN_MENU_GLYPHS as GLYPHS} from './plus-main-menu-renderer.mjs';

const W=256,H=224;
const PALETTE_KEYS=['background','header','panel','border','accent','title','text','selected','icon','shadow','gk','df','mf','fw'];
export const GRADE_TILE_SLOTS=Object.freeze([0x400,0xc00,0x1400,0x1800,0x0000,0x0800].flatMap(a=>Array.from({length:64},(_,i)=>a/16+i)));
export const GRADE_MAP=0x1c00;
const rgb555=(r,g,b)=>Math.round(r*31/255)|(Math.round(g*31/255)<<5)|(Math.round(b*31/255)<<10);
const hex555=s=>rgb555(...[1,3,5].map(i=>parseInt(s.slice(i,i+2),16)));
const rgb=c=>[0,5,10].map(i=>Math.round((c>>i&31)*255/31));
const dist=(a,b)=>[0,5,10].reduce((s,k)=>s+((a>>k&31)-(b>>k&31))**2,0);
const words=a=>Uint8Array.from(a.flatMap(n=>[n&255,n>>8&255]));
const unique=a=>[...new Set(a)];

export function rasterCanvas(canvasFactory){
 const data=new Uint8ClampedArray(W*H*4);
 const c={fillStyle:'#000000',strokeStyle:'#000000',font:'bold 10px sans-serif',textAlign:'left',globalAlpha:1,textBaseline:'middle'};
 const put=(x,y,color)=>{x=Math.floor(x);y=Math.floor(y);if(x<0||y<0||x>=W||y>=H)return;const i=(y*W+x)*4;for(let k=0;k<3;k++)data[i+k]=Math.round(color[k]*c.globalAlpha+data[i+k]*(1-c.globalAlpha));data[i+3]=255;};
 const color=s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16));
 const box=(x,y,w,h,col)=>{for(let yy=Math.round(y);yy<Math.round(y+h);yy++)for(let xx=Math.round(x);xx<Math.round(x+w);xx++)put(xx,yy,col);};
 c.fillRect=(x,y,w,h)=>box(x,y,w,h,color(c.fillStyle));
 c.strokeRect=(x,y,w,h)=>{const col=color(c.strokeStyle);box(x,y,w,1,col);box(x,y+h-1,w,1,col);box(x,y,1,h,col);box(x+w-1,y,1,h,col);};
 let line,circle;c.beginPath=()=>{line=null;circle=null;};c.moveTo=(x,y)=>{line=[x,y];};c.lineTo=(x,y)=>{if(line)line.push(x,y);};c.arc=(x,y,r)=>{circle=[x,y,r];};c.stroke=()=>{if(line?.length===4){const [x,y,X,Y]=line,n=Math.max(1,Math.abs(X-x),Math.abs(Y-y));for(let i=0;i<=n;i++)put(x+(X-x)*i/n,y+(Y-y)*i/n,color(c.strokeStyle));}if(!circle)return;for(let i=0;i<360;i++){const a=i*Math.PI/180;put(circle[0]+circle[2]*Math.cos(a),circle[1]+circle[2]*Math.sin(a),color(c.strokeStyle));}};
 const size=()=>Math.max(5,Math.round(Number(/(\d+)px/.exec(c.font)?.[1]??10)*.7));
 const glyphs=s=>[...String(s)].map(ch=>({ch,g:GLYPHS[ch==='×'?'X':ch.toUpperCase()]??GLYPHS[ch.normalize('NFD')[0].toUpperCase()]??(ch==='/'?[4,4,8,16,32,64,64]:ch===':'?[0,16,16,0,16,16,0]:ch==='◀'?[4,12,28,60,28,12,4]:ch==='▶'?[64,96,112,120,112,96,64]:GLYPHS['-'])}));
 c.measureText=s=>({width:glyphs(s).length*Math.max(3,Math.round(size()*.8))});
 c.fillText=(s,x,y,max=999)=>{const h=size(),gs=glyphs(s),total=Math.min(max,c.measureText(s).width),step=total/Math.max(1,gs.length),start=x-(c.textAlign==='center'?total/2:c.textAlign==='right'?total:0),col=color(c.fillStyle);gs.forEach(({g},i)=>{for(let yy=0;yy<h;yy++)for(let xx=0;xx<Math.max(1,Math.floor(step-1));xx++)if((g[Math.floor(yy*7/h)]??0)&(64>>Math.min(4,Math.floor(xx*5/Math.max(1,Math.floor(step-1))))))put(start+i*step+xx,y-h/2+yy,col);});};
 if(canvasFactory){
  const text=canvasFactory(W,H).getContext('2d',{willReadFrequently:true});
  const setup=()=>{text.font=c.font;text.textAlign=c.textAlign;text.textBaseline=c.textBaseline;};
  c.measureText=s=>{setup();return text.measureText(String(s));};
  c.fillText=(s,x,y,max=999)=>{
   setup();s=String(s);x=Math.round(x);y=Math.round(y);const width=Math.min(max,text.measureText(s).width),size=Number(/(\d+)px/.exec(c.font)?.[1]??12),left=x-(c.textAlign==='center'?width/2:c.textAlign==='right'?width:0),x0=Math.max(0,Math.floor(left-size)),y0=Math.max(0,y-size*2),x1=Math.min(W,Math.ceil(left+width+size)),y1=Math.min(H,y+size*2);
   if(x1<=x0||y1<=y0)return;
   text.clearRect(0,0,W,H);text.fillStyle='#ffffff';text.fillText(s,x,y,max);const im=text.getImageData(x0,y0,x1-x0,y1-y0),col=color(c.fillStyle);
   for(let yy=0;yy<im.height;yy++)for(let xx=0;xx<im.width;xx++)if(im.data[(yy*im.width+xx)*4+3]>=112)put(x0+xx,y0+yy,col);
  };
 }
 c.drawImage=(im,x,y,w,h)=>{for(let yy=0;yy<Math.round(h);yy++)for(let xx=0;xx<Math.round(w);xx++){const k=(Math.min(im.height-1,Math.floor(yy*im.height/h))*im.width+Math.min(im.width-1,Math.floor(xx*im.width/w)))*4;if(im.rgba[k+3])put(x+xx,y+yy,im.rgba.slice(k,k+3));}};
 c.getImageData=()=>({data});return c;
}
export function makeArtwork(source,createCanvas){
 const rgba=new Uint8ClampedArray(source.width*source.height*4);
 source.pixels.forEach((index,i)=>{if(index)rgba.set([...rgb(source.colors[index]),255],i*4);});
 if(createCanvas){const c=createCanvas(source.width,source.height);const ctx=c.getContext('2d');const im=ctx.createImageData(c.width,c.height);im.data.set(rgba);ctx.putImageData(im,0,0);return c;}
 return {width:source.width,height:source.height,rgba};
}
export function gradeFramePixels(base,playerBase,project,group,team,{canvasFactory,compactDecorations=true}={}){
 const createCanvas=canvasFactory??null;
 const d={...effectiveDesign(project.changes,'05'),layout:'grade-destaque'};
 const composition=d.gradeComposition??'crest-flag';
 const [mainKind,gridKind]=composition.split('-');
 const sources=group.teams.map(t=>gradeDisplayArtwork(gradeAreaArtwork(base,project,t.projectSlot,composition,'grid'),gridKind,'grid',d.palette,t.projectSlot===team.projectSlot));
 const mainSource=gradeDisplayArtwork(gradeAreaArtwork(base,project,team.projectSlot,composition,'highlight'),mainKind,'highlight',d.palette);
 const ctx=rasterCanvas(createCanvas);
 ctx.imageSmoothingEnabled=false;
 const artwork=sources.map(s=>makeArtwork(s,null));
 const ratings=teamSectorRatings(Array.from({length:20},(_,i)=>readDeluxePlayer(playerBase,team.projectSlot,i,project.changes.players)));
 renderSelectionDesign(ctx,{group,team,ratings,compactDecorations,footer:'A: CONFIRMAR  B: CANCELAR'},d,{artwork:makeArtwork(mainSource,null),getArtwork:t=>artwork[group.teams.indexOf(t)]});
 return {rgba:ctx.getImageData(0,0,W,H).data,sources,mainSource,design:d};
}
export function encodeGradeFrame({rgba,sources,mainSource,design,extraColors=[]}){
 const common=unique([...PALETTE_KEYS.filter(k=>design.palette[k]).map(k=>hex555(design.palette[k])),...extraColors.map(hex555)]);
 // Tile palettes are independent of the native flag palette. Keep the exact
 // main flag colors wherever possible; merge the least noticeable near-duplicate
 // colors instead of evicting a less frequent but distinctive color.
 const palettes=[common.slice(0,15)];
 function artPalette(source,keys){
  const fixed=unique(keys.map(k=>hex555(design.palette[k]))),counts=new Map();
  for(const i of source.pixels)if(i){const c=source.colors[i];counts.set(c,(counts.get(c)??0)+1);}
  let colors=unique([...fixed,...counts.keys()]);
  while(colors.length>15){
   let drop=-1,loss=Infinity;
   for(let i=fixed.length;i<colors.length;i++){
    const a=colors[i],cost=(counts.get(a)??0)*Math.min(...colors.filter((_,j)=>j!==i).map(b=>dist(a,b)));
    if(cost<loss){loss=cost;drop=i;}
   }
   if(drop<0)break;
   colors.splice(drop,1);
  }
  return colors;
 }
 for(const source of sources.slice(0,mainSource?6:7))palettes.push(artPalette(source,['background','panel','border','accent']));
 if(mainSource)palettes.push(artPalette(mainSource,['background']));
 // A custom image needs additional colors, not just the UI theme. Build
 // regional palettes from the composed image, preserving the key text colors.
 if(design.layout==='personalizada'&&design.image){
  const fixed=unique(['background','title','text','accent','shadow','selected'].map(k=>hex555(design.palette[k])));
  for(let band=0;band<7;band++){
   const freq=new Map();for(let y=band*32;y<Math.min(H,(band+1)*32);y++)for(let x=0;x<W;x++){
    const i=(y*W+x)*4,v=rgb555(rgba[i],rgba[i+1],rgba[i+2]);if(!fixed.includes(v))freq.set(v,(freq.get(v)??0)+1);
   }
   let bins=[[...freq.keys()]].filter(b=>b.length);
   while(bins.length<15-fixed.length){
    let best=-1,axis=0,score=-1;
    bins.forEach((b,i)=>{if(b.length<2)return;for(const k of [0,5,10]){const lo=Math.min(...b.map(v=>v>>k&31)),hi=Math.max(...b.map(v=>v>>k&31));const n=(hi-lo)*Math.sqrt(b.length);if(n>score){best=i;axis=k;score=n;}}});
    if(best<0)break;const b=bins.splice(best,1)[0].sort((a,b)=>(a>>axis&31)-(b>>axis&31));const mid=Math.ceil(b.length/2);bins.push(b.slice(0,mid),b.slice(mid));
   }
   palettes.push(unique([...fixed,...bins.map(b=>b.reduce((a,v)=>freq.get(v)>freq.get(a)?v:a,b[0]))]));
  }
 }
 while(palettes.length<8)palettes.push(common.slice(0,15));
 const paletteWords=palettes.flatMap(p=>[common[0],...p,...Array(15-p.length).fill(common[0])]);
 const nearest=palettes.map(p=>{const memo=new Map();return v=>{if(!memo.has(v)){let best=0,err=Infinity;p.forEach((c,i)=>{const e=dist(c,v);if(e<err){best=i;err=e;}});memo.set(v,[best+1,err]);}return memo.get(v);};});
 const pixels=new Uint16Array(W*H);for(let i=0;i<pixels.length;i++)pixels[i]=rgb555(rgba[i*4],rgba[i*4+1],rgba[i*4+2]);
 const tilemap=Array(1024).fill(0),tileData=[],tiles=new Map();
 // Repeated tiles in one frame have the same palettes and the same mapping.
 const mapped=new Map(),src=new Uint16Array(64);
 for(let ty=0;ty<28;ty++)for(let tx=0;tx<32;tx++){
  for(let y=0;y<8;y++){
   const offset=(ty*8+y)*W+tx*8;
   src.set(pixels.subarray(offset,offset+8),y*8);
  }
  const sourceKey=String.fromCharCode(...src);
  const cached=mapped.get(sourceKey);
  if(cached!==undefined){tilemap[ty*32+tx]=cached;continue;}
  let pal=0,err=Infinity;
  for(let i=0;i<nearest.length&&err>0;i++){
   let cost=0;
   for(let j=0;j<64&&cost<err;j++)cost+=nearest[i](src[j])[1];
   if(cost<err){err=cost;pal=i;}
  }
  const vals=Array.from(src,color=>nearest[pal](color)[0]);
  let key=vals.join(','),entry=tiles.get(key);
  if(!entry){if(tileData.length>=GRADE_TILE_SLOTS.length)throw Error('Grade: limite de '+GRADE_TILE_SLOTS.length+' tiles excedido.');
   const bytes=new Uint8Array(32);vals.forEach((v,i)=>{for(let p=0;p<4;p++)bytes[(p>>1)*16+(i>>3)*2+(p&1)]|=((v>>p)&1)<<(7-(i&7));});
   entry={id:GRADE_TILE_SLOTS[tileData.length],flip:0};tileData.push(bytes);tiles.set(key,entry);
   for(const [fx,fy] of [[1,0],[0,1],[1,1]]){const k=Array.from({length:64},(_,i)=>vals[(fy?7-(i>>3):i>>3)*8+(fx?7-(i&7):i&7)]).join(',');if(!tiles.has(k))tiles.set(k,{id:entry.id,flip:fx*0x4000|fy*0x8000});}
  }
  tilemap[ty*32+tx]=entry.id|(pal<<10)|entry.flip;
  mapped.set(sourceKey,tilemap[ty*32+tx]);
 }
 const blocks=Array.from({length:6},(_,i)=>{const a=new Uint8Array(2048);tileData.slice(i*64,(i+1)*64).forEach((t,j)=>a.set(t,j*32));return a;});
 return {blocks,tilemap:words(tilemap),palette:words(paletteWords),count:tileData.length};
}
export function gradeFrames(base,playerBase,project,options){
 const result=[];for(const group of deluxeGroupView(base,project))for(const team of group.teams){result[team.projectSlot]=encodeGradeFrame(gradeFramePixels(base,playerBase,project,group,team,options));}
 return result;
}
