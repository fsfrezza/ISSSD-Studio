// Original miniature portraits for the redesigned referee cards. The five
// shared colors fit alongside the ten UI colors in a SNES 4bpp palette.
const INK=Object.freeze({h:'#302722',s:'#94623a',m:'#c58b5c',l:'#f3ce9e',u:'#438c4e'});
export const REFEREE_BUST_COLORS=Object.freeze(Object.values(INK));
// Each string is one native pixel row, centered independently. Hair, face
// shading and collars distinguish the three busts without depending on a font.
const shoulders=[
 'hmmmh','hmmmh','hhhhhhhhhh',
 'huuuuhhuuuuh','huuuuuhhuuuuuh','huuuuuuuhhuuuuuuuh',
 'huuuuuuuuuuuuuuuuuh','hhhhhhhhhhhhhhhhhhhh'
];
const portraits=[
 [ // Carlos: dark side-part, warm skin, broad face.
  'hhhhhh','hhhhhhhhhh','hhhsshhhhhhh','hhssmmmmhhhh',
  'hmmmmmmmmmmh','hmmmmmmmmmmh','hmmmmmmmmmmh','hmmhmmmhmmmh',
  'smmmmmmmmmmms','smmmmmsmmmmms','hmmmmssmmmmh','hmmmhhhmmmmh',
  'hmmmmmmmmmmh','hmmmmmmmmh','hssssssh',...shoulders
 ],
 [ // Heinz: lighter parted hair and a narrower face.
  'hhhhhh','hssssssssh','hssmmssssssh','hssmmssssssh',
  'hsllllllllsh','hllllllllllh','hllllllllllh','hllhlllhlllh',
  'slllllllllls','sllllmllllls','hllllmlllllh','hlllsslllllh',
  'hllllllllh','hllllllllh','hmmmmmmh',...shoulders
 ],
 [ // Hasegawa: black fringe, dark eyes and a distinct jaw line.
  'hhhhhhhh','hhhhhhhhhhhh','hhhsshhhhhhhhh','hhhhhhhhhhhhh',
  'hhhhmmmmhhhh','hhmmmmmmmmhh','hmmmmmmmmmmh','hmmhhmhhmmmh',
  'smmmmmmmmmmms','smmmmmsmmmmms','hmmmmmsmmmmh','hmmmmssmmmmh',
  'hmmmmmmmmmmh','hmmmmmmmmh','hssssssh',...shoulders
 ]
];
export function drawRefereeBust(ctx,index,cx,top){
 const rows=portraits[index];if(!rows)return;
 rows.forEach((row,y)=>{
  const x0=Math.round(cx-row.length/2);
  for(let x=0;x<row.length;x++){
   const color=INK[row[x]];if(!color)continue;
   ctx.fillStyle=color;ctx.fillRect(x0+x,Math.round(top)+y,1,1);
  }
 });
}
