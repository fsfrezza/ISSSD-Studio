"""Development-only accelerated Championship test; ROM bytes on stdin.
Play the native rounds with accelerated clocks and a synthetic winning score.
No shortcuts are written to the ROM or the project. Requires Snes9x libretro.
"""
import argparse
import ctypes as C
import json
import sys
from megacup_probe import Emulator, Probe, PREMATCH_SCREEN, ELAPSED, MATCH_CLOCK

def snapshot(e):
    return dict(screen=e.state(), player=e.read(0xda0), opponent=e.read(0xea0),
                stage=e.read(0x1662), group=e.read(0x165e), groups=e.read(0x165a),
                size=e.read(0x165c), state=e.read(0x1640), mode=e.read(0x1648),
                round=e.read(0x1652))

def begin(e):
    # Navigation verified with the 27/12 project. Refuse unexpected state.
    for action in '100 start:160 start:180 down:20 down:20 a:180 down:20 a:180 a:180 a:220 a:180'.split():
        if ':' in action:
            button, frames = action.split(':')
            e.press(button, int(frames))
        else:
            e.frames(int(action))
    if e.state() != PREMATCH_SCREEN or (e.read(0x165a),e.read(0x165c),e.read(0x1652)) != (8,4,0):
        raise RuntimeError('Expected initial main-phase pre-match: '+str(snapshot(e)))

def next_match(e):
    for _ in range(24):
        if e.state() == PREMATCH_SCREEN:
            return
        e.press('a',180)
    raise RuntimeError('No next pre-match: '+str(snapshot(e)))

def finish_match(e):
    p=Probe(e,None)
    for period in (0,1):
        for i in range(45):
            if e.state()==(0,0) and e.read(0xa8)==period and e.read(ELAPSED) and e.read(MATCH_CLOCK)>1:
                break
            if e.state() not in ((0,0),PREMATCH_SCREEN,(0x86,0xc3eb)):
                raise RuntimeError('Unexpected start state '+str(e.state()))
            e.press('a' if e.state()!=(0,0) else ('y','b','a')[i%3],180)
        else:
            raise RuntimeError('Period did not start')
        if period==1:
            e.write(0xda2, e.read(0xea2)+4)
        p.shorten()
        for _ in range(40):
            if period==0 and e.state()==PREMATCH_SCREEN:
                break
            if period==1 and e.state() not in ((0,0),(0x85,0x86d7)):
                break
            if e.state()==(0,0):
                e.press('a',120)
            else:
                e.frames(60)
        else:
            raise RuntimeError('No native whistle transition')

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--core',required=True)
    parser.add_argument('--knockout',type=int,choices=range(5),default=0)
    args=parser.parse_args()
    rom=sys.stdin.buffer.read()
    if len(rom)!=0x400000:
        raise RuntimeError('Expected a 4 MB diagnostic stream')
    e=Emulator(args.core,rom)
    try:
        begin(e)
        initial=snapshot(e)
        ids=list(C.string_at(e.ram+0xdc00,32))
        groups=[ids[i:i+4] for i in range(0,32,4)]
        if len(set(ids))!=32 or any(x%2 or x>=120 for x in ids):
            raise AssertionError('Invalid group IDs')
        player=initial['player']
        group=groups[initial['group']//2]
        assert player in group
        print(json.dumps(dict(action='draw',groups=groups,**{'state':initial})),flush=True)
        played=[]
        for round_index in range(3):
            assert e.read(0x1652)==round_index
            played.append(e.read(0xea0))
            finish_match(e)
            assert e.read(0x1652)==round_index+1 and e.read(0x165a)==8
            # Every record contains three outcome counters at offsets 1,2,5.
            stats=bytes(C.string_at(e.ram+0xdc24,192))
            assert all(sum(stats[i+j] for j in (1,2,5))==round_index+1 for i in range(0,192,6))
            print(json.dumps(dict(action='group-result',**snapshot(e))),flush=True)
            if round_index<2:
                next_match(e)
        assert set(played)==set(group)-{player}
        bracket=list(C.string_at(e.ram+0xddb0,16))
        assert len(set(bracket))==16
        for g in groups:
            qualified=[x for x in g if x in bracket]
            assert len(qualified)==2
            # Verify the native selection never excludes a team with more
            # wins than an admitted team; ties stay with the native sorter.
            records={team:stats[ids.index(team)*6+1] for team in g}
            assert min(records[x] for x in qualified)>=max(records[x] for x in g if x not in qualified)
        print(json.dumps(dict(action='round-of-16',bracket=bracket,played=played)),flush=True)
        next_match(e)
        assert e.read(0xea0)==bracket[bracket.index(player)^1]
        print(json.dumps(dict(action='round-of-16-prematch',**snapshot(e))),flush=True)
        for n in range(args.knockout):
            finish_match(e)
            print(json.dumps(dict(action='knockout-result',index=n+1,**snapshot(e))),flush=True)
            if n+1<args.knockout:
                next_match(e)
        if args.knockout==4:
            assert e.read(0x1640)==9 and not (e.read(0x1648)&0x8000) and (e.read(0xddce)&255)==player
            print(json.dumps(dict(action='final-won',champion=player,native_final_slot=e.read(0xddce)&255)),flush=True)
            for _ in range(12):
                e.press('a',180)
                print(json.dumps(dict(action='post-final',**snapshot(e))),flush=True)
    finally:
        e.close()

if __name__=='__main__':
    main()
