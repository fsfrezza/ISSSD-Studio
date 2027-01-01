import {buildDeluxeProject} from '../src/core/deluxe-project.mjs';

// Uma tarefa por worker. A ROM original permanece disponível no editor.
self.onmessage=async({data:{file,project}})=>{
 try{
  const result=await buildDeluxeProject(file,project,{
   canvasFactory:(width,height)=>new OffscreenCanvas(width,height)
  });
  self.postMessage({result},[result.rom.buffer]);
 }catch(error){
  self.postMessage({error:error?.message||String(error)});
 }
};
