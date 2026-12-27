// Five original pixel-art mood icons; animation is presentation-only.
// Draw the entire scale at native resolution and highlight the chosen mood.
export const CONDITION_NAMES=['Muito ruim','Ruim','Normal','Boa','Excelente'];
const colors=['#7758d9','#4b98e9','#f5d445','#f59b38','#ed4c55'];
export function drawConditionFaces(ctx,x,y,width,height,selected,phase=0,border='#e9cd66'){
 const step=Math.min(13,Math.floor(width/5)),size=Math.max(5,Math.min(11,step-2,Math.floor(height)-2)),left=Math.round(x-step*2-size/2);
 for(let i=0;i<5;i++){
  const xx=left+i*step,yy=Math.round(y-size/2)+(i===selected&&phase%4===1?-1:0);
  if(i===selected){ctx.strokeStyle=border;ctx.strokeRect(xx-1+.5,yy-1+.5,size+1,size+1);}
  ctx.fillStyle=colors[i];ctx.fillRect(xx+1,yy,size-2,size);ctx.fillRect(xx,yy+1,size,size-2);
  ctx.fillStyle='#202638';const ey=yy+Math.floor(size*.33),blink=(phase+i*2)%9===0;
  ctx.fillRect(xx+2,ey,1,blink?1:2);ctx.fillRect(xx+size-3,ey,1,blink?1:2);
  const my=yy+size-3;ctx.fillRect(xx+2,my,Math.max(1,size-4),1);
  if(i<2){ctx.fillRect(xx+1,my+1,1,1);ctx.fillRect(xx+size-2,my+1,1,1);}
  if(i>2){ctx.fillRect(xx+1,my-1,1,1);ctx.fillRect(xx+size-2,my-1,1,1);}
 }
 return {left:left-1,top:Math.round(y-size/2)-2,width:step*4+size+2,height:size+4};
}
