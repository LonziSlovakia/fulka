#!/usr/bin/env bash
# Stlačí animovaný WebP bez zmeny rozmeru: každá snímka (aj iba zmenený výrez, ako ju uložil pôvodný súbor) sa prekóduje stratovo
# s kvalitou Q a poskladá späť s rovnakými časmi, polohami a prekrytím – štruktúra animácie ostane, iba menšie dáta.
# Použitie: bash tools/webp-anim-q.sh <vstup.webp> <výstup.webp> <kvalita 0–100>
set -euo pipefail
cd "$(dirname "$0")/.."
W=tools/.cache/webproot/usr/bin
export LD_LIBRARY_PATH=tools/.cache/webproot/usr/lib/x86_64-linux-gnu
IN=$(realpath "$1"); OUT=$2; Q=$3
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
args=()
# riadok -info: č.: šírka výška alfa x y čas dispose blend veľkosť kompresia
while read -r n w h a x y d disp blend rest; do
  n=${n%:}
  $W/webpmux -get frame "$n" "$IN" -o "$TMP/$n.webp" >/dev/null 2>&1
  $W/dwebp -quiet "$TMP/$n.webp" -o "$TMP/$n.png"
  $W/cwebp -quiet -q "$Q" -alpha_q 100 -m 6 -sharp_yuv -exact "$TMP/$n.png" -o "$TMP/$n.q.webp"
  [ "$disp" = background ] && m=1 || m=0
  [ "$blend" = yes ] && b=+b || b=-b
  args+=(-frame "$TMP/$n.q.webp" "+$d+$x+$y+$m$b")
done < <($W/webpmux -info "$IN" | awk '/^ *[0-9]+:/')
$W/webpmux "${args[@]}" -loop 0 -bgcolor 255,255,255,255 -o "$OUT" >/dev/null 2>&1
echo "$OUT: $(stat -c %s "$OUT") B"
