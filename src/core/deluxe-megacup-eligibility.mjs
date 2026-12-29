// The native selection confirm at $85:AD5B is shared by multiple modes.
// In MegaCup mode only, refuse a team absent from the compiled calendar.
// Do not silently replace it: the same selection screen remains active.
const le16=v=>[v&255,v>>>8&255],le24=v=>[...le16(v),v>>>16&255];
export function compileMegaCupEligibility(teams,tableCpu,{modeMask=0x0ffe,mode=0x20,nextCpu}={}){
 if(!Number.isInteger(modeMask)||modeMask<0||modeMask>65535||!Number.isInteger(mode)||mode<0||mode>65535||(mode&modeMask)!==mode)throw Error('Modo de elegibilidade inválido.');
 if(nextCpu!==undefined&&(!Number.isInteger(nextCpu)||nextCpu<0x808000||nextCpu>0xffffff||(nextCpu&65535)<0x8000))throw Error('Encadeamento de elegibilidade inválido.');
 if(!Array.isArray(teams)||teams.length<2||teams.length>60||new Set(teams).size!==teams.length||teams.some(id=>!Number.isInteger(id)||id<0||id>=120||id%2))throw Error('Megacopa: equipes elegíveis inválidas.');
 if(!Number.isInteger(tableCpu)||tableCpu<0x808000||tableCpu>0xffffff||(tableCpu&65535)<0x8000||(tableCpu&65535)+120>65536)throw Error('Megacopa: tabela de elegibilidade fora do banco.');
 const table=new Uint8Array(120);for(const id of teams)table[id]=1;
 // Preserve incoming state before mode check; native success path replays
 // LDX $2C / LDA $26 and tail-jumps to the original store.
 const b=[],labels={},refs=[];const emit=(...x)=>b.push(...x),label=n=>labels[n]=b.length,branch=(op,n)=>{emit(op,0);refs.push([b.length-1,n]);};
 emit(0x08,0xc2,0x30,0x48,0xda,0xaf,0x48,0x16,0x7e,0x29,...le16(modeMask),0xc9,...le16(mode));branch(0xd0,'allow');
 emit(0xa5,0x26,0xc9,120,0);branch(0xb0,'deny');
 emit(0xaa,0xbf,...le24(tableCpu),0x29,0xff,0);branch(0xf0,'deny');
 label('allow');emit(0xfa,0x68,0x28,...(nextCpu===undefined?[0xa6,0x2c,0xa5,0x26,0x5c,0x5f,0xad,0x85]:[0x5c,...le24(nextCpu)]));
 label('deny');emit(0xfa,0x68,0x28,0x6b);
 for(const [at,n] of refs)b[at]=(labels[n]-at-1)&255;
 return {table,code:Uint8Array.from(b)};
}
