#!/usr/bin/env bash
set -euo pipefail
cd /opt/apps/thegirlsclubtampa
command -v rsvg-convert >/dev/null || { echo 'Install librsvg2-bin first: apt-get install -y librsvg2-bin'; exit 1; }
for size in 192 512; do
 rsvg-convert -w "$size" -h "$size" public/favicon.svg -o "/var/www/thegirlsclubtampa/app-icon-$size.png"
 chmod 644 "/var/www/thegirlsclubtampa/app-icon-$size.png"
done
