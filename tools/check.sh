#!/bin/bash
# Before every commit: a freshly started server loads the world, its physics
# agrees with the picture. With --site also the built site in a
# sandboxed frame, on a sub-path and from a file, one at a time: it checks the
# resolution, which gives way when the machine is busy.
L=.tmp/check; mkdir -p $L; names=(); pids=(); P=5186
run(){ local n=$1; shift; "$@" > $L/$n.log 2>&1 & pids+=("$!"); names+=("$n"); }
# Only ever restart a server that was started from this folder.
old=$(lsof -tiTCP:$P -sTCP:LISTEN)
if [ -n "$old" ]; then
  [ "$(lsof -a -p $old -d cwd -Fn | sed -n 's/^n//p')" = "$PWD" ] || { echo "Port $P belongs to somebody else"; exit 1; }
  kill $old; while lsof -tiTCP:$P -sTCP:LISTEN >/dev/null; do sleep .1; done
fi
# The driver's dev server on 5185 can stay open while these checks run.
nohup ./node_modules/.bin/vite --host 127.0.0.1 --port $P --strictPort --bypass-lock > .tmp/vite.log 2>&1 &
server=$!
trap 'kill "$server" 2>/dev/null || true' EXIT
for i in $(seq 60); do curl -sf http://127.0.0.1:$P/ >/dev/null && break; sleep .25; done
kill -0 "$server" 2>/dev/null || { tail -20 .tmp/vite.log; exit 1; }
run ground node tools/ground.mjs
run yards node tools/yardcheck.mjs
run displays env CAR_URL=http://127.0.0.1:$P/ node tools/checks/displays.mjs
run build npm run build
bad=0; for i in "${!pids[@]}"; do wait "${pids[$i]}" || { echo "FAILED ${names[$i]}"; tail -15 $L/${names[$i]}.log; bad=1; }; done
[ $bad = 0 ] && [ "$1" = --site ] && { STATIC_PORT=5196 node tools/offline.mjs > $L/site.log 2>&1 || { echo "FAILED site"; tail -30 $L/site.log; bad=1; }; }
[ $bad = 0 ] && echo "ALL GOOD $1 $(tail -1 $L/build.log)"; exit $bad
