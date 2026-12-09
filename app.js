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
    li.classList.toggle('open', open); b.setAttribute('aria-expanded', open);
  }));
  menu.querySelectorAll('a').forEach(a => a.addEventListener('click', closeMenu));
  addEventListener('keydown', e => { if (e.key === 'Escape') { closeMenu(); document.querySelectorAll('.has-sub.open').forEach(l => l.classList.remove('open')); } });

  /* ---------- Shared submit ---------- */
  const QUOTE_TO = 'javier@northwest-pixel.com,sales@northwest-pixel.com';
  const QUOTE_LABEL = 'javier@northwest-pixel.com and sales@northwest-pixel.com';
  // One Web3Forms key per inbox: javier@ (active). Add a sales@ key here when available.
  const W3F_KEYS = ['e6da9c3d-6bb9-48d7-86f1-700448a229dc'];

  async function send(form, payload, okText, btnLabel){
    const msg = form.querySelector('.form-msg'), btn = form.querySelector('button[type=submit]');
    btn.disabled = true; btn.textContent = 'Sending...';
    msg.className = 'form-msg'; msg.textContent = '';
    try {
      const results = await Promise.allSettled(W3F_KEYS.map(async key => {
        const res = await fetch('https://api.web3forms.com/submit', {
          method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
          body: JSON.stringify({ access_key: key, ...payload })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || data.success !== true) { console.warn('Form:', res.status, data); throw new Error(data.message || 'Send failed'); }
      }));
      if (!results.some(r => r.status === 'fulfilled')) throw new Error('Send failed');
      msg.className = 'form-msg ok'; msg.textContent = okText; btn.textContent = 'Request sent';
    } catch (err) {
      msg.className = 'form-msg err'; msg.innerHTML = '';
      const body = Object.entries(payload).filter(([k]) => !['subject','from_name','replyto'].includes(k)).map(([k, v]) => `${k}: ${v}`).join('\n');
      const a = document.createElement('a');
      a.href = `mailto:${QUOTE_TO}?subject=${encodeURIComponent(payload.subject)}&body=${encodeURIComponent(body)}`;
      a.textContent = 'Click here to email your request';
      msg.append('Our form is having trouble right now. ', a, ` to ${QUOTE_LABEL}. Your details are already filled in.`);
      btn.disabled = false; btn.textContent = btnLabel;
    }
  }
  function validate(form){
    const msg = form.querySelector('.form-msg'); let bad = null;
    form.querySelectorAll('[required]').forEach(i => {
      const ok = i.type === 'email' ? /\S+@\S+\.\S+/.test(i.value) : i.value.trim() !== '';
      i.setAttribute('aria-invalid', !ok); if (!ok && !bad) bad = i;
    });
    if (bad){ msg.className = 'form-msg err'; msg.textContent = 'Please add your name, company name and a valid email.'; bad.focus(); return false; }
    return true;
  }
  const fval = (form, n) => (form.elements.namedItem(n) || {value:''}).value.trim();
  const picked = (form, n) => [...form.querySelectorAll(`input[name=${n}]:checked`)].map(i => i.value);

  /* ---------- Consultation form (Contact page) ---------- */
  const cf = document.getElementById('consultForm');
  if (cf){
    const topics = { 'wireless-audit':'Wireless audit', wireless:'Wireless audit', 'technology-consulting':'Technology consulting', crm:'CRM and sales systems', ai:'AI and automation', website:'Website' };
    const t = new URLSearchParams(location.search).get('topic');
    if (t && topics[t]){ const box = cf.querySelector(`input[name=svc][value="${topics[t]}"]`); if (box) box.checked = true; }
    const label = cf.querySelector('button[type=submit]').textContent;
    cf.addEventListener('submit', e => {
      e.preventDefault();
      if (fval(cf, '_honey')) return;
      if (!validate(cf)) return;
      const biz = fval(cf, 'business');
      send(cf, {
        subject: `New consultation request: ${biz}`, from_name: 'Northwest Pixel Website', replyto: fval(cf, 'email'),
        'Name': fval(cf, 'name'), 'Company': biz, 'Email': fval(cf, 'email'),
        'Phone': fval(cf, 'phone') || 'Not provided', 'City': fval(cf, 'city') || 'Not provided',
        'Employees': picked(cf, 'employees')[0] || 'Not provided', 'Wireless lines': picked(cf, 'lines')[0] || 'Not provided',
        'Interested in': picked(cf, 'svc').join(', ') || 'None selected', 'Notes': fval(cf, 'notes') || 'None'
      }, `Thanks, ${fval(cf, 'name').split(' ')[0]}. We received your request and will be in touch within one business day.`, label);
    });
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
    const label = form.querySelector('button[type=submit]').textContent;
    form.addEventListener('submit', e => {
      e.preventDefault();
      if (fval(form, '_honey')) return;
      if (!validate(form)) return;
      const biz = fval(form, 'business'), est = calc();
      send(form, {
        subject: `New website project request: ${biz}`, from_name: 'Northwest Pixel Website', replyto: fval(form, 'email'),
        'Name': fval(form, 'name'), 'Company': biz, 'Email': fval(form, 'email'), 'Phone': fval(form, 'phone') || 'Not provided',
        'Features wanted': [...form.querySelectorAll('input[name=feat]:checked')].map(chipText).join(', ') || 'None selected',
        'Setup help': chipText(form.querySelector('input[name=help]:checked')),
        'Estimate': `$${est} (${planFor(est)})`, 'Notes': fval(form, 'notes') || 'None'
      }, `Thanks! We got your website request for ${biz}. We'll be in touch soon to set up your free preview.`, label);
    });
  }
})();
