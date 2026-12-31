import test from 'node:test';
import assert from 'node:assert/strict';
import {previewRequest,parseNativePreview,createNativePreviewHandler} from '../scripts/deluxe-native-preview-server.mjs';
import {nativePreviewBytes} from '../deluxe-editor/native-preview.mjs';
test('native capture request accepts only allowed screens/phases and headerless 2 or 4 MiB',()=>{
 assert.deepEqual(previewRequest(new URL('http://localhost/api/native-preview?scene=bracket&phase=3')),{scene:'bracket',phase:'3'});
 assert.throws(()=>previewRequest(new URL('http://localhost/api/native-preview?scene=..')));
 assert.throws(()=>previewRequest(new URL('http://localhost/api/native-preview?scene=bracket&phase=4')));
 const rom=new Uint8Array(0x400200);rom[512]=23;assert.equal(nativePreviewBytes(rom)[0],23);
 assert.equal(nativePreviewBytes(new Uint8Array(0x200000)).length,0x200000);
 assert.throws(()=>nativePreviewBytes(new Uint8Array(0x100000)));
 assert.equal(previewRequest(new URL('http://localhost/api/native-preview?scene=training-options')).scene,'training-options');
});
test('native response cannot substitute schematic or malformed data',()=>{
 const data={scene:'password',frames:[{frame:10,png:'iVBORw0KGgo='}]};
 assert.deepEqual(parseNativePreview('Map_LoROMMap\nISSSD_PREVIEW_JSON:'+JSON.stringify(data)+'\n'),data);
 assert.throws(()=>parseNativePreview('No capture'));
 assert.throws(()=>parseNativePreview('ISSSD_PREVIEW_JSON:{"scene":"password","frames":[]}'));
});
test('native endpoint rejects foreign origin and reports missing core',async()=>{
 const handler=createNativePreviewHandler({core:undefined});
 const result={};const res={writeHead(code){result.code=code;},end(body){result.body=JSON.parse(body);}};
 await handler({method:'GET',headers:{host:'127.0.0.1:4174',origin:'https://example.com'}},res,new URL('http://localhost/api/native-preview'));
 assert.equal(result.code,403);
 await handler({method:'GET',headers:{host:'127.0.0.1:4174'}},res,new URL('http://localhost/api/native-preview'));
 assert.equal(result.code,200);assert.equal(typeof result.body.available,'boolean');
});
