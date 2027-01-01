"""Cria uma cópia experimental do ISS Deluxe USA e um patch IPS."""
import argparse
import struct
import zlib
from pathlib import Path


# Offsets de arquivo LoROM sem cabeçalho. CPU 65C816, A/X/Y de 16 bits.
PATCH = {
    # $83:EF49. Troca o lado da bola (centro +/- 8). O carry do ADC
    # distingue os dois lados. Com A=$0080, ROL x3 produz $0400 ou $0404.
    0x1EF49: "a9 0800 90 03 a9 f8ff",
    0x1EF5C: "2a 2a 2a 49 0404 85 2e ea",
    # Segundo atacante fora do círculo, no próprio campo (+/- 160).
    0x1EF70: "a9 60ff 90 03 a9 a000",
    # $84:AA16. Substitui o passe ensaiado e sua animação.
    0x22A16: (
        "9c d416 "                       # congela fração do relógio
        "ae 8800 bd 1000 0a a8 b9 2000 " # controle do cobrador
        "a4 72 85 72 "                   # amostra anterior em Y
        "c6 70 f0 03 4c 41e6 "           # mantém preparação original
        "a5 6d 10 18 "                   # sem controle humano, libera a CPU
        "98 49 ffff 25 72 29 c080 "      # borda de subida de B, A ou X
        "d0 0b a9 0200 8d ac17 e6 70 4c 41e6 "  # espera sem liberar adversários
        "9d 2800 "                       # fila nativa de comandos do jogador
        "9c b800 9c b600 80 25"           # libera jogo e segue em $AA79
    ),
    0x22A6E: (
        "ad b600 f0 03 4c 41e6 4c 8a87 " # segundo atacante volta à rotina normal
        "a9 0080 1c f000 4c f7b9"         # $AA79: posse para o cobrador
    ),
}


def build(source):
    if zlib.crc32(source) != 0x0A20E602 or len(source) != 0x200000:
        raise ValueError("Use a ROM original Deluxe USA sem cabeçalho (CRC32 0A20E602).")
    image = bytearray(source)
    ips = bytearray(b"PATCH")

    def write(offset, data):
        image[offset:offset + len(data)] = data
        ips.extend(offset.to_bytes(3, "big") + len(data).to_bytes(2, "big") + data)

    for offset, code in PATCH.items():
        write(offset, bytes.fromhex(code))
    checksum = sum(image) & 0xffff
    write(0x7fdc, struct.pack("<HH", checksum ^ 0xffff, checksum))
    return bytes(image), bytes(ips + b"EOF")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("rom", type=Path)
    args = parser.parse_args()
    game, delta = build(args.rom.read_bytes())
    for name, data in (("Kickoff-Moderno.sfc", game), ("Kickoff-Moderno.ips", delta)):
        with open(name, "xb") as output:
            output.write(data)
