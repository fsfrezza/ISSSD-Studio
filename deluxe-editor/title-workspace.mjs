// View-only workspace helpers. Coordinates remain in native SNES pixels.
export function nudgeTitleLayer(layer,key,large=false){
 const delta=large?8:1,offsets={ArrowLeft:[-delta,0],ArrowRight:[delta,0],ArrowUp:[0,-delta],ArrowDown:[0,delta]};
 if(!layer||layer.locked||!offsets[key])return false;
 const [dx,dy]=offsets[key],x=Math.max(-512,Math.min(512,layer.x+dx)),y=Math.max(-448,Math.min(448,layer.y+dy));
 if(x===layer.x&&y===layer.y)return false;
 layer.x=x;layer.y=y;return true;
}

export function titleWorkspaceHistory(limit=20){
 const past=[],future=[];
 return {
  record(state){past.push(structuredClone(state));if(past.length>limit)past.shift();future.length=0;},
  undo(state){if(!past.length)return null;future.push(structuredClone(state));return past.pop();},
  redo(state){if(!future.length)return null;past.push(structuredClone(state));return future.pop();},
  clear(){past.length=0;future.length=0;},
  get canUndo(){return !!past.length;},get canRedo(){return !!future.length;}
 };
}

// A photo and its crop live in independent screen coordinates. A group
// transform applies the very same affine map to both; a photo transform
// never touches the mask, including the saved polygon vertices.
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
export function titleMaskBounds(e){
 if(!e.maskPoints)return {x:e.clipX,y:e.clipY,w:e.clipW,h:e.clipH};
 const xs=e.maskPoints.map(p=>p[0]),ys=e.maskPoints.map(p=>p[1]),x=Math.min(...xs),y=Math.min(...ys);
 return {x,y,w:Math.max(1,Math.max(...xs)-x),h:Math.max(1,Math.max(...ys)-y)};
}
export function syncTitleMaskBounds(e){
 if(!e.maskPoints)return e;
 const b=titleMaskBounds(e),x=clamp(Math.floor(b.x),0,255),y=clamp(Math.floor(b.y),0,223);
 Object.assign(e,{clipX:x,clipY:y,clipW:clamp(Math.ceil(b.x+b.w)-x,1,256-x),clipH:clamp(Math.ceil(b.y+b.h)-y,1,224-y)});return e;
}
export function transformTitleMask(e,old,box){
 const b=titleMaskBounds(old),sx=box.w/b.w,sy=box.h/b.h;
 if(old.maskPoints){
  e.maskPoints=old.maskPoints.map(([x,y])=>[clamp(box.x+(x-b.x)*sx,0,256),clamp(box.y+(y-b.y)*sy,0,224)]);syncTitleMaskBounds(e);
 }else Object.assign(e,{clipX:box.x,clipY:box.y,clipW:box.w,clipH:box.h,maskPoints:null});
 return e;
}
export function moveTitlePhoto(e,old,x,y,mode='photo'){
 if(!Number.isFinite(x)||!Number.isFinite(y))throw Error('Posição inválida.');
 let dx=clamp(x,-512,512)-old.x,dy=clamp(y,-448,448)-old.y;
 if(mode==='group'){
  const b=titleMaskBounds(old);dx=clamp(dx,-b.x,Math.max(-b.x,256-b.x-b.w));dy=clamp(dy,-b.y,Math.max(-b.y,224-b.y-b.h));
  transformTitleMask(e,old,{...b,x:b.x+dx,y:b.y+dy});
 }
 e.x=old.x+dx;e.y=old.y+dy;return e;
}
export function resizeTitlePhoto(e,old,asset,width,height,mode='photo',anchor=null){
 if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)throw Error('Informe um tamanho maior que zero.');
 // Both axes are measured relative to the source art, not to the crop.
 let sx=width/old.width,sy=height/old.height;
 const minX=Math.max(1,asset.width*.05)/old.width,minY=Math.max(1,asset.height*.05)/old.height;
 let maxX=Math.min(512,asset.width*8)/old.width,maxY=Math.min(448,asset.height*8)/old.height;
 const b=titleMaskBounds(old);
 if(mode==='group'){maxX=Math.min(maxX,256/b.w);maxY=Math.min(maxY,224/b.h);}
 // Preserve an explicitly locked source aspect ratio, even for old drafts
 // whose geometry was distorted. Limit the pair together, not independently.
 if(old.lockAspect){
  const sourceScale=Math.min(width/asset.width,height/asset.height);
  const min=Math.max(.05,1/asset.width,1/asset.height,mode==='group'?old.width/(b.w*asset.width):0,mode==='group'?old.height/(b.h*asset.height):0);
  const max=Math.min(maxX*old.width/asset.width,maxY*old.height/asset.height);
  if(min>max)throw Error('O conjunto não cabe na tela com essa proporção.');
  const s=clamp(sourceScale,min,max);sx=s*asset.width/old.width;sy=s*asset.height/old.height;
 }else{sx=clamp(sx,Math.max(minX,mode==='group'?1/b.w:0),maxX);sy=clamp(sy,Math.max(minY,mode==='group'?1/b.h:0),maxY);}
 const pivot=anchor??(mode==='group'?[b.x+b.w/2,b.y+b.h/2]:[old.x+old.width/2,old.y+old.height/2]);
 let x=pivot[0]+(old.x-pivot[0])*sx,y=pivot[1]+(old.y-pivot[1])*sy;
 if(mode==='group'){
  const w=b.w*sx,h=b.h*sy,bx=pivot[0]+(b.x-pivot[0])*sx,by=pivot[1]+(b.y-pivot[1])*sy;
  const cx=clamp(bx,0,256-w),cy=clamp(by,0,224-h);x+=cx-bx;y+=cy-by;
  if(x< -512||x>512||y< -448||y>448)throw Error('O conjunto ultrapassa os limites de posição.');
  transformTitleMask(e,old,{x:cx,y:cy,w,h});
 }
 Object.assign(e,{x:clamp(x,-512,512),y:clamp(y,-448,448),width:clamp(old.width*sx,1,512),height:clamp(old.height*sy,1,448),scaleX:clamp(old.width*sx/asset.width*100,5,800),scaleY:clamp(old.height*sy/asset.height*100,5,800)});return e;
}
export function editTitleMaskBounds(e,key,value){
 const b=titleMaskBounds(e);if(!Number.isFinite(value))throw Error('Valor inválido.');
 const field={clipX:'x',clipY:'y',clipW:'w',clipH:'h'}[key];if(!field)return e;
 const next={...b,[field]:value};next.w=clamp(next.w,1,256);next.h=clamp(next.h,1,224);next.x=clamp(next.x,0,256-next.w);next.y=clamp(next.y,0,224-next.h);
 return transformTitleMask(e,e,next);
}
