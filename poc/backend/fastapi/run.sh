#!/usr/bin/env bash
# Lance le PoC FastAPI sur le port ${PORT:-3000} (dépendances déjà installées dans .venv).
set -e
cd "$(dirname "$0")"
exec .venv/bin/uvicorn app.main:app --host 0.0.0.0 --port "${PORT:-3000}"
