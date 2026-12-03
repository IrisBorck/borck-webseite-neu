#!/usr/bin/env bash
# Run from the project root inside the private Codespace.
set +x
set -eu
if [[ -z ${CODESPACE_NAME:-} || ${GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN:-} != app.github.dev ]]; then
  echo 'Bitte im persönlichen GitHub-Codespace mit privatem Port 8788 starten.' >&2
  exit 1
fi
exec env -i PATH="$PATH" HOME="$HOME" CODESPACE_NAME="$CODESPACE_NAME" bash <<'SIMULATION'
set -eu
umask 077
export BOOKING_MODE=simulation BOOKING_PORT=8788
export BOOKING_ORIGIN="https://${CODESPACE_NAME}-8788.app.github.dev"
export BOOKING_SIMULATION_DIRECTORY="$HOME/aquamarin-testdaten-72"
export BOOKING_USER=pilot BOOKING_DIRECT_USER=gast BOOKING_ADMIN_USER=iris
BOOKING_PASSWORD=$(node -p "require('node:crypto').randomBytes(32).toString('hex')")
export BOOKING_PASSWORD
for role in DIRECT ADMIN; do
  user="BOOKING_${role}_USER"
  printf 'Testpasswort für %s (mindestens 24 Zeichen, verdeckt): ' "${!user}" >/dev/tty
  IFS= read -rs password </dev/tty
  printf '\n' >/dev/tty
  if (( ${#password} < 24 )); then echo 'Testpasswort zu kurz.' >&2; exit 1; fi
  export "BOOKING_${role}_PASSWORD=$password"
done
unset password
if [[ $BOOKING_DIRECT_PASSWORD == "$BOOKING_ADMIN_PASSWORD" ]]; then
  echo 'Bitte zwei unterschiedliche Testpasswörter verwenden.' >&2
  exit 1
fi
printf 'Gastansicht: %s/pilot/direct/\nHafenmeisterei: %s/pilot/manage/\n' "$BOOKING_ORIGIN" "$BOOKING_ORIGIN"
exec node server/booking/start.mjs
SIMULATION
