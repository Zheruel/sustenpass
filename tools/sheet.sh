#!/bin/sh
# sheet.sh out.jpg cols width files... : contact sheet without labels.
o=$1;c=$2;w=$3;shift 3
magick montage "$@" -tile ${c}x -geometry ${w}x+3+3 "$o" 2>/dev/null
