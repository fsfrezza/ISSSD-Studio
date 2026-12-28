// Render the selected font with binary coverage appropriate to native pixels.
export function crispTextContext(ctx,createCanvas){
 // Reuse one text mask per page instead of allocating a new full screen
 // surface for every label in hundreds of generated menu variants.
 const mask=createCanvas(ctx.canvas.width,ctx.canvas.height),paint=mask.getContext('2d',{willReadFrequently:true});
 return new Proxy(ctx,{get(target,key){
  if(key==='fillText')return (value,x,y,maxWidth)=>{
   paint.clearRect(0,0,mask.width,mask.height);
   paint.font=target.font;paint.textAlign=target.textAlign;paint.textBaseline=target.textBaseline;paint.fillStyle=target.fillStyle;
   if(maxWidth===undefined)paint.fillText(value,x,y);else paint.fillText(value,x,y,maxWidth);
   const image=paint.getImageData(0,0,mask.width,mask.height);
   for(let i=3;i<image.data.length;i+=4)image.data[i]=image.data[i]>=128?255:0;
   paint.putImageData(image,0,0);target.drawImage(mask,0,0);
  };
  const value=Reflect.get(target,key,target);return typeof value==='function'?value.bind(target):value;
 },set(target,key,value){return Reflect.set(target,key,value,target);}});
}
