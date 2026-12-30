"""Development-only accelerated Championship test; ROM bytes on stdin.
Play the native rounds with accelerated clocks and a synthetic winning score.
No shortcuts are written to the ROM or the project. Requires Snes9x libretro.
"""
import argparse
import ctypes as C
import json
import sys
from megacup_probe import Emulator, PREMATCH_SCREEN, ELAPSED, MATCH_CLOCK, CLOCK, native_menu_state, gameplay_button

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

def finish_match(e, win=True):
    for period in (0,1):
        for i in range(45):
            if e.state()[0]==0 and e.read(0xa8)==period and e.read(ELAPSED) and e.read(MATCH_CLOCK)>1:
                break
            if native_menu_state(e.state()) and e.state() not in (PREMATCH_SCREEN,(0x86,0xc3eb)):
                raise RuntimeError('Unexpected start state '+str(e.state()))
            e.press('a' if native_menu_state(e.state()) else gameplay_button(e,i),180)
        else:
            raise RuntimeError('Period did not start')
        if period==1:
            if win:
                e.write(0xda2, e.read(0xea2)+4)
            else:
                e.write(0xea2, e.read(0xda2)+4)
        # The screen-state word is reused by active gameplay. Require
        # bank zero, the same half, elapsed time and both clocks counting
        # down before shortening; do not write during an actual menu.
        for retry in range(8):
            old,match_old=e.read(CLOCK),e.read(MATCH_CLOCK)
            e.frames(120)
            now,match_now=e.read(CLOCK),e.read(MATCH_CLOCK)
            if e.state()[0]==0 and e.read(0xa8)==period and e.read(ELAPSED) and 1<now<old and 1<match_now<match_old:
                e.write(CLOCK,1);e.write(MATCH_CLOCK,1)
                break
            if e.state()[0]!=0 or e.read(MATCH_CLOCK)<=1:
                raise RuntimeError('Unexpected clock transition '+str(dict(snapshot(e),period=e.read(0xa8),expected_period=period,clock=e.read(CLOCK),match_clock=e.read(MATCH_CLOCK),elapsed=e.read(ELAPSED),old=old,match_old=match_old)))
            e.press(('a','y','b')[retry%3],120)
        else:raise RuntimeError('Clock never resumed')
        for i in range(100):
            if period==0 and e.state()==PREMATCH_SCREEN:
                break
            if period==1 and native_menu_state(e.state()) and e.state() not in ((0x85,0x86d7),PREMATCH_SCREEN):
                break
            if not native_menu_state(e.state()):
                e.press(gameplay_button(e,i),120)
            else:
                e.frames(60)
        else:
            raise RuntimeError('No native whistle transition '+str(dict(snapshot(e),period=e.read(0xa8),clock=e.read(CLOCK),match_clock=e.read(MATCH_CLOCK),elapsed=e.read(ELAPSED))))

def resume_from_battery(e):
    """Re-enter the native password screen and check the saved tournament."""
    for _ in range(12):
        if e.state()==(0x8a,0xf275):
            break
        e.press('a',240)
    else:
        raise RuntimeError('No native password screen: '+str(snapshot(e)))
    if e.battery(0x1200)!=0x5743:
        raise AssertionError('Missing World Cup battery signature')
    expected=snapshot(e)
    records=bytes(C.string_at(e.ram+0xdc00,0x400))
    e.reset()
    for action in '100 start:160 start:180 down:20 down:20 a:180 down:20 down:20 down:20 a:240 start:240'.split():
        if ':' in action:
            button, frames=action.split(':')
            e.press(button,int(frames))
        else:
            e.frames(int(action))
    actual=snapshot(e)
    assert {k:v for k,v in actual.items() if k!='screen'}=={k:v for k,v in expected.items() if k!='screen'}, (expected,actual)
    assert bytes(C.string_at(e.ram+0xdc00,0x400))==records
    print(json.dumps(dict(action='battery-resume-confirmed',**actual)),flush=True)

def exit_competition(e):
    for i in range(24):
        e.press(('a','start','b')[i%3],240)
        if e.state()==(0,0) and e.read(0x1648)==0 and e.read(0x165a)==0 and e.read(0x1652)==0:
            print(json.dumps(dict(action='competition-exited',**snapshot(e))),flush=True)
            return
    raise RuntimeError('Competition did not exit: '+str(snapshot(e)))

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--core',required=True)
    parser.add_argument('--knockout',type=int,choices=range(5),default=0)
    parser.add_argument('--defeat',action='store_true',help='Verify native elimination in the round of 16 instead of winning')
    parser.add_argument('--resume',action='store_true',help='Reset and load the battery after the first group round')
    parser.add_argument('--resume-knockout',action='store_true',help='Reset and load the battery after the round of 16')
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
            if round_index==0 and args.resume:
                resume_from_battery(e)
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
        assert list(C.string_at(e.ram+0xddb0,16))==bracket, 'Native password generation modified the round-of-16 IDs'
        assert e.read(0xea0)==bracket[bracket.index(player)^1]
        print(json.dumps(dict(action='round-of-16-prematch',**snapshot(e))),flush=True)
        if args.defeat:
            finish_match(e,win=False)
            assert e.read(0x1648)&0x8000, 'Defeat must set native elimination flag'
            print(json.dumps(dict(action='knockout-defeat',**snapshot(e))),flush=True)
            exit_competition(e)
            return
        for n in range(args.knockout):
            assert e.read(0xea0) in ids, 'Invalid knockout opponent: '+str(snapshot(e))
            finish_match(e)
            winners=list(C.string_at(e.ram+(0xddc0,0xddc8,0xddcc,0xddce)[n],8>>n))
            assert len(set(winners))==len(winners) and all(x in bracket for x in winners), (n,winners)
            print(json.dumps(dict(action='knockout-result',index=n+1,winners=winners,**snapshot(e))),flush=True)
            if n==0 and args.resume_knockout:
                resume_from_battery(e)
            if n+1<args.knockout:
                next_match(e)
        if args.knockout==4:
            assert e.read(0x1640)==9 and not (e.read(0x1648)&0x8000) and (e.read(0xddce)&255)==player
            print(json.dumps(dict(action='final-won',champion=player,native_final_slot=e.read(0xddce)&255)),flush=True)
            exit_competition(e)
    finally:
        e.close()

if __name__=='__main__':
    main()
