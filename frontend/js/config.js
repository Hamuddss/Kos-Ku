// Alamat backend otomatis:
// - Saat di-deploy ke Vercel (atau vercel dev di port 3000): pakai "/api" (same-origin HTTPS).
// - Saat dijalankan lokal terpisah (mis. python -m http.server 8080): pakai "http://localhost:5000".
const isLocalStatic =
  window.location.protocol === "file:" ||
  (["localhost", "127.0.0.1"].includes(window.location.hostname) &&
    !["3000", "5000"].includes(window.location.port));

const API_BASE = isLocalStatic ? "http://localhost:5000" : "/api";
