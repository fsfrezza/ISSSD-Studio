"""Time the native diagnostic compositor in SNES master clocks.
Apply only to a disposable copy of the already instrumented core.
The counter spans scanline wraps, including interrupts/DMA during the call.
"""
import argparse
from pathlib import Path

def instrument(root):
    p=root/'cpuexec.cpp';s=p.read_text()
    if 'hair_timing_base' in s:raise ValueError('Already instrumented')
    anchor='void S9xMainLoop (void)'
    if s.count(anchor)!=1:raise ValueError('Unexpected main loop')
    s=s.replace(anchor,'static unsigned long long hair_timing_base = 0, hair_timing_start = 0;\nstatic bool hair_timing_active = false;\n\n'+anchor,1)
    anchor='            extern bool pause_trace_enabled;'
    if s.count(anchor)!=1:raise ValueError('Requires the existing camera tracing core')
    trace='''            extern bool camera_trace_dma;
            if (camera_trace_dma) {
                const unsigned pc = Registers.PBPC & 0xffffff;
                if (pc == 0xcb8000) {
                    hair_timing_start = hair_timing_base + CPU.Cycles;
                    hair_timing_active = true;
                } else if (pc == 0x84e70e && hair_timing_active) {
                    fprintf(stderr, "HTIME %04x %04x %04x %04x %llu\\n",
                        Registers.D.W, Registers.X.W, Registers.Y.W, Registers.A.W,
                        hair_timing_base + CPU.Cycles - hair_timing_start);
                    hair_timing_active = false;
                }
            }
'''
    s=s.replace(anchor,trace+anchor,1)
    anchor='case HC_HCOUNTER_MAX_EVENT:\n\t\t\tif (CPU.V_Counter < Timings.V_Max)'
    if s.count(anchor)!=1:raise ValueError('Unexpected scanline event')
    s=s.replace(anchor,anchor.replace('\n','\n            hair_timing_base += Timings.H_Max;\n',1),1)
    p.write_text(s)

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('core_source',type=Path);args=p.parse_args();instrument(args.core_source)
