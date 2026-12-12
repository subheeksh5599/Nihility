#!/usr/bin/env bash
# Switch the Telegram bot on for the production deployment.
#   usage: scripts/connect-telegram.sh            (paste the BotFather token when asked; it is not echoed)
# Needs: vercel CLI logged in and linked at the repo root, CRON_SECRET in ~/.config/nihility/secrets.env.
set -euo pipefail
cd "$(dirname "$0")/../.."
SITE="${NIHILITY_SITE_URL:-https://nihility-app.vercel.app}"
. "$HOME/.config/nihility/secrets.env"

read -r -s -p "Telegram bot token: " TOKEN
echo
[[ "$TOKEN" =~ ^[0-9]+:[A-Za-z0-9_-]{30,}$ ]] || { echo "That does not look like a BotFather token" >&2; exit 1; }

# check it with Telegram before storing it anywhere
NAME=$(curl -fsS "https://api.telegram.org/bot${TOKEN}/getMe" | python3 -c 'import json,sys; print(json.load(sys.stdin)["result"]["username"])')
echo "token belongs to @${NAME}"

for env in production preview; do
  printf '%s' "$TOKEN" | vercel env add TELEGRAM_BOT_TOKEN "$env" --force >/dev/null
done
echo "stored on Vercel; deploying"
vercel deploy --prod --yes >/dev/null

curl -fsS -X POST "${SITE}/api/telegram/setup" -H "Authorization: Bearer ${CRON_SECRET}"
echo
curl -fsS "${SITE}/api/status"
echo
