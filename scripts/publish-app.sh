#!/bin/sh
#
# build the web client, pack it and install it
#
# usage: scripts/publish-docs.sh [target-directory]
#
# the target directory defaults to /Users/mark/public_hml/workflow and must end in
# "workflow" because its contents are replaced by the installation

set -eu

TARGET="${1:-/Users/mark/public_hml/workflow}"

case "$TARGET" in
    */workflow) ;;
    *) echo "target directory must end in 'workflow': $TARGET" >&2; exit 1 ;;
esac

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

SITE=dist
ARCHIVE=dist/workflow-web.tar.gz

echo "==> generating IDL sources"
npm run build:idl

echo "==> building"
rm -rf "$SITE"
npm run build:client

echo "==> packing"
rm -f "$ARCHIVE"
tar -czf "$ARCHIVE" -C "$SITE" --exclude './server.js' --exclude './server.js.map' --exclude './workflow-web.tar.gz' .

echo "==> installing into $TARGET"
mkdir -p "$TARGET"
find "$TARGET" ! -name '.git*' -mindepth 1 -maxdepth 1 -exec rm -rf {} +
tar -xzf "$ARCHIVE" -C "$TARGET"

echo "==> done: $(find "$TARGET" -type f | wc -l | tr -d ' ') files in $TARGET"
