// KOS-KU frontend - komunikasi ke backend memakai HTTP (fetch + JSON)
const token = localStorage.getItem('token');
if (!token) {
  location.replace('index.html');
}

const $ = s => document.querySelector(s);
const rp = n => 'Rp' + Number(n || 0).toLocaleString('id-ID');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const localYearMonth = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

const BULAN_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const fmtMonth = ym => {
  if (!ym || !ym.includes('-')) return ym || '-';
  const [y, m] = ym.split('-');
  return `${BULAN_ID[Number(m) - 1] || m} ${y}`;
};
const fmtMonthShort = ym => {
  if (!ym || !ym.includes('-')) return ym || '-';
  const [y, m] = ym.split('-');
  return `${BULAN_ID[Number(m) - 1] || m} '${y.slice(2)}`;
};
const fmtDate = iso => {
  if (!iso || !iso.includes('-')) return iso || '-';
  const [y, m, d] = iso.split('-');
  return `${Number(d)} ${BULAN_ID[Number(m) - 1] || m} ${y}`;
};

const AV_TONES = [
  ['#DCF0E2', '#1F5638'],
  ['#E3F2F6', '#215B6D'],
  ['#F9EFE1', '#8C5620'],
  ['#E9ECF9', '#3D4B8A'],
  ['#F6E8EC', '#8B3A52'],
];
const initials = name => (name || '?').trim().split(/\s+/).filter(Boolean).map(w => w[0]).slice(0, 2).join('').toUpperCase() || '?';
function avatarHtml(name) {
  let h = 0;
  for (const ch of String(name || '')) h = (h * 31 + ch.charCodeAt(0)) % AV_TONES.length;
  const [bg, fg] = AV_TONES[Math.abs(h) % AV_TONES.length];
  return `<span class="mini-av" style="background:${bg};color:${fg}">${esc(initials(name))}</span>`;
}

const ICONS = {
  search: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><line x1="20" y1="20" x2="16.65" y2="16.65"/></svg>`,
  plus: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>`,
  grid: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>`,
  cube: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2 3 7l9 5 9-5-9-5Z"/><path d="M3 7v10l9 5 9-5V7"/><line x1="12" y1="12" x2="12" y2="22"/></svg>`,
  list: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><circle cx="4" cy="6" r="1" fill="currentColor"/><circle cx="4" cy="12" r="1" fill="currentColor"/><circle cx="4" cy="18" r="1" fill="currentColor"/></svg>`,
  ac: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="12" y1="3" x2="12" y2="21"/><line x1="4.2" y1="7.5" x2="19.8" y2="16.5"/><line x1="19.8" y1="7.5" x2="4.2" y2="16.5"/></svg>`,
  kipas: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9.59 4.59A2 2 0 1 1 11 8H2"/><path d="M12.59 19.41A2 2 0 1 0 14 16H2"/><path d="M17.73 7.73A2.5 2.5 0 1 1 19.5 12H2"/></svg>`,
  home: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5"/></svg>`,
  check: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`,
  door: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 4h3a2 2 0 0 1 2 2v14"/><path d="M2 20h20"/><path d="M6 20V5a1 1 0 0 1 1-1h6v16"/><circle cx="10.5" cy="12" r="0.8" fill="currentColor"/></svg>`,
  alert: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><line x1="12" y1="8" x2="12" y2="12"/><circle cx="12" cy="16" r="0.8" fill="currentColor"/></svg>`,
  wa: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5Z"/></svg>`,
  back: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>`,
  bed: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 18v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5"/><path d="M3 15h18"/><path d="M5 11V8a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3"/></svg>`,
  wardrobe: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3" width="16" height="18" rx="2"/><line x1="12" y1="3" x2="12" y2="21"/><line x1="9.5" y1="11" x2="9.5" y2="13"/><line x1="14.5" y1="11" x2="14.5" y2="13"/></svg>`,
  desk: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="7" width="18" height="4" rx="1"/><line x1="5" y1="11" x2="5" y2="19"/><line x1="19" y1="11" x2="19" y2="19"/><line x1="14" y1="11" x2="14" y2="16"/></svg>`,
  bath: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5C9.5 7 7 9.8 7 13a5 5 0 0 0 10 0c0-3.2-2.5-6-5-9.5Z"/></svg>`,
  window: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="2"/><line x1="12" y1="4" x2="12" y2="20"/><line x1="4" y1="12" x2="20" y2="12"/></svg>`,
  eraser: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21"/><path d="M22 21H7"/><path d="m5 11 9 9"/></svg>`,
  rotate: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/></svg>`,
  toilet: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4h5v7H7z"/><path d="M7 11h11v2a5 5 0 0 1-5 5h-2a4 4 0 0 1-4-4v-3z"/><path d="M9 18l-1 3h8l-1-3"/></svg>`,
  shower: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h6a5 5 0 0 1 5 5v1"/><path d="M11 10h8"/><line x1="12" y1="14" x2="12" y2="16"/><line x1="15" y1="14" x2="15" y2="17"/><line x1="18" y1="14" x2="18" y2="16"/><line x1="13.5" y1="19" x2="13.5" y2="21"/><line x1="16.5" y1="19" x2="16.5" y2="21"/></svg>`,
  bathtub: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h16v3a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4v-3Z"/><path d="M6 12V7a2 2 0 0 1 4 0"/><line x1="7" y1="19" x2="6" y2="21"/><line x1="17" y1="19" x2="18" y2="21"/></svg>`,
  sink: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11h16v2a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4v-2Z"/><path d="M12 11V7a2 2 0 0 1 4 0"/><path d="M10 17v4h4v-4"/></svg>`,
  zoneBath: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="12" y1="3" x2="12" y2="21"/></svg>`,
  zoneBedroom: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="3" y1="15" x2="21" y2="15"/></svg>`,
};

const ROOM_ITEMS = [
  // Area / Floor Zones
  { key: 'zone_bath', cat: 'area', label: 'Area K. Mandi', short: 'K.Mandi', bg: '#CBEAE6', fg: '#1B5D56', icon: ICONS.zoneBath },
  { key: 'zone_bedroom', cat: 'area', label: 'Area K. Tidur', short: 'K.Tidur', bg: '#F4EDE0', fg: '#6E5535', icon: ICONS.zoneBedroom },
  // Bedroom Furniture
  { key: 'bed', cat: 'bedroom', label: 'Kasur', short: 'Kasur', bg: '#BFE6C8', fg: '#1C4D33', icon: ICONS.bed },
  { key: 'wardrobe', cat: 'bedroom', label: 'Lemari', short: 'Lemari', bg: '#E9D6BB', fg: '#5A4123', icon: ICONS.wardrobe },
  { key: 'desk', cat: 'bedroom', label: 'Meja', short: 'Meja', bg: '#F5E6CD', fg: '#6D4E25', icon: ICONS.desk },
  { key: 'ac', cat: 'bedroom', label: 'AC', short: 'AC', bg: '#D6EFF6', fg: '#1F5C6E', icon: ICONS.ac },
  { key: 'fan', cat: 'bedroom', label: 'Kipas', short: 'Kipas', bg: '#FCE7CF', fg: '#844F1C', icon: ICONS.kipas },
  { key: 'window', cat: 'bedroom', label: 'Jendela', short: 'Jendela', bg: '#DCEEFB', fg: '#245780', icon: ICONS.window },
  { key: 'door', cat: 'bedroom', label: 'Pintu', short: 'Pintu', bg: '#D9E5CE', fg: '#3D552A', icon: ICONS.door },
  // Bathroom Furniture
  { key: 'toilet', cat: 'bath', label: 'Toilet', short: 'Toilet', bg: '#FFFFFF', fg: '#1B5C55', icon: ICONS.toilet },
  { key: 'shower', cat: 'bath', label: 'Shower', short: 'Shower', bg: '#DDF4F2', fg: '#1B5C55', icon: ICONS.shower },
  { key: 'bathtub', cat: 'bath', label: 'Bathtub', short: 'Bathtub', bg: '#CEEEF2', fg: '#1A5663', icon: ICONS.bathtub },
  { key: 'sink', cat: 'bath', label: 'Wastafel', short: 'Wastafel', bg: '#EAF6F4', fg: '#1E5D55', icon: ICONS.sink },
  // Tools
  { key: 'rotate', cat: 'tool', label: 'Putar 90°', short: '', bg: '#DCF0E2', fg: '#1F4E35', icon: ICONS.rotate },
  { key: 'empty', cat: 'tool', label: 'Hapus', short: '', bg: '#FCEAEA', fg: '#A53535', icon: ICONS.eraser },
];
const ROOM_ITEM_MAP = Object.fromEntries(ROOM_ITEMS.map(x => [x.key, x]));
const FURNITURE_KEYS = new Set(ROOM_ITEMS.filter(x => x.cat === 'bedroom' || x.cat === 'bath').map(x => x.key));
const ROT_META = [
  { arrow: '↓', name: 'Bawah (0°)' },
  { arrow: '→', name: 'Kanan (90°)' },
  { arrow: '↑', name: 'Atas (180°)' },
  { arrow: '←', name: 'Kiri (270°)' },
];

let rooms = [], tenants = [], payments = [], statsData = null, loaded = false;
let current = 'dashboard';

const uiState = {
  roomView: 'cards',
  roomFilter: 'all',
  roomQuery: '',
  tenantFilter: 'all',
  tenantQuery: '',
  paymentMonth: 'all',
  paymentStatus: 'all',
  arrearsMonth: localYearMonth(),
};

const studio = {
  roomId: null,
  size: 5,
  zones: {},
  cells: {},
  brush: 'bed',
  brushRot: 0,
  hoverCell: null,
  flat: false,
  dirty: false,
  painting: false,
  erasing: false,
  viewer3d: null,
};

function disposeRoom3D() {
  if (studio.viewer3d) {
    studio.viewer3d.dispose();
    studio.viewer3d = null;
  }
}

const stopDragPaint = () => {
  studio.painting = false;
  studio.erasing = false;
};
window.addEventListener('mouseup', stopDragPaint);
window.addEventListener('blur', stopDragPaint);

function toast(text, kind = 'ok') {
  const wrap = $('#toasts');
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.textContent = text;
  wrap.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(6px)';
    el.style.transition = 'opacity 180ms ease, transform 180ms ease';
    setTimeout(() => el.remove(), 200);
  }, 2800);
}

async function api(path, method = 'GET', body) {
  const r = await fetch(API_BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    body: body ? JSON.stringify(body) : undefined,
  });
  const d = await r.json().catch(() => ({}));
  if (r.status === 401) {
    localStorage.clear();
    location.replace('index.html');
    return new Promise(() => {});
  }
  if (!r.ok) throw new Error(d.error || 'Terjadi kesalahan');
  return d;
}

async function load(force = false) {
  if (loaded && !force) return;
  const data = await api('/bootstrap');
  rooms = data.rooms;
  tenants = data.tenants;
  payments = data.payments;
  statsData = data.stats;
  loaded = true;
  updateArrearsBadge();
}

function updateArrearsBadge() {
  const badgeEl = $('#arrearsBadge');
  if (!badgeEl || !statsData) return;
  const n = Number(statsData.menunggak || 0);
  badgeEl.textContent = n;
  badgeEl.classList.toggle('hidden', n <= 0);
}

const roomNo = id => (rooms.find(r => r.id === id) || {}).nomor || '-';
const tenantName = id => (tenants.find(t => t.id === id) || {}).nama || '-';
const badge = s => `<span class="badge ${['terisi', 'aktif', 'lunas'].includes(s) ? 'ok' : s === 'kosong' ? 'gray' : 'bad'}">${esc(s)}</span>`;
const typePill = tipe => {
  const isAc = String(tipe || '').toLowerCase() === 'ac';
  return `<span class="type-pill ${isAc ? 'ac' : 'kipas'}">${isAc ? ICONS.ac : ICONS.kipas}${esc(tipe)}</span>`;
};

function waLink(phone, nama, nomor, bulan, tagihan) {
  let clean = String(phone || '').replace(/\D/g, '');
  if (clean.startsWith('0')) clean = '62' + clean.slice(1);
  const text = encodeURIComponent(
    `Halo ${nama}, pengingat ringan untuk pembayaran sewa Kamar ${nomor} bulan ${fmtMonth(bulan)} sebesar ${rp(tagihan)}. Terima kasih!`
  );
  return `https://wa.me/${clean}?text=${text}`;
}

// ---------- Modal Form & Confirm ----------
let activeSaveHandler = null;
function closeFormModal() {
  $('#modalBg').classList.remove('show');
  activeSaveHandler = null;
}

function openForm(title, fields, values, onSave, okLabel = 'Simpan') {
  $('#mTitle').textContent = title;
  $('#mMsg').textContent = '';
  $('#mOk').textContent = okLabel;
  $('#mBody').innerHTML = fields.map(f => {
    const val = values[f.key] ?? '';
    const fieldHtml = f.options
      ? `<select id="f_${f.key}">${f.options.map(o => `<option value="${esc(o[0])}" ${String(val) === String(o[0]) ? 'selected' : ''}>${esc(o[1])}</option>`).join('')}</select>`
      : `<input id="f_${f.key}" type="${f.type || 'text'}" value="${esc(val)}" ${f.min !== undefined ? `min="${f.min}"` : ''} ${f.placeholder ? `placeholder="${esc(f.placeholder)}"` : ''} ${f.required === false ? '' : 'required'}>`;
    return `<label for="f_${f.key}">${esc(f.label)}</label>${fieldHtml}`;
  }).join('');

  activeSaveHandler = async () => {
    const okBtn = $('#mOk');
    const data = {};
    fields.forEach(f => { data[f.key] = $('#f_' + f.key).value; });
    okBtn.disabled = true;
    okBtn.textContent = 'Menyimpan...';
    $('#mMsg').textContent = '';
    try {
      await onSave(data);
      closeFormModal();
      await render(current, true);
    } catch (e) {
      $('#mMsg').textContent = e.message;
    } finally {
      okBtn.disabled = false;
      okBtn.textContent = okLabel;
    }
  };

  $('#modalBg').classList.add('show');
  setTimeout(() => {
    const first = $('#mBody input, #mBody select');
    if (first) first.focus();
  }, 60);
}

$('#mForm').onsubmit = ev => {
  ev.preventDefault();
  if (activeSaveHandler) activeSaveHandler();
};
$('#mCancel').onclick = closeFormModal;
$('#mClose').onclick = closeFormModal;
$('#modalBg').onclick = ev => { if (ev.target === $('#modalBg')) closeFormModal(); };

let confirmAction = null;
function closeConfirm() {
  $('#confirmBg').classList.remove('show');
  confirmAction = null;
}
function openConfirm(title, desc, okLabel, okClass, onConfirm) {
  $('#cTitle').textContent = title;
  $('#cDesc').textContent = desc;
  const okBtn = $('#cOk');
  okBtn.textContent = okLabel;
  okBtn.className = `btn ${okClass}`;
  confirmAction = async () => {
    okBtn.disabled = true;
    okBtn.textContent = 'Memproses...';
    try {
      await onConfirm();
      closeConfirm();
    } catch (e) {
      closeConfirm();
      toast(e.message || 'Gagal memproses', 'bad');
    } finally {
      okBtn.disabled = false;
      okBtn.textContent = okLabel;
    }
  };
  $('#confirmBg').classList.add('show');
}
$('#cOk').onclick = () => { if (confirmAction) confirmAction(); };
$('#cCancel').onclick = closeConfirm;
$('#cClose').onclick = closeConfirm;
$('#confirmBg').onclick = ev => { if (ev.target === $('#confirmBg')) closeConfirm(); };

document.addEventListener('keydown', ev => {
  if (ev.key === 'Escape') {
    closeFormModal();
    closeConfirm();
    closeDrawer();
  }
  if ((ev.key === 'r' || ev.key === 'R') && current === 'roomDetail') {
    const tag = (ev.target && ev.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    ev.preventDefault();
    if (studio.hoverCell && studio.cells[`${studio.hoverCell.r},${studio.hoverCell.c}`]) {
      rotateCellAt(studio.hoverCell.r, studio.hoverCell.c);
    } else {
      rotateStudioBrush();
    }
  }
});

const emptyRoomOpts = () => rooms.filter(r => r.status === 'kosong').map(r => [r.id, `Kamar ${r.nomor} (${r.tipe} · ${rp(r.harga)})`]);
const idleTenantOpts = () => tenants.filter(t => !t.room_id).map(t => [t.id, `${t.nama} (${t.telepon})`]);

// ---------- Room Grid & Table Renderer ----------
function filteredRooms() {
  const q = uiState.roomQuery.trim().toLowerCase();
  return rooms.filter(r => {
    const t = tenants.find(x => x.room_id === r.id);
    if (uiState.roomFilter === 'terisi' && r.status !== 'terisi') return false;
    if (uiState.roomFilter === 'kosong' && r.status !== 'kosong') return false;
    if (uiState.roomFilter === 'AC' && r.tipe !== 'AC') return false;
    if (uiState.roomFilter === 'Kipas' && r.tipe !== 'Kipas') return false;
    if (q) {
      const hay = `${r.nomor} ${r.tipe} ${r.id} ${t ? t.nama : ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

// ---------- Room Interior Layout Helpers (Zones + Rotatable Furniture) ----------
function normCell(val) {
  if (!val) return null;
  if (typeof val === 'string') return FURNITURE_KEYS.has(val) ? { type: val, rot: 0 } : null;
  if (typeof val === 'object' && FURNITURE_KEYS.has(val.type)) {
    return { type: val.type, rot: ((Number(val.rot) || 0) % 4 + 4) % 4 };
  }
  return null;
}

function defaultRoomLayout(tipe) {
  const kind = String(tipe || '').toLowerCase();
  if (kind === 'deluxe') {
    return {
      size: 6,
      zones: { '0,4': 'bath', '0,5': 'bath', '1,4': 'bath', '1,5': 'bath' },
      cells: {
        '0,0': { type: 'wardrobe', rot: 0 },
        '0,2': { type: 'ac', rot: 0 },
        '0,3': { type: 'window', rot: 0 },
        '0,4': { type: 'bathtub', rot: 0 },
        '0,5': { type: 'bathtub', rot: 0 },
        '1,4': { type: 'sink', rot: 2 },
        '1,5': { type: 'toilet', rot: 3 },
        '2,0': { type: 'bed', rot: 0 },
        '3,0': { type: 'bed', rot: 0 },
        '2,1': { type: 'bed', rot: 0 },
        '3,1': { type: 'bed', rot: 0 },
        '3,4': { type: 'desk', rot: 3 },
        '5,2': { type: 'door', rot: 2 },
      },
    };
  }
  if (kind === 'ac') {
    return {
      size: 5,
      zones: { '0,4': 'bath', '1,4': 'bath' },
      cells: {
        '0,0': { type: 'wardrobe', rot: 0 },
        '0,2': { type: 'ac', rot: 0 },
        '0,3': { type: 'window', rot: 0 },
        '0,4': { type: 'shower', rot: 3 },
        '1,4': { type: 'toilet', rot: 3 },
        '1,0': { type: 'bed', rot: 0 },
        '2,0': { type: 'bed', rot: 0 },
        '2,3': { type: 'desk', rot: 2 },
        '4,2': { type: 'door', rot: 2 },
      },
    };
  }
  return {
    size: 4,
    zones: {},
    cells: {
      '0,0': { type: 'wardrobe', rot: 0 },
      '0,2': { type: 'window', rot: 0 },
      '0,3': { type: 'desk', rot: 0 },
      '1,0': { type: 'bed', rot: 0 },
      '2,0': { type: 'bed', rot: 0 },
      '1,3': { type: 'fan', rot: 3 },
      '3,2': { type: 'door', rot: 2 },
    },
  };
}

function getRoomLayout(r) {
  if (r && r.layout_json) {
    try {
      const parsed = typeof r.layout_json === 'string' ? JSON.parse(r.layout_json) : r.layout_json;
      const size = Math.min(7, Math.max(4, Number(parsed.size) || 5));
      const cleanZones = {};
      if (parsed.zones && typeof parsed.zones === 'object') {
        Object.entries(parsed.zones).forEach(([k, v]) => {
          if (v === 'bath') cleanZones[k] = 'bath';
        });
      }
      const cleanCells = {};
      let legacyBathIdx = 0;
      if (parsed.cells && typeof parsed.cells === 'object') {
        Object.entries(parsed.cells).forEach(([k, v]) => {
          // Migrate legacy 'bath' furniture tiles into Area Kamar Mandi + shower/toilet
          if (v === 'bath' || (v && v.type === 'bath')) {
            cleanZones[k] = 'bath';
            cleanCells[k] = { type: legacyBathIdx === 0 ? 'shower' : 'toilet', rot: 3 };
            legacyBathIdx++;
            return;
          }
          const nc = normCell(v);
          if (nc) cleanCells[k] = nc;
        });
      }
      return { size, zones: cleanZones, cells: cleanCells };
    } catch {
      // fallback ke template bawaan
    }
  }
  return defaultRoomLayout(r ? r.tipe : 'AC');
}

function summarizeLayout(layout) {
  const counts = {};
  Object.values(layout.cells || {}).forEach(v => {
    const nc = normCell(v);
    if (nc && ROOM_ITEM_MAP[nc.type]) counts[nc.type] = (counts[nc.type] || 0) + 1;
  });
  const list = Object.entries(counts).map(([k, n]) => ({ item: ROOM_ITEM_MAP[k], count: n }));
  const bathTiles = Object.values(layout.zones || {}).filter(z => z === 'bath').length;
  if (bathTiles > 0) {
    list.unshift({ item: ROOM_ITEM_MAP.zone_bath, count: bathTiles, isArea: true });
  }
  return list;
}

function renderCellInner(entry, isBathZone, rIdx, cIdx) {
  const zoneDot = isBathZone ? `<span class="v-zone-dot" title="Area Kamar Mandi"></span>` : '';
  if (entry && ROOM_ITEM_MAP[entry.type]) {
    const item = ROOM_ITEM_MAP[entry.type];
    const dir = ((Number(entry.rot) || 0) % 4 + 4) % 4;
    return `${zoneDot}<span class="v-dir d${dir}"></span>${item.icon}<span class="v-lbl">${esc(item.short)}</span>`;
  }
  const colLetter = String.fromCharCode(65 + cIdx);
  return `${zoneDot}<span class="v-coord">${colLetter}${rIdx + 1}</span>`;
}

function renderStudioInventoryHtml() {
  const summary = summarizeLayout({ size: studio.size, zones: studio.zones, cells: studio.cells });
  if (!summary.length) {
    return `<span style="font-size:12px;color:var(--muted)">Belum ada area atau furnitur di denah ini.</span>`;
  }
  return summary.map(({ item, count, isArea }) =>
    isArea
      ? `<span class="inv-pill" style="background:#DFF3F0;border-color:#9ED2CA;color:#1B5C55"><b>${count}</b> kotak K. Mandi</span>`
      : `<span class="inv-pill"><b>${count}&times;</b> ${esc(item.label)}</span>`
  ).join('');
}

function renderVoxelGridHtml() {
  const n = studio.size;
  const cellPx = n <= 4 ? 78 : n === 5 ? 68 : n === 6 ? 58 : 50;
  let cellsHtml = '';
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const coord = `${r},${c}`;
      const entry = normCell(studio.cells[coord]);
      const isBath = studio.zones[coord] === 'bath';
      const cls = [
        'vcell',
        isBath ? 'zone-bath' : '',
        entry ? `has-item item-${entry.type}` : '',
      ].filter(Boolean).join(' ');
      const label = entry ? `${ROOM_ITEM_MAP[entry.type].label} (${ROT_META[entry.rot].name})` : (isBath ? 'Area Kamar Mandi' : 'Lantai Kamar Tidur');
      const colLetter = String.fromCharCode(65 + c);
      cellsHtml += `<button type="button" class="${cls}" data-r="${r}" data-c="${c}" title="${colLetter}${r + 1}: ${esc(label)}">
        <span class="v-top">${renderCellInner(entry, isBath, r, c)}</span>
      </button>`;
    }
  }
  return `<div class="voxel-floor flat" id="voxelFloor" style="--n:${n};--cell:${cellPx}px">
    ${cellsHtml}
  </div>`;
}

function renderRoomsContent() {
  const list = filteredRooms();
  const activeMonth = statsData ? statsData.bulan : localYearMonth();
  const paidThisMonth = new Set(payments.filter(p => p.bulan === activeMonth && p.status === 'lunas').map(p => p.tenant_id));
  const hasIdleTenants = tenants.some(t => !t.room_id);

  if (!list.length) {
    return `<div class="panel"><div class="empty-state">
      <div class="empty-ico">${ICONS.door}</div>
      <h4>Belum ada kamar yang cocok</h4>
      <p>Coba ubah kata kunci pencarian atau pilih filter lain.</p>
    </div></div>`;
  }

  if (uiState.roomView === 'table') {
    return `<div class="panel"><div class="table-wrap"><table>
      <thead><tr><th>Kamar</th><th>Tipe</th><th class="right">Harga / Bln</th><th>Status</th><th>Penghuni</th><th>Aksi</th></tr></thead>
      <tbody>
        ${list.map(r => {
          const t = tenants.find(x => x.room_id === r.id);
          return `<tr>
            <td><span class="room-tag">${esc(r.nomor)}</span></td>
            <td>${typePill(r.tipe)}</td>
            <td class="right num" style="font-weight:600">${rp(r.harga)}</td>
            <td>${badge(r.status)}</td>
            <td>${t ? `<span class="person-cell">${avatarHtml(t.nama)}<span>${esc(t.nama)}</span></span>` : '<span style="color:var(--muted)">Belum ada</span>'}</td>
            <td class="act">
              <button class="btn soft sm" onclick="openRoomDesigner('${esc(r.id)}')">${ICONS.cube} Denah 3D</button>
              <button class="btn ghost sm" onclick="editRoom('${esc(r.id)}')">Edit</button>
              <button class="btn danger sm" onclick="del('rooms','${esc(r.id)}')">Hapus</button>
            </td>
          </tr>`;
        }).join('')}
      </tbody>
    </table></div></div>`;
  }

  return `<div class="room-grid">
    ${list.map(r => {
      const t = tenants.find(x => x.room_id === r.id);
      const isVacant = r.status !== 'terisi';
      const isPaid = t ? paidThisMonth.has(t.id) : false;
      const layout = getRoomLayout(r);
      const summary = summarizeLayout(layout).slice(0, 4);
      return `<article class="room-card ${isVacant ? 'vacant' : ''}">
        <div class="room-top">
          <div class="room-no-wrap">
            <div class="room-door">${esc(r.nomor)}</div>
            <div>
              <div class="room-title">Kamar ${esc(r.nomor)}</div>
              <div class="room-id mono">${esc(r.id)} &middot; Denah ${layout.size}&times;${layout.size}</div>
            </div>
          </div>
          ${badge(r.status)}
        </div>

        <div class="room-meta">
          ${typePill(r.tipe)}
          <div class="room-price">${rp(r.harga)}<span> /bln</span></div>
        </div>

        <div class="room-layout-chips">
          ${summary.length
            ? summary.map(({ item }) => `<span class="mini-item-tag">${esc(item.label)}</span>`).join('')
            : `<span class="mini-item-tag">Denah kosong</span>`
          }
        </div>

        ${t
          ? `<div class="room-tenant">
              ${avatarHtml(t.nama)}
              <div class="room-tenant-info">
                <div class="room-tenant-name">${esc(t.nama)}</div>
                <div class="room-tenant-phone">${esc(t.telepon)}</div>
              </div>
              <span class="room-pay-tag ${isPaid ? 'paid' : 'due'}" title="Status sewa ${fmtMonth(activeMonth)}">
                ${isPaid ? 'Lunas' : 'Belum bayar'}
              </span>
            </div>`
          : `<div class="room-tenant empty">
              <span>Siap ditempati</span>
              ${hasIdleTenants ? `<button class="btn soft sm" onclick="checkinToRoom('${esc(r.id)}')">Check-in</button>` : ''}
            </div>`
        }

        <div class="room-actions">
          <button class="btn soft sm" onclick="openRoomDesigner('${esc(r.id)}')">${ICONS.cube} Denah 3D</button>
          <div class="act" style="width:auto">
            <button class="btn ghost sm" onclick="editRoom('${esc(r.id)}')">Edit</button>
            <button class="btn danger sm" onclick="del('rooms','${esc(r.id)}')">Hapus</button>
          </div>
        </div>
      </article>`;
    }).join('')}
  </div>`;
}

// ---------- Views ----------
const views = {
  dashboard() {
    const s = statsData;
    const months = Object.entries(s.pendapatan_per_bulan || {}).slice(-6);
    const max = Math.max(...months.map(([, v]) => v), 1);
    const occPct = s.total_kamar ? Math.round((s.terisi / s.total_kamar) * 100) : 0;
    const latestIncome = (s.pendapatan_per_bulan || {})[s.bulan] || 0;

    return `
      <div class="cards">
        <div class="card kpi-card">
          <div class="kpi-head">
            <span class="kpi-lbl">Total Kamar</span>
            <span class="kpi-ico sage">${ICONS.home}</span>
          </div>
          <div class="kpi-val">${s.total_kamar}</div>
          <div class="kpi-foot"><span>${rooms.filter(r => r.tipe === 'AC').length} AC &middot; ${rooms.filter(r => r.tipe === 'Kipas').length} Kipas</span></div>
        </div>

        <div class="card kpi-card">
          <div class="kpi-head">
            <span class="kpi-lbl">Kamar Terisi</span>
            <span class="kpi-ico ok">${ICONS.check}</span>
          </div>
          <div class="kpi-val">${s.terisi}</div>
          <div class="kpi-foot"><span>Okupansi</span><strong class="num" style="color:var(--primary-ink)">${occPct}%</strong></div>
          <div class="occ-track"><div class="occ-fill" style="width:${occPct}%"></div></div>
        </div>

        <div class="card kpi-card">
          <div class="kpi-head">
            <span class="kpi-lbl">Kamar Kosong</span>
            <span class="kpi-ico cream">${ICONS.door}</span>
          </div>
          <div class="kpi-val">${s.kosong}</div>
          <div class="kpi-foot"><span>${s.kosong > 0 ? 'Tersedia untuk penghuni baru' : 'Semua kamar terisi'}</span></div>
        </div>

        <div class="card kpi-card" style="cursor:pointer" onclick="render('arrears')">
          <div class="kpi-head">
            <span class="kpi-lbl">Menunggak (${fmtMonthShort(s.bulan)})</span>
            <span class="kpi-ico bad">${ICONS.alert}</span>
          </div>
          <div class="kpi-val" style="color:${s.menunggak > 0 ? 'var(--bad-text)' : 'var(--ok-text)'}">${s.menunggak}</div>
          <div class="kpi-foot"><span>${s.menunggak > 0 ? 'Lihat daftar penunggak →' : 'Semua penghuni lunas'}</span></div>
        </div>
      </div>

      <div class="grid2">
        <div class="panel">
          <div class="panel-head">
            <div>
              <h3>Pendapatan per Bulan</h3>
              <div class="panel-sub">6 bulan terakhir</div>
            </div>
            <span class="panel-pill">${fmtMonthShort(s.bulan)}: ${rp(latestIncome)}</span>
          </div>
          ${months.length ? `
            <div class="chart-wrap">
              <div class="chart-lines"><span></span><span></span><span></span><span></span></div>
              <div class="chart">
                ${months.map(([m, v]) => {
                  const pct = Math.max((v / max) * 100, 6);
                  const lbl = v >= 1e6 ? (v / 1e6).toFixed(1).replace(/\.0$/, '') + 'jt' : Math.round(v / 1e3) + 'rb';
                  return `<div class="bar" title="${fmtMonth(m)}: ${rp(v)}">
                    <span class="bar-val">${lbl}</span>
                    <div class="bar-col-wrap"><div class="bar-col" style="height:${pct}%"></div></div>
                    <small>${fmtMonthShort(m)}</small>
                  </div>`;
                }).join('')}
              </div>
            </div>
          ` : `<div class="empty-state"><p>Belum ada data pendapatan tercatat.</p></div>`}
        </div>

        <div class="panel">
          <div class="panel-head">
            <div>
              <h3>Pembayaran Terbaru</h3>
              <div class="panel-sub">5 transaksi terakhir</div>
            </div>
            <button class="btn ghost sm" onclick="render('payments')">Lihat semua</button>
          </div>
          ${(s.pembayaran_terbaru || []).length ? `
            <div class="feed">
              ${s.pembayaran_terbaru.map(p => `
                <div class="feed-item">
                  <div class="feed-left">
                    ${avatarHtml(p.nama)}
                    <div>
                      <div class="feed-name">${esc(p.nama)}</div>
                      <div class="feed-meta">Kamar ${esc(p.nomor)} &middot; ${fmtMonth(p.bulan)}</div>
                    </div>
                  </div>
                  <div class="feed-amt">+${rp(p.jumlah)}</div>
                </div>
              `).join('')}
            </div>
          ` : `<div class="empty-state"><p>Belum ada pembayaran terbaru.</p></div>`}
        </div>
      </div>`;
  },

  rooms() {
    const counts = {
      all: rooms.length,
      terisi: rooms.filter(r => r.status === 'terisi').length,
      kosong: rooms.filter(r => r.status === 'kosong').length,
      AC: rooms.filter(r => r.tipe === 'AC').length,
      Kipas: rooms.filter(r => r.tipe === 'Kipas').length,
    };
    const chips = [
      ['all', 'Semua'],
      ['terisi', 'Terisi'],
      ['kosong', 'Kosong'],
      ['AC', 'AC'],
      ['Kipas', 'Kipas'],
    ];
    return `
      <div class="toolbar">
        <div class="search-box">
          ${ICONS.search}
          <input id="roomSearch" placeholder="Cari kamar, tipe, atau penghuni..." value="${esc(uiState.roomQuery)}">
        </div>
        <span class="sp"></span>
        <div class="view-toggle" role="group" aria-label="Mode tampilan kamar">
          <button type="button" class="${uiState.roomView === 'cards' ? 'active' : ''}" onclick="setRoomView('cards')">${ICONS.grid} Kartu</button>
          <button type="button" class="${uiState.roomView === 'table' ? 'active' : ''}" onclick="setRoomView('table')">${ICONS.list} Tabel</button>
        </div>
        <button class="btn" onclick="addRoom()">${ICONS.plus} Tambah Kamar</button>
      </div>
      <div class="filter-bar">
        ${chips.map(([k, lbl]) => `
          <button type="button" class="chip ${uiState.roomFilter === k ? 'active' : ''}" onclick="setRoomFilter('${k}')">
            ${lbl} <span class="chip-n">${counts[k]}</span>
          </button>
        `).join('')}
      </div>
      <div id="roomsContent">${renderRoomsContent()}</div>`;
  },

  roomDetail() {
    const r = rooms.find(x => x.id === studio.roomId);
    if (!r) {
      return `<div class="panel"><div class="empty-state">
        <h4>Kamar tidak ditemukan</h4>
        <p><button class="btn soft sm" onclick="render('rooms')">Kembali ke Daftar Kamar</button></p>
      </div></div>`;
    }
    const t = tenants.find(x => x.room_id === r.id);
    const activeBrush = ROOM_ITEM_MAP[studio.brush] || ROOM_ITEMS[0];
    const rotInfo = ROT_META[studio.brushRot] || ROT_META[0];
    const renderBrushGroup = (title, cat) => `
      <div class="dock-group">
        <div class="dock-sub-lbl">${title}</div>
        <div class="brush-grid">
          ${ROOM_ITEMS.filter(x => x.cat === cat).map(item => `
            <button type="button" class="brush-btn ${studio.brush === item.key ? 'active' : ''}" data-brush="${item.key}" onclick="setStudioBrush('${item.key}')">
              <span class="brush-swatch" style="background:${item.bg};color:${item.fg}">${item.icon}</span>
              <span>${esc(item.label)}</span>
            </button>
          `).join('')}
        </div>
      </div>`;

    return `
      <div class="studio-topbar">
        <div class="studio-room-info">
          <button type="button" class="btn ghost sm" onclick="requestNavigate('rooms')">${ICONS.back} Daftar Kamar</button>
          <div class="room-door" style="width:38px;height:38px">${esc(r.nomor)}</div>
          <div>
            <div class="studio-room-title">Kamar ${esc(r.nomor)}</div>
            <div class="panel-sub">${esc(r.tipe)} &middot; ${rp(r.harga)}/bln &middot; ${t ? `Penghuni: ${esc(t.nama)}` : 'Kosong'}</div>
          </div>
          ${badge(r.status)}
        </div>

        <div class="studio-controls">
          <div class="view-toggle" role="group" aria-label="Sudut pandang kamar">
            <button type="button" id="btnStudio3d" class="${!studio.flat ? 'active' : ''}" onclick="setStudioFlat(false)">${ICONS.cube} 3D Isometrik</button>
            <button type="button" id="btnStudio2d" class="${studio.flat ? 'active' : ''}" onclick="setStudioFlat(true)">${ICONS.grid} Denah Atas</button>
          </div>
          <button type="button" class="btn" id="saveDenahBtn" onclick="saveStudioLayout()">
            ${studio.dirty ? '<span class="dirty-dot"></span>' : ICONS.check}
            Simpan Denah
          </button>
        </div>
      </div>

      <div class="studio-layout">
        <aside class="studio-dock">
          <div>
            <div class="dock-sec-title">
              <span>Ukuran Grid (N &times; N)</span>
              <span class="mono" id="gridCountLbl">${studio.size * studio.size} kotak</span>
            </div>
            <div class="size-pills">
              ${[4, 5, 6, 7].map(sz => `
                <button type="button" class="size-pill ${studio.size === sz ? 'active' : ''}" onclick="setStudioSize(${sz})">${sz}&times;${sz}</button>
              `).join('')}
            </div>
          </div>

          <div>
            <div class="dock-sec-title"><span>Arah Hadap Furnitur</span><span class="mono">Tombol R</span></div>
            <div class="rot-bar">
              <span class="rot-dir-pill">
                <span class="rot-arrow" id="rotArrow">${rotInfo.arrow}</span>
                <span id="rotLabel">${rotInfo.name}</span>
              </span>
              <button type="button" class="btn soft sm" onclick="rotateStudioBrush()">${ICONS.rotate} Putar</button>
            </div>
          </div>

          <div id="brushGrid">
            ${renderBrushGroup('Area (Lantai)', 'area')}
            ${renderBrushGroup('Kamar Tidur', 'bedroom')}
            ${renderBrushGroup('Kamar Mandi', 'bath')}
            ${renderBrushGroup('Alat', 'tool')}
          </div>

          <div>
            <div class="dock-sec-title"><span>Template Cepat</span></div>
            <div class="preset-row">
              <button type="button" class="btn ghost sm" onclick="applyStudioPreset('AC')">AC 5&times;5</button>
              <button type="button" class="btn ghost sm" onclick="applyStudioPreset('Deluxe')">Deluxe 6&times;6</button>
              <button type="button" class="btn ghost sm" onclick="applyStudioPreset('Kipas')">Kipas 4&times;4</button>
              <button type="button" class="btn danger sm" onclick="applyStudioPreset('clear')">Bersihkan</button>
            </div>
          </div>

          <div>
            <div class="dock-sec-title"><span>Isi Kamar Saat Ini</span></div>
            <div class="inv-list" id="studioInv">${renderStudioInventoryHtml()}</div>
          </div>
        </aside>

        <section class="studio-stage">
          <div class="stage-status">
            <span id="stageHint">${studio.flat
              ? `Kuas aktif: <strong id="activeBrushName">${esc(activeBrush.label)}</strong> &middot; klik/seret untuk melukis, tekan <strong>R</strong> untuk putar, klik kanan hapus`
              : `Kuas aktif: <strong id="activeBrushName">${esc(activeBrush.label)}</strong> &middot; seret putar kamera, klik lantai untuk taruh, tekan <strong>R</strong> untuk putar`
            }</span>
            <span class="coord-badge" id="hoverCoord">Grid ${studio.size}&times;${studio.size}</span>
          </div>

          ${studio.flat
            ? `<div class="voxel-canvas" id="voxelCanvas">
                <div class="voxel-scene" id="voxelScene">
                  ${renderVoxelGridHtml()}
                </div>
              </div>`
            : `<div class="webgl-wrap">
                <div class="webgl-stage" id="room3dStage">
                  <div class="webgl-loading">Memuat tampilan 3D kamar...</div>
                </div>
                <div class="webgl-hud">
                  <span class="hud-pill">Seret: Putar 360&deg; &middot; Scroll: Zoom &middot; Klik: Taruh / Putar &middot; R: Putar &middot; Klik kanan: Hapus</span>
                  <button type="button" class="btn ghost sm" onclick="resetRoom3DCamera()">Reset Kamera</button>
                </div>
              </div>`
          }
        </section>
      </div>`;
  },

  tenants() {
    const counts = {
      all: tenants.length,
      aktif: tenants.filter(t => t.status === 'aktif').length,
      nonaktif: tenants.filter(t => t.status !== 'aktif').length,
    };

    return `
      <div class="toolbar">
        <div class="search-box">
          ${ICONS.search}
          <input id="tenantSearch" placeholder="Cari nama, telepon, atau kamar..." value="${esc(uiState.tenantQuery)}">
        </div>
        <span class="sp"></span>
        <button class="btn" onclick="addTenant()">${ICONS.plus} Tambah Penghuni</button>
      </div>
      <div class="filter-bar">
        <button type="button" class="chip ${uiState.tenantFilter === 'all' ? 'active' : ''}" onclick="setTenantFilter('all')">Semua <span class="chip-n">${counts.all}</span></button>
        <button type="button" class="chip ${uiState.tenantFilter === 'aktif' ? 'active' : ''}" onclick="setTenantFilter('aktif')">Aktif <span class="chip-n">${counts.aktif}</span></button>
        <button type="button" class="chip ${uiState.tenantFilter === 'nonaktif' ? 'active' : ''}" onclick="setTenantFilter('nonaktif')">Nonaktif <span class="chip-n">${counts.nonaktif}</span></button>
      </div>
      <div id="tenantsContent">${renderTenantsContent()}</div>`;
  },

  payments() {
    const allMonths = [...new Set(payments.map(p => p.bulan))].sort().reverse();
    const list = payments.slice().reverse().filter(p => {
      if (uiState.paymentMonth !== 'all' && p.bulan !== uiState.paymentMonth) return false;
      if (uiState.paymentStatus !== 'all' && p.status !== uiState.paymentStatus) return false;
      return true;
    });
    const totalSum = list.filter(p => p.status === 'lunas').reduce((a, b) => a + Number(b.jumlah || 0), 0);

    return `
      <div class="toolbar">
        <select id="payMonthFilter" style="width:auto;min-width:165px" onchange="setPayMonth(this.value)">
          <option value="all" ${uiState.paymentMonth === 'all' ? 'selected' : ''}>Semua Bulan</option>
          ${allMonths.map(m => `<option value="${esc(m)}" ${uiState.paymentMonth === m ? 'selected' : ''}>${fmtMonth(m)}</option>`).join('')}
        </select>
        <div class="filter-bar" style="margin:0">
          <button type="button" class="chip ${uiState.paymentStatus === 'all' ? 'active' : ''}" onclick="setPayStatus('all')">Semua</button>
          <button type="button" class="chip ${uiState.paymentStatus === 'lunas' ? 'active' : ''}" onclick="setPayStatus('lunas')">Lunas</button>
          <button type="button" class="chip ${uiState.paymentStatus === 'belum' ? 'active' : ''}" onclick="setPayStatus('belum')">Belum</button>
        </div>
        <span class="sp"></span>
        <span class="panel-pill">Total Lunas: ${rp(totalSum)}</span>
        <button class="btn" onclick="addPayment()">${ICONS.plus} Catat Pembayaran</button>
      </div>
      <div class="panel">
        ${list.length ? `<div class="table-wrap"><table>
          <thead><tr><th>ID</th><th>Penghuni</th><th>Kamar</th><th>Bulan</th><th class="right">Jumlah</th><th>Status</th><th>Aksi</th></tr></thead>
          <tbody>
            ${list.map(p => {
              const tName = tenantName(p.tenant_id);
              return `<tr>
                <td class="mono" style="font-size:12px;color:var(--muted)">${esc(p.id)}</td>
                <td><span class="person-cell">${avatarHtml(tName)}<span style="font-weight:600">${esc(tName)}</span></span></td>
                <td><span class="room-tag">${esc(roomNo(p.room_id))}</span></td>
                <td style="color:var(--text-2)">${fmtMonth(p.bulan)}</td>
                <td class="right num" style="font-weight:700">${rp(p.jumlah)}</td>
                <td>${badge(p.status)}</td>
                <td class="act">
                  <button class="btn ghost sm" onclick="editPayment('${esc(p.id)}')">Edit</button>
                  <button class="btn danger sm" onclick="del('payments','${esc(p.id)}')">Hapus</button>
                </td>
              </tr>`;
            }).join('')}
          </tbody>
        </table></div>` : `<div class="empty-state"><h4>Belum ada data pembayaran</h4><p>Catat pembayaran baru atau pilih filter bulan lainnya.</p></div>`}
      </div>`;
  },

  arrears() {
    const b = uiState.arrearsMonth;
    const paid = new Set(payments.filter(p => p.bulan === b && p.status === 'lunas').map(p => p.tenant_id));
    const list = tenants.filter(t => t.status === 'aktif' && t.room_id && !paid.has(t.id)).map(t => {
      const r = rooms.find(x => x.id === t.room_id) || {};
      return { id: t.id, nama: t.nama, telepon: t.telepon, nomor: r.nomor || '-', tagihan: r.harga || 0, bulan: b };
    });
    const totalDue = list.reduce((a, x) => a + Number(x.tagihan || 0), 0);

    return `
      <div class="toolbar">
        <input id="bln" type="month" value="${esc(b)}" style="max-width:190px" onchange="setArrearsMonth(this.value)">
        <button class="btn ghost" onclick="setArrearsMonth($('#bln').value)">Tampilkan</button>
      </div>
      ${list.length ? `
        <div class="arrears-strip">
          <div><strong>${list.length} penghuni</strong> belum melunasi sewa bulan <strong>${fmtMonth(b)}</strong></div>
          <div class="arrears-total">Total: ${rp(totalDue)}</div>
        </div>
        <div class="panel"><div class="table-wrap"><table>
          <thead><tr><th>Penghuni</th><th>Telepon</th><th>Kamar</th><th class="right">Tagihan</th><th>Aksi</th></tr></thead>
          <tbody>
            ${list.map(x => `<tr>
              <td><span class="person-cell">${avatarHtml(x.nama)}<span style="font-weight:600">${esc(x.nama)}</span></span></td>
              <td class="num" style="color:var(--text-2)">${esc(x.telepon)}</td>
              <td><span class="room-tag">${esc(x.nomor)}</span></td>
              <td class="right num" style="font-weight:700;color:var(--bad-text)">${rp(x.tagihan)}</td>
              <td class="act">
                <button class="btn soft sm" onclick="quickPay('${esc(x.id)}','${esc(x.bulan)}')">${ICONS.check} Catat Lunas</button>
                <a class="btn wa sm" href="${waLink(x.telepon, x.nama, x.nomor, x.bulan, x.tagihan)}" target="_blank" rel="noopener">${ICONS.wa} WhatsApp</a>
              </td>
            </tr>`).join('')}
          </tbody>
        </table></div></div>
      ` : `
        <div class="panel"><div class="empty-state">
          <div class="empty-ico">${ICONS.check}</div>
          <h4>Semua penghuni sudah lunas!</h4>
          <p>Tidak ada tunggakan sewa untuk bulan ${fmtMonth(b)}.</p>
        </div></div>
      `}`;
  }
};

const meta = {
  dashboard: ['Dashboard', 'Ringkasan kamar, okupansi, dan pemasukan kos'],
  rooms: ['Daftar Kamar', 'Pantau status kamar, fasilitas, dan penghuni dalam satu tampilan'],
  tenants: ['Daftar Penghuni', 'Kelola data penghuni aktif, check-in, dan check-out'],
  payments: ['Pembayaran Sewa', 'Catatan transaksi sewa bulanan kos'],
  arrears: ['Daftar Penunggak', 'Pantau tagihan yang belum dibayar dan kirim pengingat'],
};

function renderTenantsContent() {
  const q = uiState.tenantQuery.trim().toLowerCase();
  const list = tenants.filter(t => {
    if (uiState.tenantFilter === 'aktif' && t.status !== 'aktif') return false;
    if (uiState.tenantFilter === 'nonaktif' && t.status === 'aktif') return false;
    if (q && !`${t.nama} ${t.telepon} ${roomNo(t.room_id)}`.toLowerCase().includes(q)) return false;
    return true;
  });
  return `<div class="panel">
    ${list.length ? `<div class="table-wrap"><table>
      <thead><tr><th>Penghuni</th><th>Telepon</th><th>Kamar</th><th>Tgl Masuk</th><th>Status</th><th>Aksi</th></tr></thead>
      <tbody>
        ${list.map(t => `<tr>
          <td><span class="person-cell">${avatarHtml(t.nama)}<span style="font-weight:600">${esc(t.nama)}</span></span></td>
          <td class="num" style="color:var(--text-2)">${esc(t.telepon)}</td>
          <td>${t.room_id ? `<span class="room-tag">${esc(roomNo(t.room_id))}</span>` : `<span class="room-tag empty">Belum ada</span>`}</td>
          <td class="num" style="color:var(--text-2)">${fmtDate(t.tgl_masuk)}</td>
          <td>${badge(t.status)}</td>
          <td class="act">
            <button class="btn ghost sm" onclick="editTenant('${esc(t.id)}')">Edit</button>
            ${t.room_id
              ? `<button class="btn ghost sm" onclick="checkout('${esc(t.id)}')">Check-out</button>`
              : `<button class="btn soft sm" onclick="checkin('${esc(t.id)}')">Check-in</button>`
            }
            <button class="btn danger sm" onclick="del('tenants','${esc(t.id)}')">Hapus</button>
          </td>
        </tr>`).join('')}
      </tbody>
    </table></div>` : `<div class="empty-state"><h4>Tidak ada penghuni ditemukan</h4><p>Coba ubah filter atau tambahkan penghuni baru.</p></div>`}
  </div>`;
}

// ---------- Filter & Studio Controls ----------
window.setRoomView = mode => { uiState.roomView = mode; render('rooms'); };
window.openRoomDesigner = id => {
  const r = rooms.find(x => x.id === id);
  if (!r) return;
  const layout = getRoomLayout(r);
  studio.roomId = id;
  studio.size = layout.size;
  studio.zones = { ...layout.zones };
  studio.cells = Object.fromEntries(Object.entries(layout.cells).map(([k, v]) => [k, { ...v }]));
  studio.hoverCell = null;
  studio.dirty = false;
  studio.painting = false;
  studio.erasing = false;
  render('roomDetail');
};

function markStudioDirty() {
  studio.dirty = true;
  const btn = $('#saveDenahBtn');
  if (btn) btn.innerHTML = `<span class="dirty-dot"></span> Simpan Denah`;
}

function updateHoverBadge(r, c) {
  const badgeEl = $('#hoverCoord');
  if (!badgeEl) return;
  if (r === null || c === null) {
    badgeEl.textContent = `Grid ${studio.size}×${studio.size}`;
    return;
  }
  const coordLabel = `${String.fromCharCode(65 + c)}${r + 1}`;
  const entry = normCell(studio.cells[`${r},${c}`]);
  const isBath = studio.zones[`${r},${c}`] === 'bath';
  const parts = [coordLabel];
  if (isBath) parts.push('K. Mandi');
  if (entry && ROOM_ITEM_MAP[entry.type]) {
    parts.push(`${ROOM_ITEM_MAP[entry.type].label} ${ROT_META[entry.rot].arrow}`);
  }
  badgeEl.textContent = parts.join(' · ');
}

function refresh2DCell(r, c) {
  const btn = document.querySelector(`#voxelFloor .vcell[data-r="${r}"][data-c="${c}"]`);
  if (!btn) return;
  const coord = `${r},${c}`;
  const entry = normCell(studio.cells[coord]);
  const isBath = studio.zones[coord] === 'bath';
  btn.className = ['vcell', isBath ? 'zone-bath' : '', entry ? `has-item item-${entry.type}` : ''].filter(Boolean).join(' ');
  const topEl = btn.querySelector('.v-top');
  if (topEl) topEl.innerHTML = renderCellInner(entry, isBath, r, c);
  const colLetter = String.fromCharCode(65 + c);
  const label = entry ? `${ROOM_ITEM_MAP[entry.type].label} (${ROT_META[entry.rot].name})` : (isBath ? 'Area Kamar Mandi' : 'Lantai Kamar Tidur');
  btn.title = `${colLetter}${r + 1}: ${label}`;
}

function rotateCellAt(r, c) {
  const coord = `${r},${c}`;
  const entry = normCell(studio.cells[coord]);
  if (!entry) return false;

  // For multi-tile merged items (bed / bathtub), rotate connected component together
  if (entry.type === 'bed' || entry.type === 'bathtub') {
    const visited = new Set([coord]);
    const queue = [[r, c]];
    const group = [];
    while (queue.length) {
      const [cr, cc] = queue.shift();
      group.push([cr, cc]);
      for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nr = cr + dr, nc = cc + dc, nk = `${nr},${nc}`;
        if (visited.has(nk)) continue;
        const nb = normCell(studio.cells[nk]);
        if (nb && nb.type === entry.type) {
          visited.add(nk);
          queue.push([nr, nc]);
        }
      }
    }
    const rows = group.map(p => p[0]), cols = group.map(p => p[1]);
    const spanR = Math.max(...rows) - Math.min(...rows) + 1;
    const spanC = Math.max(...cols) - Math.min(...cols) + 1;
    let nextRot;
    if (spanR > spanC) {
      // Strictly vertical (1x2): toggle cleanly between South (0) and North (2)
      nextRot = (entry.rot === 2 || entry.rot === 3) ? 0 : 2;
    } else if (spanC > spanR) {
      // Strictly horizontal (2x1): toggle cleanly between East (1) and West (3)
      nextRot = (entry.rot === 2 || entry.rot === 3) ? 1 : 3;
    } else {
      nextRot = (entry.rot + 1) % 4;
    }
    group.forEach(([cr, cc]) => {
      studio.cells[`${cr},${cc}`] = { type: entry.type, rot: nextRot };
      refresh2DCell(cr, cc);
    });
  } else {
    const nextRot = (entry.rot + 1) % 4;
    studio.cells[coord] = { type: entry.type, rot: nextRot };
    refresh2DCell(r, c);
  }

  markStudioDirty();
  updateHoverBadge(r, c);
  if (!studio.flat && studio.viewer3d) {
    studio.viewer3d.update(studio.size, studio.zones, studio.cells, studio.brushRot);
  }
  return true;
}

function applyStudioCellChange(r, c, forceErase = false, isDrag = false) {
  const coord = `${r},${c}`;
  const brush = forceErase ? 'empty' : studio.brush;
  let changed = false;

  if (brush === 'rotate') {
    if (isDrag) return false;
    return rotateCellAt(r, c);
  }

  if (brush === 'zone_bath') {
    if (studio.zones[coord] !== 'bath') {
      studio.zones[coord] = 'bath';
      changed = true;
    }
  } else if (brush === 'zone_bedroom') {
    if (studio.zones[coord]) {
      delete studio.zones[coord];
      changed = true;
    }
  } else if (brush === 'empty') {
    if (studio.cells[coord]) {
      delete studio.cells[coord];
      changed = true;
    } else if (studio.zones[coord]) {
      // If tile has no furniture left, second erase clears the bathroom floor zone too
      delete studio.zones[coord];
      changed = true;
    }
  } else if (FURNITURE_KEYS.has(brush)) {
    const prev = normCell(studio.cells[coord]);
    if (!isDrag && prev && prev.type === brush) {
      // Clicking an identical item spins it 90° on the spot!
      return rotateCellAt(r, c);
    }
    if (!prev || prev.type !== brush || prev.rot !== studio.brushRot) {
      studio.cells[coord] = { type: brush, rot: studio.brushRot };
      changed = true;
    }
  }

  if (!changed) return false;
  refresh2DCell(r, c);
  const inv = $('#studioInv');
  if (inv) inv.innerHTML = renderStudioInventoryHtml();
  updateHoverBadge(r, c);
  markStudioDirty();
  return true;
}

function paintStudioCell(btn, forceErase = false, isDrag = false) {
  if (!btn) return;
  const r = Number(btn.dataset.r);
  const c = Number(btn.dataset.c);
  applyStudioCellChange(r, c, forceErase, isDrag);
}

function mountStudio3D() {
  disposeRoom3D();
  const stage = $('#room3dStage');
  if (!stage) return;

  let mounted = false;
  const startMount = () => {
    const el = $('#room3dStage');
    if (mounted || !el || current !== 'roomDetail' || studio.flat || !window.Room3D) return;
    mounted = true;
    try {
      studio.viewer3d = window.Room3D.mount(el, {
        size: studio.size,
        zones: studio.zones,
        cells: studio.cells,
        brushRot: studio.brushRot,
        brush: studio.brush,
        onCellHover(r, c) {
          studio.hoverCell = r === null ? null : { r, c };
          updateHoverBadge(r, c);
        },
        onCellClick(r, c, isRight) {
          if (applyStudioCellChange(r, c, isRight, false) && studio.viewer3d) {
            studio.viewer3d.update(studio.size, studio.zones, studio.cells, studio.brushRot);
          }
        },
      });
    } catch (err) {
      el.innerHTML = `<div class="webgl-loading"><div><p style="margin:0 0 10px">WebGL tidak tersedia di browser ini.</p><button type="button" class="btn soft sm" onclick="setStudioFlat(true)">Buka Denah Atas (2D)</button></div></div>`;
    }
  };

  if (window.Room3D) {
    startMount();
  } else {
    window.addEventListener('room3d-ready', startMount, { once: true });
    setTimeout(() => {
      const el = $('#room3dStage');
      if (!mounted && el && current === 'roomDetail' && !studio.flat && !window.Room3D) {
        el.innerHTML = `<div class="webgl-loading"><div><p style="margin:0 0 10px">Gagal memuat modul 3D dari CDN (periksa koneksi internet).</p><button type="button" class="btn soft sm" onclick="setStudioFlat(true)">Buka Denah Atas (2D)</button></div></div>`;
      }
    }, 6500);
  }
}

function wireStudioEvents() {
  if (!studio.flat) {
    mountStudio3D();
    return;
  }
  disposeRoom3D();
  const floor = $('#voxelFloor');
  if (!floor) return;

  floor.oncontextmenu = ev => ev.preventDefault();
  floor.onmouseleave = () => {
    studio.hoverCell = null;
    updateHoverBadge(null, null);
  };
  floor.querySelectorAll('.vcell').forEach(btn => {
    const r = Number(btn.dataset.r);
    const c = Number(btn.dataset.c);

    btn.onmousedown = ev => {
      ev.preventDefault();
      if (ev.button === 2) {
        studio.erasing = true;
        studio.painting = false;
        paintStudioCell(btn, true, false);
      } else if (ev.button === 0) {
        studio.painting = true;
        studio.erasing = false;
        paintStudioCell(btn, false, false);
      }
    };
    btn.onmouseenter = () => {
      studio.hoverCell = { r, c };
      updateHoverBadge(r, c);
      if (studio.painting) paintStudioCell(btn, false, true);
      else if (studio.erasing) paintStudioCell(btn, true, true);
    };
  });
}

window.resetRoom3DCamera = () => {
  if (studio.viewer3d) studio.viewer3d.resetCamera();
};

window.rotateStudioBrush = () => {
  studio.brushRot = (studio.brushRot + 1) % 4;
  const info = ROT_META[studio.brushRot];
  const ar = $('#rotArrow'), lb = $('#rotLabel');
  if (ar) ar.textContent = info.arrow;
  if (lb) lb.textContent = info.name;
  if (studio.viewer3d) studio.viewer3d.setBrushRot(studio.brushRot);
};

window.setStudioBrush = key => {
  studio.brush = key;
  document.querySelectorAll('#brushGrid .brush-btn').forEach(b => b.classList.toggle('active', b.dataset.brush === key));
  const lbl = $('#activeBrushName');
  if (lbl && ROOM_ITEM_MAP[key]) lbl.textContent = ROOM_ITEM_MAP[key].label;
  if (studio.viewer3d) studio.viewer3d.setHoverStyle(key);
};

window.setStudioFlat = flat => {
  const next = !!flat;
  if (studio.flat === next) return;
  studio.flat = next;
  render('roomDetail');
};

window.setStudioSize = sz => {
  if (studio.size === sz) return;
  studio.size = sz;
  const nextCells = {}, nextZones = {};
  Object.entries(studio.cells).forEach(([k, v]) => {
    const [r, c] = k.split(',').map(Number);
    if (r < sz && c < sz) nextCells[k] = v;
  });
  Object.entries(studio.zones).forEach(([k, v]) => {
    const [r, c] = k.split(',').map(Number);
    if (r < sz && c < sz) nextZones[k] = v;
  });
  studio.cells = nextCells;
  studio.zones = nextZones;
  studio.dirty = true;
  if (!studio.flat && studio.viewer3d) {
    studio.viewer3d.update(studio.size, studio.zones, studio.cells, studio.brushRot);
    document.querySelectorAll('.size-pill').forEach(p => p.classList.toggle('active', p.textContent.startsWith(String(sz))));
    const gcl = $('#gridCountLbl');
    if (gcl) gcl.textContent = `${sz * sz} kotak`;
    const inv = $('#studioInv');
    if (inv) inv.innerHTML = renderStudioInventoryHtml();
    updateHoverBadge(null, null);
    markStudioDirty();
  } else {
    render('roomDetail');
  }
};

window.applyStudioPreset = kind => {
  if (kind === 'clear') {
    studio.cells = {};
    studio.zones = {};
  } else {
    const tpl = defaultRoomLayout(kind);
    studio.size = tpl.size;
    studio.zones = { ...tpl.zones };
    studio.cells = Object.fromEntries(Object.entries(tpl.cells).map(([k, v]) => [k, { ...v }]));
  }
  studio.dirty = true;
  if (!studio.flat && studio.viewer3d) {
    studio.viewer3d.update(studio.size, studio.zones, studio.cells, studio.brushRot);
    document.querySelectorAll('.size-pill').forEach(p => p.classList.toggle('active', p.textContent.startsWith(String(studio.size))));
    const gcl = $('#gridCountLbl');
    if (gcl) gcl.textContent = `${studio.size * studio.size} kotak`;
    const inv = $('#studioInv');
    if (inv) inv.innerHTML = renderStudioInventoryHtml();
    updateHoverBadge(null, null);
    markStudioDirty();
  } else {
    render('roomDetail');
  }
};

window.saveStudioLayout = async () => {
  const r = rooms.find(x => x.id === studio.roomId);
  if (!r) return;
  const btn = $('#saveDenahBtn');
  if (btn) { btn.disabled = true; btn.textContent = 'Menyimpan...'; }
  try {
    const payload = JSON.stringify({ size: studio.size, zones: studio.zones, cells: studio.cells });
    await api('/rooms/' + r.id, 'PUT', { layout_json: payload });
    r.layout_json = payload;
    studio.dirty = false;
    toast(`Denah Kamar ${r.nomor} berhasil disimpan`);
    if (btn) btn.innerHTML = `${ICONS.check} Simpan Denah`;
  } catch (e) {
    toast(e.message || 'Gagal menyimpan denah', 'bad');
    if (btn) btn.innerHTML = `<span class="dirty-dot"></span> Simpan Denah`;
  } finally {
    if (btn) btn.disabled = false;
  }
};
window.setRoomFilter = f => { uiState.roomFilter = f; render('rooms'); };
window.setTenantFilter = f => { uiState.tenantFilter = f; render('tenants'); };
window.setPayMonth = m => { uiState.paymentMonth = m; render('payments'); };
window.setPayStatus = s => { uiState.paymentStatus = s; render('payments'); };
window.setArrearsMonth = m => { uiState.arrearsMonth = m || localYearMonth(); render('arrears'); };

// ---------- CRUD Actions ----------
const roomFields = [
  { key: 'nomor', label: 'Nomor Kamar', placeholder: 'Mis. 107' },
  { key: 'tipe', label: 'Tipe Fasilitas', options: [['AC', 'AC'], ['Kipas', 'Kipas']] },
  { key: 'harga', label: 'Harga / bulan (Rp)', type: 'number', min: 0, placeholder: '1500000' },
];
const tenantFields = [
  { key: 'nama', label: 'Nama Penghuni', placeholder: 'Nama lengkap' },
  { key: 'telepon', label: 'Nomor Telepon / WhatsApp', placeholder: '0812xxxxxxxx' },
];
const payFields = () => [
  { key: 'tenant_id', label: 'Penghuni', options: tenants.filter(t => t.status === 'aktif' && t.room_id).map(t => [t.id, `${t.nama} (Kamar ${roomNo(t.room_id)})`]) },
  { key: 'bulan', label: 'Bulan', type: 'month' },
];

window.addRoom = () => openForm('Tambah Kamar', roomFields, { tipe: 'AC' }, async d => {
  await api('/rooms', 'POST', d);
  toast(`Kamar ${d.nomor} berhasil ditambahkan`);
});
window.editRoom = id => {
  const r = rooms.find(x => x.id === id);
  if (!r) return;
  openForm(`Edit Kamar ${r.nomor}`, roomFields, r, async d => {
    await api('/rooms/' + id, 'PUT', d);
    toast(`Kamar ${d.nomor} berhasil diperbarui`);
  });
};
window.addTenant = () => openForm('Tambah Penghuni', tenantFields, {}, async d => {
  await api('/tenants', 'POST', d);
  toast(`Penghuni ${d.nama} berhasil ditambahkan`);
});
window.editTenant = id => {
  const t = tenants.find(x => x.id === id);
  if (!t) return;
  openForm('Edit Penghuni', tenantFields, t, async d => {
    await api('/tenants/' + id, 'PUT', d);
    toast(`Data ${d.nama} berhasil diperbarui`);
  });
};
window.addPayment = () => {
  if (!tenants.some(t => t.status === 'aktif' && t.room_id)) {
    toast('Belum ada penghuni aktif yang menempati kamar', 'bad');
    return;
  }
  openForm('Catat Pembayaran', payFields(), { bulan: localYearMonth() }, async d => {
    await api('/payments', 'POST', d);
    toast('Pembayaran berhasil dicatat');
  });
};
window.editPayment = id => {
  const p = payments.find(x => x.id === id);
  if (!p) return;
  openForm(`Edit Pembayaran ${id}`, [
    { key: 'jumlah', label: 'Jumlah (Rp)', type: 'number', min: 0 },
    { key: 'status', label: 'Status', options: [['lunas', 'Lunas'], ['belum', 'Belum']] },
  ], p, async d => {
    await api('/payments/' + id, 'PUT', { jumlah: Number(d.jumlah), status: d.status });
    toast(`Pembayaran ${id} diperbarui`);
  });
};
window.checkin = id => {
  const t = tenants.find(x => x.id === id);
  const nama = t ? t.nama : 'Penghuni';
  const opts = emptyRoomOpts();
  if (!opts.length) {
    toast('Semua kamar saat ini sedang terisi', 'bad');
    return;
  }
  openForm(`Check-in ${nama}`, [{ key: 'room_id', label: 'Pilih Kamar Kosong', options: opts }], {}, async d => {
    await api(`/tenants/${id}/checkin`, 'POST', d);
    toast(`${nama} berhasil check-in`);
  }, 'Check-in');
};
window.checkinToRoom = roomId => {
  const r = rooms.find(x => x.id === roomId);
  if (!r) return;
  const opts = idleTenantOpts();
  if (!opts.length) {
    toast('Tambahkan penghuni terlebih dahulu sebelum check-in', 'bad');
    return;
  }
  openForm(`Check-in ke Kamar ${r.nomor}`, [{ key: 'tenant_id', label: 'Pilih Penghuni', options: opts }], {}, async d => {
    await api(`/tenants/${d.tenant_id}/checkin`, 'POST', { room_id: roomId });
    toast(`Berhasil check-in ke Kamar ${r.nomor}`);
  }, 'Check-in');
};
window.checkout = id => {
  const t = tenants.find(x => x.id === id);
  const nama = t ? t.nama : 'penghuni ini';
  openConfirm(
    'Check-out Penghuni',
    `Keluarkan ${nama} dari kamarnya? Status kamar akan kembali menjadi kosong.`,
    'Ya, Check-out',
    'danger',
    async () => {
      await api(`/tenants/${id}/checkout`, 'POST');
      toast(`${nama} berhasil check-out`);
      await render(current, true);
    }
  );
};
window.quickPay = (tenantId, bulan) => {
  const t = tenants.find(x => x.id === tenantId);
  const nama = t ? t.nama : tenantId;
  openConfirm(
    'Catat Pembayaran Lunas',
    `Tandai tagihan sewa ${nama} untuk bulan ${fmtMonth(bulan)} sebagai lunas?`,
    'Catat Lunas',
    '',
    async () => {
      await api('/payments', 'POST', { tenant_id: tenantId, bulan });
      toast(`Pembayaran ${nama} (${fmtMonth(bulan)}) tercatat lunas`);
      await render(current, true);
    }
  );
};
window.del = (k, id) => {
  let label = id;
  if (k === 'rooms') {
    const r = rooms.find(x => x.id === id);
    if (r) label = `Kamar ${r.nomor}`;
  } else if (k === 'tenants') {
    const t = tenants.find(x => x.id === id);
    if (t) label = t.nama;
  } else if (k === 'payments') {
    label = `Pembayaran ${id}`;
  }
  openConfirm(
    'Hapus Data',
    `Yakin ingin menghapus ${label}? Tindakan ini tidak dapat dibatalkan.`,
    'Hapus',
    'danger',
    async () => {
      await api(`/${k}/${id}`, 'DELETE');
      toast(`${label} berhasil dihapus`);
      await render(current, true);
    }
  );
};

// ---------- Mobile Drawer ----------
function closeDrawer() {
  $('#sidebar').classList.remove('open');
  $('#sideBackdrop').classList.remove('show');
}
$('#menuBtn').onclick = () => {
  $('#sidebar').classList.toggle('open');
  $('#sideBackdrop').classList.toggle('show');
};
$('#sideBackdrop').onclick = closeDrawer;

// ---------- Render Loop ----------
function skeletonHtml() {
  return `<div class="skel-grid">
    <div class="skel kpi"></div><div class="skel kpi"></div>
    <div class="skel kpi"></div><div class="skel kpi"></div>
  </div>
  <div class="grid2"><div class="skel box"></div><div class="skel box"></div></div>`;
}

function wireSearchInputs() {
  const rs = $('#roomSearch');
  if (rs) {
    rs.oninput = e => {
      uiState.roomQuery = e.target.value;
      const box = $('#roomsContent');
      if (box) box.innerHTML = renderRoomsContent();
    };
  }
  const ts = $('#tenantSearch');
  if (ts) {
    ts.oninput = e => {
      uiState.tenantQuery = e.target.value;
      const box = $('#tenantsContent');
      if (box) box.innerHTML = renderTenantsContent();
    };
  }
}

window.requestNavigate = targetView => {
  if (current === 'roomDetail' && studio.dirty) {
    openConfirm(
      'Perubahan Denah Belum Disimpan',
      'Denah kamar ini memiliki perubahan yang belum disimpan. Keluar tanpa menyimpan?',
      'Keluar Tanpa Simpan',
      'danger',
      async () => {
        studio.dirty = false;
        await render(targetView);
      }
    );
    return;
  }
  render(targetView);
};

window.render = async (v, force = false) => {
  if (v !== 'roomDetail') disposeRoom3D();
  current = v;
  const activeNav = v === 'roomDetail' ? 'rooms' : v;
  if (history.replaceState) {
    const hash = v === 'roomDetail' && studio.roomId ? `#room-${studio.roomId}` : `#${v}`;
    history.replaceState(null, '', hash);
  }
  closeDrawer();
  document.querySelectorAll('#nav a[data-v]').forEach(a => a.classList.toggle('active', a.dataset.v === activeNav));

  if (!loaded) {
    $('#view').innerHTML = skeletonHtml();
  }
  try {
    await load(force);
    if (v === 'roomDetail') {
      const r = rooms.find(x => x.id === studio.roomId);
      $('#title').textContent = r ? `Denah Kamar ${r.nomor}` : 'Denah Kamar';
      $('#subtitle').textContent = 'Atur tata letak furnitur kamar seperti kanvas grid (3D Isometrik / Denah Atas)';
    } else {
      const [title, sub] = meta[v] || ['Dashboard', ''];
      $('#title').textContent = title;
      $('#subtitle').textContent = sub;
    }
    $('#view').innerHTML = views[v]();
    wireSearchInputs();
    if (v === 'roomDetail') wireStudioEvents();
  } catch (e) {
    $('#view').innerHTML = `<div class="panel"><div class="msg">${esc(e.message || 'Gagal memuat data')}</div></div>`;
  }
};

document.querySelectorAll('#nav a[data-v]').forEach(a => { a.onclick = () => requestNavigate(a.dataset.v); });
$('#logout').onclick = () => {
  localStorage.clear();
  location.href = 'index.html';
};

if (token) {
  const userName = localStorage.getItem('nama') || 'Pemilik Kos';
  $('#who').textContent = userName;
  $('#whoAv').textContent = initials(userName);
  $('#todayDate').textContent = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });

  const initialHash = location.hash.replace('#', '');
  if (initialHash.startsWith('room-')) {
    const rid = initialHash.slice(5);
    load(true).then(() => {
      if (rooms.some(x => x.id === rid)) openRoomDesigner(rid);
      else render('rooms');
    }).catch(() => render('rooms'));
  } else {
    const initialView = ['dashboard', 'rooms', 'tenants', 'payments', 'arrears'].includes(initialHash) ? initialHash : 'dashboard';
    render(initialView);
  }
}
