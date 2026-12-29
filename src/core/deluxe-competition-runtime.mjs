// Preserve the original qualifying format while preventing an expanded team
// from entering the native $85:BD29 infinite search when absent from its draw.
// This is a compatibility fix only, NOT the configured 32-team championship.
export const NATIVE_QUALIFYING_DRAW_HOOK=0x2b61d;
export const NATIVE_QUALIFYING_DRAW_HELPER=0x2fc60;
export const NATIVE_QUALIFYING_DRAW_CODE=Uint8Array.of(
 0x08,0xc2,0x30,0x48,0xda,0x5a, // save registers, 16-bit mode
 0xaf,0xa0,0x0d,0x7e,0xc9,0x48,0x00,0x90,0x0f, // native team stays unchanged
 0xe2,0x20,0x8f,0x00,0xdc,0x7e, // place expanded player team in group A
 0xc2,0x20,0xa9,0,0,0x8f,0x5e,0x16,0x7e, // set the current group to A
 0x7a,0xfa,0x68,0x28,0x5c,0x11,0xbd,0x85 // tail-call original ordering routine
);
export function applyExpandedChampionshipEntry(out,base,structure){
 if(!structure||structure.teams.length<=36)return false;
 const at=NATIVE_QUALIFYING_DRAW_HOOK,helper=NATIVE_QUALIFYING_DRAW_HELPER,expected=[0x20,0x11,0xbd];
 if(expected.some((v,i)=>base[at+i]!==v||out[at+i]!==v))throw Error('Campeonato: rotina qualificatória incompatível.');
 if(helper+NATIVE_QUALIFYING_DRAW_CODE.length>out.length||out.subarray(helper,helper+NATIVE_QUALIFYING_DRAW_CODE.length).some(v=>v!==255))throw Error('Campeonato: reserva da rotina qualificatória ocupada.');
 out.set(NATIVE_QUALIFYING_DRAW_CODE,helper);
 out.set([0x20,0x60,0xfc],at);
 return true;
}
