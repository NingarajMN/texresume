# Slim Hardened TeX Live + FastAPI Compiler (~480MB instead of 5GB full TeX Live)
# Optimized for Google Cloud Run (built-in gVisor kernel sandbox) and Docker/VPS + bubblewrap

FROM debian:bookworm-slim AS base

ENV DEBIAN_FRONTEND=noninteractive \
    PYTHONUNBUFFERED=1 \
    TEXMFCNF="/etc/texmf/web2c:" \
    HOME="/tmp"

# Install slim TeX Live core + resume packages + poppler (pdftotext/pdfinfo) + bubblewrap
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 \
    python3-pip \
    ca-certificates \
    bubblewrap \
    poppler-utils \
    texlive-latex-base \
    texlive-latex-recommended \
    texlive-fonts-recommended \
    texlive-latex-extra \
    texlive-xetex \
    lmodern \
    fonts-lato \
    fonts-roboto \
    fonts-ebgaramond \
    && rm -rf /var/lib/apt/lists/* \
    && rm -rf /usr/share/doc/texlive* /usr/share/texlive/texmf-dist/doc

WORKDIR /app

COPY requirements.txt .
RUN pip3 install --no-cache-dir --break-system-packages -r requirements.txt

# Install hardened texmf.cnf (shell_escape=f, openin_any=p, openout_any=p)
RUN mkdir -p /etc/texmf/web2c
COPY texmf.cnf /etc/texmf/web2c/texmf.cnf

COPY security.py parsers.py main.py ./

# Run as unprivileged user
RUN useradd --uid 1001 --create-home --shell /usr/sbin/nologin texrunner \
    && chown -R texrunner:texrunner /app

USER texrunner

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD python3 -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8080/health')"

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8080", "--workers", "2"]
