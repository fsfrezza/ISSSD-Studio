// Keep generic family values compatible with existing projects. Named fonts
// are local system fonts; the preview falls back to their generic category.
export const DESIGN_FONT_GROUPS=Object.freeze([
 {family:'sans-serif',label:'Sem serifa',fonts:Object.freeze(['Arial','Century Gothic','Comic Sans MS','Tahoma','Verdana','Trebuchet MS'])},
 {family:'serif',label:'Serifada',fonts:Object.freeze(['Times New Roman','Georgia','Garamond','Cambria','Palatino Linotype'])},
 {family:'monospace',label:'Monoespaçada',fonts:Object.freeze(['Courier New','Consolas','Lucida Console','Cascadia Mono','Monaco'])}
].map(Object.freeze));
export const DESIGN_FONT_VALUES=Object.freeze(DESIGN_FONT_GROUPS.flatMap(({family,fonts})=>[family,...fonts]));
export function designFontFamily(value){
 for(const group of DESIGN_FONT_GROUPS){
  if(value===group.family)return value;
  if(group.fonts.includes(value))return JSON.stringify(value)+', '+group.family;
 }
 return 'sans-serif';
}
