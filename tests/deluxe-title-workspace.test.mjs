import {test} from 'node:test';
import assert from 'node:assert/strict';
import {nudgeTitleLayer,titleWorkspaceHistory} from '../deluxe-editor/title-workspace.mjs';

test('native keyboard nudges honor locking, bounds and shift increments',()=>{
 const layer={x:0,y:0,locked:false};
 assert.equal(nudgeTitleLayer(layer,'ArrowRight'),true);
 assert.equal(nudgeTitleLayer(layer,'ArrowUp',true),true);
 assert.deepEqual(layer,{x:1,y:-8,locked:false});
 layer.x=509;
 nudgeTitleLayer(layer,'ArrowRight',true);
 assert.equal(layer.x,512);
 assert.equal(nudgeTitleLayer(layer,'ArrowRight'),false);
 layer.locked=true;
 assert.equal(nudgeTitleLayer(layer,'ArrowDown'),false);
});

test('draft history is isolated, bounded and clears redo after new edits',()=>{
 const history=titleWorkspaceHistory(2),state={elements:[{x:0}]};
 history.record(state);state.elements[0].x=1;
 history.record(state);state.elements[0].x=2;
 history.record(state);state.elements[0].x=3;
 const previous=history.undo(state);
 assert.equal(previous.elements[0].x,2);
 assert.equal(history.redo(previous).elements[0].x,3);
 assert.equal(history.undo(state).elements[0].x,2);
 assert.equal(history.undo(state).elements[0].x,1);
 assert.equal(history.canUndo,false);
 history.record(state);assert.equal(history.canRedo,false);
 history.clear();assert.equal(history.canUndo,false);
});

test('Photo can pan and zoom while polygon or rectangular mask stays exactly fixed',async()=>{
 const {moveTitlePhoto,resizeTitlePhoto}=await import('../deluxe-editor/title-workspace.mjs');
 const asset={width:100,height:80};
 for(const maskPoints of [null,[[24,30],[64,28],[64,70],[24,75]]]){
  const old={x:10,y:20,width:100,height:80,scaleX:100,scaleY:100,clipX:24,clipY:30,clipW:40,clipH:45,maskPoints,lockAspect:true};
  const e=structuredClone(old);moveTitlePhoto(e,old,16,27,'photo');
  assert.deepEqual([e.x,e.y],[16,27]);for(const k of ['clipX','clipY','clipW','clipH','maskPoints'])assert.deepEqual(e[k],old[k]);
  const moved=structuredClone(e);resizeTitlePhoto(e,moved,asset,150,120,'photo');
  assert.deepEqual([e.width,e.height,e.scaleX,e.scaleY],[150,120,150,150]);for(const k of ['clipX','clipY','clipW','clipH','maskPoints'])assert.deepEqual(e[k],old[k]);
 }
});
test('Group moves and scales image and mask by the same transform without bending polygons at the screen edge',async()=>{
 const {moveTitlePhoto,resizeTitlePhoto,titleMaskBounds}=await import('../deluxe-editor/title-workspace.mjs');
 const asset={width:100,height:80};
 for(const maskPoints of [null,[[24,30],[64,28],[64,70],[24,75]]]){
  const old={x:10,y:20,width:100,height:80,scaleX:100,scaleY:100,clipX:24,clipY:30,clipW:40,clipH:45,maskPoints,lockAspect:true},e=structuredClone(old);
  const b=titleMaskBounds(old);moveTitlePhoto(e,old,20,30,'group');const m=titleMaskBounds(e);assert.deepEqual([m.x,m.y,m.w,m.h],[b.x+10,b.y+10,b.w,b.h]);
  const moved=structuredClone(e);resizeTitlePhoto(e,moved,asset,150,120,'group');const q=titleMaskBounds(e);assert.deepEqual([e.width,e.height,q.w,q.h],[150,120,m.w*1.5,m.h*1.5]);
  assert.ok(Math.abs((q.x-e.x)/(m.x-moved.x)-1.5)<1e-9);assert.ok(Math.abs((q.y-e.y)/(m.y-moved.y)-1.5)<1e-9);
  const resized=structuredClone(e);moveTitlePhoto(e,resized,500,400,'group');const edge=titleMaskBounds(e);assert.ok(edge.x+edge.w<=256+1e-9);assert.ok(edge.y+edge.h<=224+1e-9);assert.ok(Math.abs(edge.w-q.w)<1e-9);assert.ok(Math.abs(edge.h-q.h)<1e-9);
 }
});
test('Changing crop geometry moves and resizes only the crop, including existing polygons',async()=>{
 const {editTitleMaskBounds,titleMaskBounds}=await import('../deluxe-editor/title-workspace.mjs');
 const e={x:1,y:2,width:100,height:80,clipX:20,clipY:30,clipW:40,clipH:40,maskPoints:[[20,30],[60,30],[60,70],[20,70]]};
 editTitleMaskBounds(e,'clipW',60);assert.equal(titleMaskBounds(e).w,60);assert.equal(e.width,100);editTitleMaskBounds(e,'clipX',30);assert.equal(titleMaskBounds(e).x,30);assert.equal(e.x,1);
});
