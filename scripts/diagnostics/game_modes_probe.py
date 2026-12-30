"""Audit real frames in other game-mode menu routes using a local ROM stream.
The routes are verified against the 30/12 project with its two-column menu.
No accelerated results or WRAM writes; does not certify unvisited menus.
"""
import argparse
import ctypes as C
import hashlib
import json
import sys
import zlib
from competition_screen_probe import FrameAudit
from megacup_probe import Emulator

SCREENS = {
    (0xa4,0x9d72):'main-menu',
    (0x8a,0xe87e):'open-game',
    (0x8b,0xca43):'participants',
    (0x85,0xacc4):'teams',
    (0xa4,0x9ecf):'handicap',
    (0x86,0xc83d):'stadium',
    (0xa4,0xbe46):'prematch',
    (0x86,0xc3eb):'announcement',
    (0x8a,0xa105):'scenarios',
    (0x8c,0x80ba):'penalty-match',
    (0x8a,0xac79):'training-menu',
    (0x8a,0xad93):'training-options',
    (0x8b,0xd962):'training-start',
    (0x8a,0x9b74):'options',
}
# Expected states at each important step, not every animation task.
ROUTES = {
 'jogatina': [('a','open-game'),('a','participants'),('a','teams'),('right','teams'),('a','teams'),('a','handicap'),('a','stadium'),('a','prematch'),('a','announcement')],
 'cenarios': [('right','main-menu'),('a','scenarios'),('right','scenarios'),('down','scenarios'),('a',None)],
 'penaltis': [('down','main-menu'),('right','main-menu'),('a','participants'),('a','teams'),('a','teams'),('a','handicap'),('a','penalty-match')],
 'treinos': [('down','main-menu'),('down','main-menu'),('right','main-menu'),('a','training-menu'),('a','teams'),('a','handicap'),('a','training-options'),('a','training-start')],
 'opcoes': [('down','main-menu'),('down','main-menu'),('down','main-menu'),('right','main-menu'),('a','options'),('down','options'),('a','options'),('b','options')],
}

def block_signatures(pixels,w,h,bpp):
    # Hash complete 16x16 pixel blocks. No resized/smoothed comparison.
    stride=w*bpp
    return tuple(zlib.crc32(b''.join(pixels[y*stride+x*bpp:y*stride+(x+16)*bpp]
        for y in range(top,top+16))) for top in range(0,h-15,16) for x in range(0,w-15,16))

class PartialAudit:
    """Candidate detector for partial reappearance, not a visual proof.
    Compare only blocks which distinguish two stable frames, requiring
    at least eight blocks and 25% of those differences to match the old
    scene after the new scene has stabilized.
    """
    def __init__(self):
        self.scene=None
        self.previous=None
        self.reference=None
        self.last=None
        self.last_blocks=None
        self.repeat=0
        self.candidates=[]
        self.reported=set()
    def record(self,scene,signature,pixels,w,h,bpp,index):
        if scene not in SCREENS or signature is None:
            return
        if scene!=self.scene:
            self.previous=self.reference
            self.reference=None
            self.last=None
            self.last_blocks=None
            self.repeat=0
            self.reported.clear()
            self.scene=scene
        if signature!=self.last:
            self.last_blocks=block_signatures(pixels,w,h,bpp)
            self.repeat=1
            self.last=signature
        else:
            self.repeat+=1
        current=self.last_blocks
        if self.reference is None and self.repeat>=2 and current!=self.previous:
            self.reference=current
        if self.reference is None or self.previous is None or len(current)!=len(self.previous) or len(current)!=len(self.reference):
            return
        differing=[i for i,(a,b) in enumerate(zip(self.previous,self.reference)) if a!=b]
        recurrent=sum(current[i]==self.previous[i] for i in differing)
        if len(differing)>=8 and recurrent>=8 and recurrent*4>=len(differing) and signature not in self.reported:
            self.reported.add(signature)
            self.candidates.append(dict(frame=index,scene=SCREENS[scene],blocks=recurrent,distinguishing=len(differing)))

def run(core,rom,route):
    audit=FrameAudit(SCREENS)
    partial=PartialAudit()
    errors=[]
    emu=None
    def video(ptr,w,h,pitch):
        if emu is None:
            return
        try:
            state=emu.state();signature=None
            if state in SCREENS and ptr and w and h:
                bpp=4 if emu.pixel_format==1 else 2
                raw=C.string_at(ptr,h*pitch)
                pixels=raw if pitch==w*bpp else b''.join(raw[y*pitch:y*pitch+w*bpp] for y in range(h))
                if pixels.strip(b'\0'):
                    signature=hashlib.blake2s(pixels,digest_size=12).hexdigest()
                    partial.record(state,signature,pixels,w,h,bpp,emu.frame)
            audit.record(state,signature,emu.frame)
        except Exception as error:
            errors.append(str(error))
    emu=Emulator(core,rom,video_callback=video)
    visited=[]
    try:
        emu.frames(100);emu.press('start',160);emu.press('start',380)
        if SCREENS.get(emu.state())!='main-menu':
            raise RuntimeError('Main menu not reached')
        for button,expected in ROUTES[route]:
            emu.press(button,180 if button in ('a','b') else 24)
            actual=SCREENS.get(emu.state())
            visited.append(dict(button=button,expected=expected,actual=actual,state=list(emu.state())))
            if expected is not None and expected!=actual:
                raise RuntimeError('Unexpected route state: '+str(visited[-1]))
    finally:
        emu.close()
    if errors:
        raise RuntimeError(errors[0])
    return dict(route=route,visited=visited,partialCandidates=partial.candidates,**audit.report())

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--core',required=True)
    parser.add_argument('--route',choices=ROUTES,required=True)
    args=parser.parse_args()
    rom=sys.stdin.buffer.read()
    if len(rom)!=0x400000:
        parser.error('Expected 4 MiB ROM')
    print(json.dumps(run(args.core,rom,args.route)),flush=True)

if __name__=='__main__':
    main()
