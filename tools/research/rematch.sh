#!/bin/bash
# Lanza a la vez varios casos: rematch.sh <carpeta> juego:caso[:opciones]… Las ROMs, en ROMS; las copias de las partidas, en <carpeta>/sav. Se lanza desde tools/.
W=$1; shift; mkdir -p "$W/out/shots"; R=${ROMS:?carpeta de las ROMs}; i=0
for c in "$@"; do i=$((i+1)); IFS=: read -r n m o <<< "$c"; case $n in hg) r=4839;; ss) r=4833;; pt) r=3787;; d) r=1248;; w) r=5596;; b) r=5597;; p) r=1247;; esac
s=$n; [ $n = ss ] && s=hg; [ $n = b ] && s=w; [ $n = p ] && s=d
rm -f "$W/out/r-$n-$m-$i.txt"
( TAG=-$i timeout 60 npx tsx research/rematch.ts "$(ls "$R"/$r*.nds)" $W/sav/$s.sav $W/out/shots $n $m $o >"$W/out/log-$n-$m-$i.txt" 2>&1; [ $? = 124 ] && echo "# $n $m TIEMPO AGOTADO" >> $W/out/r-$n-$m-$i.txt ) & done; wait
i=0; for c in "$@"; do i=$((i+1)); IFS=: read -r n m o <<< "$c"; echo "## $c"; cat $W/out/r-$n-$m-$i.txt || tail -5 $W/out/log-$n-$m-$i.txt; done
