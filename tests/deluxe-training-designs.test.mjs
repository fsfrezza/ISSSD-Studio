import test from 'node:test';
import assert from 'node:assert/strict';
import {trainingDesignModel,TRAINING_DESIGNS} from '../src/core/deluxe-training-designs.mjs';
import {screenDesign,writeScreenDesign,pendingPriorityDesigns,validateScreenDesigns} from '../src/core/deluxe-screen-designs.mjs';
import {activeMenuScenes,menuFrames} from '../src/core/deluxe-menu-design-frames.mjs';
import {nextDesignSelection,textLayers} from '../src/core/deluxe-menu-design-renderer.mjs';
test('training menus use editable native text and selection-specific descriptions',()=>{
 const p={changes:{menuTexts:{'training-native':{data_87de77:'TREINO',data_87de80:'DESAFIO',data_87e8f8:'COBRAR FALTAS'}}}};
 assert.deepEqual(trainingDesignModel('training-mode',p).items,['TREINO','DESAFIO']);
 assert.equal(trainingDesignModel('training-practice',p,2).description,'COBRAR FALTAS');
 assert.equal(trainingDesignModel('training-practice',p,99).selected,3);
 const layers=textLayers(trainingDesignModel('training-practice',p));
 assert.ok(layers.find(l=>l.id==='item3').y<layers.find(l=>l.id==='description').y);
});
test('training menu layouts persist independently, render all native cursor states and preserve vertical selection',async()=>{
 const p={changes:{}};
 for(const [i,id] of TRAINING_DESIGNS.entries())writeScreenDesign(p.changes,id,{...screenDesign({},id),layout:i?'lateral':'lista'});
 validateScreenDesigns(JSON.parse(JSON.stringify(p.changes.screenDesigns)));
 assert.deepEqual(pendingPriorityDesigns(p.changes),TRAINING_DESIGNS);
 const scenes=activeMenuScenes(p.changes);assert.deepEqual(scenes.map(s=>s.count),[2,4]);assert.ok(scenes.every(s=>s.nativeNavigation));
 const frames=await menuFrames(p);for(const s of scenes)for(let i=0;i<s.count;i++)assert.ok(frames[s.offset+i]);
 assert.equal(nextDesignSelection('training-practice','lista',4,0,'ArrowDown'),1);
 assert.equal(nextDesignSelection('training-practice','lateral',4,1,'ArrowRight'),1);
});
