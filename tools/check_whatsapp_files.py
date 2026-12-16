#!/usr/bin/env python3
"""Checks sticker files against the rules WhatsApp applies when it imports a pack.

    python3 tools/check_whatsapp_files.py sticker.webp [sound.opus] [more files ...]

The rules and their numbers are those of WhatsApp's own sample app (WhatsApp/stickers on GitHub,
Android/app/.../StickerPackValidator.java and Android/README.md, read on 16 Dec 2026):

  animated sticker   WebP, 512 x 512, more than one frame, at most 500 KB, every frame at least 8 ms,
                     at most 10 seconds in all
  sound              ".opus": an Ogg page whose packet is "OpusHead", at most 256 KB, at most 10 seconds
                     (granule position of the last page, less the pre-skip, at 48 kHz), and no gaps in
                     the granule positions

This reads the files only. It is not WhatsApp: a pack that passes here has met the published rules, and
whether WhatsApp on a given phone accepts it is still shown only by adding it on that phone.
Exits 0 when every file passes, 1 otherwise.
"""
import struct
import sys

KB = 1024
STICKER_MAX_BYTES = 500 * KB
STICKER_SIDE = 512
FRAME_MIN_MS = 8
ANIMATION_MAX_MS = 10 * 1000
SOUND_MAX_BYTES = 256 * KB
SOUND_MAX_MS = 10 * 1000
OPUS_RATE = 48000


def check_webp(data):
    problems = []
    if len(data) < 12 or data[:4] != b"RIFF" or data[8:12] != b"WEBP":
        return ["is not a WebP file"], {}
    if len(data) > STICKER_MAX_BYTES:
        problems.append(f"is {len(data)} bytes; at most {STICKER_MAX_BYTES}")
    width = height = None
    animated = False
    durations = []
    at = 12
    while at + 8 <= len(data):
        tag, size = data[at : at + 4], struct.unpack("<I", data[at + 4 : at + 8])[0]
        body = data[at + 8 : at + 8 + size]
        if tag == b"VP8X" and len(body) >= 10:
            animated = bool(body[0] & 0x02)
            width = 1 + int.from_bytes(body[4:7], "little")
            height = 1 + int.from_bytes(body[7:10], "little")
        elif tag == b"ANMF" and len(body) >= 16:
            durations.append(int.from_bytes(body[12:15], "little"))
        at += 8 + size + (size & 1)
    if not animated or len(durations) < 2:
        problems.append("is not an animated WebP with more than one frame")
    if (width, height) != (STICKER_SIDE, STICKER_SIDE):
        problems.append(f"is {width} x {height}; must be {STICKER_SIDE} x {STICKER_SIDE}")
    if durations and min(durations) < FRAME_MIN_MS:
        problems.append(f"has a frame of {min(durations)} ms; at least {FRAME_MIN_MS} ms")
    if sum(durations) > ANIMATION_MAX_MS:
        problems.append(f"plays for {sum(durations)} ms; at most {ANIMATION_MAX_MS} ms")
    return problems, {"bytes": len(data), "frames": len(durations), "ms": sum(durations)}


def check_opus(data):
    problems = []
    if len(data) < 47 or data[:4] != b"OggS" or data[28:36] != b"OpusHead":
        return ["is not Opus audio in an Ogg container"], {}
    if len(data) > SOUND_MAX_BYTES:
        problems.append(f"is {len(data)} bytes; at most {SOUND_MAX_BYTES}")
    channels = data[37]
    pre_skip = struct.unpack("<H", data[38:40])[0]

    # Walk the pages: every audio page must continue exactly where the one before ended.
    at, page, last, gaps = 0, 0, None, 0
    expected = 0
    while at + 27 <= len(data) and data[at : at + 4] == b"OggS":
        granule = struct.unpack("<q", data[at + 6 : at + 14])[0]
        segments = data[at + 26]
        table = data[at + 27 : at + 27 + segments]
        body = data[at + 27 + segments : at + 27 + segments + sum(table)]
        if page >= 2:
            samples, offset, size = 0, 0, 0
            for lace in table:
                size += lace
                if lace < 255:
                    samples += packet_samples(body[offset : offset + size])
                    offset += size
                    size = 0
            expected += samples
            end_of_stream = bool(data[at + 5] & 0x04)
            # The last page may end early: its granule position trims the padding of the last packet.
            if granule != expected and not (end_of_stream and expected - samples < granule < expected):
                gaps += 1
            expected = granule
        last = granule
        at += 27 + segments + sum(table)
        page += 1
    if at != len(data):
        problems.append("has bytes that are not Ogg pages")
    if gaps:
        problems.append(f"has {gaps} gap(s) in its granule positions")
    ms = (last - pre_skip) * 1000 // OPUS_RATE if last is not None and last > pre_skip else -1
    if ms <= 0:
        problems.append("has no readable duration")
    elif ms > SOUND_MAX_MS:
        problems.append(f"lasts {ms} ms; at most {SOUND_MAX_MS} ms")
    return problems, {"bytes": len(data), "ms": ms, "channels": channels, "pages": page}


def packet_samples(packet):
    """Samples at 48 kHz in one Opus packet, from its table-of-contents byte (RFC 6716, section 3.1)."""
    if not packet:
        return 0
    toc = packet[0]
    config = toc >> 3
    if config < 12:
        frame = (480, 960, 1920, 2880)[config & 3]
    elif config < 16:
        frame = (480, 960)[config & 1]
    else:
        frame = (120, 240, 480, 960)[config & 3]
    code = toc & 3
    count = 1 if code == 0 else 2 if code < 3 else (packet[1] & 0x3F if len(packet) > 1 else 0)
    return frame * count


def main(paths):
    if not paths:
        print(__doc__)
        return 1
    failed = False
    for path in paths:
        with open(path, "rb") as file:
            data = file.read()
        if path.endswith(".webp"):
            problems, facts = check_webp(data)
        elif path.endswith(".opus"):
            problems, facts = check_opus(data)
        else:
            problems, facts = ["is neither a .webp sticker nor a .opus sound"], {}
        failed = failed or bool(problems)
        detail = ", ".join(f"{key} {value}" for key, value in facts.items())
        print(f"{'FAIL' if problems else 'ok  '}  {path}  ({detail})")
        for problem in problems:
            print(f"      {problem}")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
