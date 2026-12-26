#!/bin/bash
# triple.sh out views... : the same views in sun, shade and golden light.
o=$1;shift
node tools/carshots.mjs $o/sun s=9850 dir=1 "$@" | grep -iE "error|fail" &
node tools/carshots.mjs $o/shade s=5200 "$@" | grep -iE "error|fail" &
node tools/carshots.mjs $o/golden s=840 mood=golden "$@" | grep -iE "error|fail" &
wait
f=();for v in "$@";do case $v in *=*);;*) f+=(reports/$o/sun/$v-morning.jpg reports/$o/shade/$v-morning.jpg reports/$o/golden/$v-golden.jpg);;esac;done
tools/sheet.sh reports/$o/all.jpg 3 760 "${f[@]}";true
