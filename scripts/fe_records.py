"""Read-only analysis of the Japanese player name records and goal dialogue."""
import csv
import struct
import zlib
from pathlib import Path


def word(data, pos):
    return struct.unpack_from('<H', data, pos)[0]


def read_names(rom, save, team):
    """Return origin, offset and 20 raw names. No US charset assumptions."""
    if zlib.crc32(rom) != 0xe7559d73 or len(save) != 8192 or not 0 <= team < 36:
        raise ValueError('Expected Fighting Eleven, 8 KiB SRAM and team index 0..35')
    original = word(rom, 0x3875d + 2 * team)
    ptr = word(save, 0x100 + 2 * team)
    if ptr == original:
        origin, data, start = 'ROM', rom, 0x30000 + ptr
    elif 0x148 <= ptr < 0xdc8 and (ptr - 0x148) % 160 == 0:
        origin, data, start = 'SRAM', save, ptr
    else:
        raise ValueError(f'Unrecognized team pointer {ptr:04X}')
    return origin, start, [bytes(data[i:i+8]) for i in range(start, start+160, 8)]


def goal_routes(rom):
    # Each indirect JMP selects a handler from a bank $86 table.
    tables = [0xeccf,0xecf0,0xed0b,0xed20,0xed39,0xed4e,0xed63,0xed7a]
    for group,(table,count) in enumerate(zip(tables,[8,5,2,4,2,2,3,2])):
        for variant in range(count):
            pc = 0x28000 + word(rom, 0x28000 + table + 2*variant)
            voices = []
            cur = pc
            # Follow only the short immediate / BRA / enqueue sequences.
            for _ in range(12):
                op = rom[cur]
                if op == 0xa9:
                    index = word(rom,cur+1)
                    if index > 1710 or index % 3:
                        break
                    voices.append(word(rom,0x9264+index)&1023)
                    cur += 3
                elif op == 0x80:
                    cur += 2 + struct.unpack_from('b',rom,cur+1)[0]
                elif op == 0x20 and word(rom,cur+1) in (0xd89b,0xd8c2):
                    cur += 3
                else:
                    break
            yield hex(0x3fe6+2*group),variant,hex(pc),' '.join(map(str,voices)),rom[cur]==0x6b


if __name__ == '__main__':
    import sys
    rom = Path(sys.argv[1]).read_bytes()
    if zlib.crc32(rom) != 0xe7559d73:
        raise ValueError('Unexpected ROM')
    routes = list(goal_routes(rom))
    assert len(routes)==28
    assert ('0x3ff4',0,'0x36da5','59',True) in routes
    assert ('0x3ff0',0,'0x36dd3','90',True) in routes
    with (Path(__file__).resolve().parents[1]/'docs/fe-gols.csv').open('w',newline='') as f:
        out=csv.writer(f)
        out.writerow(['contador_7e','indice','pc','ids','ate_rtl'])
        out.writerows(routes)


