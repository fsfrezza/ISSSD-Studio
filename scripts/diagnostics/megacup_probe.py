"""Development-only SNES probe. No ROM patches or saved game writes.
Input: prototype ROM bytes on stdin, calendar metadata from the same build.
Requires a local Snes9x libretro shared library. Standard library only.
"""
import argparse
import ctypes as C
import json
import hashlib
import sys

SCREEN_BANK, SCREEN_STATE = 0x153a, 0x1538
ROUND, PLAYER, SEED, RECORDS = 0x1652, 0x19a6, 0xdc24, 0xdc26
CLOCK, ELAPSED = 0x16d2, 0x16e8
FIXTURE_SCREEN = (0x8b, 0x9414)
PREMATCH_SCREEN = (0xa4, 0xbe46)
BUTTONS = dict(start=3, a=8, b=0, x=9, y=1, up=4, down=5,
               left=6, right=7, r=11, l=10)


class Calendar:
    def __init__(self, data):
        self.teams = data['teams']
        self.n = len(self.teams)
        self.per_leg = self.n - 1
        self.legs = data['legs']
        self.rounds = self.per_leg * self.legs
        self.fixtures, self.orders = data['fixtures'], data['orders']
        if (self.n < 2 or self.n > 60 or self.n % 2 or self.legs not in (1, 2)
                or len(set(self.teams)) != self.n
                or any(not isinstance(i, int) or i % 2 or not 0 <= i < 120 for i in self.teams)
                or len(self.fixtures) != self.n * self.per_leg
                or len(self.orders) != self.per_leg * 8):
            raise ValueError('Invalid calendar dimensions or IDs')
        pairs = set()
        for i in range(self.per_leg):
            row = self.fixtures[i*self.n:(i+1)*self.n]
            if sorted(row) != sorted(self.teams):
                raise ValueError('Invalid fixture row')
            for a, b in zip(row[::2], row[1::2]):
                pair = tuple(sorted((a, b)))
                if pair in pairs:
                    raise ValueError('Repeated fixture')
                pairs.add(pair)
        for seed in range(8):
            if sorted(self.orders[seed*self.per_leg:(seed+1)*self.per_leg]) != list(range(self.per_leg)):
                raise ValueError('Invalid round order')

    def pairs(self, seed, round_index):
        if not 0 <= seed < 8 or not 0 <= round_index < self.rounds:
            raise ValueError('Round/seed outside calendar')
        row = self.orders[seed*self.per_leg+round_index % self.per_leg]
        teams = self.fixtures[row*self.n:(row+1)*self.n]
        pairs = list(zip(teams[::2], teams[1::2]))
        return [(b, a) for a, b in pairs] if round_index >= self.per_leg else pairs

    def opponent(self, seed, round_index, player):
        return next(b if a == player else a for a, b in self.pairs(seed, round_index)
                    if player in (a, b))

    def history(self, seed, completed):
        if not 0 <= completed <= self.rounds:
            raise ValueError('Invalid number of completed rounds')
        records = [0] * 60
        for r in range(completed):
            for a, b in self.pairs(seed, r):
                winner, loser = (a, b) if (a*17+b*3+r) % 11 < 5 else (b, a)
                records[winner//2] += 256
                records[loser//2] += 1
        return records


class Emulator:
    def __init__(self, core, rom):
        self.lib = lib = C.CDLL(core)
        self.current = self.frame = 0
        self.lib.retro_serialize_size.restype = C.c_size_t
        for name in ("retro_serialize", "retro_unserialize"):
            f = getattr(lib, name)
            f.argtypes = [C.c_void_p, C.c_size_t]
            f.restype = C.c_bool
        env_t = C.CFUNCTYPE(C.c_bool, C.c_uint, C.c_void_p)
        video_t = C.CFUNCTYPE(None, C.c_void_p, C.c_uint, C.c_uint, C.c_size_t)
        audio_t = C.CFUNCTYPE(None, C.c_int16, C.c_int16)
        batch_t = C.CFUNCTYPE(C.c_size_t, C.c_void_p, C.c_size_t)
        poll_t = C.CFUNCTYPE(None)
        input_t = C.CFUNCTYPE(C.c_int16, C.c_uint, C.c_uint, C.c_uint, C.c_uint)

        def env(cmd, p):
            if cmd == 10:  # pixel format; no video capture
                return True
            if cmd == 3:  # can duplicate frames
                C.cast(p, C.POINTER(C.c_bool))[0] = True
                return True
            return False

        def inp(port, device, index, ident):
            if port or device & 255 != 1:
                return 0
            return C.c_int16(self.current).value if ident == 256 else int(bool(self.current & (1 << ident)))

        self.callbacks = []
        for name, typ, func in [
            ('environment', env_t, env), ('video_refresh', video_t, lambda *a: None),
            ('audio_sample', audio_t, lambda *a: None), ('audio_sample_batch', batch_t, lambda p, n: n),
            ('input_poll', poll_t, lambda: None), ('input_state', input_t, inp),
        ]:
            cb = typ(func)
            self.callbacks.append(cb)
            f = getattr(lib, 'retro_set_' + name)
            f.argtypes = [typ]
            f(cb)
        lib.retro_init()

        class Game(C.Structure):
            _fields_ = [('path', C.c_char_p), ('data', C.c_void_p), ('size', C.c_size_t), ('meta', C.c_char_p)]
        self.buf = C.create_string_buffer(rom)
        lib.retro_load_game.argtypes = [C.POINTER(Game)]
        lib.retro_load_game.restype = C.c_bool
        if not lib.retro_load_game(C.byref(Game(b'diagnostic.sfc', C.cast(self.buf, C.c_void_p), len(rom), None))):
            raise RuntimeError('libretro rejected ROM')
        lib.retro_get_memory_data.argtypes = [C.c_uint]
        lib.retro_get_memory_data.restype = C.c_void_p
        lib.retro_get_memory_size.argtypes = [C.c_uint]
        lib.retro_get_memory_size.restype = C.c_size_t
        self.ram = lib.retro_get_memory_data(2)
        if not self.ram or lib.retro_get_memory_size(2) < 0x20000:
            raise RuntimeError('SNES WRAM not available')

    def read(self, addr):
        return C.c_uint16.from_address(self.ram + addr).value

    def write(self, addr, value):
        C.c_uint16.from_address(self.ram + addr).value = value

    def state(self):
        return self.read(SCREEN_BANK), self.read(SCREEN_STATE)

    def frames(self, count, button=None):
        self.current = 0 if button is None else 1 << BUTTONS[button]
        for _ in range(count):
            self.lib.retro_run()
            self.frame += 1
        self.current = 0

    def press(self, button, count):
        if count < 3:
            raise ValueError('Input requires at least 3 frames')
        self.frames(2, button)
        self.frames(count-2)

    def checkpoint(self):
        size = self.lib.retro_serialize_size()
        if not size:
            raise RuntimeError("Core does not support save states")
        state = C.create_string_buffer(size)
        if not self.lib.retro_serialize(state, size):
            raise RuntimeError("Could not serialize emulator")
        return state, self.frame

    def restore(self, saved):
        state, frame = saved
        if not self.lib.retro_unserialize(state, len(state)):
            raise RuntimeError("Could not restore emulator")
        self.frame = frame
        self.current = 0

    def close(self):
        self.lib.retro_unload_game()
        self.lib.retro_deinit()


class Probe:
    def __init__(self, emulator, calendar):
        self.emu, self.calendar = emulator, calendar
        self.expected = None
        self.checkpoints = {}

    def snapshot(self):
        e = self.emu
        return dict(frame=e.frame, screen='%02x:%04x' % e.state(), round=e.read(ROUND),
                    player=e.read(PLAYER), seed=e.read(SEED), home=e.read(0xda0),
                    away=e.read(0xea0), clock=e.read(CLOCK), elapsed=e.read(ELAPSED))

    def jump(self, one_based):
        """Only at initialized fixture screen; rebuild coherent prior records."""
        e, c = self.emu, self.calendar
        r = one_based - 1
        if e.state() != FIXTURE_SCREEN or not 0 <= r < c.rounds:
            raise RuntimeError('Jump requires initialized fixture screen and valid round')
        player, seed = e.read(PLAYER), e.read(SEED)
        if player not in c.teams or not 0 <= seed < 8:
            raise RuntimeError('Invalid competition player/seed')
        records = c.history(seed, r)
        # Do not touch metadata, seed, player, or unrelated gameplay memory.
        for slot, record in enumerate(records):
            e.write(RECORDS + slot*2, record)
        e.write(ROUND, r)
        self.expected = (player, c.opponent(seed, r, player))
        return dict(action='jump', round=one_based, player=player, opponent=self.expected[1],
                    simulated_matches=r*c.n//2)

    def assert_fixture(self):
        e = self.emu
        if self.expected is None or e.state() != PREMATCH_SCREEN:
            raise RuntimeError('Fixture assertion requires prematch after a jump')
        actual = (e.read(0xda0), e.read(0xea0))
        if set(actual) != set(self.expected):
            raise AssertionError('Expected %r; emulator has %r' % (self.expected, actual))
        return dict(action='fixture-confirmed', home=actual[0], away=actual[1])

    def checkpoint(self, name):
        if not name or name in self.checkpoints:
            raise ValueError("Checkpoint name missing or already used")
        self.checkpoints[name] = (self.emu.checkpoint(), self.expected)
        return dict(action="checkpoint", name=name)

    def restore(self, name):
        if name not in self.checkpoints:
            raise ValueError("Unknown checkpoint")
        state, expected = self.checkpoints[name]
        self.emu.restore(state)
        self.expected = expected
        return dict(action="restored", name=name)

    def shorten(self):
        """Set a running BCD countdown to one second; do not synthesize result."""
        e = self.emu
        if e.state() != (0, 0) or not e.read(ELAPSED):
            raise RuntimeError('Clock shortcut requires active gameplay with elapsed time')
        old = e.read(CLOCK)
        e.frames(120)
        now = e.read(CLOCK)
        if not 1 < now < old or e.state() != (0, 0):
            raise RuntimeError('Clock did not count down; refusing write')
        e.write(CLOCK, 1)
        return dict(action='clock-shortened', previous=now)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--core', required=True)
    p.add_argument('--calendar', required=True)
    p.add_argument('actions', nargs='+', help='frames, button:frames, jump:ROUND, assert-fixture, shorten, checkpoint:NAME, restore:NAME')
    args = p.parse_args()
    rom = sys.stdin.buffer.read()  # producer writes metadata before streaming ROM
    with open(args.calendar) as handle:
        metadata = json.load(handle)
    if hashlib.sha256(rom).hexdigest() != metadata.get('romSha256'):
        raise RuntimeError('ROM does not match calendar metadata')
    calendar = Calendar(metadata)
    emulator = Emulator(args.core, rom)
    probe = Probe(emulator, calendar)
    try:
        for action in args.actions:
            event = None
            if action == 'assert-fixture':
                event = probe.assert_fixture()
            elif action == 'shorten':
                event = probe.shorten()
            elif action.startswith('checkpoint:'):
                event = probe.checkpoint(action.split(':', 1)[1])
            elif action.startswith('restore:'):
                event = probe.restore(action.split(':', 1)[1])
            elif action.startswith('jump:'):
                event = probe.jump(int(action.split(':')[1]))
            elif ':' in action:
                button, frames = action.split(':')
                emulator.press(button, int(frames))
            else:
                emulator.frames(int(action))
            print(json.dumps(dict(action=action, event=event, **probe.snapshot())), flush=True)
    finally:
        emulator.close()


if __name__ == '__main__':
    main()
