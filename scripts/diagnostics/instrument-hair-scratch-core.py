"""Add CPU scratch tracing to a disposable copy of the already instrumented Snes9x core.
Requires the existing camera_trace_dma, CameraTraceWrite, and OBJ ASSET trace.
Not a game patch. Rebuild the core after running this script.
"""
import argparse
from pathlib import Path

def replace_once(text,old,new):
    if text.count(old)!=1:raise ValueError('Unexpected instrumentation source: '+old[:80])
    return text.replace(old,new,1)

def instrument(root):
    header=root/'getset.h';source=root/'libretro/libretro.cpp'
    h=header.read_text();s=source.read_text()
    if 'HairScratchAddress' in h or 'CameraTraceHairRead' in s:raise ValueError('Already instrumented')
    # Preserve existing WRAM watcher; add exact ranges of experimental buffers.
    decl='''extern bool camera_trace_dma;
void CameraTraceHairRead(uint32 address, unsigned width);
inline bool HairScratchAddress(uint32 a, unsigned width) {
    return (a >> 16) == 0x7f && (((a & 0xffff) < 0xdf40 && (a & 0xffff)+width > 0xdb00) || ((a & 0xffff) < 0xf000 && (a & 0xffff)+width > 0xeb00));
}
'''
    h=replace_once(h,'inline uint8 S9xGetByte (uint32 Address)',decl+'inline uint8 S9xGetByte (uint32 Address)')
    for sig,width in [('inline uint8 S9xGetByte (uint32 Address)',1),('inline uint16 S9xGetWord (uint32 Address, enum s9xwrap_t w = WRAP_NONE)',2)]:
        old=sig+'\n{';h=replace_once(h,old,old+f'\n    if (camera_trace_dma && HairScratchAddress(Address,{width})) CameraTraceHairRead(Address,{width});')
    for value,width in [('Byte',1),('Word',2)]:
        old=f'CameraWatchedAddress(Address)) CameraTraceWrite(Address, {value}, {width})'
        h=replace_once(h,old,f'(CameraWatchedAddress(Address)||HairScratchAddress(Address,{width}))) CameraTraceWrite(Address, {value}, {width})')
    sig='void CameraTraceWrite(uint32 address, uint16 value, unsigned width)'
    s=replace_once(s,sig,'void CameraTraceHairRead(uint32 address, unsigned width) { fprintf(stderr, "HREAD %06x %06x %u\\n", Registers.PBPC & 0xffffff, address, width); }\n\n'+sig)
    old='"WRITE %06x %06x %04x %u\\n", Registers.PBPC & 0xffffff, address, value, width'
    if old in s:
        s=replace_once(s,old,'"WRITE %06x %06x %04x %u D=%04x X=%04x Y=%04x S=%04x\\n", Registers.PBPC & 0xffffff, address, value, width, Registers.D.W, Registers.X.W, Registers.Y.W, Registers.S.W')
    elif 'D=%04x X=%04x Y=%04x S=%04x' not in s:raise ValueError('Unexpected WRITE trace format')
    header.write_text(h);source.write_text(s)
    for name in ('cpuops.cpp','cpuexec.cpp','cpu.cpp','dma.cpp'):(root/name).touch()

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('core_source',type=Path);a=p.parse_args();instrument(a.core_source)
