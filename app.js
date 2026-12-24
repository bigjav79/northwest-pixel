(() => {
  const yr = document.getElementById('yr'); if (yr) yr.textContent = new Date().getFullYear();
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Nav ---------- */
  const nav = document.querySelector('.nav');
  const onScroll = () => nav.classList.toggle('scrolled', scrollY > 20);
  onScroll(); addEventListener('scroll', onScroll, {passive:true});
  const tog = document.querySelector('.nav-toggle'), menu = document.getElementById('navMenu');
  const closeMenu = () => { tog.setAttribute('aria-expanded', false); menu.classList.remove('open'); };
  tog.addEventListener('click', () => {
    const open = tog.getAttribute('aria-expanded') !== 'true';
    tog.setAttribute('aria-expanded', open); menu.classList.toggle('open', open);
    nav.classList.add('scrolled');
  });
  document.querySelectorAll('.sub-tog').forEach(b => b.addEventListener('click', () => {
    const li = b.closest('.has-sub'); const open = !li.classList.contains('open');
    document.querySelectorAll('.has-sub.open').forEach(o => { if (o !== li) { o.classList.remove('open'); o.querySelector('.sub-tog').setAttribute('aria-expanded', false); } });
    li.classList.toggle('open', open); b.setAttribute('aria-expanded', open);
  }));
  menu.querySelectorAll('a').forEach(a => a.addEventListener('click', closeMenu));
  addEventListener('keydown', e => { if (e.key === 'Escape') { closeMenu(); document.querySelectorAll('.has-sub.open').forEach(l => { l.classList.remove('open'); l.querySelector('.sub-tog').setAttribute('aria-expanded', false); }); } });

  /* ---------- Forms ---------- */
  // Address of the secure form service. If it cannot be reached or cannot send, forms use the backup route below.
  const API = window.NP_API ?? 'https://northwest-pixel-api.vercel.app';
  const TEAM = 'javier@northwest-pixel.com';
  const W3F_KEY = 'e6da9c3d-6bb9-48d7-86f1-700448a229dc'; // backup route, delivers to javier@ only
  const LIVE = /(^|\.)northwest-pixel\.com$/.test(location.hostname);
  const LABELS = { name:'Name', business:'Company', email:'Email', phone:'Phone', city:'City', carrier:'Current carrier', lines:'Wireless lines', spend:'Monthly wireless expense', svc:'Services of interest', renewal:'Contract renewal date', topic:'Support topic', urgency:'Urgency', features:'Features wanted', help:'Setup help', estimate:'Estimate', notes:'Additional information' };
  const SUBJECT = { audit:'New wireless audit request', consult:'New consultation request', support:'Customer support request', website:'New website project request' };
  const ERR = { required:'Please fill this in.', invalid:'Please check this entry.', too_long:'This is too long.', too_large:'This file is over 4 MB.', bad_type:'Please use a PDF, JPG or PNG file.', consent:'Please tick the box below to share this file.' };
  const wait = ms => new Promise(r => setTimeout(r, ms));

  function fieldError(form, n, text){
    const i = form.elements.namedItem(n), out = form.querySelector('#e-' + n);
    if (out) out.textContent = text || '';
    if (i && i.setAttribute){ text ? i.setAttribute('aria-invalid', 'true') : i.removeAttribute('aria-invalid'); if (out && n !== 'bill') i.setAttribute('aria-describedby', out.id); }
    return i;
  }
  function validate(form){
    let bad = null; const fail = (n, t) => { const i = fieldError(form, n, t); if (!bad) bad = i; };
    [...form.elements].forEach(i => { if (i.name && form.querySelector('#e-' + i.name)) fieldError(form, i.name, ''); });
    form.querySelectorAll('[required]').forEach(i => { if (!i.value.trim()) fail(i.name, ERR.required); });
    const email = form.elements.email, phone = form.elements.phone, bill = form.elements.bill;
    if (email.value.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.value.trim())) fail('email', 'Please enter a valid email address.');
    if (phone && phone.value.trim() && phone.value.replace(/\D/g, '').length < 10) fail('phone', 'Please include the area code.');
    if (bill && bill.files.length){ const f = bill.files[0];
      if (f.size > 4 * 1024 * 1024) fail('bill', ERR.too_large);
      else if (!/\.(pdf|jpe?g|png)$/i.test(f.name)) fail('bill', ERR.bad_type);
      else if (!form.elements.bill_consent.checked) fail('bill', ERR.consent); }
    if (bad){ show(form, 'err', 'Please check the highlighted fields.'); bad.focus(); return false; }
    return true;
  }
  function show(form, cls, text){ const m = form.querySelector('.form-msg'); m.className = 'form-msg ' + cls; m.textContent = text; return m; }
  function collect(form, extra){
    const v = {}; new FormData(form).forEach((val, k) => { if (typeof val !== 'string' || !LABELS[k] || !val.trim()) return; v[k] = v[k] ? v[k] + ', ' + val.trim() : val.trim(); });
    return Object.assign(v, extra ? extra() : {});
  }
  let token = '', tokenAt = 0;
  async function getToken(){
    const r = await fetch(API + '/api/form-token', { cache:'no-store' }); if (!r.ok) throw new Error('token');
    const d = await r.json(); token = d.token; tokenAt = Date.now(); return d;
  }
  async function sendApi(kind, v, file, consent){
    for (let n = 0; n < 2; n++){
      if (!token) await getToken();
      const left = 3200 - (Date.now() - tokenAt); if (left > 0) await wait(left);
      const fd = new FormData(); fd.set('kind', kind); fd.set('token', token); fd.set('_honey', '');
      Object.entries(v).forEach(([k, x]) => fd.set(k, x));
      if (file){ fd.set('bill', file); if (consent) fd.set('bill_consent', 'yes'); }
      const r = await fetch(API + '/api/inquiry', { method:'POST', body:fd }), d = await r.json().catch(() => ({}));
      token = '';
      if (r.ok && d.ok) return d;
      if (d.error === 'expired' || d.error === 'too_fast') continue;
      const e = new Error(d.error || 'failed'); e.fields = d.fields; e.stop = [413, 422, 429].includes(r.status); throw e;
    }
    throw new Error('expired');
  }
  async function sendBackup(kind, v){
    const p = { access_key:W3F_KEY, subject:`${SUBJECT[kind]}: ${v.business}`, from_name:'Northwest Pixel Website', replyto:v.email };
    Object.entries(v).forEach(([k, x]) => p[LABELS[k]] = x);
    const r = await fetch('https://api.web3forms.com/submit', { method:'POST', headers:{ 'Content-Type':'application/json', Accept:'application/json' }, body:JSON.stringify(p) });
    const d = await r.json().catch(() => ({})); if (!r.ok || d.success !== true) throw new Error('backup');
  }
  function bindForm(form, extra){
    const kind = form.dataset.kind, btn = form.querySelector('button[type=submit]'), label = btn.textContent;
    let busy = false;
    form.addEventListener('submit', async e => {
      e.preventDefault(); if (busy || form.elements._honey.value || !validate(form)) return;
      busy = true; btn.disabled = true; btn.textContent = 'Sending...'; show(form, '', '');
      const v = collect(form, extra), bill = form.elements.bill, file = bill && !bill.disabled && bill.files[0], first = v.name.split(' ')[0];
      const what = { audit:'wireless audit request', consult:'request', support:'support request', website:'website request' }[kind];
      const done = extraText => { form.reset(); form.dispatchEvent(new Event('change')); btn.textContent = 'Request sent'; show(form, 'ok', `Thank you, ${first}. We received your ${what} and will be in touch.${extraText}`).focus(); };
      try {
        if (API){
          try {
            const d = await sendApi(kind, v, file, form.elements.bill_consent && form.elements.bill_consent.checked);
            done((d.confirmation ? ` A confirmation is on its way to ${v.email}.` : '') + (d.bill === false ? ' Your bill could not be saved, so we will ask you for it separately.' : '')); return;
          } catch (err){
            if (err.stop){
              if (err.fields) Object.entries(err.fields).forEach(([n, c]) => fieldError(form, n, ERR[c] || ERR.invalid));
              show(form, 'err', err.message === 'rate_limited' ? 'We have received several requests from this connection. Please wait an hour or call (509) 798-3822.' : err.message === 'links' ? 'Please remove some of the web links from your message and try again.' : err.message === 'file_too_large' ? 'That file is too large. Please use one under 4 MB.' : 'Please check the highlighted fields.');
              busy = false; btn.disabled = false; btn.textContent = label; return;
            }
          }
        }
        await sendBackup(kind, v);
        done(file ? ' Your bill was not sent. We will arrange a secure way to share it.' : '');
      } catch (err){
        const m = show(form, 'err', 'Our form is having trouble right now. '), a = document.createElement('a');
        a.href = `mailto:javier@northwest-pixel.com?subject=${encodeURIComponent(SUBJECT[kind] + ': ' + v.business)}&body=${encodeURIComponent(Object.entries(v).map(([k, x]) => `${LABELS[k]}: ${x}`).join('\n'))}`;
        a.textContent = 'Email your request instead'; m.append(a, ` to ${TEAM}, or call (509) 798-3822.${file ? ' Please do not attach your bill to the email.' : ''}`); m.focus();
        busy = false; btn.disabled = false; btn.textContent = label;
      }
    });
    form.addEventListener('input', e => { if (e.target.name && form.querySelector('#e-' + e.target.name)) fieldError(form, e.target.name, ''); });
  }
  const topic = new URLSearchParams(location.search).get('topic');
  document.querySelectorAll('.np-form').forEach(form => {
    if (form.id !== 'quoteForm') bindForm(form);
    if (form.id === 'consultForm' && topic){
      const map = [[/consult/, 'Wireless consulting'], [/audit|optim/, 'Expense audit or optimization'], [/migrat/, 'Carrier migration'], [/account|support/, 'Account management'], [/phone|tablet|access|deploy|buyback/, 'Devices and accessories'], [/hotspot|5g|failover/, 'Hotspots, 5G or failover'], [/iot|fleet/, 'IoT or fleet'], [/device-management/, 'Device management']];
      const m = topic === 'mobile-device-management' ? map[7] : map.find(([r]) => r.test(topic));
      if (m){ const b = [...form.elements.svc].find(i => i.value === m[1]); if (b) b.checked = true; }
      else form.elements.notes.value = 'I am interested in ' + topic.replace(/[^a-z0-9-]/g, '').replace(/-/g, ' ') + '.';
    }
  });
  const box = document.getElementById('billBox');
  if (box){
    const later = document.getElementById('billLater');
    if (API) getToken().then(d => { box.hidden = !d.upload; later.hidden = d.upload; }).catch(() => {});
    else if (!LIVE){ // approval preview only: show how the upload will look, switched off
      box.hidden = false; later.hidden = true; box.querySelectorAll('input').forEach(i => i.disabled = true);
      const p = box.querySelector('.bill-prev'); p.hidden = false; p.textContent = 'Preview only: this upload is switched off until the secure form service goes live.';
    }
  }

  /* ---------- Website estimator (Website Packages page) ---------- */
  const form = document.getElementById('quoteForm');
  if (form){
    const estV = document.getElementById('estValue'), estP = document.getElementById('estPlan'), estF = document.getElementById('estFill');
    const MIN = 500, MAX = 1000; let shown = MIN;
    const calc = () => { let n = MIN; form.querySelectorAll('input[name=feat]:checked').forEach(i => n += +i.value); n += +form.querySelector('input[name=help]:checked').value; return Math.min(MAX, Math.round(n / 25) * 25); };
    const planFor = n => n <= 550 ? 'Starter package' : n <= 750 ? 'Business package' : 'Premium package';
    function update(){
      const target = calc();
      estP.textContent = planFor(target) + (target === MAX ? ' · max price' : '');
      estF.style.width = ((target - MIN) / (MAX - MIN) * 100) + '%';
      if (reduce){ estV.textContent = '$' + target.toLocaleString(); shown = target; return; }
      const from = shown, start = performance.now();
      (function step(now){ const k = Math.min(1, (now - start) / 300); shown = Math.round(from + (target - from) * (1 - Math.pow(1 - k, 3))); estV.textContent = '$' + shown.toLocaleString(); if (k < 1) requestAnimationFrame(step); })(start);
    }
    form.addEventListener('change', update);
    const presets = { starter:{help:'0',feats:[]}, business:{help:'100',feats:[0,1]}, premium:{help:'200',feats:[0,1,2,3,4]} };
    document.querySelectorAll('[data-plan]').forEach(b => b.addEventListener('click', () => {
      const p = presets[b.dataset.plan];
      form.querySelector(`input[name=help][value="${p.help}"]`).checked = true;
      form.querySelectorAll('input[name=feat]').forEach((i, idx) => i.checked = p.feats.includes(idx));
      update();
    }));
    const chipText = i => i.closest('.chip').querySelector('span').textContent.trim();
    bindForm(form, () => ({ features: [...form.querySelectorAll('input[name=feat]:checked')].map(chipText).join(', '), help: chipText(form.querySelector('input[name=help]:checked')), estimate: `$${calc()} (${planFor(calc())})` }));
  }
})();
