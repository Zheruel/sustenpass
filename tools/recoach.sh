#!/bin/bash
# Rebuild vehicle.bin after a change of the car's shape. Rays per point: $1.
set -eo pipefail
[ .tmp/visibility -nt tools/visibility.cpp ] || clang++ -O3 -std=c++20 tools/visibility.cpp -o .tmp/visibility
node tools/bodyshell.mjs --fast | tail -${LINES_OUT:-1}
.tmp/visibility .tmp/car.dat public/data/coach.bin ${1:-48} | tail -1
node tools/coach.mjs
