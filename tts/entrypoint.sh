#!/bin/sh
# First start downloads Golha and the Chatterbox base weights (~3.5 GB) into /models.
set -eu

mkdir -p "$GOLHA_DIR"

if [ ! -f "$GOLHA_DIR/adapter_model.safetensors" ]; then
    echo "[golha] downloading $GOLHA_REPO ..."
    hf download "$GOLHA_REPO" --local-dir "$GOLHA_DIR"
fi

if ! ls "$GOLHA_DIR"/pretrained_models/t3_mtl23ls_*.safetensors >/dev/null 2>&1; then
    echo "[golha] downloading Chatterbox base model ..."
    python "$GOLHA_DIR/fetch_base_model.py"
fi

cd "$GOLHA_DIR"
exec python tts_server.py --host 0.0.0.0 --port 8020 "$@"
