import test from 'node:test';
import assert from 'node:assert/strict';
import {encodeCrestRgba,validateIdentityAssets,identityPreviewChoice} from '../src/core/deluxe-identity-assets.mjs';
test('escudo transparente e 15 cores visíveis',()=>{const rgba=new Uint8Array(32*32*4);for(let i=0;i<1024;i++){rgba[i*4]=i%256;rgba[i*4+1]=Math.floor(i/4)%256;rgba[i*4+2]=i%128;rgba[i*4+3]=i%7?255:0;}const c=encodeCrestRgba(rgba);assert.equal(c.pixels.length,1024);assert.ok(c.colors.length<=16);assert.equal(c.pixels[0],0);validateIdentityAssets({teams:{'0':{crest:c,useCrest:true,useFlag:true}}});});
test('fallback da bandeira nativa',()=>{assert.equal(identityPreviewChoice({useCrest:true,useFlag:true,hasCrest:false,requested:'crest'}),'flag');assert.equal(identityPreviewChoice({useCrest:true,useFlag:true,hasCrest:true,screen:'scoreboard'}),'flag');});
test('rejeita desativação de ambos',()=>assert.throws(()=>validateIdentityAssets({teams:{'0':{useCrest:false,useFlag:false}}})));
