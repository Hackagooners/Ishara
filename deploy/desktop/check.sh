#!/bin/sh
# Preflight for the demo: exercises every part of the server and prints OK / FAIL.
#   deploy/desktop/check.sh [server-url]      (default: the demo desktop over Tailscale)
set -u
URL="${1:-http://100.78.82.98:8787}"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
fail=0
ok() { printf '  OK    %-28s %s\n' "$1" "$2"; }
ko() { printf '  FAIL  %-28s %s\n' "$1" "$2"; fail=1; }
ms() { python3 -c "print(round(float('$1') * 1000))"; }

echo "Ishara preflight against $URL"

h=$(curl -s -m 10 "$URL/api/health") || h=""
case "$h" in
  *'"llm":true'*'"tts":true'*'"stt":true'*) ok "health" "$h" ;;
  "") ko "health" "server unreachable (is Tailscale on?)" ;;
  *) ko "health" "$h (a part is not ready; voice needs ~2 min after a restart)" ;;
esac

t=$(curl -s -m 30 -o "$TMP/tr.json" -w '%{time_total}' -XPOST "$URL/api/translate" -H 'content-type: application/json' \
  -d '{"signs":[{"gloss":"ANA","ar":"أنا","fr":"moi"},{"gloss":"MRID","ar":"مريض","fr":"malade"},{"gloss":"TBIB","ar":"الطبيب","fr":"médecin"}]}')
if grep -q '"source":"llm"' "$TMP/tr.json" 2>/dev/null; then ok "signs -> sentence" "$(ms "$t") ms  $(cat "$TMP/tr.json")"
else ko "signs -> sentence" "$(cat "$TMP/tr.json" 2>/dev/null)"; fi

t=$(curl -s -m 60 -o "$TMP/s.wav" -w '%{time_total}' -XPOST "$URL/api/speak" -H 'content-type: application/json' -H 'Accept: audio/webm' \
  -d '{"text":"واخا، غادي نعطيك الدوا دابا."}')
size=$(wc -c < "$TMP/s.wav" 2>/dev/null || echo 0)
if [ "$size" -gt 2000 ]; then ok "sentence -> voice" "$(ms "$t") ms  ${size} bytes ($(head -c 4 "$TMP/s.wav" | od -An -tx1 | tr -d ' ' | sed 's/1a45dfa3/opus/; s/52494646/wav/'))"
else ko "sentence -> voice" "$(head -c 200 "$TMP/s.wav" 2>/dev/null)"; fi

if [ "$size" -gt 2000 ]; then
  t=$(curl -s -m 60 -o "$TMP/st.json" -w '%{time_total}' -XPOST "$URL/api/transcribe" -F audio=@"$TMP/s.wav" -F language=ar)
  if grep -q '"text":"[^"]' "$TMP/st.json" 2>/dev/null; then ok "voice -> text" "$(ms "$t") ms  $(cat "$TMP/st.json")"
  else ko "voice -> text" "$(cat "$TMP/st.json" 2>/dev/null)"; fi
fi

t=$(curl -s -m 30 -o "$TMP/fr.json" -w '%{time_total}' -XPOST "$URL/api/french" -H 'content-type: application/json' \
  -d '{"text":"واخا، غادي نعطيك الدوا دابا"}')
if grep -q '"french":"' "$TMP/fr.json" 2>/dev/null; then ok "Darija -> French" "$(ms "$t") ms  $(cat "$TMP/fr.json")"
else ko "Darija -> French" "$(cat "$TMP/fr.json" 2>/dev/null)"; fi

[ $fail -eq 0 ] && echo "All good." || echo "Something is off: see FAIL lines (fix: cd ~/Hackaton/Ishara && docker compose up -d on the desktop)."
exit $fail
