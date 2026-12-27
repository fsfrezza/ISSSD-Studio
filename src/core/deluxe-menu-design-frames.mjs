import {designModel,renderDesign,nextDesignSelection} from './deluxe-menu-design-renderer.mjs';
import {effectiveDesign,isExperimentalScreenLayout} from './deluxe-screen-designs.mjs';
import {encodeGradeFrame,rasterCanvas} from './deluxe-grade-scene.mjs';
export const MENU_SCENES=[{id:'01',owner:1,entry:0x9d22,bank:0xa4,tasks:[0x9d47,0x9d69,0x9d72,0x9dbd,0x9dc3],cursor:0x7e151c,offset:64,count:8,dispatch:0x9d79,input:0x858117,first:4,noop:2},
 {id:'02',owner:2,entry:0xe859,bank:0x8a,tasks:[0xe87e,0xe958],cursor:0x7e1542,offset:72,count:3,dispatch:0xe87e,input:0x858151,first:6,noop:4},
 {id:'04',owner:3,entry:0xc258,bank:0x8b,tasks:[0xc29e,0xc3f9],cursor:0x7e1544,offset:75,count:6,context:'league',dispatch:0xc29e,input:0x858151,first:6,noop:4},
 {id:'04',owner:4,entry:0xc258,bank:0x8b,tasks:[0xc29e,0xc3f9],cursor:0x7e1544,offset:81,count:8,context:'tournament',dispatch:0xc29e,input:0x858151,first:6,noop:4},
 {id:'04',owner:6,entry:0xc9f8,bank:0x8b,tasks:[0xca43,0xca60,0xca6a],cursor:0x7e151c,offset:89,count:9,variants:4,context:'friendly',nativeNavigation:true}];
export const activeMenuScenes=changes=>MENU_SCENES.filter(s=>isExperimentalScreenLayout(s.id,effectiveDesign(changes,s.id).layout)&&(s.context!=='friendly'||effectiveDesign(changes,s.id).layout==='grade'));
export function menuModelIndex(s,n){return s.id==='01'?(n%4)*2+Math.floor(n/4):s.id==='04'&&s.context!=='friendly'?(n>>1)+(n&1)*(s.count/2):n;}
export function menuNavigation(s,layout){
 return ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].flatMap(key=>Array.from({length:8},(_,n)=>{
  if(n>=s.count)return n;const i=nextDesignSelection(s.id,layout,s.count,menuModelIndex(s,n),key);
  return Array.from({length:s.count},(_,j)=>j).find(j=>menuModelIndex(s,j)===i);
 }));
}
export async function menuFrames(project,options={}){
 const result=[];
 for(const s of activeMenuScenes(project.changes)){
  const design=effectiveDesign(project.changes,s.id);let image=null;
  if(design.layout==='personalizada'&&design.image){
   if(!options.canvasFactory||typeof createImageBitmap!=='function')throw Error('Para exportar um layout personalizado com imagem, use o Editor no navegador.');
   const blob=await (await fetch(design.image)).blob();image=await createImageBitmap(blob);
  }
  try{for(let variant=0;variant<(s.variants??1);variant++)for(let n=0;n<s.count;n++){
   const ctx=options.canvasFactory?options.canvasFactory(256,224).getContext('2d'):rasterCanvas();
   renderDesign(ctx,s.id,designModel(s.id,project,menuModelIndex(s,n),s.context,{connected:variant+1}),design,image);
   result[s.offset+variant*s.count+n]=encodeGradeFrame({rgba:ctx.getImageData(0,0,256,224).data,sources:[],design});
  }}finally{image?.close();}
 }
 return result;
}
