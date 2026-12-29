import {REFEREE_BUST_COLORS} from './deluxe-referee-busts.mjs';
import {renderScenarioWithinBudget} from './deluxe-scenario-renderer.mjs';
import {isTrainingDesign} from './deluxe-training-designs.mjs';
import {designModel,renderDesign,nextDesignSelection} from './deluxe-menu-design-renderer.mjs';
import {effectiveDesign,isExperimentalScreenLayout} from './deluxe-screen-designs.mjs';
import {crispTextContext} from './deluxe-crisp-text.mjs';
import {encodeGradeFrame,rasterCanvas} from './deluxe-grade-scene.mjs';
export const MENU_SCENES=[{id:'01',owner:1,entry:0x9d22,bank:0xa4,tasks:[0x9d47,0x9d69,0x9d72,0x9dbd,0x9dc3],cursor:0x7e151c,offset:64,count:8,dispatch:0x9d79,input:0x858117,first:4,noop:2},
 {id:'02',owner:2,entry:0xe859,bank:0x8a,tasks:[0xe87e,0xe958],cursor:0x7e1542,offset:72,count:3,dispatch:0xe87e,input:0x858151,first:6,noop:4},
 {id:'04',owner:3,entry:0xc258,bank:0x8b,tasks:[0xc29e,0xc3f9],cursor:0x7e1544,offset:75,count:6,context:'league',dispatch:0xc29e,input:0x858151,first:6,noop:4},
 {id:'04',owner:4,entry:0xc258,bank:0x8b,tasks:[0xc29e,0xc3f9],cursor:0x7e1544,offset:81,count:8,context:'tournament',dispatch:0xc29e,input:0x858151,first:6,noop:4},
 {id:'04',owner:6,entry:0xc9f8,bank:0x8b,tasks:[0xca43,0xca60,0xca6a],cursor:0x7e151c,offset:89,count:9,variants:4,context:'friendly',nativeNavigation:true}];
export const SCENARIO_SCENE={id:'scenarios',owner:11,entry:0xa03c,bank:0x8a,fadeCall:0xa100,tasks:[0xa105],cursor:0x7e1550,offset:518,count:13,nativeNavigation:true};
// All possible native states, not a baked-in example. Focus ordinal 0 is EXIT.
export const OPTIONS_SCENE={id:'options',owner:12,entry:0x9b33,bank:0x8a,fadeCall:0x9b6f,tasks:[0x9b74],offset:531,count:200,nativeNavigation:true};
export const RULES_SCENE={id:'rules',owner:13,entry:0xa9ba,bank:0x8a,fadeCall:0xaa08,tasks:[0xaa0d],offset:731,count:384,nativeNavigation:true};
export const TRAINING_MODE_SCENE={id:'training-mode',owner:14,entry:0xabea,bank:0x8a,fadeCall:0xac74,tasks:[0xac79],cursor:0x7e1550,offset:1115,count:2,nativeNavigation:true};
export const TRAINING_PRACTICE_SCENE={id:'training-practice',owner:15,entry:0xad0a,bank:0x8a,fadeCall:0xad8e,fadeEntry:0x858687,fadeTask:0x86d7,tasks:[0xad93],cursor:0x7e1550,offset:1117,count:4,nativeNavigation:true};
export function priorityFrameState(id,n,changes={}){
 if(id==='options'){const focus=Math.floor(n/40),v=n%40,duration=(v>>1)&3,expanded=changes.improvements?.includes('one-minute');return {selected:(focus+4)%5,sim:{row0:v>>3,row1:expanded?(duration===3?0:duration+1):Math.min(2,duration),row2:v&1}};}
 if(id==='rules'){const focus=n>>6,v=n&63;return {selected:(focus+5)%6,sim:{row0:v>>5,row1:(v>>4)&1,row2:(v>>3)&1,row3:(v>>2)&1,row4:v&3}};}
 return {selected:n,sim:{}};
}
export const activeMenuScenes=changes=>[...MENU_SCENES,SCENARIO_SCENE,OPTIONS_SCENE,RULES_SCENE,TRAINING_MODE_SCENE,TRAINING_PRACTICE_SCENE].filter(s=>isExperimentalScreenLayout(s.id,effectiveDesign(changes,s.id).layout)&&(s.context!=='friendly'||effectiveDesign(changes,s.id).layout==='grade'));
export function menuModelIndex(s,n){return s.id==='01'?(n%4)*2+Math.floor(n/4):s.id==='04'&&s.context!=='friendly'?(n>>1)+(n&1)*(s.count/2):n;}
export function menuNavigation(s,layout){
 return ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].flatMap(key=>Array.from({length:8},(_,n)=>{
  if(n>=s.count)return n;const i=nextDesignSelection(s.id,layout,s.count,menuModelIndex(s,n),key);
  return Array.from({length:s.count},(_,j)=>j).find(j=>menuModelIndex(s,j)===i);
 }));
}
export async function menuFrames(project,options={},base){
 const result=[];
 for(const s of activeMenuScenes(project.changes)){
  const design=effectiveDesign(project.changes,s.id);let image=null;
  if(design.layout==='personalizada'&&design.image){
   if(!options.canvasFactory||typeof createImageBitmap!=='function')throw Error('Para exportar um layout personalizado com imagem, use o Editor no navegador.');
   const blob=await (await fetch(design.image)).blob();image=await createImageBitmap(blob);
  }
  try{for(let variant=0;variant<(s.variants??1);variant++)for(let n=0;n<s.count;n++){
   const priority=['options','rules','scenarios'].includes(s.id)||isTrainingDesign(s.id);
   const raw=options.canvasFactory?options.canvasFactory(256,224).getContext('2d'):rasterCanvas();
   const ctx=priority&&options.canvasFactory?crispTextContext(raw,options.canvasFactory):raw;
   const state=['options','rules','scenarios'].includes(s.id)?priorityFrameState(s.id,n,project.changes):{selected:menuModelIndex(s,n),sim:{connected:variant+1}};
   const model=designModel(s.id,project,state.selected,s.context,{...state.sim,base});
   try{if(s.id==='scenarios')result[s.offset+variant*s.count+n]=renderScenarioWithinBudget(ctx,model,design,image).frame;else{renderDesign(ctx,s.id,model,design,image);result[s.offset+variant*s.count+n]=encodeGradeFrame({rgba:ctx.getImageData(0,0,256,224).data,sources:[],design,extraColors:s.id==='rules'&&design.layout!=='personalizada'?REFEREE_BUST_COLORS:[]});}}catch(error){throw Error(`Tela ${s.id}, quadro ${n+1}: ${error.message}`,{cause:error});}
  }}finally{image?.close();}
 }
 return result;
}
