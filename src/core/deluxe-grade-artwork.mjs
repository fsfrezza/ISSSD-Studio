// Rendering-only treatment. Never changes the imported PNG or saved indices.
// Measure silhouette contrast at the actual display resolution; dark badges
// get a one-pixel outline on dark themes (and vice versa on light themes).
const rgb=c=>[c&31,c>>5&31,c>>10&31];
const hex555=s=>[1,3,5].reduce((n,i,j)=>n|(Math.round(parseInt(s.slice(i,i+2),16)*31/255)<<(j*5)),0);
const luminance=c=>rgb(c).map(x=>{x/=31;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;}).reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0);
const contrast=(a,b)=>(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
const distance=(a,b)=>rgb(a).reduce((n,v,i)=>n+(v-rgb(b)[i])**2,0);
export function gradeDisplayArtwork(source,kind,area,palette,selected=false){
 if(!source)return source;
 if(kind==='flag'){
  if(area!=='grid')return source;
  const width=24,height=16;
  const pixels=Array.from({length:width*height},(_,i)=>source.pixels[Math.min(source.height-1,Math.floor((Math.floor(i/width)+.5)*source.height/height))*source.width+Math.min(source.width-1,Math.floor((i%width+.5)*source.width/width))]);
  return {width,height,pixels,colors:source.colors};
 }
 const limit=area==='grid'?16:64;
 // Keep the crest square including transparent padding; never stretch its actual aspect ratio.
 const width=limit,height=limit,scale=Math.min(width/source.width,height/source.height),w=Math.max(1,Math.round(source.width*scale)),h=Math.max(1,Math.round(source.height*scale)),ox=Math.floor((width-w)/2),oy=Math.floor((height-h)/2);
 const pixels=Array(width*height).fill(0),colors=source.colors.slice();
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)pixels[(oy+y)*width+ox+x]=source.pixels[Math.min(source.height-1,Math.floor((y+.5)*source.height/h))*source.width+Math.min(source.width-1,Math.floor((x+.5)*source.width/w))];
 const bg=luminance(hex555(area==='grid'?(selected?palette.accent:palette.panel):palette.background));
 const neighbors=i=>{const x=i%width,y=Math.floor(i/width),n=[];if(x>0)n.push(i-1);if(x<width-1)n.push(i+1);if(y>0)n.push(i-width);if(y<height-1)n.push(i+width);return n;};
 const edge=pixels.map((p,i)=>p&&neighbors(i).some(j=>!pixels[j])?i:-1).filter(i=>i>=0);
 const weak=edge.filter(i=>contrast(luminance(colors[pixels[i]]),bg)<2.6);
 if(!edge.length||weak.length/edge.length<.28)return {width,height,colors,pixels};
 // An outline is explicitly chosen for the current background, not baked into the matrix.
 const outline=contrast(luminance(0x7fff),bg)>=contrast(luminance(0),bg)?0x7fff:0;
 let index=colors.findIndex((c,i)=>i>0&&c===outline);
 if(index<0){
  const used=new Set(pixels.filter(Boolean));
  index=colors.findIndex((_,i)=>i>0&&!used.has(i));
  if(index<0&&colors.length<16)index=colors.length;
  if(index<0){
   const counts=Array(colors.length).fill(0);pixels.forEach(i=>counts[i]++);
   index=Array.from(used).reduce((a,b)=>counts[a]<=counts[b]?a:b);
   const keep=Array.from(used).filter(i=>i!==index);
   const replacement=keep.reduce((a,b)=>distance(colors[index],colors[a])<=distance(colors[index],colors[b])?a:b);
   for(let i=0;i<pixels.length;i++)if(pixels[i]===index)pixels[i]=replacement;
  }
  colors[index]=outline;
 }
 const mask=pixels.slice();
 for(let i=0;i<mask.length;i++)if(!mask[i]&&neighbors(i).some(j=>mask[j]))pixels[i]=index;
 return {width,height,colors,pixels};
}
