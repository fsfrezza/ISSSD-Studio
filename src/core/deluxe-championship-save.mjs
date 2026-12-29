// World Cup battery continuation, independent of the World League snapshot.
// Native password text is a lookup token, not a portable representation.
// Keep group IDs, records, bracket, native scratch and progress together.
import {championshipRuntimePots} from './deluxe-championship-draw.mjs';
const w=n=>[n&255,n>>>8&255],l=n=>[...w(n),n>>>16&255];
export const CHAMPIONSHIP_SAVE=Object.freeze({
 start:0x701200,token:0x701208,records:0x701244,metadata:0x701644,
 fields:[...Array.from({length:47},(_,i)=>0x1640+i*2),0x0da0,0x0ea0,0x1f9c,0x1e4e,0x1e54],
 end:0x7016ac
});
const S=CHAMPIONSHIP_SAVE,bytes=S.end-S.token;
class Code{
 constructor(){this.b=[];this.labels={};this.refs=[];}
 put(...v){this.b.push(...v);return this;}
 label(n){this.labels[n]=this.b.length;return this;}
 branch(op,n){if(op!==0x80)this.put(({0xd0:0xf0,0xf0:0xd0,0x90:0xb0,0xb0:0x90})[op],3);this.put(0x82,0,0);this.refs.push([this.b.length-2,n]);return this;}
 finish(){for(const[at,n]of this.refs){const d=this.labels[n]-at-2;if(!Number.isInteger(d)||d< -32768||d>32767)throw Error('Copa do Mundo: salto inválido');this.b[at]=d&255;this.b[at+1]=(d>>8)&255;}return Uint8Array.from(this.b);}
}
const load=(c,a)=>c.put(0xaf,...l(a)),store=(c,a)=>c.put(0x8f,...l(a)),imm=(c,v)=>c.put(0xa9,...w(v));
const preserve=c=>c.put(0x08,0xc2,0x30,0x48,0xda,0x5a,0x8b,0xd8);
const restore=c=>c.put(0xab,0x7a,0xfa,0x68,0x28);
function sum(c){imm(c,0);c.put(0xa2,0,0).label('sum').put(0x18,0x7f,...l(S.token),0xe8,0xe8,0xe0,...w(bytes)).branch(0x90,'sum');}
function copy(c,source,dest,length){imm(c,length-1);c.put(0xa2,...w(source),0xa0,...w(dest),0x54,dest>>>16,source>>>16);}
function field(a){const i=S.fields.indexOf(a);if(i<0)throw Error('Campo ausente');return S.metadata+i*2;}
function checkProgress(c,from,invalid){
 load(c,from(0x1648));c.put(0x29,4,0).branch(0xf0,invalid);
 load(c,from(0x1648));c.put(0x29,0,0x80).branch(0xd0,invalid);
 load(c,from(0x1640));c.put(0xc9,2,0).branch(0x90,invalid).put(0xc9,9,0).branch(0xb0,invalid);
 load(c,from(0x165a));c.put(0xc9,8,0).branch(0xd0,invalid);
 load(c,from(0x165c));c.put(0xc9,4,0).branch(0xd0,invalid);
 load(c,from(0x1652));c.put(0xc9,4,0).branch(0xb0,invalid);
}
export function compileChampionshipSave(changes,{oldSaveCpu=0x86ce00,oldLoadCpu=0x83f674}={}){
 let fp=0x5743;for(const v of championshipRuntimePots(changes).flat())fp=(Math.imul(fp,31)+v)&65535;
 const c=new Code();c.put(0x22,...l(oldSaveCpu));preserve(c);
 load(c,0x7e1648);c.put(0x29,4,0).branch(0xf0,'done');
 imm(c,0);store(c,S.start);
 checkProgress(c,a=>0x7e0000+a,'done');
 copy(c,0x7ee2d0,S.token,60);copy(c,0x7edc00,S.records,0x400);
 S.fields.forEach((a,i)=>{load(c,0x7e0000+a);store(c,S.metadata+i*2);});
 sum(c);store(c,S.start+4);imm(c,fp);store(c,S.start+6);imm(c,1);store(c,S.start+2);imm(c,0x5743);store(c,S.start);
 c.label('done');restore(c);c.put(0x6b);
 const d=new Code();preserve(d);
 for(const [a,v] of [[S.start,0x5743],[S.start+2,1],[S.start+6,fp]]){load(d,a);d.put(0xc9,...w(v)).branch(0xd0,'native');}
 d.put(0xa2,0,0).label('token').put(0xbf,...l(0x7ee2d0),0xdf,...l(S.token)).branch(0xd0,'native');
 d.put(0xe8,0xe8,0xe0,60,0).branch(0x90,'token');
 sum(d);d.put(0xcf,...l(S.start+4)).branch(0xd0,'native');
 checkProgress(d,field,'native');
 copy(d,S.records,0x7edc00,0x400);
 S.fields.forEach((a,i)=>{load(d,S.metadata+i*2);store(d,0x7e0000+a);});
 restore(d);d.put(0x18,0x6b);
 d.label('native');restore(d);d.put(0x22,...l(oldLoadCpu)).branch(0xb0,'invalid');
 // Native-only Cup passwords cannot represent the eight-group state.
 d.put(0x48);load(d,0x7e1648);d.put(0x29,4,0).branch(0xd0,'reject');
 d.put(0x68,0x18,0x6b).label('reject').put(0x68).label('invalid').put(0x38,0x6b);
 return {save:c.finish(),load:d.finish(),fingerprint:fp};
}
