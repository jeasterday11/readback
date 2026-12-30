#!/bin/bash
# Build an ad hoc signed Apple Silicon application in a fresh destination.
set -euo pipefail
cd "$(dirname "$0")/.."
source_root="$PWD"
output="$source_root/dist/Readback.app"
if [[ "$#" -gt 0 ]]; then output="$1"; fi
if [[ -e "$output" ]]; then
  echo "Choose a new destination for the application." >&2
  exit 1
fi
stage="$(mktemp -d -t readback-build)"
echo "Staging in $stage"
mkdir -p "$stage/Readback.iconset" "$stage/Modules"
swiftc -O -target arm64-apple-macosx14.0 -module-cache-path "$stage/Modules" -framework Cocoa mac/Readback.swift -o "$stage/ReadbackMac"
swift -module-cache-path "$stage/Modules" mac/Icon.swift "$stage/Readback.iconset"
python -m PyInstaller --onedir --console --name ReadbackEngine --distpath "$stage/dist" --workpath "$stage/build" --specpath "$stage" \
  --add-data "$source_root/web:web" --add-data "$source_root/models:models" \
  --collect-data imageio_ffmpeg --collect-binaries imageio_ffmpeg \
  --exclude-module tkinter --exclude-module PIL --exclude-module matplotlib server.py
python mac/assemble.py "$stage" "$stage/dist/ReadbackEngine" "$output"
codesign --force --sign - --timestamp=none "$output"
codesign --verify --deep --strict "$output"
printf 'Built %s\n' "$output"
