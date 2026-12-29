import test from 'node:test';
import assert from 'node:assert/strict';
import {renderMegaCup} from '../deluxe-editor/megacup-editor.mjs';
import {MEGACUP_SINGLE_ROUND,MEGACUP_DOUBLE_ROUND} from '../src/core/deluxe-competitions.mjs';
test('Megacopa editor exposes only the two formats and calculates totals from the project',()=>{
 const old=globalThis.document;
 class Node{constructor(tag){this.tag=tag;this.children=[];this.textContent='';}append(...children){this.children.push(...children);}replaceChildren(){this.children=[];}setAttribute(){}}
 globalThis.document={createElement:tag=>new Node(tag)};
 try{
  const root=new Node('div'),project={changes:{megaCup:{...MEGACUP_SINGLE_ROUND},unrelated:123,structure:{teams:Array.from({length:60},(_,i)=>({name:'Team '+i})),groups:Array.from({length:9},(_,i)=>Array.from({length:6},(_,j)=>i*6+j)),secret:[54,55,56,57,58,59]}}};
  let changed=0;renderMegaCup(root,project,()=>changed++);
  const select=root.children[0].children[0];assert.equal(select.value,'single-round');
  assert.deepEqual(select.children.map(o=>o.textContent),['TURNO ÚNICO','TURNO E RETURNO']);
  assert.match(root.children[1].textContent,/54 equipes regulares · 53 rodadas/);
  select.value='double-round';select.onchange();
  assert.equal(changed,1);assert.deepEqual(project.changes.megaCup,MEGACUP_DOUBLE_ROUND);assert.equal(project.changes.unrelated,123);
  assert.match(root.children[1].textContent,/54 equipes regulares · 106 rodadas/);
  project.changes.structure.groups.pop();renderMegaCup(root,project,()=>changed++);
  assert.match(root.children[1].textContent,/48 equipes regulares · 94 rodadas/);
 }finally{if(old===undefined)delete globalThis.document;else globalThis.document=old;}
});
