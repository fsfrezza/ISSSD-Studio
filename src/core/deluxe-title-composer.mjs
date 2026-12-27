import {titleBackgroundPixels,importTitleBackground,composeTitleBackground} from './deluxe-title-background.mjs';
import {titleLogoPixels,importTitleLogo,TITLE_LOGO_BOUNDS} from './deluxe-title-logo.mjs';
import {titlePhotoPixels,importTitlePhoto,TITLE_PHOTO_MASKS} from './deluxe-title-photos.mjs';
export const COMPOSER_ROLES=['photo1','photo2','photo3','photo4','photo5','stripe','logo','ball'];
export const COMPOSER_LABELS={photo1:'Foto 1',photo2:'Foto 2',photo3:'Foto 3',photo4:'Foto 4',photo5:'Foto 5',stripe:'Faixa animada',logo:'Título',ball:'Bola'};
export const COMPOSER_NATIVE_KEYS=['logoTiles','backgroundTiles','photoTiles','map0','map1','photoBorder'];
export const TITLE_PHOTO_STYLE={smooth:'none',width:0,color:'#ffffff'};
export const titlePhotoStyle=(e,legacy=false)=>e.photoStyle??{...TITLE_PHOTO_STYLE,width:legacy?1:0};
export function validateTitlePhotoStyle(v){if(!v||Array.isArray(v)||Object.keys(v).some(k=>!['smooth','width','color'].includes(k))||!['none','light','high'].includes(v.smooth)||!Number.isInteger(v.width)||v.width<0||v.width>3||typeof v.color!=='string'||!/^#[0-9a-f]{6}$/i.test(v.color))throw Error('Moldura da foto inválida.');return v;}
const group=r=>r.startsWith('photo')?'photos':r;
const encode=a=>{let s='';for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.slice(i,i+8192));return btoa(s);};
const decode=s=>Uint8ClampedArray.from(atob(s),c=>c.charCodeAt(0));
export function composerAsset(image){return {width:image.width,height:image.height,rgbaBase64:encode(image.rgba)};}
export function composerAssetPixels(asset){return {width:asset.width,height:asset.height,rgba:decode(asset.rgbaBase64)};}
function removeBackdrop(p){const rgba=p.rgba.slice(),seen=new Uint8Array(p.width*p.height),queue=[];const add=i=>{if(i<0||i>=seen.length||seen[i])return;seen[i]=1;if(rgba[i*4+3]===0||rgba[i*4]>=240&&rgba[i*4+1]>=248&&rgba[i*4+2]>=248)queue.push(i);};for(let x=0;x<p.width;x++){add(x);add((p.height-1)*p.width+x);}for(let y=0;y<p.height;y++){add(y*p.width);add(y*p.width+p.width-1);}for(let k=0;k<queue.length;k++){const i=queue[k];rgba[i*4+3]=0;if(i%p.width)add(i-1);if(i%p.width<p.width-1)add(i+1);add(i-p.width);add(i+p.width);}return {...p,rgba};}
export function composerNativeImage(base,role,changes={}){if(role==='logo')return {...titleLogoPixels(base,changes),x:TITLE_LOGO_BOUNDS.x,y:TITLE_LOGO_BOUNDS.y};if(role.startsWith('photo'))return titlePhotoPixels(base,role,changes);return removeBackdrop(titleBackgroundPixels(base,role,changes));}
function fingerprint(s,g){const raw=JSON.stringify(s.elements.filter(e=>group(e.role)===g).map(e=>[e,s.assets[e.assetKey]]));let h=2166136261;for(let i=0;i<raw.length;i++)h=Math.imul(h^raw.charCodeAt(i),16777619);return (h>>>0).toString(16);}
export function createTitleComposer(base,changes={}){const s={schema:'isssd-deluxe-title-composer-v1',version:1,selectedId:'logo',nextId:1,prepared:false,elements:[],assets:{},basis:{}};
 for(let i=0;i<COMPOSER_ROLES.length;i++){const role=COMPOSER_ROLES[i],p=composerNativeImage(base,role,changes);s.assets[role]=composerAsset(p);s.elements.push({id:role,role,name:COMPOSER_LABELS[role],assetKey:role,x:p.x,y:p.y,width:p.width,height:p.height,scaleX:100,scaleY:100,lockAspect:true,clipX:p.x,clipY:p.y,clipW:p.width,clipH:p.height,maskPoints:TITLE_PHOTO_MASKS[role]?.map(p=>p.slice())??null,rotationX:0,rotationY:0,rotationZ:0,opacity:100,priority:i,visible:true,locked:false,transparent:true,conversion:'auto'});}
 for(const g of ['logo','stripe','ball','photos'])s.basis[g]=fingerprint(s,g);return s;
}
export function validateTitleComposer(s){
 if(!s||s.schema!=='isssd-deluxe-title-composer-v1'||s.version!==1||Object.keys(s).some(k=>!['schema','version','selectedId','nextId','prepared','elements','assets','basis','beforeNative'].includes(k))||!Array.isArray(s.elements)||s.elements.length>10||!s.assets||Array.isArray(s.assets)||!s.basis)throw Error('Compositor: projeto inválido');
 if(!Number.isInteger(s.nextId)||s.nextId<1||typeof s.prepared!=='boolean'||s.selectedId!==null&&!s.elements.some(e=>e.id===s.selectedId))throw Error('Compositor: seleção inválida');
 if(Object.keys(s.assets).length>10)throw Error('Compositor: máximo de dez imagens');const ids=new Set();for(const e of s.elements){if(!e||Object.keys(e).some(k=>!['id','role','name','assetKey','x','y','width','height','scaleX','scaleY','lockAspect','clipX','clipY','clipW','clipH','maskPoints','rotationX','rotationY','rotationZ','opacity','priority','visible','locked','transparent','conversion','photoStyle'].includes(k))||typeof e.id!=='string'||ids.has(e.id)||!COMPOSER_ROLES.includes(e.role)||typeof e.name!=='string'||!e.name.trim()||e.name.length>40||!Object.hasOwn(s.assets,e.assetKey))throw Error('Compositor: camada inválida');ids.add(e.id);
  for(const [key,min,max]of [['x',-512,512],['y',-448,448],['width',1,512],['height',1,448],['scaleX',5,800],['scaleY',5,800],['clipX',0,255],['clipY',0,223],['clipW',1,256],['clipH',1,224],['rotationX',-75,75],['rotationY',-75,75],['rotationZ',-180,180],['opacity',0,100],['priority',0,9]])if(!Number.isFinite(e[key])||e[key]<min||e[key]>max)throw Error('Compositor: '+key+' fora dos limites');
  if(e.photoStyle!==undefined){if(!e.role.startsWith('photo'))throw Error('Moldura disponível somente para fotos.');validateTitlePhotoStyle(e.photoStyle);}
  for(const k of ['lockAspect','visible','locked','transparent'])if(typeof e[k]!=='boolean')throw Error('Compositor: estado inválido');if(!['auto','safe','exact'].includes(e.conversion))throw Error('Compositor: conversão inválida');if(e.maskPoints!==null&&(!Array.isArray(e.maskPoints)||e.maskPoints.length<3||e.maskPoints.length>16||e.maskPoints.some(p=>!Array.isArray(p)||p.length!==2||p.some(v=>!Number.isFinite(v)||v<0||v>256))))throw Error('Compositor: máscara inválida');
 }
 for(const a of Object.values(s.assets)){if(!a||Object.keys(a).some(k=>!['width','height','rgbaBase64'].includes(k))||!Number.isInteger(a.width)||!Number.isInteger(a.height)||a.width<1||a.width>512||a.height<1||a.height>448||typeof a.rgbaBase64!=='string'||a.rgbaBase64.length>1223340||!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(a.rgbaBase64)||atob(a.rgbaBase64).length!==a.width*a.height*4)throw Error('Compositor: imagem inválida');}
 for(const [k,v]of Object.entries(s.basis))if(!['logo','stripe','ball','photos'].includes(k)||typeof v!=='string'||!/^[0-9a-f]{1,8}$/.test(v))throw Error('Compositor: referência inválida');
 if(s.beforeNative!==undefined){if(!s.beforeNative||Array.isArray(s.beforeNative)||Object.keys(s.beforeNative).some(k=>!COMPOSER_NATIVE_KEYS.includes(k)))throw Error('Compositor: restauração inválida');for(const [k,v]of Object.entries(s.beforeNative))if(k==='photoBorder'?typeof v!=='boolean':!Array.isArray(v)||v.length!==({logoTiles:3840,backgroundTiles:5344,photoTiles:14848,map0:1024,map1:1024})[k]||v.some(b=>!Number.isInteger(b)||b<0||b>(k.startsWith('map')?65535:255)))throw Error('Compositor: restauração inválida');}
 return s;
}
export function composerInside(points,x,y){if(!points)return true;let hit=false;for(let i=0,j=points.length-1;i<points.length;j=i++){const [a,b]=points[i],[c,d]=points[j];if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)hit=!hit;}return hit;}
function sourceAt(e,a,x,y){if(e.maskPoints?!composerInside(e.maskPoints,x+.5,y+.5):x<e.clipX||y<e.clipY||x>=e.clipX+e.clipW||y>=e.clipY+e.clipH)return -1;
 const angle=e.rotationZ*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle),dx=x+.5-e.x-e.width/2,dy=y+.5-e.y-e.height/2,fx=Math.cos(e.rotationY*Math.PI/180),fy=Math.cos(e.rotationX*Math.PI/180),sx=((dx*c+dy*s)/fx/e.width+.5)*a.width,sy=((-dx*s+dy*c)/fy/e.height+.5)*a.height;
 return sx>=0&&sy>=0&&sx<a.width&&sy<a.height?(Math.floor(sy)*a.width+Math.floor(sx))*4:-1;
}
function insidePhotoMask(e,x,y){return e.maskPoints?composerInside(e.maskPoints,x,y):x>=e.clipX&&y>=e.clipY&&x<e.clipX+e.clipW&&y<e.clipY+e.clipH;}
function maskDistance(e,x,y){
 if(!e.maskPoints){const x0=e.clipX,x1=x0+e.clipW,y0=e.clipY,y1=y0+e.clipH;const dx=Math.max(x0-x,x-x1,0),dy=Math.max(y0-y,y-y1,0);return dx||dy?Math.hypot(dx,dy):Math.min(x-x0,x1-x,y-y0,y1-y);}
 let d=Infinity;for(let i=0,j=e.maskPoints.length-1;i<e.maskPoints.length;j=i++){const [ax,ay]=e.maskPoints[j],[bx,by]=e.maskPoints[i],dx=bx-ax,dy=by-ay,t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy||1)));d=Math.min(d,Math.hypot(x-ax-t*dx,y-ay-t*dy));}return d;
}
function maskPixelBounds(e){const p=e.maskPoints??[[e.clipX,e.clipY],[e.clipX+e.clipW,e.clipY+e.clipH]];return {x:Math.max(0,Math.floor(Math.min(...p.map(q=>q[0])))),y:Math.max(0,Math.floor(Math.min(...p.map(q=>q[1])))),right:Math.min(256,Math.ceil(Math.max(...p.map(q=>q[0])))),bottom:Math.min(224,Math.ceil(Math.max(...p.map(q=>q[1]))))};}
function photoSampler(e,a,style){
 const angle=e.rotationZ*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle),fx=Math.cos(e.rotationY*Math.PI/180),fy=Math.cos(e.rotationX*Math.PI/180),ink=[1,3,5].map(i=>parseInt(style.color.slice(i,i+2),16));
 const grid=style.smooth==='high'?4:style.smooth==='light'?2:1;
 function sample(x,y){if(!insidePhotoMask(e,x,y))return null;
  if(style.width&&maskDistance(e,x,y)<style.width)return [ink[0],ink[1],ink[2],1];
  const dx=x-e.x-e.width/2,dy=y-e.y-e.height/2,sx=((dx*c+dy*s)/fx/e.width+.5)*a.width,sy=((-dx*s+dy*c)/fy/e.height+.5)*a.height;
  if(sx<0||sy<0||sx>=a.width||sy>=a.height)return null;
  const i=(Math.floor(sy)*a.width+Math.floor(sx))*4,opacity=(e.transparent?a.rgba[i+3]:255)/255;if(!opacity)return null;
  const rgb=a.rgba.subarray(i,i+3);return [rgb[0],rgb[1],rgb[2],opacity];
 }
 return (x,y)=>{
  const d=maskDistance(e,x+.5,y+.5),n=grid>1&&(d<.8||style.width&&Math.abs(d-style.width)<.8)?grid:1;
  let alpha=0,r=0,g=0,b=0;for(let sy=0;sy<n;sy++)for(let sx=0;sx<n;sx++){const q=sample(x+(sx+.5)/n,y+(sy+.5)/n);if(!q)continue;alpha+=q[3];r+=q[0]*q[3];g+=q[1]*q[3];b+=q[2]*q[3];}
  return alpha?[r/alpha,g/alpha,b/alpha,alpha/(n*n)*e.opacity/100]:null;
 };
}
export function renderTitleComposer(s,{onlyId=null,onlyGroup=null,photoBorder=false}={}){
 const rgba=new Uint8ClampedArray(256*224*4);
 for(const e of s.elements.slice().sort((a,b)=>a.priority-b.priority)){
  if(!e.visible||e.opacity===0||onlyId&&e.id!==onlyId||onlyGroup&&group(e.role)!==onlyGroup)continue;
  const a=composerAssetPixels(s.assets[e.assetKey]);if(e.conversion==='safe')for(let i=0;i<a.rgba.length;i++)if(i%4!==3)a.rgba[i]=Math.round(Math.round(a.rgba[i]/255*31)*255/31);
  const custom=e.role.startsWith('photo')&&e.photoStyle&&(e.photoStyle.width||e.photoStyle.smooth!=='none'),sample=custom?photoSampler(e,a,e.photoStyle):null,bounds=custom?maskPixelBounds(e):{x:0,y:0,right:256,bottom:224};
  for(let y=bounds.y;y<bounds.bottom;y++)for(let x=bounds.x;x<bounds.right;x++){
   let rgb,alpha;if(sample){const q=sample(x,y);if(!q)continue;rgb=q;alpha=q[3];}else{
    const src=sourceAt(e,a,x,y);if(src<0)continue;alpha=(e.transparent?a.rgba[src+3]:255)/255*e.opacity/100;if(!alpha)continue;
    const edge=photoBorder&&!e.photoStyle&&e.role.startsWith('photo')&&[[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>{const xx=x+dx,yy=y+dy;return e.maskPoints?!composerInside(e.maskPoints,xx+.5,yy+.5):xx<e.clipX||yy<e.clipY||xx>=e.clipX+e.clipW||yy>=e.clipY+e.clipH;});
    rgb=edge?[255,255,255]:a.rgba.subarray(src,src+3);
   }
   const at=(y*256+x)*4,old=rgba[at+3]/255,total=alpha+old*(1-alpha);for(let i=0;i<3;i++)rgba[at+i]=Math.round((rgb[i]*alpha+rgba[at+i]*old*(1-alpha))/total);rgba[at+3]=Math.round(total*255);
  }
 }
 return {rgba,width:256,height:224};
}
export function hitTitleComposer(s,x,y){for(const e of s.elements.slice().sort((a,b)=>b.priority-a.priority)){if(!e.visible||!e.opacity)continue;const a=composerAssetPixels(s.assets[e.assetKey]),at=sourceAt(e,a,x,y);if(at>=0&&(!e.transparent||a.rgba[at+3]))return e.id;}return null;}
export function duplicateComposerLayer(s){validateTitleComposer(s);if(s.elements.length>=10)throw Error('Máximo de dez camadas');const e=s.elements.find(e=>e.id===s.selectedId);if(!e)throw Error('Selecione uma camada');const id='layer'+s.nextId++,copy={...structuredClone(e),id,name:(e.name+' cópia').slice(0,40),assetKey:id,priority:Math.min(9,e.priority+1),locked:false};s.assets[id]=structuredClone(s.assets[e.assetKey]);s.elements.push(copy);s.selectedId=id;s.prepared=false;return s;}
function crop(p,b){const rgba=new Uint8ClampedArray(b.width*b.height*4);for(let y=0;y<b.height;y++)for(let x=0;x<b.width;x++){const sx=b.x+x,sy=b.y+y;if(sx>=0&&sy>=0&&sx<256&&sy<224)rgba.set(p.rgba.slice((sy*256+sx)*4,(sy*256+sx)*4+4),(y*b.width+x)*4);}return {...b,rgba};}
export function prepareTitleComposer(base,changes,s){validateTitleComposer(s);let next=structuredClone(changes??{});const changed=['stripe','ball','photos','logo'].filter(g=>fingerprint(s,g)!==s.basis[g]);const frames={},customPhotos=s.elements.some(e=>e.role.startsWith('photo')&&e.photoStyle);for(const g of changed){const p=renderTitleComposer(s,{onlyGroup:g,photoBorder:g==='photos'&&customPhotos&&!!next.photoBorder});if(g==='logo'){const b={...titleLogoPixels(base,next),x:TITLE_LOGO_BOUNDS.x,y:TITLE_LOGO_BOUNDS.y};for(let y=0;y<224;y++)for(let x=0;x<256;x++)if(p.rgba[(y*256+x)*4+3]>=128&&(x<b.x||y<b.y||x>=b.x+b.width||y>=b.y+b.height))throw Error('Título fora da área nativa');const image=crop(p,b);next.logoTiles=Array.from(importTitleLogo(base,next,image.rgba,image.width,image.height));}else {const minY=g==='photos'?112:0,maxY=g==='photos'?216:g==='stripe'?120:112;for(let y=0;y<224;y++)for(let x=0;x<256;x++)if(p.rgba[(y*256+x)*4+3]>=128&&(y<minY||y>=maxY)&&g!=='photos')throw Error('Camada fora da área nativa: '+g);if(g==='photos'){p.clearMasks=Object.values(TITLE_PHOTO_MASKS);const smooth=s.elements.some(e=>e.role.startsWith('photo')&&e.photoStyle&&e.photoStyle.smooth!=='none'),bg=next.palettes?.stripe?.[0]??(base[0x4c292]|base[0x4c293]<<8),back=[0,5,10].map(k=>Math.round((bg>>k&31)*255/31)),center=smooth?renderTitleComposer({...s,elements:s.elements.map(e=>e.photoStyle?{...e,photoStyle:{...e.photoStyle,smooth:'none'}}:e)},{onlyGroup:'photos',photoBorder:customPhotos&&!!next.photoBorder}).rgba:p.rgba;for(let y=0;y<224;y++)for(let x=0;x<256;x++){const i=(y*256+x)*4,alpha=p.rgba[i+3],inside=p.clearMasks.some(points=>composerInside(points,x+.5,y+.5));if(!inside){if(center[i+3]>=128)throw Error('Fotos fora das máscaras nativas');if(smooth)p.rgba[i+3]=0;continue;}if(smooth&&inside&&alpha>0&&alpha<255){for(let c=0;c<3;c++)p.rgba[i+c]=Math.round((p.rgba[i+c]*alpha+back[c]*(255-alpha))/255);p.rgba[i+3]=255;}}if(customPhotos)delete next.photoBorder;}frames[g]=p;}}
 if(Object.keys(frames).length)next=composeTitleBackground(base,next,frames);for(const g of changed)if(s.elements.some(e=>group(e.role)===g&&e.visible&&e.conversion==='exact')){const frame=renderTitleComposer(s,{onlyGroup:g}),actual=g==='logo'?{...titleLogoPixels(base,next),x:TITLE_LOGO_BOUNDS.x,y:TITLE_LOGO_BOUNDS.y}:titleBackgroundPixels(base,g,next);for(let y=0;y<actual.height;y++)for(let x=0;x<actual.width;x++){const at=((y+actual.y)*256+x+actual.x)*4,j=(y*actual.width+x)*4;if(frame.rgba[at+3]>=128&&[0,1,2].some(c=>frame.rgba[at+c]!==actual.rgba[j+c]))throw Error('Conversão exata indisponível para esta paleta ou tiles compartilhados');}}return next;}
export function composerBudget(frame,s){const colors=new Set(),tiles=new Set();for(let i=0;i<frame.rgba.length;i+=4)if(frame.rgba[i+3])colors.add((frame.rgba[i]>>3)|((frame.rgba[i+1]>>3)<<5)|((frame.rgba[i+2]>>3)<<10));for(let y=0;y<224;y+=8)for(let x=0;x<256;x+=8){let hash=2166136261,used=false;for(let dy=0;dy<8;dy++)for(let dx=0;dx<8;dx++){const at=((y+dy)*256+x+dx)*4;used||=frame.rgba[at+3]>0;for(let c=0;c<4;c++)hash=Math.imul(hash^frame.rgba[at+c],16777619);}if(used)tiles.add(hash>>>0);}return {colors:colors.size,tiles:tiles.size,bytes:tiles.size*32,visible:s.elements.filter(e=>e.visible&&e.opacity).length};}

// Position and clipping are different concepts. Photos use intentional polygon
// masks; independent title graphics can use the image alpha without a tight crop.
export const isTitleGraphic=e=>['logo','stripe','ball'].includes(e.role);
export function titleAssetBounds(asset){
 const {width,height,rgba}=composerAssetPixels(asset);let x0=width,y0=height,x1=0,y1=0;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(rgba[(y*width+x)*4+3]){x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x+1);y1=Math.max(y1,y+1);}
 return x1>x0&&y1>y0?{x:x0,y:y0,w:x1-x0,h:y1-y0}:{x:0,y:0,w:width,h:height};
}
const fitScale=(v,min,max)=>Math.max(min,Math.min(max,v));
// Keep the photo polygon (when one exists); use its bounding box as the
// fitting target. Never stretch a replacement while aspect lock is enabled.
export function fitTitleLayerReplacement(e,asset,{allowUpscale=false}={}){
 const {width:w,height:h}=asset,box={x:e.clipX,y:e.clipY,w:e.clipW,h:e.clipH},bounds=titleAssetBounds(asset);
 // Prefer the full source rectangle. Transparent margins need not force a
 // reduction if the visible pixels already fit in the target window.
 const full=w<=box.w&&h<=box.h,visibleFits=bounds.w<=box.w&&bounds.h<=box.h;
 const b=full||!visibleFits&&!isTitleGraphic(e)?{x:0,y:0,w,h}:bounds;
 let sx=box.w/b.w,sy=box.h/b.h;
 if(e.lockAspect){const max=Math.min(8,512/w,448/h,allowUpscale?8:1),min=Math.max(.05,1/w,1/h);sx=sy=fitScale(Math.min(sx,sy),min,max);}
 else{sx=fitScale(sx,Math.max(.05,1/w),Math.min(8,512/w));sy=fitScale(sy,Math.max(.05,1/h),Math.min(8,448/h));}
 e.width=Math.max(1,w*sx);e.height=Math.max(1,h*sy);e.scaleX=sx*100;e.scaleY=sy*100;
 e.x=Math.round(box.x+(box.w-b.w*sx)/2-b.x*sx);e.y=Math.round(box.y+(box.h-b.h*sy)/2-b.y*sy);
 return e;
}
export function fitTitleGraphicClip(e,asset,{expand=false}={}){
 // Determine bounds with the same transform and sampling as the live renderer.
 // A user-edited polygon is intentionally preserved unless explicitly reset.
 const open={...e,maskPoints:null,clipX:0,clipY:0,clipW:256,clipH:224,visible:true,opacity:100};
 const a=composerAssetPixels(asset);let x0=256,y0=224,x1=0,y1=0;
 for(let y=0;y<224;y++)for(let x=0;x<256;x++){const src=sourceAt(open,a,x,y);if(src>=0&&(!e.transparent||a.rgba[src+3])){x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x+1);y1=Math.max(y1,y+1);}}
 if(x1<=x0||y1<=y0){x0=0;y0=0;x1=256;y1=224;}
 if(expand){x0=Math.min(x0,e.clipX);y0=Math.min(y0,e.clipY);x1=Math.min(256,Math.max(x1,e.clipX+e.clipW));y1=Math.min(224,Math.max(y1,e.clipY+e.clipH));}
 Object.assign(e,{clipX:x0,clipY:y0,clipW:x1-x0,clipH:y1-y0,maskPoints:null});return e;
}
export function repairTitleGraphicLayers(model){
 if(model.prepared)return false;let changed=false;
 for(const e of model.elements){if(!isTitleGraphic(e)||e.maskPoints||e.locked)continue;const a=model.assets[e.assetKey],before=JSON.stringify(e);
  if(e.lockAspect&&Math.abs(e.width/a.width-e.height/a.height)>.015)fitTitleLayerReplacement(e,a);
  fitTitleGraphicClip(e,a,{expand:true});changed||=before!==JSON.stringify(e);
 }return changed;
}
