#!/usr/bin/env bash
# install.sh — Run as root on the target Linux machine.
# Place this script alongside the published output files and run:
#   sudo bash install.sh
#
# Re-running is safe: it stops the service, updates files, then restarts.

set -euo pipefail

SERVICE_NAME=VracMonitoring
INSTALL_DIR=/opt/vrac-monitoring
SERVICE_USER=vrac
SERVICE_FILE=/etc/systemd/system/${SERVICE_NAME}.service
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# ── 1. Pre-flight ──────────────────────────────────────────────────────────────
if [[ $EUID -ne 0 ]]; then
  echo "ERROR: run this script as root (sudo bash install.sh)" >&2
  exit 1
fi

# ── 2. Create service user (no login shell, no home dir) ───────────────────────
if ! id -u "$SERVICE_USER" &>/dev/null; then
  echo "==> Creating system user '$SERVICE_USER'..."
  useradd -r -s /usr/sbin/nologin -d "$INSTALL_DIR" "$SERVICE_USER"
fi

# ── 3. Stop existing service if running ────────────────────────────────────────
if systemctl is-active --quiet "$SERVICE_NAME" 2>/dev/null; then
  echo "==> Stopping existing $SERVICE_NAME service..."
  systemctl stop "$SERVICE_NAME"
fi

# ── 4. Install files ───────────────────────────────────────────────────────────
echo "==> Installing files to $INSTALL_DIR..."
mkdir -p "$INSTALL_DIR"

# Copy everything except the install script and service file themselves
rsync -a --exclude="install.sh" --exclude="*.service" "$SCRIPT_DIR/" "$INSTALL_DIR/"

# Make the binary executable
chmod +x "$INSTALL_DIR/$SERVICE_NAME"

# Production config: don't overwrite if one already exists on this machine
if [[ ! -f "$INSTALL_DIR/appsettings.Production.json" ]]; then
  cp "$SCRIPT_DIR/appsettings.Production.json" "$INSTALL_DIR/appsettings.Production.json"
  echo "    appsettings.Production.json placed — edit Plc.Ip before starting if needed."
else
  echo "    appsettings.Production.json already exists — not overwritten."
fi

# ── 5. Install & enable systemd unit ──────────────────────────────────────────
echo "==> Installing systemd service..."
cp "$SCRIPT_DIR/$SERVICE_NAME.service" "$SERVICE_FILE"
chown root:root "$SERVICE_FILE"
chmod 644 "$SERVICE_FILE"

chown -R "$SERVICE_USER:$SERVICE_USER" "$INSTALL_DIR"

systemctl daemon-reload
systemctl enable "$SERVICE_NAME"

# ── 6. Start ───────────────────────────────────────────────────────────────────
echo "==> Starting $SERVICE_NAME..."
systemctl start "$SERVICE_NAME"

echo ""
echo "Installation complete."
echo ""
echo "Useful commands:"
echo "  Status  : systemctl status $SERVICE_NAME"
echo "  Logs    : journalctl -u $SERVICE_NAME -f"
echo "  Restart : systemctl restart $SERVICE_NAME"
echo "  Stop    : systemctl stop $SERVICE_NAME"
