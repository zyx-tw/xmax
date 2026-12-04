#!/usr/bin/env bash
# The image as deployed: compose.yaml with a throwaway token, then the health
# check, the page, one note posted, read back and deleted. ci runs it with the
# image loaded as ghcr.io/zyx1121/xmax:ci.
set -euo pipefail
trap 'docker compose logs; docker compose down -v' EXIT
token=$(openssl rand -hex 32)
sed -e 's/^XMAX_VERSION=.*/XMAX_VERSION=ci/' -e "s/^XMAX_TOKEN=.*/XMAX_TOKEN=$token/" -e 's/^XMAX_PORT=.*/XMAX_PORT=3999/' .env.example > .env
docker compose up -d --wait web
base=http://127.0.0.1:3999
curl -fsS "$base/api/health" >/dev/null
page=$(curl -fsS "$base/")
grep -q 'aria-label="Christmas tree"' <<<"$page"
curl -fsS -o /dev/null "$base/3d/atlas.webp"
curl -fsS -o /dev/null "$base/3d/scene.glb"
out=$(curl -fsS -X POST "$base/api/notes" -H 'content-type: application/json' -d '{"name":"CI","text":"smoke","theta":10,"h":0.4}')
id=$(grep -o '"id":[0-9]*' <<<"$out" | cut -d: -f2)
curl -fsS "$base/api/notes" | grep -q '"smoke"'
# The note's own page and its link preview, which reads fonts from disk.
curl -fsS "$base/n/$id" | grep -q 'og:title" content="A note from CI"'
test "$(curl -fsS -o /dev/null -w '%{content_type}' "$base/n/$id/opengraph-image")" = image/png
test "$(curl -fsS -o /dev/null -w '%{content_type}' "$base/icon")" = image/png
test "$(curl -s -o /dev/null -w '%{http_code}' -X DELETE "$base/api/notes?id=$id")" = 401
curl -fsS -X DELETE "$base/api/notes?id=$id" -H "authorization: Bearer $token" >/dev/null
! curl -fsS "$base/api/notes" | grep -q '"smoke"'
echo smoke ok
