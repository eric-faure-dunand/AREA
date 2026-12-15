#!/usr/bin/env sh
# Envoie un email fictif et vérifie sa réception dans Mailpit.
set -eu

SMTP_URL="smtp://127.0.0.1:1025"
INBOX_URL="http://127.0.0.1:8025/api/v1/messages"
SENDER="sender@example.test"
RECIPIENT="recipient@example.test"
SUBJECT="AREA Mailpit test $(date +%s)-$$"

printf 'From: %s\r\nTo: %s\r\nSubject: %s\r\n\r\nMessage fictif AREA.\r\n' \
  "$SENDER" "$RECIPIENT" "$SUBJECT" |
  curl --noproxy '*' --silent --show-error --max-time 10 \
    --retry 5 --retry-connrefused --retry-delay 1 \
    --url "$SMTP_URL" --mail-from "$SENDER" --mail-rcpt "$RECIPIENT" \
    --upload-file -

inbox=$(curl --noproxy '*' --fail --silent --show-error --max-time 10 "$INBOX_URL")
if ! printf '%s\n' "$inbox" | grep -Fq "\"$SUBJECT\""; then
  echo "ÉCHEC : le message $SUBJECT est absent de la boîte Mailpit." >&2
  exit 1
fi

echo "OK : message reçu dans Mailpit ($SUBJECT)."
