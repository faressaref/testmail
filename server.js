import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import SecmailProvider from './lib/providers/secmail.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors({ origin: process.env.FRONTEND_ORIGIN || '*' }));
app.use(express.json());
// Serve the frontend from the public folder using an absolute path so it
// works no matter what working directory the host starts the app from.
app.use(express.static(path.join(__dirname, 'public')));

// Safety net: always serve the frontend index page on the root path.
app.get('/', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ---------- Provider ----------
const fallbackDomains = process.env.SECMAIL_FALLBACK_DOMAINS
  ? process.env.SECMAIL_FALLBACK_DOMAINS.split(',').map((d) => d.trim()).filter(Boolean)
  : ['1sec.email'];

const provider = new SecmailProvider({
  baseUrl: process.env.SECMAIL_BASE_URL || 'https://1sec.email',
  expirationMinutes: Number(process.env.EXPIRATION_MINUTES) || 60,
  fallbackDomains,
});

// ---------- Routes ----------

// Public config for the frontend (domains, expiration, provider name).
app.get('/api/config', async (_req, res) => {
  let domains;
  try {
    domains = await provider.listDomains();
  } catch (err) {
    domains = provider.fallbackDomains;
  }
  res.json({
    provider: provider.name,
    domains,
    expirationMinutes: provider.expirationMinutes,
    degraded: provider.degraded,
  });
});

// Generate / change a temporary email address.
// Body: { username?: string, domain?: string }
app.post('/api/email', async (req, res) => {
  try {
    const { username, domain } = req.body || {};
    const email = await provider.generateEmail({ username, domain });
    res.json(email);
  } catch (err) {
    res.status(502).json({ error: 'email_generation_failed', message: err.message });
  }
});

// List inbox messages for an address. Query: ?address=user@domain.com
app.get('/api/inbox', async (req, res) => {
  try {
    const { address } = req.query;
    if (!address) return res.status(400).json({ error: 'address_required' });
    const messages = await provider.listMessages(address);
    res.json({ address, messages });
  } catch (err) {
    res.status(502).json({ error: 'inbox_fetch_failed', message: err.message });
  }
});

// Get a single message (full body). Query: ?address=...&id=...
app.get('/api/message', async (req, res) => {
  try {
    const { address, id } = req.query;
    if (!address || !id) return res.status(400).json({ error: 'address_and_id_required' });
    const message = await provider.getMessage(address, id);
    res.json(message);
  } catch (err) {
    res.status(502).json({ error: 'message_fetch_failed', message: err.message });
  }
});

// Delete a single message. Query: ?address=...&id=...
app.delete('/api/message', async (req, res) => {
  try {
    const { address, id } = req.query;
    if (!address || !id) return res.status(400).json({ error: 'address_and_id_required' });
    await provider.deleteMessage(address, id);
    res.json({ ok: true });
  } catch (err) {
    res.status(502).json({ error: 'message_delete_failed', message: err.message });
  }
});

// Clear the whole inbox. Query: ?address=...
app.delete('/api/inbox', async (req, res) => {
  try {
    const { address } = req.query;
    if (!address) return res.status(400).json({ error: 'address_required' });
    await provider.clearInbox(address);
    res.json({ ok: true });
  } catch (err) {
    res.status(502).json({ error: 'inbox_clear_failed', message: err.message });
  }
});

app.get('/health', (_req, res) => res.json({ ok: true }));

app.listen(PORT, () => {
  console.log(`tempmail backend listening on http://localhost:${PORT}`);
  console.log(`email provider: ${provider.name} (expiration: ${provider.expirationMinutes} min)`);
});
