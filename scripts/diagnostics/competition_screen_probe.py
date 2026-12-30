"""Capture existing competition screens from a local diagnostic ROM stream.
No ROM or game artwork is distributed. The caller chooses a local output folder.
Accelerated clocks/results are diagnostic only, never persisted to the ROM.
"""
import argparse
import ctypes as C
import hashlib
import json
from pathlib import Path
import struct
import sys
import zlib

from megacup_probe import Calendar, Emulator, Probe, PREMATCH_SCREEN
from championship_probe import finish_match, snapshot

# Same native state can be displayed in both competitions. Transitions and
# the team-selection/pre-match screens are tracked, not new screen designs.
SCREENS = {
    (0x8b, 0x953c): 'phase-intro',
    (0x85, 0xc37c): 'cup-group-table',
    (0x85, 0xd337): 'cup-knockout-bracket',
    (0x8b, 0x9414): 'league-fixtures',
    (0x8b, 0x9496): 'league-results',
    (0x8b, 0x94ee): 'league-standings',
    (0x8a, 0xf260): 'password-entry-transition',
    (0x8a, 0xf275): 'password-display',
    (0x8b, 0xc4e4): 'celebration',
    (0x8b, 0xc201): 'defeat',
    (0x8b, 0xc8c0): 'post-final-menu',
    (0x85, 0xb8ae): 'transition',
    (0x85, 0xb31d): 'transition',
    PREMATCH_SCREEN: 'prematch',
}


def png_rgb(data, width, height, pitch, fmt):
    """Lossless RGB PNG from a libretro pixel buffer (no scaling/filtering)."""
    bpp = 4 if fmt == 1 else 2
    if fmt not in (0, 1, 2) or pitch < width*bpp or len(data) < height*pitch:
        raise ValueError('Invalid video buffer')
    rows = bytearray()
    for y in range(height):
        rows.append(0)
        for x in range(width):
            v = int.from_bytes(data[y*pitch+x*bpp:y*pitch+(x+1)*bpp], sys.byteorder)
            if fmt == 1:
                rgb = ((v >> 16) & 255, (v >> 8) & 255, v & 255)
            elif fmt == 2:
                rgb = (((v >> 11) & 31)*255//31, ((v >> 5) & 63)*255//63, (v & 31)*255//31)
            else:
                rgb = (((v >> 10) & 31)*255//31, ((v >> 5) & 31)*255//31, (v & 31)*255//31)
            rows.extend(rgb)
    def chunk(kind, payload):
        return struct.pack('>I', len(payload)) + kind + payload + struct.pack('>I', zlib.crc32(kind+payload))
    return b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', width,height,8,2,0,0,0)) + chunk(b'IDAT', zlib.compress(rows)) + chunk(b'IEND', b'')


class FrameAudit:
    """Detect exact recurrence of an outgoing stable frame after an incoming
    screen has shown a different stable frame. Unknown states and intentional
    returns to the previous state are not counted as stale screens.
    """
    def __init__(self, screens=None):
        self.screens = SCREENS if screens is None else screens
        self.frames = 0
        self.scene = None
        self.last = None
        self.repeat = 0
        self.stable = set()
        self.outgoing = set()
        self.incoming_ready = False
        self.transitions = []
        self.recurrences = []

    def record(self, scene, frame, index):
        self.frames += 1
        if scene not in self.screens or self.screens[scene] == 'transition':
            return
        if scene != self.scene:
            if self.scene is not None:
                self.transitions.append(dict(frame=index, source=self.screens[self.scene], target=self.screens[scene]))
            self.outgoing, self.stable = self.stable, set()
            self.scene, self.last, self.repeat = scene, None, 0
            self.incoming_ready = False
        if frame is None:
            return
        if self.incoming_ready and frame in self.outgoing and frame not in self.stable:
            self.recurrences.append(dict(frame=index, scene=self.screens[scene], signature=frame))
        self.repeat = self.repeat + 1 if frame == self.last else 1
        self.last = frame
        if self.repeat >= 2 and frame not in self.outgoing:
            self.stable.add(frame)
            self.incoming_ready = True

    def report(self):
        return dict(frames=self.frames, transitions=self.transitions, recurrentFrames=self.recurrences,
                    limitation='Exact stable-frame recurrence only; partial stale imagery and unvisited routes are not certified.')



class Capture:
    def __init__(self, core, rom, output, audit=False):
        self.output = Path(output)
        self.output.mkdir(parents=True, exist_ok=True)
        self.frame = None
        self.records = []
        self.enabled = False
        self.menu_trace = None
        self.audit = FrameAudit() if audit else None
        self.audit_error = None
        self.emu = Emulator(core, rom, video_callback=self.video)

    def video(self, ptr, w, h, pitch):
        if self.enabled and ptr and w and h and pitch:
            self.frame = (C.string_at(ptr, h*pitch), w, h, pitch)
        if self.audit is not None and hasattr(self, 'emu'):
            try:
                state = self.emu.state()
                signature = None
                if state in SCREENS and ptr and w and h:
                    bpp = 4 if self.emu.pixel_format == 1 else 2
                    # Ignore pitch padding and all-black fade frames.
                    raw = C.string_at(ptr, h*pitch)
                    pixels = raw if pitch == w*bpp else b''.join(raw[y*pitch:y*pitch+w*bpp] for y in range(h))
                    if pixels.strip(b'\x00'):
                        signature = hashlib.blake2s(pixels, digest_size=12).hexdigest()
                self.audit.record(state, signature, self.emu.frame)
            except Exception as error:
                self.audit_error = str(error)
        if self.menu_trace is not None and ptr and w and h:
            fmt=self.emu.pixel_format
            v=int.from_bytes(C.string_at(ptr,4 if fmt==1 else 2),sys.byteorder)
            if fmt==1:
                rgb=((v>>16)&255,(v>>8)&255,v&255)
            elif fmt==2:
                rgb=(((v>>11)&31)*255//31,((v>>5)&63)*255//63,(v&31)*255//31)
            else:
                rgb=(((v>>10)&31)*255//31,((v>>5)&31)*255//31,(v&31)*255//31)
            self.menu_trace.append((self.emu.state(),rgb))

    def snap(self, prefix):
        e = self.emu
        self.enabled = True
        self.frame = None
        try:
            e.frames(8)
        finally:
            self.enabled = False
        if self.frame is None:
            raise RuntimeError('No frame returned by emulator')
        state = e.state()
        name = '%s-%02d-%02x-%04x.png' % (prefix, len(self.records), *state)
        (self.output/name).write_bytes(png_rgb(*self.frame, e.pixel_format))
        record = dict(file=name, kind=SCREENS.get(state, 'other'), **snapshot(e))
        self.records.append(record)
        print(json.dumps(record), flush=True)

    def navigate(self, actions, prefix, capture=True):
        for action in actions.split():
            if ':' in action:
                button, frames = action.split(':')
                self.emu.press(button, int(frames))
            else:
                self.emu.frames(int(action))
            if capture and self.emu.state()[0]:
                self.snap(prefix)

    def advance_to_prematch(self, prefix):
        for _ in range(24):
            if self.emu.state() == PREMATCH_SCREEN:
                return
            self.emu.press('a', 180)
            self.snap(prefix)
        raise RuntimeError('No pre-match reached')

    def cup(self, defeat=False, check_bracket_menu=False, menu_background=None):
        e = self.emu
        self.navigate('100 start:160 start:180 down:20 down:20 a:180 down:20 a:180 a:180 a:220 a:180', 'cup-start')
        if e.state() != PREMATCH_SCREEN or (e.read(0x165a),e.read(0x165c)) != (8,4):
            raise RuntimeError('Expected expanded Cup pre-match')
        for r in range(3):
            finish_match(e)
            self.snap('cup-result%d' % (r+1))
            self.advance_to_prematch('cup-next%d' % (r+1))
        if check_bracket_menu:
            # The supplied test project uses the two-column pre-match.
            # Up wraps to the eleventh option in the first column, while
            # Right stays on its single-card last row.
            e.press('up', 24)
            if e.read(0x151c)!=10:
                raise AssertionError('Knockout menu: eleventh option unreachable')
            e.press('right', 24)
            if e.read(0x151c)!=10:
                raise AssertionError('Knockout menu: last row cursor wrong')
            self.snap('cup-bracket-cursor')
            if menu_background is not None:
                self.menu_trace=[]
            e.press('a',180)
            if self.menu_trace is not None:
                trace,self.menu_trace=self.menu_trace,None
                # Check the clean wallpaper at the corner once the native
                # menu initialization starts. During fade the final color
                # can only be darkened, never replaced with the old blue.
                target=tuple(round(round(int(menu_background[i:i+2],16)*31/255)*255/31) for i in (0,2,4))
                start=next((i for i,(state,rgb) in enumerate(trace) if state==(0x8b,0xc810)),None)
                if start is None or not any(state==(0x8b,0xc8c0) for state,rgb in trace[start:]):
                    raise AssertionError('Menu fade trace incomplete')
                if any(any(v>t+8 for v,t in zip(rgb,target)) for state,rgb in trace[start:]):
                    raise AssertionError('Original wallpaper appeared during menu fade')
                if any(abs(v-t)>8 for v,t in zip(trace[-1][1],target)):
                    raise AssertionError('Menu wallpaper does not match project')
                print('Menu fade validated frame by frame',flush=True)

            self.snap('cup-bracket-confirm')
            for _ in range(12):
                if e.state()==(0x85,0xd337):
                    break
                if e.state()==(0x8b,0xc8c0):
                    e.press('a',180)
                else:
                    e.frames(60)
            else:
                raise AssertionError('Knockout menu: native bracket action not reached: '+str(e.state()))
            self.snap('cup-bracket-action')
            for _ in range(16):
                if e.state()==PREMATCH_SCREEN:
                    break
                if e.state()==(0x8b,0xc8c0):
                    e.press('down',24)
                    self.snap('cup-bracket-exit-focus')
                    e.press('a',180)
                else:
                    e.press('b',180)
                self.snap('cup-bracket-return')
            else:
                raise AssertionError('Knockout menu: unable to return to pre-match')
            # Returning from the table may preserve the former cursor.
            if e.read(0x151c)==10:
                e.press('down',24)
            if e.read(0x151c)!=0:
                raise AssertionError('Knockout menu: cannot return to start match')
        for r in range(1 if defeat else 4):
            finish_match(e, win=not defeat)
            self.snap('cup-knockout%d' % (r+1))
            if r < 3 and not defeat:
                self.advance_to_prematch('cup-next-ko%d' % (r+1))
        for j in range(24):
            if e.state()==(0x8b,0xc8c0):
                # The post-final menu defaults to the bracket action. Select
                # SAIR explicitly instead of cycling between menu and bracket.
                e.press('down',24)
                e.press('a',240)
            else:
                e.press(('a','start','b')[j%3],240)
            self.snap('cup-end')
            if e.read(0x1648)==0:
                return
        raise RuntimeError('Cup did not exit')

    def league(self, calendar, final=False, seed=None):
        e = self.emu
        p = Probe(e, calendar)
        self.navigate('100 start:160 start:180 down:20 down:20 a:180 down:20 down:20 a:180 a:180 a:220', 'league-start', capture=False)
        if seed is not None:
            # Diagnostic only: select a reproducible valid schedule before rebuilding history.
            e.write(0xdc24,seed)
        p.jump(calendar.rounds if final else 1, winning=True)
        e.press('a',220)
        p.assert_fixture()
        # The league has its own result-state and balanced-record checks.
        # Do not use the cup-specific forced-win helper for these fixtures.
        print(json.dumps(p.finish_round()), flush=True)
        self.snap('league-result')
        for _ in range(24):
            e.press('a',240)
            self.snap('league-next')
            if e.state()==(0x8b,0x94ee):
                p.assert_standings()
            if e.state()==PREMATCH_SCREEN or e.read(0x1648)==0:
                return
        raise RuntimeError('League did not advance')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--core',required=True)
    parser.add_argument('--output',required=True)
    parser.add_argument('--mode',choices=('cup','cup-defeat','league','league-final'),required=True)
    parser.add_argument('--calendar')
    parser.add_argument('--league-seed',type=int,choices=range(8))
    parser.add_argument('--check-bracket-menu',action='store_true')
    parser.add_argument('--menu-background',help='Six-digit RGB of clean theme; verify fade during bracket menu test')
    parser.add_argument('--audit-transitions',action='store_true')
    args = parser.parse_args()
    if args.menu_background is not None and (not args.check_bracket_menu or len(args.menu_background)!=6 or any(c not in '0123456789abcdefABCDEF' for c in args.menu_background)):
        parser.error('--menu-background needs six hexadecimal digits and --check-bracket-menu')
    rom = sys.stdin.buffer.read()
    if len(rom)!=0x400000:
        parser.error('Expected 4 MiB ROM stream')
    calendar = None
    if args.mode.startswith('league'):
        if not args.calendar:
            parser.error('League requires --calendar')
        data = json.loads(Path(args.calendar).read_text())
        if data.get('romSha256')!=hashlib.sha256(rom).hexdigest():
            parser.error('Calendar does not match ROM stream')
        calendar = Calendar(data)
    capture = Capture(args.core,rom,args.output,audit=args.audit_transitions)
    try:
        if calendar is not None:
            capture.league(calendar, final=args.mode=='league-final',seed=args.league_seed)
        else:
            capture.cup(defeat=args.mode=='cup-defeat',check_bracket_menu=args.check_bracket_menu,menu_background=args.menu_background)
    finally:
        capture.emu.close()
        (capture.output/'manifest.json').write_text(json.dumps(capture.records,indent=2)+'\n')
        if capture.audit is not None:
            report=capture.audit.report()
            report['error']=capture.audit_error
            (capture.output/'transition-audit.json').write_text(json.dumps(report,indent=2)+'\n')


if __name__=='__main__':
    main()
