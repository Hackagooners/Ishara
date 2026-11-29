#!/bin/sh
# Builds fake camera / microphone inputs for Chrome from MediaPipe's sample hand photos.
#   e2e/make-inputs.sh [out-dir]        (needs curl and ffmpeg)
set -eu
OUT="${1:-$(dirname "$0")/inputs}"
mkdir -p "$OUT"
cd "$OUT"
VF="scale=320:240:force_original_aspect_ratio=decrease,pad=320:240:(ow-iw)/2:(oh-ih)/2:color=gray,rotate=0.04*sin(2*PI*t/2):fillcolor=gray,setsar=1,format=yuv420p"
for n in thumb_up victory pointing_up; do
  [ -f "$n.jpg" ] || curl -sSfL -o "$n.jpg" "https://storage.googleapis.com/mediapipe-assets/$n.jpg"
  # 4 s loop of the photo with a slight wobble, so the "hand" is not frozen.
  ffmpeg -loglevel error -y -loop 1 -t 4 -i "$n.jpg" -r 10 -vf "$VF" "$n.y4m"
done
echo "inputs in $OUT: thumb_up.y4m victory.y4m pointing_up.y4m"
