// Six native conditions (including random). The sprite sheet is sampled from
// the original ROM's condition layer, with twelve successive animation frames.
export const CONDITION_NAMES=['Muito ruim','Ruim','Normal','Boa','Excelente','Aleatória'];
export const RANDOM_CONDITION=5;
export function drawConditionFaces(ctx,x,y,width,height,selected,phase=0,border='#e9cd66',atlas,reverse=false,compact=false){
 const step=Math.min(16,Math.floor(width/6)),size=Math.max(5,Math.min(step,Math.floor(height*0.8))),h=Math.round(size*20/16);
 const left=Math.round(x-step*3),top=Math.round(y-h/2);
 ctx.imageSmoothingEnabled=false;
 for(let position=0;position<6;position++){
  const i=reverse?5-position:position,xx=left+position*step+Math.floor((step-size)/2);
  if(atlas)ctx.drawImage(atlas,i*16,(phase%12)*20,16,20,xx,top,size,h);
  if(i===selected){if(compact){ctx.fillStyle=border;ctx.fillRect(left+position*step,top-5,step,2);}else{ctx.strokeStyle=border;ctx.strokeRect(left+position*step+.5,top+.5,step-1,h-1);}}
 }
 return {left,top,width:6*step,height:h};
}
