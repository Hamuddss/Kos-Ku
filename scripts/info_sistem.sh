#!/bin/bash
# info_sistem.sh - laporan sederhana kondisi server EC2 + cek aplikasi KOS-KU
# Pakai: chmod +x info_sistem.sh && ./info_sistem.sh
LAPORAN="laporan_$(date +%Y%m%d_%H%M%S).txt"

{
echo "===== LAPORAN SISTEM EC2 - $(date '+%d-%m-%Y %H:%M:%S') ====="
echo "Hostname   : $(hostname)"
echo "OS         : $(grep PRETTY_NAME /etc/os-release | cut -d= -f2 | tr -d '\"')"
echo "Kernel     : $(uname -r)"
echo "Uptime     : $(uptime -p)"
echo "CPU        : $(nproc) vCPU"
echo "Load avg   : $(cut -d' ' -f1-3 /proc/loadavg)"
echo
echo "--- Memori (MB) ---"
free -m | awk 'NR==1||NR==2'
echo
echo "--- Disk ---"
df -h / | awk 'NR==1||NR==2'
echo
echo "--- Jaringan ---"
echo "IP privat  : $(hostname -I | awk '{print $1}')"
echo "IP publik  : $(curl -s --max-time 3 https://checkip.amazonaws.com || echo tidak tersedia)"
echo
echo "--- Status layanan ---"
for svc in nginx kosku; do
  printf "%-8s : %s\n" "$svc" "$(systemctl is-active $svc 2>/dev/null || echo tidak-terpasang)"
done
echo
echo "--- Health check backend ---"
HASIL=$(curl -s -o /dev/null -w "%{http_code} (%{time_total}s)" --max-time 3 http://localhost:5000/health)
echo "GET /health -> ${HASIL:-gagal}"
} | tee "$LAPORAN"

echo
echo "Laporan disimpan di: $(pwd)/$LAPORAN"
