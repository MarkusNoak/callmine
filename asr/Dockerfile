# Callmine ASR
#
# GPU (standard):  docker build -t callmine-asr asr/
# CPU:             docker build -t callmine-asr:cpu \
#                    --build-arg BASE_IMAGE=python:3.11-slim-bookworm \
#                    --build-arg TORCH_INDEX=https://download.pytorch.org/whl/cpu asr/
#
# CTranslate2 4.6 needs CUDA 12 and cuDNN 9, which this base image has.
ARG BASE_IMAGE=nvidia/cuda:12.4.1-cudnn-runtime-ubuntu22.04
FROM ${BASE_IMAGE}

# PyPI's torch wheels for Linux are CUDA builds. The CPU index gives much smaller wheels.
ARG TORCH_INDEX=https://pypi.org/simple

ENV DEBIAN_FRONTEND=noninteractive \
    PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    HF_HOME=/models

# The CUDA image has no Python; the python:* image already does.
RUN if ! python3 -m venv --help >/dev/null 2>&1; then \
      apt-get update && apt-get install -y --no-install-recommends python3 python3-venv python3-pip ca-certificates \
      && rm -rf /var/lib/apt/lists/*; \
    fi \
    && python3 -m venv /opt/venv
ENV PATH=/opt/venv/bin:$PATH

WORKDIR /srv
COPY requirements.txt .
# torch first, from the chosen index, at the versions pinned in requirements.txt.
RUN pip install --index-url "${TORCH_INDEX}" $(grep -E '^(torch|torchaudio)==' requirements.txt) \
    && pip install -r requirements.txt

COPY app ./app

# Model weights are downloaded to /models on first start. Mount a volume there so they survive restarts.
RUN useradd --create-home --uid 10001 asr && mkdir -p /models && chown asr /models
USER asr
VOLUME ["/models"]

EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=600s --retries=3 \
  CMD python3 -c "import urllib.request,sys; sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:8000/health', timeout=4).status == 200 else 1)"

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--timeout-keep-alive", "75"]
