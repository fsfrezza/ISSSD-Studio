import {analyzeDeluxeSpace} from '../src/core/deluxe-project.mjs';

// Only measurements cross the worker boundary. No export, checksum or download.
const spaceGraphics={};
self.onmessage=async({data:{file,json}})=>{
 try{
  const report=await analyzeDeluxeSpace(file,JSON.parse(json),{
   spaceGraphics,canvasFactory:(w,h)=>new OffscreenCanvas(w,h),
   onSpaceProgress:partial=>self.postMessage({partial})
  });
  self.postMessage({report});
 }catch(error){self.postMessage({error:error.message||String(error)});}
};
