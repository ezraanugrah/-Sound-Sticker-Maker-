#!/bin/bash
# Builds the test stickers and sounds for the export-proof app.
# Everything is generated here: drawn frames (ffmpeg) and a synthetic voice (macOS `say`), so no third-party
# video or music is involved. Needs ffmpeg (libwebp_anim, libopus), webpmux and macOS.
#
#   ./make-assets.sh            writes app/src/main/assets/packs/{aman,batas}/
#
# Each sticker is made the way the real app will make one: a source VIDEO THAT HAS ITS OWN AUDIO
# ("Ini suara asli video"), from which the picture is taken without the audio, plus a separate custom sound.
set -euo pipefail
cd "$(dirname "$0")"
OUT="app/src/main/assets/packs"
TMP="$(mktemp -d)"
FONT="/System/Library/Fonts/Supplemental/Arial Bold.ttf"
VOICE="Damayanti"
LIMIT=495000   # bytes; WhatsApp's limit is 500 KB (512000 bytes)
rm -rf "$OUT"; mkdir -p "$OUT/aman" "$OUT/batas"

say -v "$VOICE" -o "$TMP/orig.aiff" "Ini suara asli video. Kalau terdengar di WhatsApp, berarti gagal."

# source_video <label> <seconds> <fps> <noise 0..30>  ->  $TMP/<label>.mp4 (picture + original audio)
source_video() {
  local L="$1" D="$2" R="$3" N="$4" grain=""
  [ "$N" != "0" ] && grain=",noise=alls=$N:allf=t"
  ffmpeg -hide_banner -loglevel error -y \
    -f lavfi -i "gradients=s=512x512:c0=0x8B5CF6:c1=0xEC4899:c2=0x0B0B0F:nb_colors=3:speed=0.03:d=$D:r=$R" \
    -stream_loop -1 -i "$TMP/orig.aiff" \
    -vf "format=yuv420p$grain,drawtext=fontfile='$FONT':text='$L':fontsize=190:fontcolor=white:borderw=8:bordercolor=black@0.6:x=(w-text_w)/2:y=96+18*sin(2*PI*t),drawtext=fontfile='$FONT':text='%{eif\:floor(t)+1\:d}':fontsize=130:fontcolor=0xFACC15:borderw=6:bordercolor=black@0.6:x=(w-text_w)/2:y=310,drawbox=x=0:y=484:w='iw*t/$D':h=28:color=white@0.9:t=fill" \
    -t "$D" -c:v libx264 -crf 12 -pix_fmt yuv420p -c:a aac -b:a 128k "$TMP/$L.mp4"
}

# sticker <pack> <label> <fps> <start quality>  ->  animated WebP, audio dropped, largest quality that fits
sticker() {
  local P="$1" L="$2" R="$3" Q="$4" f="$OUT/$1/$2.webp"
  while :; do
    ffmpeg -hide_banner -loglevel error -y -i "$TMP/$L.mp4" -an -vf "fps=$R" -pix_fmt yuv420p \
      -c:v libwebp_anim -lossless 0 -q:v "$Q" -compression_level 4 -loop 0 "$f"
    [ "$(stat -f%z "$f")" -le "$LIMIT" ] && break
    Q=$((Q - 5)); [ "$Q" -lt 5 ] && { echo "cannot fit $L" >&2; exit 1; }
  done
  echo "$P/$L.webp q=$Q $(stat -f%z "$f") bytes"
}

# sound <pack> <label> <seconds> <spoken text>  ->  mono 48 kHz Ogg Opus: a beep on every second + the voice
sound() {
  local P="$1" L="$2" D="$3" T="$4"
  say -v "$VOICE" -o "$TMP/$L.aiff" "$T"
  ffmpeg -hide_banner -loglevel error -y -i "$TMP/$L.aiff" \
    -f lavfi -i "aevalsrc='0.22*sin(2*PI*880*t)*lt(mod(t,1),0.08)':s=48000:d=$D" \
    -filter_complex "[0:a]aresample=48000,adelay=200:all=1[v];[v][1:a]amix=inputs=2:duration=longest:normalize=0,apad,atrim=0:$D,loudnorm,aresample=48000:async=1:first_pts=0[a]" \
    -map "[a]" -ac 1 -c:a libopus -b:a 32k -map_metadata -1 "$OUT/$P/$L.opus"
  echo "$P/$L.opus $(stat -f%z "$OUT/$P/$L.opus") bytes"
}

tray() { ffmpeg -hide_banner -loglevel error -y -i "$TMP/$2.mp4" -frames:v 1 -vf "scale=96:96:flags=lanczos" "$OUT/$1/tray.png"; }

# Pack "aman": comfortably inside every limit.
for n in 1 2 3; do source_video "A$n" 3 15 0; sticker aman "A$n" 15 80; done
sound aman A1 3 "Suara pilihan A satu."
sound aman A2 3 "Suara pilihan A dua."
sound aman A3 3 "Suara pilihan A tiga."
tray aman A1

# Pack "batas": close to the limits.
source_video B1 9.9 10 14; sticker batas B1 10 90      # 9.9 s and close to 500 KB
source_video B2 2 15 0;    sticker batas B2 15 80      # 2 s picture with a 9.9 s sound
source_video B3 6 12 0;    sticker batas B3 12 80      # no sound at all
sound batas B1 9.9 "Suara pilihan B satu. Ini suara sepuluh detik. Hitung bunyi bip sampai sepuluh."
sound batas B2 9.9 "Suara pilihan B dua. Gambarnya dua detik, suaranya sepuluh detik."
tray batas B1

rm -rf "$TMP"
