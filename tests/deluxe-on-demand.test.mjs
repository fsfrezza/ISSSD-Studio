import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {deluxeImprovementState} from '../src/core/deluxe-improvements.mjs';

const app=readFileSync(new URL('../deluxe-editor/app.mjs',import.meta.url),'utf8');
test('improvement changes need no build, project copy or preview',()=>{
 const changes={improvements:[],get players(){throw Error('roster accessed');}};
 const box={},badge={},all={},none={},ids=['modern-kickoff'];
 const context={project:{changes},file:{},deluxeImprovementState,SHIRT_NUMBER_COLOR_ID:'shirt',
  status(){},fileActions:{clearDownload(){}},ids,box,badge,all,none};
 runInNewContext(app.slice(app.indexOf('const improvementControls='),app.indexOf('function validationButton()'))+`
  improvementControls.set(ids[0],{box,badge,item:{id:ids[0],status:'available',capability:'gameplay'}});
  improvementGroups.push({button:all,ids,checked:true},{button:none,ids,checked:false});
  this.toggle=checked=>updateImprovements(ids,checked);
 `,context);
 for(const checked of [true,true,false,true,false]){
  context.toggle(checked);
  assert.equal(box.checked,checked);
  assert.equal(changes.improvements.length,Number(checked));
  assert.equal(all.disabled,checked);
  assert.equal(none.disabled,!checked);
  assert.match(badge.className,checked?/status-active/:/status-inactive/);
 }
});

test('hidden panels render only the latest requested update on first opening',()=>{
 const panel={hidden:true};
 let open,draws=0;
 const context={project:{},document:{querySelector:()=>panel,addEventListener:(name,fn)=>{open=fn;}}};
 const start=app.indexOf('const pendingPanels=');
 runInNewContext(app.slice(start,app.indexOf('function render(){',start)),context);
 context.requestPanel('players',()=>assert.fail('stale render'));
 context.requestPanel('players',()=>draws++);
 assert.equal(draws,0);
 panel.hidden=false;
 open({detail:'players'});
 open({detail:'players'});
 assert.equal(draws,1);
});
