"""Local real-frame preview from an in-memory, user-compiled ROM.
No save state, ROM, or captured art is written to disk.
"""
import argparse
import base64
import contextlib
import json
import sys
from championship_probe import begin, finish_match, snapshot
from competition_screen_probe import SCREENS, png_rgb
from megacup_probe import Emulator, PREMATCH_SCREEN
import ctypes as C

TARGETS = {'password': (0x8a, 0xf275), 'defeat': (0x8b, 0xc201),
           'victory': (0x8b, 0xc4e4), 'menu': (0x8b, 0xc8c0),
           'bracket': (0x85, 0xd337), 'group': (0x85, 0xc37c)}

def preview(core, rom, target, phase):
    video = None
    capture = False
    def callback(ptr, w, h, pitch):
        nonlocal video
        if capture and ptr and w and h:
            video = (C.string_at(ptr, h*pitch), w, h, pitch)
    e = Emulator(core, rom, video_callback=callback)
    def frame():
        nonlocal capture, video
        capture, video = True, None
        try:
            e.frames(1)
        finally:
            capture = False
        if video is None or e.state() != TARGETS[target]:
            return None
        return dict(frame=e.frame, png=base64.b64encode(png_rgb(*video, e.pixel_format)).decode('ascii'))
    def wait_target():
        for _ in range(30):
            if e.state() == TARGETS[target]:
                return True
            if e.state() == PREMATCH_SCREEN:
                return False
            e.press('a', 120)
        return False
    def advance():
        for _ in range(30):
            if e.state() == PREMATCH_SCREEN:
                return
            e.press('a', 180)
        raise RuntimeError('No next pre-match: '+str(snapshot(e)))
    def collect():
        # Capture stable screens after their native fade. For victory return
        # a sequence of actual frames sampled through the native animation.
        frames = []
        if target == 'victory':
            for _ in range(128):
                if e.state() != TARGETS[target]:
                    break
                item = frame()
                if item:
                    frames.append(item)
                e.frames(14)
        elif target == 'defeat':
            e.frames(90)
            item = frame()
            if item:
                frames.append(item)
        else:
            e.frames(24)
            item = frame()
            if item:
                frames.append(item)
        if not frames:
            raise RuntimeError('Native state changed before frame capture')
        return {'scene': target, 'frames': frames, 'referenceState': list(TARGETS[target]), 'sampleInterval': 15 if target=='victory' else 0}
    try:
        begin(e)
        for r in range(3):
            finish_match(e)
            if target in ('password','group') and wait_target():
                return collect()
            if target == 'bracket' and phase == 0 and r == 2 and wait_target():
                return collect()
            advance()
        for r in range(4):
            finish_match(e, win=target!='defeat')
            if target == 'bracket' and phase == r+1 and wait_target():
                return collect()
            if target in ('defeat','victory','menu') and (target=='defeat' or r==3):
                if wait_target():
                    return collect()
                raise RuntimeError('Expected native end screen: '+str(snapshot(e)))
            advance()
        raise RuntimeError('Requested screen not reached: '+str(snapshot(e)))
    finally:
        e.close()

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--core',required=True)
    p.add_argument('--scene',choices=TARGETS,required=True)
    p.add_argument('--phase',type=int,choices=range(4),default=0)
    args=p.parse_args()
    rom=sys.stdin.buffer.read()
    if len(rom)!=0x400000:
        p.error('Expected 4 MiB compiled ROM')
    with contextlib.redirect_stdout(sys.stderr):
        result=preview(args.core,rom,args.scene,args.phase)
    # Native library logging may be buffered on stdout; use a marker for the
    # JSON payload rather than assuming stdout has no diagnostics.
    print('ISSSD_PREVIEW_JSON:'+json.dumps(result),flush=True)

if __name__=='__main__':
    main()
