# Golha Darija TTS (Chatterbox Multilingual + Darija LoRA) on :8020. Needs an NVIDIA GPU.
FROM python:3.12-slim

ENV PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    HF_HUB_ENABLE_HF_TRANSFER=1 \
    HF_HOME=/models/hf-cache \
    GOLHA_REPO=Oussamamaat/golha-darija-tts \
    GOLHA_DIR=/models/golha

RUN apt-get update \
    && apt-get install -y --no-install-recommends ffmpeg libsndfile1 \
    && rm -rf /var/lib/apt/lists/*

# CUDA torch first, then Golha's pinned stack (its fast decode path needs transformers==4.46.3).
RUN pip install torch==2.6.0 torchaudio==2.6.0 torchvision==0.21.0 \
        --index-url https://download.pytorch.org/whl/cu126 \
    && pip install huggingface_hub hf_transfer

RUN python -c "from huggingface_hub import hf_hub_download as d; \
d('Oussamamaat/golha-darija-tts', 'requirements.txt', local_dir='/tmp/golha')" \
    && pip install -r /tmp/golha/requirements.txt \
    && rm -rf /tmp/golha

COPY entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh

EXPOSE 8020
ENTRYPOINT ["/entrypoint.sh"]
