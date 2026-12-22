/* ===== Frontend Blessing Futsal (Hybrid Hero Banner + 3-Col Grid) ===== */
const HOURS=[...Array(15)].map((_,i)=>8+i); // 08:00 - 22:00
const COURTS=[1,2,3];
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rp=n=>'Rp '+Number(n||0).toLocaleString('id-ID');
const hh=h=>String(h).padStart(2,'0')+':00';
const today=()=>new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
const fmtD=d=>new Date(d+'T00:00').toLocaleDateString('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
function ld(k,def){try{const v=localStorage.getItem(k);return v?JSON.parse(v):def}catch(e){return def}}
function sv(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
const SESS=ld('bf_session',{});
let S={
  profile:{nama:'Blessing Futsal Purwakarta',alamat:'Purwakarta, Jawa Barat',wa:'',buka:'08.00 - 23.00 WIB',harga:100000,rek:'',desk:''},
  bookings:[],av:{},token:SESS.token||null,user:SESS.role==='pelanggan'?SESS.user:null,admin:SESS.role==='admin',
  authMode:'login',role:'pelanggan',page:'home',pre:{},adminTab:'booking',jd:today(),q:'',busy:false
};
const save=()=>sv('bf_session',{token:S.token,role:S.admin?'admin':S.user?'pelanggan':null,user:S.user});

/* ===== Komunikasi Backend ===== */
async function api(path,opt={}){
  const h={'Content-Type':'application/json'};if(S.token)h.Authorization='Bearer '+S.token;
  let r;try{r=await fetch('/api/'+path,{method:opt.method||'GET',headers:h,body:opt.body?JSON.stringify(opt.body):undefined})}
  catch(e){throw new Error('Tidak dapat terhubung ke server.')}
  const d=await r.json().catch(()=>({}));
  if(r.status===401&&S.token){S.token=null;S.user=null;S.admin=false;S.bookings=[];save();render()}
  if(!r.ok)throw new Error(d.error||'Terjadi kesalahan pada server.');
  return d;
}
async function loadProfile(){try{S.profile=await api('profile')}catch(e){}}
async function loadBookings(){if(!S.token)return;try{S.bookings=(await api('bookings')).bookings}catch(e){}}
async function loadAv(d){try{S.av[d]=(await api('availability?date='+d)).slots}catch(e){S.av[d]=[]}}
function need(){
  const d=S.page==='home'?today():(S.page==='jadwal'||(S.page==='admin'&&S.adminTab==='jadwal'))?S.jd:null;
  if(d&&S.av[d]===undefined){S.av[d]=null;loadAv(d).then(render)}
}
const lbl=s=>s==='free'?'Kosong':s==='full'?'Terisi':s==='ld'?'...':'Tutup';

/* ===== Logika Inti ===== */
function cellState(date,court,h){
  const a=S.av[date];if(!a)return 'ld';
  const x=a.find(v=>v.court===court&&v.hour===h);
  return x?(x.blocked?'blk':'full'):'free';
}
const total=b=>b.dur*(b.harga??S.profile.harga);
const payTag=b=>b.status==='Batal'?'Batal':b.bayar>=total(b)?'Lunas':b.bayar>0?'DP':'Belum';
const payLbl={Belum:'Belum Bayar',DP:'DP',Lunas:'Lunas',Batal:'Dibatalkan'};

/* Helper fleksibel untuk membaca & menormalisasi bukti transfer */
const getBukti=b=>{
  const v=(b&&b.klaim&&b.klaim.bukti)||(b&&b.klaim&&b.klaim.buktiTransfer)||(b&&b.bukti)||'';
  if(typeof v!=='string'||!v.trim())return '';
  const s=v.trim();
  if(s.startsWith('data:image/')||s.startsWith('http://')||s.startsWith('https://')||s.startsWith('/'))return s;
  // Jika tersimpan sebagai base64 mentah tanpa prefix
  const mime=s.startsWith('iVBOR')?'image/png':'image/jpeg';
  return `data:${mime};base64,${s}`;
};

/* ===== Navigasi ===== */
function go(p,pre){S.page=p;S.pre=pre||{};render();scrollTo(0,0);if(S.token&&(p==='riwayat'||p==='admin'))loadBookings().then(render)}
function render(){
  if(S.admin)S.page='admin';
  $('who').innerHTML=S.admin
    ?'<span>Admin</span><a onclick="logout()">KELUAR</a>'
    :S.user
    ?'<span class="lnk">'+esc(S.user.nama)+'</span><a onclick="logout()">KELUAR</a>'
    :'<a onclick="S.authMode=\'login\';S.role=\'pelanggan\';go(\'auth\')">MASUK</a><button class="sm" onclick="S.authMode=\'daftar\';go(\'auth\')">DAFTAR</button>';
  const items=S.admin
    ?[]
    :[['home','Beranda'],['jadwal','Jadwal'],['booking','Booking'],['riwayat','Pesanan']];
  $('tnav').style.display=S.admin?'none':'';
  $('tnav').innerHTML=items.map(i=>`<a class="${S.page===i[0]?'on':''}" onclick="go('${i[0]}')">${i[1]==='Jadwal'?'Cari Lapangan':i[1]==='Pesanan'?'Pesanan Saya':i[1]}</a>`).join('');
  $('nav').innerHTML=items.map(i=>`<a class="${S.page===i[0]?'on':''}" onclick="go('${i[0]}')">${i[1]}</a>`).join('');
  $('app').innerHTML=({home,profil,jadwal,booking,riwayat,admin,auth:loginForm})[S.page]();
  need();
}
function logout(){S.token=null;S.user=null;S.admin=false;S.bookings=[];save();go('home')}
function openM(h){$('mbody').innerHTML=h;$('modal').style.display='flex'}
function closeM(){$('modal').style.display='none'}

/* ===== Beranda (Full Hero Banner + 3-Col Grid + Availability Strip) ===== */
function home(){
  const p=S.profile,t=today(),nowH=new Date().getHours();
  const free=c=>HOURS.filter(h=>h>nowH&&cellState(t,c,h)==='free').length;
  return `
  <div class="hero-banner" style="background-image:url('assets/tampak-depan.jpeg')">
    <div class="hero-overlay">
      <div class="chip"><span class="dot"></span>${COURTS.length} LAPANGAN TERDAFTAR</div>
      <h1 class="big">MAIN FUTSAL <span class="ul">GAK PAKE RIBET.</span></h1>
      <p class="sub">Pilih jam, kirim booking, langsung main tanpa antre chat WhatsApp. Cek jadwal kosong ${esc(p.nama)} hari ini.</p>
      <div class="feats"><span>Jadwal terkini</span><span>Harga transparan</span><span>Dikonfirmasi admin</span></div>
    </div>
  </div>

  <section class="sec">
    <div class="court-grid">
      ${COURTS.map(c=>{const f=free(c);return `
      <article class="court-card" onclick="go('booking',{date:'${t}',court:${c}})">
        <div class="court-photo">
          <img src="assets/lapangan-${c}.jpeg" alt="Lapangan ${c}">
          <span class="court-badge ${f||!S.av[t]?'ok2':'no2'}">${!S.av[t]?'Memuat...':f?`${f} slot kosong`:'Penuh'}</span>
        </div>
        <div class="court-body">
          <h3>Lapangan ${c}</h3>
          <div class="muted">${esc(p.alamat.split('(')[0])}</div>
          <div class="court-foot">
            <span class="price">${rp(p.harga)}<small>/jam</small></span>
            <span class="go-txt">Pilih &rarr;</span>
          </div>
        </div>
      </article>`}).join('')}
    </div>
  </section>

  <section class="avail-strip">
    <div class="avail-head">
      <div>
        <div class="eyebrow" style="color:#a3e635;margin-bottom:4px">Ketersediaan Hari Ini</div>
        <h3>${fmtD(t)}</h3>
      </div>
      <button onclick="go('jadwal')">Buka Tabel Jadwal</button>
    </div>
    <div class="avail-rows">
      ${COURTS.map(c=>`
      <div class="avail-row">
        <div class="avail-lbl">Lapangan ${c}<span>${free(c)} kosong</span></div>
        <div class="bar">${HOURS.map(h=>`<i class="${cellState(t,c,h)}" title="${hh(h)} - ${lbl(cellState(t,c,h))}"></i>`).join('')}</div>
      </div>`).join('')}
    </div>
    <div class="avail-legend">
      <span><i class="lg-free"></i> Kosong</span>
      <span><i class="lg-full"></i> Terisi</span>
      <span><i class="lg-blk"></i> Ditutup</span>
      <span style="margin-left:auto">Jam ${hh(HOURS[0])} &ndash; ${hh(HOURS[HOURS.length-1])}</span>
    </div>
  </section>

  <section class="info-grid">
    ${profil()}
  </section>`;
}

function profil(){
  const p=S.profile;
  return `
  <div class="card">
    <h3>Tentang Kami</h3>
    <p class="muted" style="line-height:1.65">${esc(p.desk)}</p>
  </div>
  <div class="card">
    <h3>Lokasi &amp; Kontak</h3>
    <p style="font-size:14px;margin-bottom:8px">${esc(p.alamat)}</p>
    <p class="muted">WhatsApp: <b>${esc(p.wa)}</b></p>
    <a href="https://www.google.com/maps/search/${encodeURIComponent(p.nama+' '+p.alamat)}" target="_blank" rel="noopener"><button class="s sm" style="margin-top:10px">Buka di Google Maps</button></a>
  </div>
  <div class="card">
    <h3>Cara Booking</h3>
    <ol class="steps">
      <li>Masuk atau daftar dengan nomor WhatsApp</li>
      <li>Pilih tanggal, lapangan, dan jam kosong</li>
      <li>Kirim booking dan unggah bukti transfer</li>
      <li>Tunggu verifikasi admin &amp; cetak kwitansi</li>
    </ol>
  </div>`;
}

/* ===== Jadwal ===== */
function gridHTML(date,clickable){
  let h=`<div class="scroll"><table><tr><th>Jam</th>${COURTS.map(c=>`<th>Lap ${c}</th>`).join('')}</tr>`;
  HOURS.forEach(x=>{h+=`<tr><td>${hh(x)}</td>`+COURTS.map(c=>{const s=cellState(date,c,x);
    return `<td class="${s}" ${s==='free'&&clickable?`onclick="go('booking',{date:'${date}',court:${c},start:${x}})"`:''}>${lbl(s)}</td>`}).join('')+'</tr>'});
  return h+'</table></div>';
}
function jadwal(){
  return `<div class="card"><h2>Jadwal Ketersediaan</h2><label>Tanggal</label><input type="date" value="${S.jd}" min="${today()}" onchange="S.jd=this.value;render()">
  <p class="muted" style="margin:8px 0 12px">${fmtD(S.jd)}. Ketuk sel hijau untuk langsung booking.</p>${gridHTML(S.jd,true)}</div>`;
}

/* ===== Login & Booking ===== */
function loginForm(){
  const m=S.authMode,r=S.role,lk=(t,v)=>`<a onclick="S.authMode='${v}';render()" style="color:var(--g);font-weight:700;cursor:pointer">${t}</a>`;
  return `<div class="card" style="max-width:440px;margin:28px auto"><h2>${m==='daftar'?'Daftar Akun Pelanggan':'Masuk'}</h2>
  ${m==='login'?`<div class="tabs"><button class="${r==='pelanggan'?'on':''}" onclick="S.role='pelanggan';render()">Pelanggan</button><button class="${r==='admin'?'on':''}" onclick="S.role='admin';render()">Admin</button></div>`:''}
  ${m==='daftar'?'<label>Nama</label><input id="ln" placeholder="Nama lengkap">':''}
  ${m==='daftar'||r==='pelanggan'?'<label>Nomor WhatsApp</label><input id="lw" type="tel" placeholder="08xxxxxxxxxx">':''}
  <label>Password</label><input id="lp" type="password" placeholder="Password">
  <div id="le"></div><button style="margin-top:14px;width:100%" onclick="doAuth()">${m==='daftar'?'Daftar':'Masuk'}</button>
  <p class="muted" style="margin-top:14px;text-align:center">${m==='login'?'Belum punya akun? '+lk('Daftar','daftar'):'Sudah punya akun? '+lk('Masuk','login')}</p></div>`;
}
async function doAuth(){
  if(S.busy)return;
  const m=S.authMode,r=S.role,err=t=>{$('le').innerHTML='<div class="msg er">'+esc(t)+'</div>'};
  const body=m==='login'&&r==='admin'?{action:'admin',password:$('lp').value}
    :{action:m==='daftar'?'register':'login',nama:m==='daftar'?$('ln').value:undefined,wa:$('lw').value,password:$('lp').value};
  S.busy=true;$('le').innerHTML='<div class="msg ok">Memproses...</div>';
  try{
    const d=await api('auth',{method:'POST',body});
    S.token=d.token;if(d.role==='admin'){S.admin=true;S.user=null}else{S.admin=false;S.user=d.user}
    S.authMode='login';save();await loadBookings();S.page==='auth'&&!S.admin?go('home'):render();
  }catch(e){err(e.message)}finally{S.busy=false}
}
function booking(){
  if(!S.user)return loginForm();
  const p=S.pre,d=p.date||today();
  return `<div class="card" style="max-width:640px;margin:10px auto"><h2>Formulir Booking</h2>
  <label>Nama pelanggan</label><input id="bn" value="${esc(S.user.nama)}">
  <label>Nomor WhatsApp</label><input id="bw" type="tel" value="${esc(S.user.wa)}">
  <div class="row"><div><label>Tanggal bermain</label><input id="bd" type="date" min="${today()}" value="${d}"></div>
  <div><label>Pilihan lapangan</label><select id="bc">${COURTS.map(c=>`<option value="${c}" ${p.court==c?'selected':''}>Lapangan ${c}</option>`).join('')}</select></div></div>
  <div class="row"><div><label>Jam mulai</label><select id="bs">${HOURS.map(h=>`<option value="${h}" ${p.start==h?'selected':''}>${hh(h)}</option>`).join('')}</select></div>
  <div><label>Durasi</label><select id="bl" onchange="est()">${[1,2,3,4].map(x=>`<option value="${x}">${x} jam</option>`).join('')}</select></div></div>
  <p class="muted" style="margin-top:12px" id="est"></p><div id="be"></div>
  <button style="margin-top:12px;width:100%" onclick="doBook()">Cek &amp; Simpan Booking</button></div>`;
}
function est(){const e=$('est');if(e)e.textContent='Estimasi biaya: '+rp(+$('bl').value*S.profile.harga)}
async function doBook(){
  if(S.busy)return;
  const e=$('be'),date=$('bd').value,court=+$('bc').value,start=+$('bs').value,dur=+$('bl').value,nama=$('bn').value.trim(),wa=$('bw').value.replace(/\D/g,'');
  if(nama.length<2||wa.length<9||!date){e.innerHTML='<div class="msg er">Lengkapi nama, nomor WhatsApp, dan tanggal.</div>';return}
  S.busy=true;e.innerHTML='<div class="msg ok">Memeriksa ketersediaan...</div>';
  try{
    const d=await api('bookings',{method:'POST',body:{date,court,start,dur,nama,wa}});
    S.av={};await loadBookings();
    e.innerHTML=`<div class="msg ok">Booking berhasil! Kode: <b>${esc(d.id)}</b>. Lanjutkan pembayaran di menu Pesanan.</div>`;
    setTimeout(()=>{go('riwayat');payC(d.id)},1200);
  }catch(x){e.innerHTML='<div class="msg er">'+esc(x.message)+'</div>'}finally{S.busy=false}
}
setInterval(est,500);

/* ===== Pesanan & Pembayaran Pelanggan ===== */
function riwayat(){
  if(!S.user)return loginForm();
  const l=S.bookings.slice().sort((a,b)=>b.date.localeCompare(a.date));
  return `<div class="card"><h2>Pesanan Saya</h2><p class="muted">Transfer ke: <b>${esc(S.profile.rek)}</b></p></div>`+
  (l.length?l.map(b=>{
    const t=payTag(b);
    const menunggu=b.status!=='Batal'&&b.bayar<total(b)&&b.klaim;
    const labelBtn=b.bayar>0?'Lunasi':'Bayar';
    return `<div class="item"><div class="top"><div><b>${b.id}</b><div class="muted">${fmtD(b.date)}<br>Lap ${b.court}, ${hh(b.start)} - ${hh(b.start+b.dur)} (${b.dur} jam)</div></div><span class="tag t-${menunggu?'DP':t}">${menunggu?'Menunggu Verifikasi':payLbl[t]}</span></div>
    <p style="margin-top:8px;font-size:14px">Total <b>${rp(total(b))}</b> &middot; Dibayar <b>${rp(b.bayar)}</b></p>
    <div class="row" style="margin-top:10px;align-items:center">
      ${menunggu
        ?`<span class="muted">Konfirmasi ${rp(b.klaim.nominal)} terkirim, menunggu verifikasi admin.</span>`
        :`${b.status==='Batal'||b.bayar>=total(b)?'':`<button class="sm" onclick="payC('${b.id}')">${labelBtn}</button>`}
          ${b.bayar>0?`<button class="sm s" onclick="kwitansi('${b.id}')">Lihat Kwitansi</button>`:''}`}
    </div></div>`;
  }).join(''):'<div class="card muted">Belum ada pesanan.</div>');
}
function payC(id){
  const b=S.bookings.find(x=>x.id===id),sisa=Math.max(0,total(b)-b.bayar);
  openM(`<h3>Pembayaran ${b.id}</h3><p class="muted">Lap ${b.court}, ${fmtD(b.date)}, ${hh(b.start)} - ${hh(b.start+b.dur)}</p>
  <div class="card" style="margin:12px 0;padding:12px"><div class="row" style="justify-content:space-between"><span>Total</span><b>${rp(total(b))}</b></div>
  <div class="row" style="justify-content:space-between"><span>Sudah dibayar</span><b>${rp(b.bayar)}</b></div>
  <div class="row" style="justify-content:space-between"><span>Sisa tagihan</span><b style="color:var(--r)">${rp(sisa)}</b></div></div>
  <label>Pilihan pembayaran</label><select id="cj" onchange="cj()"><option value="dp">Bayar uang muka (DP) lewat transfer</option><option value="lunas">Bayar lunas lewat transfer</option></select>
  <div id="cf"></div><div id="ce"></div>
  <div class="row" style="margin-top:14px"><button onclick="sendPay('${id}')">Konfirmasi</button><button class="s" onclick="closeM()">Tutup</button></div>`);
  cj(id);
}
function cj(id){
  const j=$('cj').value,bid=id||$('cj').dataset.id;
  if(id)$('cj').dataset.id=id;
  const b=S.bookings.find(x=>x.id===bid),sisa=Math.max(0,total(b)-b.bayar);
  $('cf').innerHTML=`<div class="msg ok">Transfer ke: <b>${esc(S.profile.rek)}</b></div>
  <label>Nominal transfer (Rp)</label><input id="cn" type="number" min="1" max="${sisa}" value="${j==='dp'?Math.round(sisa/2):sisa}">
  <label>Nama pengirim</label><input id="cp" value="${esc(S.user?S.user.nama:'')}">
  <label>Upload bukti transfer (JPG/PNG, maks 600 KB)</label>
  <input id="cf_file" type="file" accept="image/jpeg,image/png" onchange="previewBukti(this)">
  <div id="cf_prev" style="margin-top:8px"></div>`;
}
function previewBukti(inp){
  const f=inp.files&&inp.files[0],p=$('cf_prev');
  if(!f){p.innerHTML='';return}
  if(!['image/jpeg','image/png'].includes(f.type)){
    p.innerHTML='<div class="msg er">File harus berupa foto JPG atau PNG.</div>';inp.value='';return;
  }
  if(f.size>600*1024){
    p.innerHTML='<div class="msg er">Ukuran foto maksimal 600 KB.</div>';inp.value='';return;
  }
  const r=new FileReader();
  r.onload=e=>{p.innerHTML=`<img src="${e.target.result}" style="max-width:100%;max-height:180px;border-radius:8px;border:1px solid var(--b)">`};
  r.readAsDataURL(f);
}
async function sendPay(id){
  const f=$('cf_file')&&$('cf_file').files[0];
  if(!f){
    $('ce').innerHTML='<div class="msg er">Bukti transfer wajib diunggah berupa foto JPG/PNG (maksimal 600 KB).</div>';
    return;
  }
  if(!['image/jpeg','image/png'].includes(f.type)||f.size>600*1024){
    $('ce').innerHTML='<div class="msg er">File harus JPG/PNG dengan ukuran maksimal 600 KB.</div>';
    return;
  }
  const bukti=await new Promise((res,rej)=>{
    const r=new FileReader();
    r.onload=()=>res(r.result);
    r.onerror=()=>rej(new Error('Gagal membaca file gambar.'));
    r.readAsDataURL(f);
  });
  try{
    await api('bookings',{method:'PATCH',body:{id,action:'confirm',jenis:$('cj').value,nominal:Math.round(+$('cn').value||0),pengirim:$('cp').value,bukti}});
    closeM();await loadBookings();render();
  }catch(e){$('ce').innerHTML='<div class="msg er">'+esc(e.message)+'</div>'}
}

/* ===== Kwitansi ===== */
function kwitansi(id){
  const b=S.bookings.find(x=>x.id===id);if(!b)return;const t=payTag(b);
  openM(`<div class="kw"><h3>KWITANSI PEMBAYARAN</h3><p style="text-align:center;font-size:12px;margin-bottom:8px">${esc(S.profile.nama)}</p>
  <table><tr><td>No. Booking</td><td>: ${b.id}</td></tr><tr><td>Nama</td><td>: ${esc(b.nama)}</td></tr><tr><td>Tanggal main</td><td>: ${fmtD(b.date)}</td></tr>
  <tr><td>Lapangan</td><td>: ${b.court}, ${hh(b.start)} - ${hh(b.start+b.dur)}</td></tr><tr><td>Total biaya</td><td>: ${rp(total(b))}</td></tr>
  <tr><td>Telah dibayar</td><td>: <b>${rp(b.bayar)}</b></td></tr><tr><td>Sisa</td><td>: ${rp(Math.max(0,total(b)-b.bayar))}</td></tr><tr><td>Status</td><td>: ${payLbl[t]}</td></tr>
  <tr><td>Dicetak</td><td>: ${new Date().toLocaleString('id-ID')}</td></tr></table></div>
  <div class="row" style="margin-top:12px"><button onclick="print()">Cetak</button><button class="s" onclick="closeM()">Tutup</button></div>`);
}

/* ===== Admin (Tanpa Judul "Dashboard Admin") ===== */
function admin(){
  if(!S.admin){S.role='admin';S.authMode='login';return loginForm()}
  const T=[['booking','Data Booking'],['jadwal','Jadwal Lapangan'],['profil','Profil']];
  const t=today(),ak=S.bookings.filter(b=>b.status!=='Batal'),rev=ak.reduce((x,b)=>x+b.bayar,0);
  const st=[['Booking hari ini',ak.filter(b=>b.date===t).length],['Belum lunas',ak.filter(b=>b.bayar<total(b)).length],['Menunggu verifikasi',ak.filter(b=>b.klaim&&b.bayar<total(b)).length],['Pemasukan tercatat',rp(rev)]];
  return `<div class="stat-grid" style="margin-top:6px">${st.map(x=>`<div class="card" style="margin:0"><div class="muted">${x[0]}</div><div class="stat-val">${x[1]}</div></div>`).join('')}</div>
  <div class="tabs">${T.map(t=>`<button class="${S.adminTab===t[0]?'on':''}" onclick="S.adminTab='${t[0]}';render()">${t[1]}</button>`).join('')}</div>`+({booking:aBooking,jadwal:aJadwal,profil:aProfil})[S.adminTab]();
}
function aBooking(){
  const q=S.q.toLowerCase();
  const l=S.bookings.filter(b=>!q||(b.nama+b.id+b.wa+b.date).toLowerCase().includes(q)).sort((a,b)=>b.date.localeCompare(a.date)||a.start-b.start);
  const rev=S.bookings.filter(b=>b.status!=='Batal').reduce((s,b)=>s+b.bayar,0);
  return `<div class="card"><h2>Data Booking</h2><p class="muted">Total booking: ${S.bookings.length} &middot; Pemasukan tercatat: ${rp(rev)}</p>
  <input placeholder="Cari nama / kode / WA / tanggal" value="${esc(S.q)}" oninput="S.q=this.value;aList()" style="margin-top:10px"></div><div id="alist">${aItems(l)}</div>`;
}
function aList(){const q=S.q.toLowerCase();$('alist').innerHTML=aItems(S.bookings.filter(b=>!q||(b.nama+b.id+b.wa+b.date).toLowerCase().includes(q)).sort((a,b)=>b.date.localeCompare(a.date)||a.start-b.start))}
function lihatBukti(id){
  const b=S.bookings.find(x=>x.id===id);
  const src=getBukti(b);
  if(!b||!src){
    alert('Bukti transfer belum tersedia atau format gambar tidak terbaca.');
    return;
  }
  openM(`<h3>Bukti Transfer ${b.id}</h3>
  <p class="muted">${esc(b.nama)} | Konfirmasi ${rp(b.klaim?b.klaim.nominal:0)}${b.klaim&&b.klaim.pengirim?' dari '+esc(b.klaim.pengirim):''}</p>
  <div style="margin:12px 0;text-align:center">
    <img src="${src}" onerror="this.outerHTML='<div class=\\'msg er\\'>Gambar bukti tidak dapat dimuat. Pastikan backend mengembalikan data base64/URL gambar yang valid.</div>'" style="max-width:100%;max-height:70vh;border-radius:8px;border:1px solid var(--b)">
  </div>
  <div class="row"><button onclick="payForm('${b.id}')">Catat Bayar</button><button class="s" onclick="closeM()">Tutup</button></div>`);
}
function aItems(l){
  return l.length?l.map(b=>{
    const t=payTag(b);
    const adaBukti=!!getBukti(b);
    return `<div class="item"><div class="top"><div><b>${esc(b.nama)}</b> <span class="muted">${b.id}</span><div class="muted">WA ${esc(b.wa)}<br>${fmtD(b.date)}<br>Lap ${b.court}, ${hh(b.start)} - ${hh(b.start+b.dur)}</div></div><span class="tag t-${t}">${payLbl[t]}</span></div>
    <p style="margin-top:8px;font-size:14px">Total ${rp(total(b))} &middot; Dibayar ${rp(b.bayar)} ${b.klaim&&b.bayar<total(b)?`<span class="tag t-DP">Konfirmasi ${rp(b.klaim.nominal)}${b.klaim.pengirim?' dari '+esc(b.klaim.pengirim):''}</span>`:''}</p>
    ${b.status==='Batal'?'':`<div class="row" style="margin-top:10px">
      ${adaBukti?`<button class="sm s" onclick="lihatBukti('${b.id}')">Lihat Bukti</button>`:''}
      <button class="sm" onclick="payForm('${b.id}')">Catat Bayar</button>
      <button class="sm s" onclick="reForm('${b.id}')">Ubah Jadwal</button>
      <button class="sm s" onclick="kwitansi('${b.id}')" ${b.bayar?'':'disabled style="opacity:.4"'}>Kwitansi</button>
      <button class="sm d" onclick="cancelB('${b.id}')">Batalkan</button>
    </div>`}</div>`;
  }).join(''):'<div class="card muted">Belum ada data booking.</div>';
}
function payForm(id){
  const b=S.bookings.find(x=>x.id===id);
  const src=getBukti(b);
  const imgBukti=src?`<div style="margin:10px 0"><div class="muted" style="margin-bottom:4px">Bukti transfer dari pelanggan:</div><img src="${src}" onerror="this.outerHTML='<div class=\\'msg er\\'>Gambar bukti tidak dapat dimuat.</div>'" style="max-width:100%;max-height:220px;border-radius:8px;border:1px solid var(--b)"></div>`:'';
  openM(`<h3>Catat Pembayaran ${b.id}</h3><p class="muted">Total ${rp(total(b))}, sudah dibayar ${rp(b.bayar)}</p>${imgBukti}
  <label>Jenis</label><select id="pj"><option value="dp">Uang muka (DP)</option><option value="lunas">Pelunasan</option></select>
  <label>Nominal (Rp)</label><input id="pn" type="number" min="0" value="${b.klaim?b.klaim.nominal:Math.max(0,total(b)-b.bayar)}">
  <div class="row" style="margin-top:12px"><button onclick="doPay('${id}')">Simpan &amp; Buat Kwitansi</button><button class="s" onclick="closeM()">Batal</button></div>`);
}
async function doPay(id){
  const n=Math.round(+$('pn').value||0);if(n<1)return;
  try{
    await api('bookings',{method:'PATCH',body:{id,action:'pay',jenis:$('pj').value,nominal:n}});
    closeM();await loadBookings();render();kwitansi(id);
  }catch(e){alert(e.message)}
}
function reForm(id){
  const b=S.bookings.find(x=>x.id===id);
  openM(`<h3>Ubah Jadwal ${b.id}</h3><p class="muted">${esc(b.nama)}, durasi ${b.dur} jam</p>
  <label>Tanggal baru</label><input id="rd" type="date" min="${today()}" value="${b.date}">
  <div class="row"><div><label>Lapangan</label><select id="rc">${COURTS.map(c=>`<option value="${c}" ${b.court==c?'selected':''}>Lap ${c}</option>`).join('')}</select></div>
  <div><label>Jam mulai</label><select id="rs">${HOURS.map(h=>`<option value="${h}" ${b.start==h?'selected':''}>${hh(h)}</option>`).join('')}</select></div></div><div id="re"></div>
  <div class="row" style="margin-top:12px"><button onclick="doRe('${id}')">Periksa &amp; Simpan</button><button class="s" onclick="closeM()">Batal</button></div>`);
}
async function doRe(id){
  try{
    await api('bookings',{method:'PATCH',body:{id,action:'reschedule',date:$('rd').value,court:+$('rc').value,start:+$('rs').value}});
    S.av={};closeM();await loadBookings();render();
  }catch(e){$('re').innerHTML='<div class="msg er">'+esc(e.message)+'</div>'}
}
async function cancelB(id){
  if(!confirm('Batalkan booking ini?'))return;
  try{await api('bookings',{method:'PATCH',body:{id,action:'cancel'}});S.av={};await loadBookings();render()}catch(e){alert(e.message)}
}
function aJadwal(){
  return `<div class="card"><h2>Kelola Jadwal Lapangan</h2><label>Tanggal</label><input type="date" value="${S.jd}" onchange="S.jd=this.value;render()">
  <p class="muted" style="margin:8px 0 12px">Ketuk sel kosong untuk menutup (maintenance/acara), ketuk sel abu-abu untuk membuka lagi.</p>
  <div class="scroll"><table><tr><th>Jam</th>${COURTS.map(c=>`<th>Lap ${c}</th>`).join('')}</tr>${HOURS.map(h=>`<tr><td>${hh(h)}</td>${COURTS.map(c=>{const s=cellState(S.jd,c,h);
    return `<td class="${s}" ${s==='full'||s==='ld'?'':`onclick="tog(${c},${h})"`}>${lbl(s)}</td>`}).join('')}</tr>`).join('')}</table></div></div>`;
}
async function tog(c,h){
  try{await api('availability',{method:'POST',body:{date:S.jd,court:c,hour:h}});await loadAv(S.jd);render()}catch(e){alert(e.message)}
}
function aProfil(){
  const p=S.profile;
  return `<div class="card"><h2>Kelola Profil Blessing Futsal</h2>
  ${[['nama','Nama tempat'],['alamat','Alamat lokasi'],['wa','Nomor WhatsApp'],['buka','Jam operasional'],['rek','Rekening pembayaran'],['desk','Deskripsi']].map(f=>`<label>${f[1]}</label><input id="pf_${f[0]}" value="${esc(p[f[0]])}">`).join('')}
  <label>Harga per jam (Rp)</label><input id="pf_harga" type="number" value="${p.harga}">
  <button style="margin-top:14px;width:100%" onclick="saveProf()">Simpan Profil</button></div>`;
}
async function saveProf(){
  const b={harga:+$('pf_harga').value};['nama','alamat','wa','buka','rek','desk'].forEach(k=>b[k]=$('pf_'+k).value);
  try{S.profile=await api('profile',{method:'PUT',body:b});alert('Profil tersimpan');render()}catch(e){alert(e.message)}
}
async function init(){render();await loadProfile();if(S.token)await loadBookings();render()}
init();
