#!/usr/bin/env bash
# Usage: bash android/sign-bundle.sh unsigned.aab upload.p12 alias output.aab
set -euo pipefail
umask 077
if [[ $# != 4 || ! -f "$1" || ! -f "$2" || -e "$4" || "$4" != *.aab ]]; then
  echo "Supply the unsigned AAB, private keystore, alias and a new output.aab path." >&2
  exit 1
fi
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
args=()
if [[ -n "${COGNEXA_STORE_PASSWORD:-}" ]]; then
  args+=(-storepass:env COGNEXA_STORE_PASSWORD)
fi
jarsigner -keystore "$2" "${args[@]}" -signedjar "$tmp/release.aab" "$1" "$3"
jarsigner -J-Duser.language=en -J-Duser.country=US -verify "$tmp/release.aab" > "$tmp/result"
grep -F 'jar verified.' "$tmp/result"
keytool -printcert -jarfile "$tmp/release.aab"
cp -n "$tmp/release.aab" "$4"
sha256sum "$4"
