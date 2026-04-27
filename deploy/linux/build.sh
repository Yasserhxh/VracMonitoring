#!/usr/bin/env bash
# build.sh — Run on Windows (Git Bash / WSL) or Linux dev machine.
# Builds the React frontend, copies it into wwwroot, then publishes the
# .NET backend as a self-contained linux-x64 binary.
# Output lands in deploy/linux/output/ — copy that folder to the target machine.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"

FRONTEND_DIR="$REPO_ROOT/you-are-a-senior-full-stack"
BACKEND_DIR="$FRONTEND_DIR/backend-template/VracLoadingExe"
WWWROOT_DIR="$BACKEND_DIR/wwwroot"
OUTPUT_DIR="$SCRIPT_DIR/output"

echo "==> Building React frontend..."
cd "$FRONTEND_DIR"
npm ci
npm run build          # outputs to you-are-a-senior-full-stack/dist/

echo "==> Copying frontend dist → wwwroot..."
rm -rf "$WWWROOT_DIR"
mkdir -p "$WWWROOT_DIR"
cp -r "$FRONTEND_DIR/dist/." "$WWWROOT_DIR/"

echo "==> Publishing .NET backend (linux-x64, self-contained)..."
rm -rf "$OUTPUT_DIR"
cd "$BACKEND_DIR"
dotnet publish \
  -c Release \
  -r linux-x64 \
  --self-contained true \
  -p:PublishSingleFile=true \
  -p:IncludeNativeLibrariesForSelfExtract=true \
  -o "$OUTPUT_DIR"

echo "==> Copying service & install scripts..."
cp "$SCRIPT_DIR/VracMonitoring.service" "$OUTPUT_DIR/"
cp "$SCRIPT_DIR/install.sh"             "$OUTPUT_DIR/"
cp "$SCRIPT_DIR/appsettings.Production.json" "$OUTPUT_DIR/"

echo ""
echo "Build complete."
echo "Deploy package is ready at: $OUTPUT_DIR"
echo "Transfer the output/ folder to the Linux machine, then run: sudo bash install.sh"
