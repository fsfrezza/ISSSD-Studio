import test from 'node:test';
import assert from 'node:assert/strict';
import {cupBracketPalette,cupBracketColors,validateCupBracketVisual,compileCupBracketFade,CUP_BRACKET_FADE_ORIGINAL} from '../src/core/deluxe-cup-bracket-visual.mjs';
import {bracketSample,bracketStageSample} from '../deluxe-editor/cup-bracket-editor.mjs';
import {DELUXE_SCHEMA} from '../src/core/deluxe-project.mjs';
import {exportDeluxeModule,importDeluxeModule} from '../src/core/deluxe-module-transfer.mjs';
const config={style:'clean',theme:'estadio',inherit:false,colors:{background:'#123456',panel:'#345678',border:'#abcdef'}};
test('only wallpaper and identified native BG panels and connectors change; native fade retains caller stack',()=>{
 assert.deepEqual(cupBracketPalette({}),[]);
 const c={cupBracketVisual:config},pal=new Map(cupBracketPalette(c));
 assert.equal(pal.get(0x11),pal.get(0x1f));
 assert.ok([...pal].every(([i,v])=>(i===0||i>=0x11&&i<=0x1f||i>=0x71&&i<=0x7e)&&v>=0&&v<32768));
 assert.equal(pal.size,30);
 assert.notEqual(pal.get(0x72),pal.get(0x78));
 assert.deepEqual([...compileCupBracketFade(c).slice(-4)],[0x5c,...CUP_BRACKET_FADE_ORIGINAL.slice(1)]);
 assert.equal(cupBracketColors({cupBracketVisual:{...config,inherit:true,colors:{}},screenDesigns:{'01':{theme:'arcade',colors:{background:'#123456'}}}}).background,'#123456');
});
test('independent bracket module preserves project settings',()=>{
 validateCupBracketVisual(config);
 assert.throws(()=>validateCupBracketVisual({...config,colors:{text:'#ffffff'}}),/inválida/);
 const project={schema:DELUXE_SCHEMA,version:1,base:{sha256:'test'},changes:{strategyTexts:{},improvements:[],players:{},cupBracketVisual:config}};
 const target=structuredClone(project);delete target.changes.cupBracketVisual;
 const data=JSON.parse(JSON.stringify(exportDeluxeModule(project,'cup-bracket-screen')));
 assert.deepEqual(importDeluxeModule(target,'cup-bracket-screen',data),project);
});
test('illustrative bracket uses exactly two teams per group and does not mutate state',()=>{
 const changes={},before=structuredClone(changes),pairs=bracketSample(changes);
 assert.equal(pairs.length,8);assert.equal(new Set(pairs.flat().map(t=>t.id)).size,16);
 assert.deepEqual(changes,before);
});

test('preview can select all four knockout stages with actual project team identities',()=>{
 const c={},before=structuredClone(c);
 for(let stage=0;stage<4;stage++){const pairs=bracketStageSample(c,stage);assert.equal(pairs.length,8>>stage);assert.equal(new Set(pairs.flat().map(t=>t.id)).size,16>>stage);}
 assert.deepEqual(c,before);
});

test('new bracket geometry changes panel tiles independently of palette, preserves connector slots and module',async()=>{
 const {cupBracketGeometryTiles,cupBracketVisualActive}=await import('../src/core/deluxe-cup-bracket-visual.mjs');
 const a={...config,style:'original',geometry:'rounded'},b={...a,geometry:'underline'};
 validateCupBracketVisual(a);validateCupBracketVisual(b);
 assert.throws(()=>validateCupBracketVisual({...a,geometry:'bad'}),/inválida/);
 assert.ok(cupBracketVisualActive({cupBracketVisual:a}));
 assert.deepEqual(cupBracketPalette({cupBracketVisual:a}),[]);
 const rounded=cupBracketGeometryTiles('rounded'),underline=cupBracketGeometryTiles('underline');
 assert.equal(rounded.length,128);assert.equal(underline.length,128);assert.notDeepEqual(rounded,underline);
 assert.ok(underline.slice(0,64).every(v=>v===0));
 const code=compileCupBracketFade({cupBracketVisual:a},0xa09c00);
 assert.deepEqual(code.slice(-128),rounded);
 assert.deepEqual([...code.slice(-132,-128)],[0x5c,...CUP_BRACKET_FADE_ORIGINAL.slice(1)]);
 const project={schema:DELUXE_SCHEMA,version:1,base:{sha256:'test'},changes:{strategyTexts:{},improvements:[],cupBracketVisual:a}};
 const target=structuredClone(project);delete target.changes.cupBracketVisual;
 assert.deepEqual(importDeluxeModule(target,'cup-bracket-screen',exportDeluxeModule(project,'cup-bracket-screen')),project);
});

test('copy theme colors from another screen without changing native bracket geometry or source',async()=>{
 const {copyCupBracketStyle}=await import('../src/core/deluxe-cup-bracket-visual.mjs');
 const c={cupBracketVisual:{...config,geometry:'original'},screenDesigns:{'01':{theme:'jornal',colors:{background:'#123456'}},'04':{inherit:true,colors:{panel:'#abcabc'}}}};
 const before=structuredClone(c),v=copyCupBracketStyle(c,'04');validateCupBracketVisual(v);assert.equal(v.geometry,'original');assert.equal(v.theme,'jornal');assert.equal(v.colors.background,'#123456');assert.equal(v.colors.panel,'#abcabc');assert.equal(v.inherit,false);assert.deepEqual(c,before);
});
