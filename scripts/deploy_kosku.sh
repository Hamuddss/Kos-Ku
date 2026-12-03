#!/bin/bash
# deploy_kosku.sh - memasang KOS-KU (Nginx + Flask/gunicorn) di Amazon Linux 2023
# Pakai: sudo ./deploy_kosku.sh   (jalankan dari folder hasil ekstrak kosku.zip)
# Bisa juga dipakai sebagai "User data" saat launch instance / Launch Template.
set -e
APP_DIR=/opt/kosku
SECRET_KEY=${SECRET_KEY:-ganti-dengan-rahasia-yang-sama-di-semua-instance}
ROLE=${ROLE:-all}   # all | frontend | backend
BACKEND_URL=${BACKEND_URL:-http://127.0.0.1:5000}   # isi dengan DNS ALB internal jika ROLE=frontend

dnf install -y python3-pip nginx
mkdir -p $APP_DIR && cp -r backend frontend $APP_DIR/

if [ "$ROLE" != "frontend" ]; then
  pip3 install -r $APP_DIR/backend/requirements.txt
  cat > /etc/systemd/system/kosku.service <<UNIT
[Unit]
Description=KOS-KU backend
After=network.target
[Service]
WorkingDirectory=$APP_DIR/backend
Environment=SECRET_KEY=$SECRET_KEY
ExecStart=/usr/local/bin/gunicorn -w 2 -b 0.0.0.0:5000 app:app
Restart=always
[Install]
WantedBy=multi-user.target
UNIT
  systemctl daemon-reload && systemctl enable --now kosku
fi

if [ "$ROLE" != "backend" ]; then
  echo 'const API_BASE = "/api";' > $APP_DIR/frontend/js/config.js
  cat > /etc/nginx/conf.d/kosku.conf <<NGINX
server {
  listen 80 default_server;
  root $APP_DIR/frontend;
  index index.html;
  location /api/ { proxy_pass $BACKEND_URL/; }
  location / { try_files \$uri \$uri/ =404; }
}
NGINX
  rm -f /etc/nginx/conf.d/default.conf
  systemctl enable --now nginx && systemctl reload nginx
fi
echo "Selesai. Cek: curl http://localhost/ dan curl http://localhost:5000/health"
