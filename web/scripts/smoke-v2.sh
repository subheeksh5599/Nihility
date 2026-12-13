#!/usr/bin/env bash
# API smoke test of the v2 features against a running server. Usage: smoke-v2.sh [base]
set -u
B=${1:-http://localhost:3200}
j() { python3 -c "import json,sys;d=json.load(sys.stdin);$1"; }
K=$(curl -s -XPOST $B/api/me | j "print(d['key'])")
H="x-nihility-key: $K"
echo "key ok: ${#K} chars"
curl -s -XPOST $B/api/me/holdings/import -H "$H" -d '{"text":"NVDA BTC"}' | j "print('import', d['added'], d['unmatched'])"
curl -s $B/api/assets/822 | j "p=d['price'];print('price', p['current'], p['quote'], p['long']['positions'], round(p['long']['avgReturn'] or 0,1), 'pos', d['positioning']['openLongPositionsCount'])"
curl -s -XPUT $B/api/me/notes -H "$H" -d '{"assetId":822,"body":"Datacenter demand","reviewOn":"2027-01-15"}' | j "print('note', d['notes'])"
curl -s -XPUT $B/api/me/notes -H "$H" -d '{"assetId":999999,"body":"x"}' | j "print('note not held ->', d.get('code'))"
curl -s -XPUT $B/api/me/settings -H "$H" -d '{"digest":"weekly","earlyWarnings":false,"followMoves":true}' | j "print('settings', d['settings'])"
curl -s -XPUT $B/api/me/settings -H "$H" -d '{"digest":"hourly","earlyWarnings":false,"followMoves":true}' | j "print('bad digest ->', d.get('code'))"
T=$(curl -s $B/api/scoreboard | j "print(d['rows'][0]['traderId'])")
curl -s -XPOST $B/api/me/follows -H "$H" -d "{\"traderId\":$T}" | j "print('follow', d['follows'])"
curl -s -XDELETE "$B/api/me/follows?traderId=$T" -H "$H" | j "print('unfollow', d['follows'])"
curl -s "$B/api/explore?state=moving" | j "print('moving', len(d), [(r['symbol'],r['direction'],r['delta']) for r in d[:4]])"
curl -s $B/api/me/export -H "$H" | j "print('export keys', sorted(d.keys()))"
curl -s -XDELETE $B/api/me/export -H "$H" | j "print('delete', d)"
curl -s $B/api/me -H "$H" | j "print('after delete, same key reads empty:', d['holdings'], d['notes'], d['adoptions'])"
curl -s -XDELETE $B/api/me/export -H "$H" -o /dev/null -w "cleanup: %{http_code}\n"
