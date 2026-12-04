#!/usr/bin/env bash
# Zmenší logo (PNG/WebP, aj animovaný WebP) na menší stratový WebP – na nahratie do admina (logá tímov v buckete).
# Použitie: bash tools/webp-shrink.sh <vstup> <výstup.webp> <veľkosť px> <kvalita 0–100>
#   napr. bash tools/webp-shrink.sh logo.png logo-384.webp 384 85
# Animovaný WebP: snímky sa rozbalia (anim_dump), zmenšia a znova poskladajú (img2webp) s pôvodnými časmi snímok.
# Nástroje sú v tools/.cache/webproot (pozri CLAUDE.md → Nástroje WebP).
set -euo pipefail
cd "$(dirname "$0")/.."
W=tools/.cache/webproot/usr/bin
export LD_LIBRARY_PATH=tools/.cache/webproot/usr/lib/x86_64-linux-gnu
IN=$(realpath "$1"); OUT=$2; SIZE=$3; Q=$4
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT

if $W/webpmux -info "$IN" 2>/dev/null | grep -q "Number of frames"; then
  # časy snímok (ms) v poradí
  mapfile -t D < <($W/webpmux -info "$IN" | awk '/^ *[0-9]+:/ {print $7}')
  $W/anim_dump -folder "$TMP" -prefix f "$IN" >/dev/null
  args=(-loop 0 -sharp_yuv ${EXTRA:-})
  i=0
  for f in $(ls "$TMP"/f*.png | sort -V); do
    $W/cwebp -quiet -resize "$SIZE" "$SIZE" -lossless -exact "$f" -o "$f.webp"
    args+=(-d "${D[$i]}" -lossy -q "$Q" -m 6 "$f.webp"); i=$((i + 1))
  done
  $W/img2webp "${args[@]}" -o "$OUT" >/dev/null
else
  $W/cwebp -quiet -resize "$SIZE" "$SIZE" -q "$Q" -alpha_q 100 -m 6 -sharp_yuv "$IN" -o "$OUT"
fi
echo "$OUT: $(stat -c %s "$OUT") B"
