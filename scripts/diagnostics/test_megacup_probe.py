import unittest
from megacup_probe import Calendar, Probe, FIXTURE_SCREEN, PREMATCH_SCREEN, ROUND, PLAYER, SEED, RECORDS, CLOCK, ELAPSED, MATCH_CLOCK, native_menu_state, gameplay_button

def calendar(n, legs):
    ring=list(range(0,2*n,2))
    fixtures=[]
    for _ in range(n-1):
        for i in range(n//2):
            fixtures.extend([ring[i],ring[-1-i]])
        ring.insert(1,ring.pop())
    return Calendar(dict(teams=sorted(ring), legs=legs, fixtures=fixtures, orders=list(range(n-1))*8))

class Memory:
    frame=0
    def __init__(self):
        self.screen=FIXTURE_SCREEN
        self.words={PLAYER:0,SEED:2,ROUND:0}
        self.writes=[]
    def state(self):return self.screen
    def read(self,a):return self.words.get(a,0)
    def write(self,a,v):
        self.words[a]=v
        self.writes.append(a)
    def frames(self,n):
        self.frame+=n
        self.words[CLOCK]-=2
        self.words[MATCH_CLOCK]-=2

class ProbeTests(unittest.TestCase):
    def test_gameplay_scratch_is_not_a_menu_pointer(self):
        for state in [(0,0),(0,63),(22,22),(2,4),(65534,65532),(0x85,0x1234)]:
            self.assertFalse(native_menu_state(state))
        for state in [PREMATCH_SCREEN,FIXTURE_SCREEN,(0x8b,0x9496)]:
            self.assertTrue(native_menu_state(state))

    def test_replay_exit_does_not_pause_live_play(self):
        e=Memory()
        self.assertNotEqual(gameplay_button(e,0),'start')
        e.words[0xba]=5
        self.assertEqual(gameplay_button(e,0),'start')
        self.assertNotEqual(gameplay_button(e,1),'start')

    def test_histories(self):
        for n in (36,42,48,54,60):
            for legs in (1,2):
                c=calendar(n,legs)
                for target in (0,n-2,c.rounds):
                    rec=c.history(7,target)
                    self.assertEqual(sum(x>>8 for x in rec),target*n//2)
                    self.assertEqual(sum(x&255 for x in rec),target*n//2)
                    for i in range(n):
                        self.assertEqual((rec[i]>>8)+(rec[i]&255),target)
                    self.assertEqual(rec[n:],[0]*(60-n))
                if legs==2:
                    self.assertEqual(c.pairs(2,n-1),[(b,a) for a,b in c.pairs(2,0)])

    def test_jump_checks_state_and_only_writes_records_and_round(self):
        e=Memory()
        p=Probe(e,calendar(54,2))
        e.screen=(0,0)
        with self.assertRaises(RuntimeError):p.jump(54)
        self.assertFalse(e.writes)
        e.screen=FIXTURE_SCREEN
        with self.assertRaises(RuntimeError):p.jump(107)
        self.assertFalse(e.writes)
        event=p.jump(54)
        self.assertEqual(e.read(ROUND),53)
        self.assertEqual(event['simulated_matches'],53*27)
        self.assertEqual(set(e.writes),{ROUND}|set(range(RECORDS,RECORDS+120,2)))
        self.assertEqual((e.read(SEED),e.read(PLAYER)),(2,0))
        e.screen=PREMATCH_SCREEN
        e.words.update({0xda0:0,0xea0:event['opponent']})
        self.assertEqual(p.assert_fixture()['away'],event['opponent'])
        e.words[0xea0]=118
        with self.assertRaises(AssertionError):p.assert_fixture()

    def test_clock_requires_running_timer(self):
        e=Memory(); p=Probe(e,calendar(54,1))
        with self.assertRaises(RuntimeError):p.shorten()
        e.screen=(0,0)
        e.words.update({CLOCK:0x0310,MATCH_CLOCK:0x0310,ELAPSED:1})
        p.shorten()
        self.assertEqual(e.read(CLOCK),1)
        self.assertEqual(e.writes,[CLOCK,MATCH_CLOCK])

if __name__=='__main__':unittest.main()
