// Experimental expanded MegaCup battery snapshot. Independent of the
// original text password; use the native password as a lookup token only.
// The first 8 KiB SRAM includes existing password data at $701000 and
// gameplay scratch $701800. Reserve $701100..$7011FF exclusively.
export const MEGACUP_SAVE=Object.freeze({
 start:0x701100,token:0x701108,records:0x701144,metadata:0x7011bc,end:0x7011d4,
 fields:[0x1648,0x1642,0x1680,0x1656,0x0da0,0x1652,0x1f9c,0xdc24,0xdd00,0xdd02,0xdd04,0x19a6]
});
const w=n=>[n&255,n>>>8&255],l=n=>[...w(n),n>>>16&255];
const S=MEGACUP_SAVE,bytes=S.end-S.token;
class Code{
 constructor(){this.b=[];this.labels={};this.refs=[];}
 put(...v){this.b.push(...v);return this;}
 label(n){this.labels[n]=this.b.length;return this;}
 branch(op,n){if(op!==0x80)this.put(({0xd0:0xf0,0xf0:0xd0,0x90:0xb0,0xb0:0x90})[op],3);this.put(0x82,0,0);this.refs.push([this.b.length-2,n]);return this;}
 finish(){for(const[at,n]of this.refs){const d=this.labels[n]-at-2;this.b[at]=d&255;this.b[at+1]=(d>>8)&255;}return Uint8Array.from(this.b);}
}
export function megaCupSaveFingerprint(calendar){
 let hash=0x6d63;for(const v of [...calendar.teams,calendar.legs,...calendar.fixtures,...calendar.orders])hash=(Math.imul(hash,31)+v)&65535;return hash;
}
const load=(c,a)=>c.put(0xaf,...l(a)),store=(c,a)=>c.put(0x8f,...l(a)),imm=(c,v)=>c.put(0xa9,...w(v));
const preserve=c=>c.put(0x08,0xc2,0x30,0x48,0xda,0x5a,0x8b,0xd8);
const restore=c=>c.put(0xab,0x7a,0xfa,0x68,0x28);
function sum(c){imm(c,0);c.put(0xa2,0,0).label('sum').put(0x18,0x7f,...l(S.token),0xe8,0xe8,0xe0,...w(bytes)).branch(0x90,'sum');}
function copy(c,source,dest,length){imm(c,length-1);c.put(0xa2,...w(source),0xa0,...w(dest),0x54,dest>>>16,source>>>16);}
export function compileMegaCupSave(calendar,oldSaveCpu=0x86ce00){
 const fp=megaCupSaveFingerprint(calendar),rounds=(calendar.teams.length-1)*calendar.legs;
 const c=new Code();c.put(0x22,...l(oldSaveCpu));preserve(c);
 load(c,0x7e1648);c.put(0x29,0xfe,0x0f,0xc9,0x20,0).branch(0xd0,'done');
 // No resumable round once the competition is completed. Invalidate
 // previous snapshot only when generating another MegaCup password.
 imm(c,0);store(c,S.start);load(c,0x7e1652);c.put(0xc9,...w(rounds)).branch(0xb0,'done');
 copy(c,0x7ee2d0,S.token,60);copy(c,0x7edc26,S.records,120);
 S.fields.forEach((a,i)=>{load(c,0x7e0000+a);store(c,S.metadata+i*2);});
 sum(c);store(c,S.start+4);imm(c,fp);store(c,S.start+6);imm(c,1);store(c,S.start+2);imm(c,0x4d47);store(c,S.start);
 c.label('done');restore(c);c.put(0x6b);
 const d=new Code();preserve(d);
 for(const [a,v] of [[S.start,0x4d47],[S.start+2,1],[S.start+6,fp]]){load(d,a);d.put(0xc9,...w(v)).branch(0xd0,'native');}
 // Compare entire native password buffer, not merely checksum.
 d.put(0xa2,0,0).label('token').put(0xbf,...l(0x7ee2d0),0xdf,...l(S.token)).branch(0xd0,'native');
 d.put(0xe8,0xe8,0xe0,60,0).branch(0x90,'token');
 sum(d);d.put(0xcf,...l(S.start+4)).branch(0xd0,'native');
 load(d,S.metadata+10);d.put(0xc9,...w(rounds)).branch(0xb0,'native');
 load(d,S.metadata+14);d.put(0xc9,8,0).branch(0xb0,'native');
 // Native decode resets unrelated state; replicate its reset before
 // restoring the expanded state, while preserving others' password flow.
 imm(d,0);for(const a of [0x1640,0x1644,0x1646,0x167c,0x1682])store(d,0x7e0000+a);
 copy(d,S.records,0x7edc26,120);
 S.fields.forEach((a,i)=>{load(d,S.metadata+i*2);store(d,0x7e0000+a);});
 restore(d);d.put(0x18,0x6b);
 d.label('native');restore(d);d.put(0x22,0x74,0xf6,0x83).branch(0xb0,'invalid');
 // A native-only MegaCup password cannot hold the expanded state.
 // Reject rather than resuming with truncated records. Other modes retain
 // the decoder's result.
 d.put(0x48);load(d,0x7e1648);d.put(0x29,0xfe,0x0f,0xc9,0x20,0).branch(0xf0,'rejectMega');
 d.put(0x68,0x18,0x6b);d.label('rejectMega').put(0x68);d.label('invalid').put(0x38,0x6b);
 return {save:c.finish(),load:d.finish(),fingerprint:fp};
}
