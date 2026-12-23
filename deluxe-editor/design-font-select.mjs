import {DESIGN_FONT_GROUPS,designFontFamily} from '../src/core/deluxe-design-fonts.mjs';

// A real grouped dropdown shared by all editable screen designs.
export function createDesignFontSelect(doc=globalThis.document){
 const select=doc.createElement('select');
 for(const {family,label,fonts} of DESIGN_FONT_GROUPS){
  const group=doc.createElement('optgroup');group.label=label;
  for(const [value,name] of [[family,label+' (padrão do sistema)'],...fonts.map(font=>[font,font])]){
   const option=doc.createElement('option');option.value=value;option.textContent=name;
   option.style.fontFamily=designFontFamily(value);group.append(option);
  }
  select.append(group);
 }
 select.title='As fontes instaladas no computador têm prioridade. Caso uma esteja ausente, a prévia usa o padrão do respectivo grupo.';
 return select;
}
