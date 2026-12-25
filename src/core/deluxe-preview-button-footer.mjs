import {designFontFamily} from './deluxe-design-fonts.mjs';

// A fixed gap in preview pixels, independent of font and whitespace wrapping.
export const PREVIEW_BUTTON_GAP=28;
export function drawPreviewButtonFooter(ctx,text,{x,y,size,align='center',maxWidth=240,font,weight='bold',shadow=false,color,shadowColor}){
 const match=/^(A:\s*.*?)\s+(B:\s*.*)$/u.exec(text);
 if(!match)return null;
 const [,confirm,cancel]=match;
 let a,b;
 do{ctx.font=weight+' '+size+'px '+designFontFamily(font);a=ctx.measureText(confirm).width;b=ctx.measureText(cancel).width;if(a+b+PREVIEW_BUTTON_GAP<=maxWidth||size<=6)break;size--;}while(true);
 const scale=Math.min(1,(maxWidth-PREVIEW_BUTTON_GAP)/Math.max(1,a+b));a*=scale;b*=scale;
 const width=a+PREVIEW_BUTTON_GAP+b,left=align==='center'?x-width/2:align==='right'?x-width:x;
 ctx.textAlign='left';ctx.textBaseline='middle';
 const draw=(offset,fill)=>{ctx.fillStyle=fill;ctx.fillText(confirm,left+offset,y+offset,a);ctx.fillText(cancel,left+a+PREVIEW_BUTTON_GAP+offset,y+offset,b);};
 if(shadow)draw(1,shadowColor);draw(0,color);
 return {left,top:y-size/2,width,height:size+2};
}
