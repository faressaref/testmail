/**
 * 1sec.email inbound email provider.
 *
 * Real inbound email reception via the 1sec.email service
 * (https://1sec.email). No API key is required, which makes it ideal for
 * demos and self-hosted instances. The trade-off is that mailboxes are public
 * (anyone who knows the address can read its inbox). For private production
 * inboxes, swap this provider for MailSlurp / AWS SES + SNS / Mailgun Routes.
 *
 * API reference: https://1sec.email/developers
 * OpenAPI: https://1sec.email/api/v1/openapi.json
 */

const DEFAULT_BASE_URL = 'https://1sec.email';

export default class SecmailProvider {
  constructor({ baseUrl = DEFAULT_BASE_URL, expirationMinutes = 60, fallbackDomains = [] } = {}) {
    this.name = 'onesec.email';
    this.baseUrl = baseUrl;
    // Preferred expiration (minutes) if the service does not supply a TTL.
    this.expirationMinutes = expirationMinutes;
    // Domains used when the provider's domain-list endpoint is unreachable, so
    // email generation keeps working even if the configured domain is gone.
    this.fallbackDomains = fallbackDomains.filter(Boolean);
    this._domainsCache = null;
    this._domainsCacheTs = 0;
    this._degraded = false;
  }

  get degraded() {
    return this._degraded;
  }

  async _request(path, opts = {}) {
    const url = this.baseUrl + path;
    const res = await fetch(url, {
      headers: { Accept: 'application/json', ...(opts.headers || {}) },
      ...opts,
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      throw new Error(`provider http ${res.status}: ${txt.slice(0, 200)}`);
    }
    const text = await res.text();
    if (!text) return null;
    try {
      return JSON.parse(text);
    } catch (err) {
      throw new Error(`provider returned invalid JSON: ${text.slice(0, 200)}`);
    }
  }

  async listDomains() {
    const now = Date.now();
    if (this._domainsCache && now - this._domainsCacheTs < 5 * 60 * 1000) {
      return this._domainsCache;
    }
    try {
      const data = await this._request('/api/v1/domains');
      let domains = [];
      if (data && Array.isArray(data.domains)) domains = data.domains;
      else if (Array.isArray(data)) domains = data.map((d) => (typeof d === 'string' ? d : d.domain));
      domains = domains.filter(Boolean);
      if (!domains.length) throw new Error('no domains available from provider');
      this._degraded = false;
      this._domainsCache = domains;
      this._domainsCacheTs = now;
      return domains;
    } catch (err) {
      if (this.fallbackDomains.length) {
        this._degraded = true;
        return [...this.fallbackDomains];
      }
      throw err;
    }
  }

  _parseAddress(address) {
    const at = address.lastIndexOf('@');
    if (at === -1) throw new Error('invalid email address');
    return { login: address.slice(0, at), domain: address.slice(at + 1) };
  }

  async generateEmail({ username, domain } = {}) {
    const domains = await this.listDomains();
    const useDomain = domain && domains.includes(domain) ? domain : domains[0];

    // اسم المستخدم يُستخدم كما كتبه الزائر بحرية: يُTrim ويُحوَّل لحروف صغيرة،
    // ويُستبدل الفراغ الداخلي بنقطة. إن لم يُعطَ اسم، يُولّد اسم عشوائي.
    const login = username && username.trim()
      ? String(username).trim().toLowerCase().replace(/\s+/g, '.')
      : `t_${Math.random().toString(36).slice(2, 14)}`;
    const address = `${login}@${useDomain}`;

    // 1sec.email serves any address's inbox on demand, so we honor the
    // requested username directly instead of letting the service randomize it.
    // مدة الصلاحية أُزيلت — العنوان لا ينتهي ولا يُحذف تلقائياً من هنا.
    return {
      address,
      login,
      domain: useDomain,
      expiresAt: null,
      expiresInMs: 0,
      provider: this.name,
    };
  }

  async listMessages(address) {
    const { login, domain } = this._parseAddress(address);
    const encoded = encodeURIComponent(`${login}@${domain}`);
    const data = await this._request(`/api/v1/mailbox/${encoded}/messages`);
    if (!data || !Array.isArray(data.messages)) return [];
    return data.messages.map((m) => this._normalizeMessage(address, m));
  }

  async getMessage(address, id) {
    const { login, domain } = this._parseAddress(address);
    const encoded = encodeURIComponent(`${login}@${domain}`);
    const data = await this._request(`/api/v1/mailbox/${encoded}/messages/${encodeURIComponent(id)}`);
    if (!data) return null;
    return {
      ...this._normalizeMessage(address, data),
      id: String(data.id || id),
      from: data.from || '',
      subject: data.subject || '',
      date: data.createdAt || data.date || '',
      body: data.text || data.textBody || data.body || data.content || '',
      htmlBody: data.html || data.htmlBody || data.bodyHtml || data.content || '',
      attachments: Array.isArray(data.attachments) ? data.attachments : [],
    };
  }

  async deleteMessage(address, id) {
    const { login, domain } = this._parseAddress(address);
    const encoded = encodeURIComponent(`${login}@${domain}`);
    await this._request(`/api/v1/mailbox/${encoded}/messages/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    return { ok: true };
  }

  async clearInbox(address) {
    const { login, domain } = this._parseAddress(address);
    const encoded = encodeURIComponent(`${login}@${domain}`);
    await this._request(`/api/v1/mailbox/${encoded}/messages`, { method: 'DELETE' });
    return { ok: true };
  }

  _normalizeMessage(address, m) {
    const id = String(m.id);
    const subject = m.subject || '(No subject)';
    const from = m.from || '';
    // 1sec.email ترجع حقل date وليس createdAt
    const date = m.date || '';
    const preview = (m.preview || m.subject || '').slice(0, 200);
    // الخدمة تستخرج رمز التحقق تلقائياً في الحقل extracted.otp
    const otpCode =
      m.extracted?.otp ||
      this._extractOtp(subject + ' ' + preview);
    return {
      id,
      from,
      subject,
      date,
      size: m.size || 0,
      bodyPreview: preview,
      // لو القائمة ريجعت corpo الرسالة، نحتفظ بيه علشان نستخدمه عشان ما نضطر نستدعي getMessage
      body: m.body || m.text || '',
      htmlBody: m.html || m.htmlBody || '',
      otpCode,
      hasOtp: !!otpCode,
      address,
    };
  }

  _extractOtp(text) {
    const match = /(?:verification|code|OTP|otp|pin|password)\s*:?\s*(\b\d{4,8}\b)/i.exec(text || '');
    return match ? match[1] : null;
  }
}
