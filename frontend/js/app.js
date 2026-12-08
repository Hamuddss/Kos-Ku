// KOS-KU frontend - komunikasi ke backend memakai HTTP (fetch + JSON)
const token = localStorage.getItem('token');
if (!token) location.href = 'index.html';
const rp = n => 'Rp' + Number(n || 0).toLocaleString('id-ID');
const $ = s => document.querySelector(s);
let rooms = [], tenants = [], payments = [];

async function api(path, method = 'GET', body) {
  const r = await fetch(API_BASE + path, {method, headers: {'Content-Type': 'application/json', Authorization: 'Bearer ' + token},
    body: body ? JSON.stringify(body) : undefined});
  const d = await r.json().catch(() => ({}));
  if (r.status === 401) { localStorage.clear(); location.href = 'index.html'; }
  if (!r.ok) throw new Error(d.error || 'Terjadi kesalahan');
  return d;
}
const load = async () => { [rooms, tenants, payments] = await Promise.all([api('/rooms'), api('/tenants'), api('/payments')]); };
const roomNo = id => (rooms.find(r => r.id === id) || {}).nomor || '-';
const tenantName = id => (tenants.find(t => t.id === id) || {}).nama || '-';
const badge = s => `<span class="badge ${['terisi','aktif','lunas'].includes(s) ? 'ok' : s === 'kosong' ? 'gray' : 'bad'}">${s}</span>`;

// ---------- Modal form generik ----------
function openForm(title, fields, values, onSave) {
  $('#mTitle').textContent = title; $('#mMsg').textContent = '';
  $('#mBody').innerHTML = fields.map(f => `<label>${f.label}</label>` + (f.options
    ? `<select id="f_${f.key}">${f.options.map(o => `<option value="${o[0]}" ${values[f.key] === o[0] ? 'selected' : ''}>${o[1]}</option>`).join('')}</select>`
    : `<input id="f_${f.key}" type="${f.type || 'text'}" value="${values[f.key] ?? ''}">`)).join('');
  $('#modalBg').classList.add('show');
  $('#mOk').onclick = async () => {
    const data = {}; fields.forEach(f => data[f.key] = $('#f_' + f.key).value);
    try { await onSave(data); $('#modalBg').classList.remove('show'); render(current); } catch (e) { $('#mMsg').textContent = e.message; }
  };
}
$('#mCancel').onclick = () => $('#modalBg').classList.remove('show');
const emptyRoomOpts = () => rooms.filter(r => r.status === 'kosong').map(r => [r.id, `${r.nomor} (${r.tipe})`]);

// ---------- View ----------
const views = {
  async dashboard() {
    const s = await api('/stats');
    const max = Math.max(...Object.values(s.pendapatan_per_bulan), 1);
    const months = Object.entries(s.pendapatan_per_bulan).slice(-6);
    return `<div class="cards">
      <div class="card pri"><div class="lbl">Total Kamar</div><div class="val">${s.total_kamar}</div></div>
      <div class="card good"><div class="lbl">Terisi</div><div class="val">${s.terisi}</div></div>
      <div class="card amb"><div class="lbl">Kosong</div><div class="val">${s.kosong}</div></div>
      <div class="card warn"><div class="lbl">Menunggak (${s.bulan})</div><div class="val">${s.menunggak}</div></div></div>
      <div class="grid2">
      <div class="panel"><h3>Pendapatan per Bulan</h3><div class="chart">${months.map(([m, v]) =>
        `<div class="bar"><b>${(v / 1e6).toFixed(1)}jt</b><div style="height:${v / max * 100}%"></div><small>${m.slice(5)}/${m.slice(2, 4)}</small></div>`).join('')}</div></div>
      <div class="panel"><h3>Pembayaran Terbaru</h3><table><tr><th>Penghuni</th><th>Kamar</th><th>Bulan</th><th>Jumlah</th></tr>
        ${s.pembayaran_terbaru.map(p => `<tr><td>${p.nama}</td><td>${p.nomor}</td><td>${p.bulan}</td><td>${rp(p.jumlah)}</td></tr>`).join('')}</table></div></div>`;
  },
  async rooms() {
    const q = ($('#q') || {}).value || '';
    const list = rooms.filter(r => (r.nomor + r.tipe).toLowerCase().includes(q.toLowerCase()));
    return `<div class="toolbar"><input id="q" placeholder="Cari nomor kamar / tipe..." value="${q}"><button class="btn ghost" onclick="render('rooms')">Cari</button>
      <span class="sp"></span><button class="btn sec" onclick="addRoom()">+ Tambah Kamar</button></div>
      <div class="panel"><table><tr><th>No</th><th>Tipe</th><th>Harga</th><th>Status</th><th>Penghuni</th><th>Aksi</th></tr>
      ${list.map(r => { const t = tenants.find(t => t.room_id === r.id); return `<tr><td>${r.nomor}</td><td>${r.tipe}</td><td>${rp(r.harga)}</td>
      <td>${badge(r.status)}</td><td>${t ? t.nama : '-'}</td><td class="act"><button class="btn ghost sm" onclick="editRoom('${r.id}')">Edit</button>
      <button class="btn danger sm" onclick="del('rooms','${r.id}')">Hapus</button></td></tr>`; }).join('')}</table></div>`;
  },
  async tenants() {
    return `<div class="toolbar"><span class="sp"></span><button class="btn sec" onclick="addTenant()">+ Tambah Penghuni</button></div>
      <div class="panel"><table><tr><th>Nama</th><th>Telepon</th><th>Kamar</th><th>Masuk</th><th>Status</th><th>Aksi</th></tr>
      ${tenants.map(t => `<tr><td>${t.nama}</td><td>${t.telepon}</td><td>${roomNo(t.room_id)}</td><td>${t.tgl_masuk}</td><td>${badge(t.status)}</td>
      <td class="act"><button class="btn ghost sm" onclick="editTenant('${t.id}')">Edit</button>
      ${t.room_id ? `<button class="btn ghost sm" onclick="checkout('${t.id}')">Check-out</button>` : `<button class="btn ghost sm" onclick="checkin('${t.id}')">Check-in</button>`}
      <button class="btn danger sm" onclick="del('tenants','${t.id}')">Hapus</button></td></tr>`).join('')}</table></div>`;
  },
  async payments() {
    return `<div class="toolbar"><span class="sp"></span><button class="btn sec" onclick="addPayment()">+ Catat Pembayaran</button></div>
      <div class="panel"><table><tr><th>ID</th><th>Penghuni</th><th>Kamar</th><th>Bulan</th><th>Jumlah</th><th>Status</th><th>Aksi</th></tr>
      ${payments.slice().reverse().map(p => `<tr><td>${p.id}</td><td>${tenantName(p.tenant_id)}</td><td>${roomNo(p.room_id)}</td><td>${p.bulan}</td>
      <td>${rp(p.jumlah)}</td><td>${badge(p.status)}</td><td class="act"><button class="btn ghost sm" onclick="editPayment('${p.id}')">Edit</button>
      <button class="btn danger sm" onclick="del('payments','${p.id}')">Hapus</button></td></tr>`).join('')}</table></div>`;
  },
  async arrears() {
    const b = ($('#bln') || {}).value || new Date().toISOString().slice(0, 7);
    const a = await api('/arrears?bulan=' + b);
    return `<div class="toolbar"><input id="bln" type="month" value="${b}" style="max-width:180px"><button class="btn ghost" onclick="render('arrears')">Tampilkan</button></div>
      <div class="panel"><table><tr><th>Penghuni</th><th>Telepon</th><th>Kamar</th><th>Tagihan</th><th>Bulan</th></tr>
      ${a.map(x => `<tr><td>${x.nama}</td><td>${x.telepon}</td><td>${x.nomor}</td><td>${rp(x.tagihan)}</td><td>${x.bulan}</td></tr>`).join('') || '<tr><td colspan="5">Tidak ada penunggak</td></tr>'}</table></div>`;
  }
};
const titles = {dashboard: 'Dashboard', rooms: 'Daftar Kamar', tenants: 'Daftar Penghuni', payments: 'Pembayaran Sewa', arrears: 'Daftar Penunggak'};

// ---------- Aksi ----------
const roomFields = [{key: 'nomor', label: 'Nomor Kamar'}, {key: 'tipe', label: 'Tipe', options: [['AC', 'AC'], ['Kipas', 'Kipas']]}, {key: 'harga', label: 'Harga / bulan', type: 'number'}];
const tenantFields = [{key: 'nama', label: 'Nama'}, {key: 'telepon', label: 'Telepon'}];
const payFields = () => [{key: 'tenant_id', label: 'Penghuni', options: tenants.filter(t => t.status === 'aktif').map(t => [t.id, `${t.nama} (kamar ${roomNo(t.room_id)})`])},
  {key: 'bulan', label: 'Bulan', type: 'month'}];
window.addRoom = () => openForm('Tambah Kamar', roomFields, {}, d => api('/rooms', 'POST', d));
window.editRoom = id => openForm('Edit Kamar', roomFields, rooms.find(r => r.id === id), d => api('/rooms/' + id, 'PUT', d));
window.addTenant = () => openForm('Tambah Penghuni', tenantFields, {}, d => api('/tenants', 'POST', d));
window.editTenant = id => openForm('Edit Penghuni', tenantFields, tenants.find(t => t.id === id), d => api('/tenants/' + id, 'PUT', d));
window.addPayment = () => openForm('Catat Pembayaran', payFields(), {bulan: new Date().toISOString().slice(0, 7)}, d => api('/payments', 'POST', d));
window.editPayment = id => openForm('Edit Pembayaran', [{key: 'jumlah', label: 'Jumlah', type: 'number'}, {key: 'status', label: 'Status', options: [['lunas', 'lunas'], ['belum', 'belum']]}],
  payments.find(p => p.id === id), d => api('/payments/' + id, 'PUT', {jumlah: Number(d.jumlah), status: d.status}));
window.checkin = id => openForm('Check-in ke Kamar Kosong', [{key: 'room_id', label: 'Kamar', options: emptyRoomOpts()}], {}, d => api(`/tenants/${id}/checkin`, 'POST', d));
window.checkout = async id => { if (confirm('Check-out penghuni ini?')) { await api(`/tenants/${id}/checkout`, 'POST'); render(current); } };
window.del = async (k, id) => { if (!confirm('Hapus data ini?')) return; try { await api(`/${k}/${id}`, 'DELETE'); render(current); } catch (e) { alert(e.message); } };

let current = 'dashboard';
window.render = async v => {
  current = v;
  document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('active', a.dataset.v === v));
  $('#title').textContent = titles[v];
  try {
    await load();
    $('#view').innerHTML = await views[v]();
  } catch (e) {
    $('#view').innerHTML = `<div class="panel"><div class="msg">${e.message || 'Gagal memuat data'}</div></div>`;
  }
};
document.querySelectorAll('#nav a').forEach(a => a.onclick = () => render(a.dataset.v));
$('#logout').onclick = () => { localStorage.clear(); location.href = 'index.html'; };
$('#who').textContent = localStorage.getItem('nama') || '';
render('dashboard');
