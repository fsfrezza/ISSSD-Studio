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
CLOCK, ELAPSED, MATCH_CLOCK = 0x16d2, 0x16e8, 0x16d0
FIXTURE_SCREEN = (0x8b, 0x9414)
PREMATCH_SCREEN = (0xa4, 0xbe46)
# During gameplay the two words used by the front-end screen task are
# reused by other routines. They are not necessarily zero while the ball
# is still in play after the clock expires. Native menu pointers have a
# ROM bank and a LoROM address, not player coordinates or scratch words.
def native_menu_state(state):
    bank, address = state
    return 0x80 <= bank <= 0xff and 0x8000 <= address <= 0xffff

def gameplay_button(emulator, step):
    # Native goal/replay state: START exits the replay. A/B/X/Y control
    # replay playback and cannot guarantee return to live gameplay.
    if emulator.read(0x00ba) == 5 and step % 4 == 0:
        return 'start'
    return ('y', 'b', 'a', 'right', 'x')[step % 5]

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

    def history(self, seed, completed, force_winner=None):
        if not 0 <= completed <= self.rounds:
            raise ValueError('Invalid number of completed rounds')
        records = [0] * 60
        for r in range(completed):
            for a, b in self.pairs(seed, r):
                winner, loser = (a, b) if (force_winner == a or (force_winner != b and (a*17+b*3+r) % 11 < 5)) else (b, a)
                records[winner//2] += 256
                records[loser//2] += 1
        return records


class Emulator:
    def __init__(self, core, rom, *, video_callback=None):
        self.lib = lib = C.CDLL(core)
        self.current = self.frame = 0
        self.pixel_format = 0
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
            if cmd == 10:  # RETRO_ENVIRONMENT_SET_PIXEL_FORMAT
                self.pixel_format = C.cast(p, C.POINTER(C.c_uint))[0]
                return self.pixel_format in (0, 1, 2)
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
            ('environment', env_t, env), ('video_refresh', video_t, video_callback or (lambda *a: None)),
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

    def battery(self, offset):
        ptr = self.lib.retro_get_memory_data(0)
        if not ptr or self.lib.retro_get_memory_size(0) < offset+2:
            return None
        return C.c_uint16.from_address(ptr+offset).value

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

    def reset(self):
        self.current = 0
        self.lib.retro_reset()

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
                    away=e.read(0xea0), clock=e.read(CLOCK), elapsed=e.read(ELAPSED),
                    match_clock=e.read(MATCH_CLOCK), period=e.read(0xa8),
                    page=e.read(0x19a8), competition_state=e.read(0x1642), mode=e.read(0x1648), battery_signature=e.battery(0x1100) if hasattr(e,"battery") else None,
                    battery_round=e.battery(0x11c6) if hasattr(e,"battery") else None)

    def jump(self, one_based, winning=False):
        """Only at initialized fixture screen; rebuild coherent prior records."""
        e, c = self.emu, self.calendar
        r = one_based - 1
        if e.state() != FIXTURE_SCREEN or not 0 <= r < c.rounds:
            raise RuntimeError('Jump requires initialized fixture screen and valid round')
        player, seed = e.read(PLAYER), e.read(SEED)
        if player not in c.teams or not 0 <= seed < 8:
            raise RuntimeError('Invalid competition player/seed')
        records = c.history(seed, r, player if winning else None)
        # Do not touch metadata, seed, player, or unrelated gameplay memory.
        for slot, record in enumerate(records):
            e.write(RECORDS + slot*2, record)
        e.write(ROUND, r)
        self.expected = (player, c.opponent(seed, r, player))
        return dict(action='jump', round=one_based, player=player, opponent=self.expected[1],
                    simulated_matches=r*c.n//2, winning_history=winning)

    def assert_fixture(self):
        e = self.emu
        if self.expected is None or e.state() != PREMATCH_SCREEN:
            raise RuntimeError('Fixture assertion requires prematch after a jump')
        actual = (e.read(0xda0), e.read(0xea0))
        if set(actual) != set(self.expected):
            raise AssertionError('Expected %r; emulator has %r' % (self.expected, actual))
        return dict(action='fixture-confirmed', home=actual[0], away=actual[1])

    def finish_round(self):
        """Accelerate regulation/extra time, simulate a non-draw score only if needed,
        then let the native round processor execute. Stop on result screen."""
        e, c = self.emu, self.calendar
        self.assert_fixture()
        round_index, seed = e.read(ROUND), e.read(SEED)
        before = [e.read(RECORDS + 2*i) for i in range(60)]
        simulated = False
        # The native league resolves ties in extra time. The final-attack
        # protection can allow an equalizer after the diagnostic score.
        for period in range(4):
            # Advance preparation/announcement and perform kickoff. The
            # period and elapsed-clock guard prevents skipping an unknown menu.
            for i in range(45):
                if e.state() == (0, 0) and e.read(0xa8) == period and e.read(ELAPSED) and e.read(MATCH_CLOCK) > 1:
                    break
                if native_menu_state(e.state()) and e.state() not in (PREMATCH_SCREEN, (0x86, 0xc3eb)):
                    raise RuntimeError('Unexpected screen while starting period: %r' % (e.state(),))
                button = 'a' if native_menu_state(e.state()) else gameplay_button(e, i)
                e.press(button, 180)
            else:
                raise RuntimeError('Period did not start')
            if period in (1, 2, 3) and e.read(0xda2) == e.read(0xea2):
                e.write(0xda2, e.read(0xda2)+1)
                simulated = True
            self.shorten()
            wanted = PREMATCH_SCREEN if period == 0 else (0x8b, 0x9496)
            # The final-attack improvement can keep play running after zero.
            # Wait for the actual native transition and vary the controls to
            # allow a stoppage; do not alter memory or fake a result here.
            for i in range(100):
                state = e.state()
                if state == wanted:
                    break
                if (period in (1, 2) and state == PREMATCH_SCREEN
                        and e.read(ROUND) == round_index
                        and (period == 2 or e.read(0xda2) == e.read(0xea2))):
                    # Native interval before the next overtime period.
                    # With ordinary extra time the second half is played
                    # even if the first ended with an unequal score.
                    break
                if native_menu_state(state):
                    if state not in ((0x85, 0x86d7), (0x8b, 0xa0b2)):
                        raise RuntimeError('Unexpected screen after whistle: %r' % (state,))
                    e.frames(60)
                else:
                    e.press(gameplay_button(e, i), 120)
            else:
                raise RuntimeError('Native result transition did not complete')
            if e.state() == (0x8b, 0x9496):
                break
        else:
            raise RuntimeError('Native result not reached after regulation and overtime')
        after = [e.read(RECORDS + 2*i) for i in range(60)]
        if e.read(ROUND) != round_index + 1 or e.read(SEED) != seed:
            raise AssertionError('Native counter/seed incorrect after match')
        for i in range(60):
            delta = after[i] - before[i]
            if delta not in ((1, 256) if i*2 in c.teams else (0,)):
                raise AssertionError('Unexpected result delta for team %d: %d' % (i*2, delta))
        if sum(y-x for x,y in zip(before,after)) != c.n//2 * 257:
            raise AssertionError('Wins/losses not balanced')
        return dict(action='round-processed', completed=round_index+1,
                    simulated_score=simulated, periods_played=period+1, fixtures=c.n//2)

    def assert_battery_resume(self):
        e, c = self.emu, self.calendar
        if e.state() != FIXTURE_SCREEN or e.battery(0x1100) != 0x4d47:
            raise RuntimeError('Requires resumed fixture screen and expanded battery snapshot')
        player, seed, completed = e.read(PLAYER), e.read(SEED), e.read(ROUND)
        if completed != e.battery(0x11c6) or player != e.battery(0x11d2) or seed != e.battery(0x11ca):
            raise AssertionError('Resume metadata mismatch')
        for i in range(60):
            record = e.read(RECORDS+i*2)
            if record != e.battery(0x1144+i*2):
                raise AssertionError('Resume record mismatch for team %d' % (i*2))
            if (record>>8)+(record&255) != (completed if i*2 in c.teams else 0):
                raise AssertionError('Resume result count invalid')
        self.expected=(player,c.opponent(seed,completed,player))
        return dict(action='battery-resume-confirmed', completed=completed, teams=c.n)

    def assert_standings(self):
        e, c = self.emu, self.calendar
        if e.state() != (0x8b, 0x94ee):
            raise RuntimeError('Classification assertion requires classification screen')
        player = e.read(PLAYER)
        records = {id: e.read(RECORDS+id)&0x7f7f for id in c.teams}
        expected = sorted(c.teams, key=lambda id: (-records[id], id != player, id))
        actual = [e.read(0xdd08+i)&255 for i in range(c.n)]
        if actual != expected:
            raise AssertionError('Native sorted table differs from reference')
        for id in expected:
            expected_rank = 1+sum(value>records[id] for value in records.values())
            if e.read(0xdca0+id//2)&255 != expected_rank:
                raise AssertionError('Rank differs for team %d' % id)
        return dict(action='standings-confirmed', teams=c.n, leader=actual[0])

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
        old, match_old = e.read(CLOCK), e.read(MATCH_CLOCK)
        e.frames(120)
        now, match_now = e.read(CLOCK), e.read(MATCH_CLOCK)
        if not (1 < now < old and 1 < match_now < match_old) or e.state() != (0, 0):
            raise RuntimeError('Clock did not count down; refusing write')
        e.write(CLOCK, 1)
        e.write(MATCH_CLOCK, 1)
        return dict(action='clock-shortened', previous=now, match_previous=match_now)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--core', required=True)
    p.add_argument('--calendar', required=True)
    p.add_argument('actions', nargs='+', help='frames, button:frames, jump:ROUND, assert-fixture, finish-round, shorten, checkpoint:NAME, restore:NAME')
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
            if action == 'reset':
                emulator.reset()
            elif action == 'assert-fixture':
                event = probe.assert_fixture()
            elif action == 'assert-resume':
                event = probe.assert_battery_resume()
            elif action == 'assert-standings':
                event = probe.assert_standings()
            elif action == 'finish-round':
                event = probe.finish_round()
            elif action == 'shorten':
                event = probe.shorten()
            elif action.startswith('checkpoint:'):
                event = probe.checkpoint(action.split(':', 1)[1])
            elif action.startswith('restore:'):
                event = probe.restore(action.split(':', 1)[1])
            elif action.startswith('jump-win:'):
                event = probe.jump(int(action.split(':')[1]), winning=True)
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
