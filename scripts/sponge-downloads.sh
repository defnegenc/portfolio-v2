#!/bin/sh
# Prints how many times the Sponge OS kit has been downloaded.
# GitHub counts each download of the release zip. When the zip is replaced, its count
# starts again at 0, so add the old count to previousDownloads and set the new assetId
# in public/sponge/download-stats.json.
set -e
stats="$(dirname "$0")/../public/sponge/download-stats.json"
previous=$(sed -n 's/.*"previousDownloads": *\([0-9]*\).*/\1/p' "$stats")
asset=$(sed -n 's/.*"assetId": *\([0-9]*\).*/\1/p' "$stats")
live=$(gh api repos/defnegenc/portfolio-v2/releases/tags/sponge-os-v1 \
  --jq ".assets[] | select(.id == $asset) | .download_count")
if [ -z "$live" ]; then
  echo "The kit zip was replaced. Update assetId and previousDownloads in $stats." >&2
  exit 1
fi
echo "$((previous + live)) kit downloads (since $(sed -n 's/.*"trackingSince": *"\([^"]*\)".*/\1/p' "$stats"))"
