#!/usr/bin/env bash
#
# Installed on the server as /usr/local/bin/deploy-prompts and pinned as the forced command for
# the prompt-deploy SSH key:
#
#   command="/usr/local/bin/deploy-prompts",no-port-forwarding,no-agent-forwarding,no-pty,no-X11-forwarding ssh-ed25519 AAAA... prompts-deploy
#
# That pinning is the whole security model: the prompts repo can replace prompt text and nothing
# else. It cannot get a shell, cannot read ~/.pg-prod.env, cannot touch the app checkout.
#
# Protocol on stdin:  line 1 = tag, line 2 = env (staging|prod), remainder = prompts.json
#
# On any failure after the swap, the previous release is restored and the gateway reloaded, so a
# bad deploy self-heals instead of leaving prod on an artifact the gateway refused.
set -euo pipefail

read -r TAG
read -r ENVIRONMENT

[[ "$TAG" =~ ^v[0-9]{4}\.[0-9]{2}\.[0-9]{2}-[0-9]+$ ]] || { echo "bad tag: $TAG" >&2; exit 1; }

case "$ENVIRONMENT" in
  prod)    ROOT=/srv/prompts;         PM2_APP=gateway;         PORT=3001 ;;
  staging) ROOT=/srv/prompts-staging; PM2_APP=gateway-staging; PORT=3002 ;;
  *) echo "bad env: $ENVIRONMENT" >&2; exit 1 ;;
esac

RELEASE="$ROOT/releases/$TAG"
mkdir -p "$RELEASE"

# Read the artifact from the rest of stdin.
cat > "$RELEASE/prompts.json"

python3 -c 'import json,sys; json.load(open(sys.argv[1]))' "$RELEASE/prompts.json" \
  || { echo "artifact is not valid JSON" >&2; rm -rf "$RELEASE"; exit 1; }

PREVIOUS=""
if [ -L "$ROOT/current" ]; then PREVIOUS=$(readlink "$ROOT/current"); fi

reload() { pm2 sendSignal SIGHUP "$PM2_APP" >/dev/null; }

# ── PRE-FLIGHT: compatibility with the gateway actually running here ──────────
# Prompts and code deploy on separate cadences, so an artifact can be validated in CI against a
# newer contract than this environment runs. Without this check the swap happens, the gateway
# rejects the artifact on load, and the deploy auto-reverts — safe, but it fails after the fact
# and looks like the deploy did nothing. Compare fingerprints first and refuse to touch anything.
LIVE_CONTRACT=$(curl -fsS "http://localhost:$PORT/health" \
  | python3 -c 'import json,sys; print(json.load(sys.stdin).get("promptContractHash",""))' 2>/dev/null || echo "")
ARTIFACT_CONTRACT=$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1])).get("contractHash",""))' "$RELEASE/prompts.json" 2>/dev/null || echo "")

if [ -z "$LIVE_CONTRACT" ] || [ -z "$ARTIFACT_CONTRACT" ]; then
  # One side predates the fingerprint — an older gateway, or a tag built before build.ts carried
  # the hash. Warn rather than block, otherwise whichever repo ships this change second would be
  # unable to deploy at all. The loader still validates on swap and reverts on failure, so this
  # degrades exactly to the previous behaviour.
  echo "warning: no contract fingerprint (gateway='${LIVE_CONTRACT:-none}' artifact='${ARTIFACT_CONTRACT:-none}'); skipping pre-flight" >&2
elif [ "$LIVE_CONTRACT" != "$ARTIFACT_CONTRACT" ]; then
  echo "REFUSED: contract mismatch — nothing was changed." >&2
  echo "  gateway  ($ENVIRONMENT): $LIVE_CONTRACT" >&2
  echo "  artifact ($TAG):         ${ARTIFACT_CONTRACT:-<none>}" >&2
  echo "  The app release running here was built from a different prompt contract." >&2
  echo "  Deploy the app first, or deploy a prompt tag built against the running contract." >&2
  rm -rf "$RELEASE"
  echo "$(date -uIseconds) REFUSED $ENVIRONMENT $TAG (contract $ARTIFACT_CONTRACT != $LIVE_CONTRACT)" >> "$ROOT/deploy.log"
  exit 1
else
  echo "pre-flight ok: contract $LIVE_CONTRACT matches"
fi

# ln -sfn + mv -T is the atomic pair: a reader either sees the old target or the new one, never
# a missing symlink.
ln -sfn "releases/$TAG" "$ROOT/current.tmp"
mv -T "$ROOT/current.tmp" "$ROOT/current"
reload
sleep 2

LIVE=$(curl -fsS "http://localhost:$PORT/health" | python3 -c 'import json,sys; print(json.load(sys.stdin).get("promptsVersion",""))' || echo "")

if [ "$LIVE" != "$TAG" ]; then
  echo "gateway reports '$LIVE', expected '$TAG' — the artifact was rejected; reverting" >&2
  if [ -n "$PREVIOUS" ]; then
    ln -sfn "$PREVIOUS" "$ROOT/current.tmp"
    mv -T "$ROOT/current.tmp" "$ROOT/current"
    reload
  fi
  echo "$(date -uIseconds) FAILED $ENVIRONMENT $TAG (kept ${PREVIOUS:-none})" >> "$ROOT/deploy.log"
  exit 1
fi

echo "$(date -uIseconds) OK $ENVIRONMENT $TAG (was ${PREVIOUS:-none})" >> "$ROOT/deploy.log"

# Keep the last 10 releases so a rollback never needs a rebuild.
ls -1dt "$ROOT/releases"/*/ 2>/dev/null | tail -n +11 | xargs -r rm -rf

echo "deployed $TAG to $ENVIRONMENT"
