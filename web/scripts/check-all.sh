#!/usr/bin/env bash
# Every check against production, then confirm the database holds only the owner's profile again.
cd ~/Nihility/web
P=https://nihility-app.vercel.app
set -a; . ~/.config/centaur/.env; . ~/.config/nihility/secrets.env; set +a
echo "== deploy";   vercel ls nihility 2>&1 | sed -n 4p | awk '{print $1, $4, $5, $6}'
echo "== main sha"; git rev-parse --short HEAD; git status --short | wc -l | xargs echo "uncommitted:"; git log origin/main..main --oneline | wc -l | xargs echo "unpushed:"
echo "== repo";     gh repo view subheeksh5599/Nihility --json visibility -q .visibility
echo "== typecheck"; npx tsc --noEmit -p tsconfig.json && echo clean
echo "== unit";     npx vitest run 2>&1 | grep -E "Tests |×"
echo "== contract"; npm run -s test:contract 2>&1 | grep -E "Tests |×"
echo "== pages";    for p in / /dashboard /dashboard/explore /dashboard/ended /dashboard/scoreboard /dashboard/alerts /dashboard/record /dashboard/check "/dashboard/check?q=TheLongInvest" /dashboard/trader/2281 /dashboard/trader/2281/opengraph-image /dashboard/asset/822 /dashboard/reason/1344 /docs/pitch /docs/build /docs/backtest /email/unsubscribe /manifest.webmanifest /dashboard/reason/1344/opengraph-image; do curl -s -o /dev/null -w "%{http_code} $p\n" "$P$p"; done | sort | uniq -c | awk '{print $2, $3}' | grep -v "^200" || echo "all 200"
echo "== api";      for p in /api/status /api/explore "/api/explore?state=moving" /api/scoreboard /api/traders/2281 /api/traders/2281/reasons "/api/traders/search?q=@TheLongInvest" /api/assets/822 "/api/assets/search?q=voo" /api/record /api/alert-preview; do curl -s -o /dev/null -w "%{http_code} $p\n" "$P$p"; done | grep -v "^200" || echo "all 200"
echo "== check an account"; curl -s -o /dev/null -w "search junk %{http_code}\n" "$P/api/traders/search?q=%3Cscript%3E"; curl -s -o /dev/null -w "reasons bad id %{http_code}\n" $P/api/traders/abc/reasons; curl -s "$P/api/traders/search?q=@TheLongInvest" | python3 -c "import json,sys;d=json.load(sys.stdin);print('search @TheLongInvest ->', [(r['id'],r['handle']) for r in d['results'][:2]])"; for i in 1 2 3; do curl -s "$P/api/traders/2281/reasons?n=$i" | python3 -c "import json,sys;d=json.load(sys.stdin);print('read', $i, 'live', len(d['live']), 'proven wrong', d['provenWrong'], 'still holding', d['stillHolding'], 'unread', d['unread'])"; done
echo "== guards";   curl -s -o /dev/null -w "cron no auth %{http_code}\n" $P/api/cron/daily; curl -s -o /dev/null -w "webhook unsigned %{http_code}\n" -XPOST $P/api/centaur/webhook -d '{}'; curl -s -o /dev/null -w "telegram no secret %{http_code}\n" -XPOST $P/api/telegram/webhook -d '{}'; curl -s -o /dev/null -w "me no key %{http_code}\n" $P/api/me
# secret values (never names, which the copy may mention): key prefixes, the bot token, the database host
TG_PREFIX=$(grep '^TELEGRAM_BOT_TOKEN=' .env.local | cut -d= -f2- | cut -c1-12)
DB_HOST=$(grep '^DATABASE_URL=' .env.local | cut -d= -f2- | python3 -c "import sys,urllib.parse;print(urllib.parse.urlparse(sys.stdin.read().strip().strip(chr(34)+chr(39))).hostname or 'no-database-host')")
[ "$DB_HOST" = no-database-host ] && echo "WARNING: database host not found in .env.local, the bundle search cannot check it"
echo "== secrets in client bundle"; curl -s $P/dashboard | grep -oE '/_next/static/[^"]+\.js' | sort -u | head -40 | while read j; do curl -s "$P$j"; done | grep -cF -e "${CENTAUR_API_KEY:0:12}" -e "${CRON_SECRET:0:12}" -e "${CENTAUR_WEBHOOK_SECRET:0:12}" -e "$TG_PREFIX" -e "xkeysib-" -e "$DB_HOST" -e "postgres://" -e "postgresql://" | xargs echo "matches:"
echo "== smoke";    bash scripts/smoke-v2.sh $P 2>&1 | grep -E "import|bad digest|after delete|cleanup"
echo "== e2e v1";   python3 scripts/e2e_firefox.py $P > /tmp/e1.log 2>&1; echo "exit $? ($(grep -c '^ok:' /tmp/e1.log) steps) $(tail -1 /tmp/e1.log)"
echo "== e2e v2";   python3 scripts/e2e_v2.py $P > /tmp/e2.log 2>&1; echo "exit $? ($(grep -c '^ok:' /tmp/e2.log) steps) $(tail -1 /tmp/e2.log)"
echo "== cron";     curl -s $P/api/cron/daily -H "Authorization: Bearer $CRON_SECRET"; echo; curl -s $P/api/cron/hourly -H "Authorization: Bearer $CRON_SECRET"; echo
echo "== telegram"; T=$(grep '^TELEGRAM_BOT_TOKEN=' .env.local | cut -d= -f2-); curl -s "https://api.telegram.org/bot$T/getWebhookInfo" | python3 -c "import json,sys;r=json.load(sys.stdin)['result'];print(r['url'], 'pending', r['pending_update_count'], 'error', r.get('last_error_message'))"
echo "== database"; node --env-file=.env.local scripts/profiles-audit.mjs
