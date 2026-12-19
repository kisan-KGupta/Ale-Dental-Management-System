#!/usr/bin/env bash
set -euo pipefail
cd /var/www/ale-dental
[[ $EUID == 0 ]] || { echo "Run the installer with sudo." >&2; exit 1; }
for tool in git docker python3 systemctl runuser; do command -v "$tool" >/dev/null; done
[[ -f .env && -d .git && -f compose.prod.yaml && -f deploy/auto_deploy.py ]]
account=$(stat -c %U .git)
[[ $account =~ ^[a-zA-Z_][a-zA-Z0-9_-]*$ ]]
as_owner() { runuser -u "$account" -- env GIT_TERMINAL_PROMPT=0 "$@"; }
as_owner git ls-remote --exit-code origin refs/heads/feat/antigravity-erp-ui-completion >/dev/null
for service in postgres app; do
  [[ -n $(as_owner docker compose -f compose.prod.yaml ps -q "$service") ]] || {
    echo "Expected a running $service container accessible to $account." >&2
    exit 1
  }
done
as_owner python3 -B deploy/auto_deploy.py --check
# Replace the installed worker only after any current release has stopped.
systemctl stop ale-dental-deploy.timer 2>/dev/null || true
systemctl stop ale-dental-deploy.service 2>/dev/null || true
install -D -m 0755 deploy/auto_deploy.py /usr/local/libexec/ale-dental-deploy.py
cat >/etc/systemd/system/ale-dental-deploy.service <<EOF
[Unit]
Description=Deploy a tested Ale Dental commit
After=network-online.target docker.service
Wants=network-online.target

[Service]
Type=oneshot
User=$account
WorkingDirectory=/var/www/ale-dental
StateDirectory=ale-dental-deploy
StateDirectoryMode=0700
UMask=0077
Environment=GIT_TERMINAL_PROMPT=0
ExecStart=/usr/bin/python3 -B /usr/local/libexec/ale-dental-deploy.py
TimeoutStartSec=45min
EOF
cat >/etc/systemd/system/ale-dental-deploy.timer <<'EOF'
[Unit]
Description=Check for Ale Dental releases

[Timer]
OnBootSec=45s
OnUnitInactiveSec=90s
AccuracySec=5s

[Install]
WantedBy=timers.target
EOF
systemctl daemon-reload
systemctl enable --now ale-dental-deploy.timer
systemctl start --no-block ale-dental-deploy.service
echo "Enabled under $account. Follow progress with journalctl -fu ale-dental-deploy.service"
