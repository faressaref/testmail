/**
 * TempMail frontend — polished, Temp Mail–style interface.
 * Vanilla JS, no dependencies. Talks to the Express backend at /api/*.
 */

const BASE = '';
const POLL_INTERVAL = 6000; // ms — auto-refresh while tab is visible

const I18N = {
  en: {
    your_address: 'Your address',
    copy: 'Copy',
    copied: 'Copied!',
    domain: 'Domain',
    generate_random: 'Generate random',
    expires_in: 'Expires in',
    address_hint: 'Inbox is public — anyone who knows this address can read it.',
    inbox: 'Inbox',
    auto_refresh: 'Auto-refresh',
    refresh: 'Refresh',
    clear_inbox: 'Clear inbox',
    inbox_empty: 'Inbox is empty. Incoming emails appear here automatically.',
    back: 'Back to inbox',
    message: 'Message',
    delete: 'Delete',
    from: 'From',
    subject: 'Subject',
    received: 'Received',
    verification_code: 'Verification code',
    copy_code: 'Copy code',
    footer_note: 'Temporary email for testing — messages expire automatically.',
    deleted: 'Message deleted.',
    cleared: 'Inbox cleared.',
    error_fetch_config: 'Could not load domains. Check the backend and your connection.',
    error_generate: 'Could not generate email address.',
    error_inbox: 'Could not load inbox.',
    error_delete: 'Could not delete message.',
    error_clear: 'Could not clear inbox.',
    expired: 'Expired',
    address_copied: 'Email address copied',
    code_copied: 'Verification code copied',
  },
  ar: {
    your_address: 'عنوان بريدك المؤقت',
    copy: 'نسخ',
    copied: 'تم النسخ!',
    domain: 'النطاق',
    generate_random: 'توليد عنوان عشوائي',
    expires_in: 'ينتهي خلال',
    address_hint: 'صندوق الوارد عام — أي شخص يعرف هذا العنوان يمكنه قراءته.',
    inbox: 'صندوق الوارد',
    auto_refresh: 'تحديث تلقائي',
    refresh: 'تحديث',
    clear_inbox: 'تفريغ الصندوق',
    inbox_empty: 'صندوق الوارد فارغ. تظهر الرسائل الواردة تلقائياً.',
    back: 'العودة إلى الصندوق',
    message: 'الرسالة',
    delete: 'حذف',
    from: 'من',
    subject: 'الموضوع',
    received: 'وصلت في',
    verification_code: 'رمز التحقق',
    copy_code: 'نسخ الكود',
    footer_note: 'بريد مؤقت للاختبار — تنتهي الرسائل تلقائياً.',
    deleted: 'تم حذف الرسالة.',
    cleared: 'تم تفريغ الصندوق.',
    error_fetch_config: 'تعذر تحميل النطاقات. تأكد من الخادم والاتصال.',
    error_generate: 'تعذر إنشاء عنوان البريد.',
    error_inbox: 'تعذر تحميل صندوق الوارد.',
    error_delete: 'تعذر حذف الرسالة.',
    error_clear: 'تعذر تفريغ الصندوق.',
    expired: 'انتهت الصلاحية',
    address_copied: 'تم نسخ عنوان البريد',
    code_copied: 'تم نسخ رمز التحقق',
  },
};

const els = {
  html: document.documentElement,
  themeBtn: document.getElementById('themeBtn'),
  themeIcon: document.querySelector('.theme-icon'),
  langBtn: document.getElementById('langBtn'),
  langLabel: document.querySelector('.lang-label'),
  emailAddress: document.getElementById('emailAddress'),
  copyEmailBtn: document.getElementById('copyEmailBtn'),
  usernameInput: document.getElementById('usernameInput'),
  applyEmailBtn: document.getElementById('applyEmailBtn'),
  domainSelect: document.getElementById('domainSelect'),
  refreshEmailBtn: document.getElementById('refreshEmailBtn'),
  randomEmailBtn: document.getElementById('randomEmailBtn'),
  expiryTimer: document.getElementById('expiryTimer'),
  addressHint: document.getElementById('addressHint'),
  badge: document.getElementById('badge'),
  emptyState: document.getElementById('emptyState'),
  messageList: document.getElementById('messageList'),
  refreshBtn: document.getElementById('refreshBtn'),
  autoRefreshToggle: document.getElementById('autoRefreshToggle'),
  clearInboxBtn: document.getElementById('clearInboxBtn'),
  messageView: document.getElementById('messageView'),
  backBtn: document.getElementById('backBtn'),
  detailFrom: document.getElementById('detailFrom'),
  detailSubject: document.getElementById('detailSubject'),
  detailDate: document.getElementById('detailDate'),
  detailContent: document.getElementById('detailContent'),
  deleteMsgBtn: document.getElementById('deleteMsgBtn'),
  otpBanner: document.getElementById('otpBanner'),
  otpCode: document.getElementById('otpCode'),
  copyOtpBtn: document.getElementById('copyOtpBtn'),
  copyOtpToast: document.getElementById('copyOtpToast'),
  attachments: document.getElementById('attachments'),
  toastContainer: document.getElementById('toastContainer'),
};

let state = {
  lang: localStorage.getItem('tempmail:lang') || 'en',
  theme: localStorage.getItem('tempmail:theme') || 'light',
  address: null,
  login: null,
  domain: null,
  expiresAt: null,
  timerId: null,
  pollId: null,
  autoRefresh: true,
  currentMessageId: null,
  messages: [],
  t: I18N.en,
};

/* ============ Init ============ */
function init() {
  applyTheme(state.theme);
  applyLang(state.lang);

  els.themeBtn.addEventListener('click', toggleTheme);
  els.langBtn.addEventListener('click', toggleLang);
  els.copyEmailBtn.addEventListener('click', copyEmail);
  els.applyEmailBtn.addEventListener('click', () => {
    const username = els.usernameInput.value.trim();
    const domain = els.domainSelect.value;
    generateAddress({ username, domain });
  });
  els.usernameInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') els.applyEmailBtn.click(); });
  els.refreshEmailBtn.addEventListener('click', () => generateAddress({ username: '', domain: '' }));
  els.randomEmailBtn.addEventListener('click', () => generateAddress({ username: '', domain: '' }));
  els.refreshBtn.addEventListener('click', () => loadInbox(true));
  els.autoRefreshToggle.addEventListener('change', (e) => {
    state.autoRefresh = e.target.checked;
    if (state.autoRefresh) startPolling(); else stopPolling();
  });
  els.clearInboxBtn.addEventListener('click', clearInbox);
  els.backBtn.addEventListener('click', showInbox);
  els.deleteMsgBtn.addEventListener('click', handleDeleteCurrent);
  els.copyOtpBtn.addEventListener('click', copyOtpCode);

  fetchConfig().then(() => {
    generateAddress({ username: '', domain: '' });
    startPolling();
  }).catch(() => toast(state.t.error_fetch_config));

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopPolling();
    else if (state.autoRefresh && state.address) startPolling();
  });
}

/* ============ Theme / Language / Direction ============ */
function applyTheme(theme) {
  state.theme = theme;
  localStorage.setItem('tempmail:theme', theme);
  els.html.setAttribute('data-theme', theme);
}

function toggleTheme() {
  applyTheme(state.theme === 'light' ? 'dark' : 'light');
}

function applyLang(lang) {
  state.lang = lang;
  localStorage.setItem('tempmail:lang', lang);
  state.t = I18N[lang] || I18N.en;
  els.langLabel.textContent = lang.toUpperCase();
  els.html.setAttribute('lang', lang);
  els.html.setAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
  translate();
  render();
}

function toggleLang() {
  applyLang(state.lang === 'en' ? 'ar' : 'en');
}

function translate() {
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    const val = state.t[key];
    if (val !== undefined) el.textContent = val;
  });
}

/* ============ API ============ */
async function api(path, opts = {}) {
  const res = await fetch(`${BASE}/api${path}`, {
    headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
    ...opts,
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => '');
    throw new Error(txt || `HTTP ${res.status}`);
  }
  if (res.status === 204) return null;
  const txt = await res.text();
  return txt ? JSON.parse(txt) : null;
}

async function fetchConfig() {
  const data = await api('/config');
  els.domainSelect.innerHTML = '';
  (data?.domains || []).forEach((d) => {
    const o = document.createElement('option');
    o.value = d;
    o.textContent = d;
    els.domainSelect.appendChild(o);
  });
  if (data?.expirationMinutes) state.expirationMinutes = data.expirationMinutes;
}

/* ============ Address ============ */
async function generateAddress({ username = '', domain = '' } = {}) {
  try {
    const data = await api('/email', {
      method: 'POST',
      body: JSON.stringify({
        username: username.trim() || undefined,
        domain: domain || undefined,
      }),
    });
    state.address = data.address;
    state.login = data.login;
    state.domain = data.domain;
    state.expiresAt = data.expiresAt || null;
    els.emailAddress.value = data.address;
    selectDomain(data.domain);
    startExpiryTimer();
    loadInbox(false);
    copyBtnToast(els.copyEmailBtn, state.t.address_copied);
  } catch (err) {
    toast(state.t.error_generate + ': ' + err.message);
  }
}

function selectDomain(domain) {
  Array.from(els.domainSelect.options).forEach((o) => { o.selected = (o.value === domain); });
}

/* ============ Expiry countdown ============ */
const EXPIRY_WARN_SECONDS = 5 * 60;

function startExpiryTimer() {
  stopExpiryTimer();
  // لا يوجد تاريخ انتهاء → لا عداد عرض
  if (!state.expiresAt) return;
  updateExpiryTimer();
  state.timerId = setInterval(updateExpiryTimer, 1000);
}

function stopExpiryTimer() {
  if (state.timerId) { clearInterval(state.timerId); state.timerId = null; }
}

function updateExpiryTimer() {
  if (!state.expiresAt) {
    showExpiry('--:--', false);
    return;
  }
  const seconds = Math.max(0, Math.ceil((new Date(state.expiresAt).getTime() - Date.now()) / 1000));
  if (seconds <= 0) {
    showExpiry(state.t.expired, true);
    stopExpiryTimer();
    return;
  }
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  showExpiry(`${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`, seconds <= EXPIRY_WARN_SECONDS);
}

function showExpiry(text, warn) {
  if (!els.expiryTimer) return;
  els.expiryTimer.textContent = text;
  els.expiryTimer.classList.toggle('warn', !!warn);
  els.expiryTimer.classList.toggle('expired', text === state.t.expired);
}

/* ============ Copy helpers ============ */
function copyBtnToast(btn, msg) {
  const orig = btn.textContent;
  btn.textContent = msg;
  btn.classList.add('copied');
  setTimeout(() => { btn.textContent = orig; btn.classList.remove('copied'); }, 1400);
}


/* ============ Inbox ============ */
async function loadInbox(showToastOnError = false) {
  if (!state.address) return;
  try {
    const data = await api(`/inbox?address=${encodeURIComponent(state.address)}`);
    state.messages = data?.messages || [];
    render();
  } catch (err) {
    if (showToastOnError) toast(state.t.error_inbox + ': ' + err.message);
  }
}

function render() {
  els.messageList.innerHTML = '';
  const sorted = [...state.messages].sort(
    (a, b) => new Date(b.date || 0) - new Date(a.date || 0)
  );
  els.badge.textContent = sorted.length;

  if (sorted.length === 0) {
    els.emptyState.classList.remove('hidden');
    els.messageList.classList.add('hidden');
    return;
  }
  els.emptyState.classList.add('hidden');
  els.messageList.classList.remove('hidden');

  sorted.forEach((m) => {
    const item = document.createElement('li');
    item.className = 'message-item' + (m.hasOtp ? ' new' : '') + (m.unread ? ' unread' : '');
    item.setAttribute('role', 'button');
    item.setAttribute('tabindex', '0');
    item.dataset.id = m.id;

    const initials = (m.from.match(/\b\w/g) || []).slice(0, 2).join('').toUpperCase() || '?';
    const time = m.date ? formatTime(m.date) : '--';

    item.innerHTML = `
      <div class="avatar" aria-hidden="true">${escapeHtml(initials)}</div>
      <div class="message-info">
        <div class="message-from">${escapeHtml(m.from || '—')}</div>
        <div class="message-subject">${escapeHtml(m.subject || '(No subject)')}${m.hasOtp ? ' <span class="otp-marker" aria-hidden="true">● code</span>' : ''}</div>
      </div>
      <div class="message-time">${escapeHtml(time)}</div>
      <div class="message-actions">
        <button class="btn-icon delete-msg" title="${state.t.delete}" aria-label="${state.t.delete}" data-action="delete">${svgDelete()}</button>
      </div>
    `;

    item.addEventListener('click', (e) => {
      if (e.target.closest('[data-action="delete"]')) return;
      openMessage(m);
    });
    item.querySelector('[data-action="delete"]').addEventListener('click', (e) => {
      e.stopPropagation();
      deleteMessage(m);
    });

    els.messageList.appendChild(item);
  });
}

async function openMessage(m) {
  state.currentMessageId = m.id;
  try {
    // تعبئة البيانات الأساسية من بيانات القائمة (التي تحتوي body/htmlBody لو روجعت من الخدمة)
    els.detailFrom.textContent = m.from || '—';
    els.detailSubject.textContent = m.subject || '(لا موضوع)';
    els.detailDate.textContent = m.date ? `${formatTime(m.date)}  •  ${formatDate(m.date)}` : '—';

    // corpo الرسالة: جرب من بيانات القائمة أولاً، ثم getMessage كاحتياطي
    let body = m.body || '';
    let htmlBody = m.htmlBody || '';
    let atts = m.attachments || [];

    if (!body && !htmlBody) {
      try {
        const msg = await api(`/message?address=${encodeURIComponent(state.address)}&id=${encodeURIComponent(m.id)}`);
        if (msg) {
          body = msg.body || msg.text || msg.body || '';
          htmlBody = msg.htmlBody || msg.html || msg.bodyHtml || msg.content || htmlBody;
          if (msg.attachments && msg.attachments.length) atts = msg.attachments;
        }
      } catch (err) {
        // تجاهل خطأ getMessage واستخدم بيانات القائمة المتاحة
      }
    }

    if (htmlBody) {
      els.detailContent.innerHTML = htmlBody;
      els.detailContent.classList.remove('empty');
    } else if (body) {
      els.detailContent.textContent = body;
      els.detailContent.classList.remove('empty');
    } else {
      els.detailContent.innerHTML = '<div style="color:var(--text-muted);font-style:italic;padding:20px;text-align:center">لا يوجد محتوى نصي في هذه الرسالة</div>';
      els.detailContent.classList.add('empty');
    }

    // المرفقات
    renderAttachments(atts);

    // لافتة رمز التحقق (OTP)
    const code = m.otpCode || extractOtp((m.subject || '') + ' ' + body + ' ' + htmlBody);
    if (code) {
      els.otpCode.textContent = code;
      els.otpBanner.classList.remove('hidden');
    } else {
      els.otpBanner.classList.add('hidden');
    }

    // إظهار تفاصيل الرسالة داخل صندوق الوارد وإخفاء القائمة
    els.messageList.classList.add('hidden');
    els.messageView.classList.remove('hidden');
    els.messageView.scrollTop = 0;

    const item = els.messageList.querySelector(`[data-id="${m.id}"]`);
    if (item) item.classList.remove('new', 'unread');
  } catch (err) {
    toast('خطأ في تحميل الرسالة: ' + err.message);
    els.messageList.classList.add('hidden');
    els.messageView.classList.remove('hidden');
    els.detailContent.textContent = 'حدث خطأ أثناء تحميل محتوى الرسالة.';
  }
}

function renderAttachments(atts) {
  els.attachments.innerHTML = '';
  if (atts.length) {
    els.attachments.classList.remove('hidden');
    atts.forEach((a) => {
      const link = document.createElement('a');
      link.className = 'attachment';
      link.href = a.url || '#';
      link.textContent = a.filename || 'مرفق';
      link.target = '_blank';
      link.rel = 'noopener';
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('width', '16');
      svg.setAttribute('height', '16');
      svg.innerHTML = '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="3" x2="12" y2="13"/><path d="M1 8h9M21 8H9" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>';
      link.prepend(svg);
      els.attachments.appendChild(link);
    });
  } else {
    els.attachments.classList.add('hidden');
  }
}

function showInbox() {
  els.messageView.classList.add('hidden');
  els.messageList.classList.remove('hidden');
  state.currentMessageId = null;
}

function extractOtp(text) {
  const m = /(?:verification|code|OTP|otp|pin|password)\s*:?\s*(\b\d{4,8}\b)/i.exec(text || '');
  return m ? m[1] : null;
}

async function deleteMessage(m) {
  try {
    await api(`/message?address=${encodeURIComponent(state.address)}&id=${encodeURIComponent(m.id)}`, { method: 'DELETE' });
    toast(state.t.deleted);
    if (state.currentMessageId === m.id) showInbox();
    loadInbox(false);
  } catch (err) {
    toast(state.t.error_delete + ': ' + err.message);
  }
}

async function handleDeleteCurrent() {
  if (!state.currentMessageId) return;
  const m = { id: state.currentMessageId };
  await deleteMessage(m);
}

async function clearInbox() {
  try {
    await api(`/inbox?address=${encodeURIComponent(state.address)}`, { method: 'DELETE' });
    toast(state.t.cleared);
    renderMessages([]);
  } catch (err) {
    toast(state.t.error_clear + ': ' + err.message);
  }
}

function renderMessages(messages) {
  state.messages = messages || [];
  render();
}

/* ============ Polling ============ */
function startPolling() {
  stopPolling();
  if (!state.address) return;
  state.pollId = setInterval(() => loadInbox(false), POLL_INTERVAL);
}

function stopPolling() {
  if (state.pollId) { clearInterval(state.pollId); state.pollId = null; }
}

/* ============ Copy helpers ============ */
async function copyEmail() {
  const addr = els.emailAddress.value;
  if (!addr) return;
  await navigator.clipboard.writeText(addr);
  copyBtnToast(els.copyEmailBtn, state.t.copied);
  toast(state.t.address_copied);
}

async function copyOtpCode() {
  const code = els.otpCode.textContent.trim();
  if (!code) return;
  await navigator.clipboard.writeText(code);
  showCopyToast(els.copyOtpBtn, els.copyOtpToast, state.t.code_copied);
}

function showCopyToast(btn, toastEl, msg) {
  const orig = btn.textContent;
  btn.textContent = state.t.copied;
  btn.classList.add('copied');
  setTimeout(() => { btn.textContent = orig; btn.classList.remove('copied'); }, 1400);

  toastEl.classList.add('show');
  setTimeout(() => { toastEl.classList.remove('show'); }, 1800);
}

function toast(message, ms = 3000) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  els.toastContainer.appendChild(el);
  requestAnimationFrame(() => { el.classList.add('show'); });
  setTimeout(() => {
    el.classList.remove('show');
    setTimeout(() => el.remove(), 200);
  }, ms);
}

/* ============ UI helpers ============ */
function formatTime(iso) {
  try {
    return new Date(iso).toLocaleTimeString(state.lang === 'ar' ? 'ar-SA' : 'en-US', { hour: '2-digit', minute: '2-digit' });
  } catch (e) { return iso; }
}

function formatDate(iso) {
  try {
    return new Date(iso).toLocaleDateString(state.lang === 'ar' ? 'ar-SA' : 'en-US', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch (e) { return iso; }
}

function escapeHtml(s) {
  if (!s) return '';
  const d = document.createElement('div');
  d.textContent = s;
  return d.innerHTML;
}

function svgDelete() {
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>';
}

init();
