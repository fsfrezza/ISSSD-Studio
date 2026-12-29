// The same constrained render is used by the Editor and its ROM compiler.
// Keep the requested font, layout, and colors; only reduce scale if the
// actual SNES graphics allocation cannot hold the resulting frame.
import {renderDesign} from './deluxe-menu-design-renderer.mjs';
import {encodeGradeFrame} from './deluxe-grade-scene.mjs';

export function renderScenarioWithinBudget(ctx,model,design,image){
 const sizes=[design.size,...Array.from({length:Math.ceil((design.size-70)/5)},(_,i)=>Math.max(70,design.size-(i+1)*5))];
 for(const size of sizes){
  const applied={...design,size};
  const hit=renderDesign(ctx,'scenarios',model,applied,image);
  try{
   const frame=encodeGradeFrame({rgba:ctx.getImageData(0,0,256,224).data,sources:[],design:applied});
   return {hit,frame,size,adjusted:size!==design.size};
  }catch(error){
   if(!/limite de \d+ tiles excedido/.test(error.message)||size===70||design.layout==='personalizada')throw error;
  }
 }
}
