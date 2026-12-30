import {DESIGN_FONT_GROUPS} from '../src/core/deluxe-design-fonts.mjs';
import {INTRO_LAYOUTS,INTRO_COLORS,competitionIntro,competitionIntroPalette,drawCompetitionIntro,validateCompetitionIntro} from '../src/core/deluxe-competition-intro.mjs';
import {DESIGN_PALETTES} from '../src/core/deluxe-screen-designs.mjs';
import {rasterCanvas} from '../src/core/deluxe-grade-scene.mjs';
export function renderCompetitionIntroEditor(root,project,id,onChange){
 if(!root)return;root.replaceChildren();if(!project)return;
 const c=project.changes,doc=root.ownerDocument,make=(tag,t)=>{const e=doc.createElement(tag);if(t!==undefined)e.textContent=t;return e;};
 const grid=make('div'),controls=make('div'),preview=make('div');grid.className='design-grid';grid.append(controls,preview);root.append(grid);
 const field=(t,e)=>{const l=make('label',t);l.append(e);controls.append(l);return e;};
 const select=(t,choices)=>{const e=make('select');for(const [key,label]of Object.entries(choices)){const o=make('option',label);o.value=key;e.append(o);}return field(t,e);};
 const layout=select('Layout',INTRO_LAYOUTS),title=field('Título',make('input'));title.maxLength=24;
 const font=field('Fonte',make('select'));for(const group of DESIGN_FONT_GROUPS){const opt=make('optgroup');opt.label=group.label;for(const n of [group.family,...group.fonts]){const o=make('option',n===group.family?group.label+' (padrão)':n);o.value=n;opt.append(o);}font.append(opt);}
 const size=field('Tamanho da fonte (%)',make('input'));size.type='range';size.min=60;size.max=140;
 const shadow=field('Sombra do título',make('input'));shadow.type='checkbox';
 const theme=select('Tema',Object.fromEntries(Object.keys(DESIGN_PALETTES).map(k=>[k,k[0].toUpperCase()+k.slice(1)])));
 const inherit=field('Herdar cores do menu principal',make('input'));inherit.type='checkbox';
 const colors={};for(const [k,t]of Object.entries(INTRO_COLORS)){const e=make('input');e.type='color';colors[k]=field(t,e);}
 const restore=make('button','Restaurar cores do tema');restore.type='button';controls.append(restore);
 const info=make('p');info.className='hint';controls.append(info);
 const wrap=make('div');wrap.className='preview-wrap';const canvas=make('canvas');canvas.width=256;canvas.height=224;canvas.setAttribute('aria-label','Prévia da abertura da competição');wrap.append(canvas);preview.append(wrap);
 const caption=make('p');caption.className='hint';preview.append(caption);
 function refresh(){
  const v=competitionIntro(c,id),original=v.layout==='original',p=competitionIntroPalette(c,id);layout.value=v.layout;if(doc.activeElement!==title)title.value=v.title;title.disabled=original;font.value=v.font;size.value=v.size;shadow.checked=v.shadow;font.disabled=size.disabled=shadow.disabled=original;theme.value=v.theme;theme.disabled=original||v.inherit;inherit.checked=v.inherit;inherit.disabled=original;restore.disabled=original;
  for(const[k,e]of Object.entries(colors)){e.value=p[k];e.disabled=original;}
  const enabled=id==='cup'?c.championshipPots:c.megaCup;
  info.textContent=enabled?'A configuração será aplicada à abertura existente, antes da seleção de equipes.':'Configure a competição para aplicar a nova abertura.';
  canvas.hidden=original;caption.textContent=original?'A animação gráfica nativa é preservada; o título editável só é usado nos outros layouts.':'Prévia em 256 × 224; a abertura utiliza o fade e os controles nativos.';
  if(!original){const r=rasterCanvas((w,h)=>{const cv=make('canvas');cv.width=w;cv.height=h;return cv;});drawCompetitionIntro(r,c,id);const ctx=canvas.getContext('2d'),f=ctx.createImageData(256,224),data=r.getImageData(0,0,256,224).data;for(let i=0;i<data.length;i+=4)for(let j=0;j<3;j++)data[i+j]=Math.round(Math.round(data[i+j]*31/255)*255/31);f.data.set(data);ctx.putImageData(f,0,0);}
 }
 function update(patch){try{const next={...c.competitionIntro,[id]:{...competitionIntro(c,id),...patch}};validateCompetitionIntro(next);c.competitionIntro=next;title.setCustomValidity('');refresh();onChange();}catch(e){title.setCustomValidity(e.message);info.textContent=e.message;}}
 title.oninput=()=>update({title:title.value});title.onblur=()=>{title.value=competitionIntro(c,id).title;title.setCustomValidity('');refresh();};
 font.onchange=()=>update({font:font.value});size.oninput=()=>update({size:Number(size.value)});shadow.onchange=()=>update({shadow:shadow.checked});
 layout.onchange=()=>update({layout:layout.value});theme.onchange=()=>update({theme:theme.value,colors:{}});inherit.onchange=()=>update({inherit:inherit.checked,colors:{}});restore.onclick=()=>update({colors:{}});for(const[k,e]of Object.entries(colors))e.oninput=()=>update({colors:{...competitionIntro(c,id).colors,[k]:e.value}});refresh();
}
