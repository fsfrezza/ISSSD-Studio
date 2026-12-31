import {hairFrame,setDeluxeHairFrame} from '../src/core/deluxe-hair-editor.mjs';
import {IndexedPixelEditor} from '../src/core/pixel-editor.mjs';
import {appearanceBgrHex} from '../src/core/player-appearance.mjs';
import {deluxeAppearance,drawIndexedPreview} from '../src/core/deluxe-visual-preview.mjs';
import {bindPixelStroke} from './pixel-workspace.mjs';

export function installHairPixelEditor(root,{base,project,style,palette,onPreview,onApply,onStatus}){
 if(style===0)return;
 const make=(tag,text)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;return el;};
 const section=make('details');section.className='hair-pixel-editor';section.append(make('summary','Editar pixels deste tipo de cabelo'));root.append(section);
 const note=make('p','Desenho compartilhado por todos os jogadores com este tipo. As cores são as da paleta do jogador selecionado: o índice 1 é a cor do cabelo; os outros índices reaproveitam pele e uniforme. O SNES ainda não possui uma segunda cor independente.');note.className='hint';section.append(note);const usage=make('p');usage.className='hint';section.append(usage);section.ontoggle=()=>{if(!section.open)return;let count=0;for(let t=0;t<(project.changes.structure?.teams.length??36);t++)for(let p=0;p<20;p++)if(p!==0&&p!==11&&deluxeAppearance(base,project,t,p).hair===style)count++;usage.textContent='Este tipo é usado por '+count+' jogadores de linha. A alteração afeta todos eles.';};
 let edits=structuredClone(project.changes.hairSpriteEdits??{}),editor,ink=1,tool='pencil',dirty=false,busy=false;
 const frame=make('select');frame.setAttribute('aria-label','Quadro da animação do cabelo');for(let i=0;i<24;i++){const o=make('option','Quadro '+(i+1));o.value=String(i);frame.append(o);}const label=make('label','Quadro da animação');label.append(frame);section.append(label);
 const canvas=make('canvas');canvas.className='hair-pixel-canvas';canvas.setAttribute('aria-label','Editor de pixels do cabelo');section.append(canvas);
 const swatches=make('div');swatches.className='hair-pixel-colors';section.append(swatches);
 const colors=palette.map((_,i)=>{const b=make('button',String(i));b.type='button';b.style.background=i?appearanceBgrHex(palette[i]):'#ffffff';b.style.color=i&&((palette[i]&31)+(palette[i]>>5&31)+(palette[i]>>10&31))<42?'white':'black';b.title=i===0?'Transparência':i===1?'Cor do cabelo':'Cor compartilhada '+i;b.onclick=()=>{ink=i;tool=i===0?'eraser':'pencil';sync();};swatches.append(b);return b;});
 const actions=make('div');actions.className='hair-pixel-actions';section.append(actions);
 const button=(t,fn)=>{const b=make('button',t);b.type='button';b.onclick=fn;actions.append(b);return b;};
 button('Lápis',()=>{tool='pencil';sync();});button('Borracha',()=>{tool='eraser';sync();});button('Preencher',()=>{tool='fill';sync();});button('Conta-gotas',()=>{tool='pick';sync();});
 button('Desfazer',()=>{if(!busy&&editor.undo())commit();});button('Refazer',()=>{if(!busy&&editor.redo())commit();});
 button('Restaurar quadro',()=>{if(busy)return;const original=hairFrame(base,undefined,style,Number(frame.value));if(editor.replace(original))commit();});
 const apply=button('Aplicar desenho ao projeto',async()=>{if(!dirty||busy)return;busy=true;sync();onStatus('Verificando o desenho na compilação da ROM…');try{await onApply(edits);dirty=false;}catch(e){onStatus(e.message);}finally{busy=false;sync();}});
 const info=make('p');info.className='hint';section.append(info);
 function sync(){colors.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===ink)));frame.disabled=busy;for(const b of actions.querySelectorAll('button'))b.disabled=busy;apply.disabled=!dirty||busy;info.textContent=(dirty?'Alterações locais; aplique para salvar.':'Desenho do projeto.')+' Ferramenta: '+({pencil:'lápis',eraser:'borracha',fill:'preencher',pick:'conta-gotas'}[tool]);}
 function draw(){if(!editor)return;drawIndexedPreview(canvas,{width:8,height:8,pixels:editor.snapshot()},palette);sync();}
 function commit(){edits=setDeluxeHairFrame(base,edits,style,Number(frame.value),editor.snapshot());dirty=true;onPreview(edits);draw();}
 function load(){editor=new IndexedPixelEditor({width:8,height:8,pixels:hairFrame(base,edits,style,Number(frame.value))});draw();}
 const strokes=bindPixelStroke(canvas,{getEditor:()=>busy?null:editor,getTool:()=>tool,getInk:()=>ink,setInk:i=>{ink=i;sync();},draw,commit});
 frame.onchange=()=>{strokes.cancel();load();};frame.value='0';load();
}
