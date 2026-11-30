#!/usr/bin/env bash
# Lance le PoC Fastify sur le port ${PORT:-3000} (dépendances déjà installées).
set -e
cd "$(dirname "$0")"
npm run build
npm start
