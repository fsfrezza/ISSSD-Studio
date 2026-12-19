import test from 'node:test';
import assert from 'node:assert/strict';
import {encodeCrest4bpp,decodeCrest4bpp} from '../src/core/deluxe-crest-4bpp.mjs';
import {encodeCrestRgba} from '../src/core/deluxe-identity-assets.mjs';
test('SNES 32x32 crest 4bpp planar roundtrip preserves all 16 color indices',()=>{
 const colors=Array.from({length:16},(_,i)=>i*2000);
 const pixels=Array.from({length:1024},(_,i)=>(i+Math.floor(i/32))%16);
 const encoded=encodeCrest4bpp({width:32,height:32,pixels,colors});
 assert.equal(encoded.tiles.length,512);assert.equal(encoded.palette.length,32);
 const restored=decodeCrest4bpp(encoded.tiles,encoded.palette);
 assert.deepEqual(restored.pixels,pixels);assert.deepEqual(restored.colors,colors);
});
test('transparent pixel and other indices remain independent',()=>{
 const pixels=Array(1024).fill(0);pixels[1]=15;pixels[32]=7;
 const {tiles,palette}=encodeCrest4bpp({width:32,height:32,pixels,colors:Array.from({length:16},(_,i)=>i)});
 const output=decodeCrest4bpp(tiles,palette);
 assert.equal(output.pixels[0],0);assert.equal(output.pixels[1],15);assert.equal(output.pixels[32],7);
});
test('RGBA import encodes and decodes in native 4bpp',()=>{
 const data=new Uint8ClampedArray(4096);
 for(let i=0;i<1024;i++){data[i*4]=i%2?255:0;data[i*4+1]=i%3?200:0;data[i*4+2]=i%5?20:255;data[i*4+3]=i%7?255:0;}
 const crest=encodeCrestRgba(data), encoded=encodeCrest4bpp(crest),out=decodeCrest4bpp(encoded.tiles,encoded.palette);
 assert.deepEqual(out.pixels,crest.pixels);
});
test('invalid width, size and indices are rejected',()=>{
 assert.throws(()=>encodeCrest4bpp({width:24,height:16,pixels:[],colors:[]}));
 assert.throws(()=>encodeCrest4bpp({width:32,height:32,pixels:Array(1024).fill(17),colors:[0,1]}));
});
