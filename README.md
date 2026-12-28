# TempMail — Fully functional temporary email service

A modern, responsive temporary-email website that generates disposable inboxes and receives **real** inbound email. Built with Node.js + Express on the backend and a dependency-free vanilla-JS frontend (no build step).

## Features

- Instant temporary email address on load
- Custom username (before the `@`) + domain selection from the provider's configured domains
- Copy Email / Generate Random Email / Change Email buttons
- Real inbound email reception via a configured mail provider (default: the public 1secmail service — no API key required)
- Auto-refreshing inbox (polls every 8 s while the tab is visible)
- Verification / OTP codes detected automatically and shown prominently with a **Copy code** button
- Sender, subject, timestamp, and message body for every email
- Delete individual messages and clear the whole inbox
- Configurable expiration with a live countdown timer
- Dark / light mode, English / Arabic with full RTL layout
- Responsive desktop and mobile layouts

## Quick start

```bash
# 1. Install dependencies
npm install

# 2. Configure (optional)
cp .env.example .env
# edit .env if you want a different port, expiration, or provider

# 3. Start the dev server
npm run dev   # or: npm start
```

Open **http://localhost:3000** (or the PORT you set). The backend logs the listening URL on startup.

## Environment variables

Copy `.env.example` to `.env` and adjust:

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `3000` | HTTP port |
| `EMAIL_PROVIDER` | `secmail` | Inbound provider: `secmail` (default) or `mailslurp` |
| `SECMAIL_BASE_URL` | `https://www.1secmail.com/api/v1` | 1secmail API base |
| `MAILSLURP_API_KEY` | *(none)* | MailSlurp API key (private production inboxes) |
| `EXPIRATION_MINUTES` | `60` | How long a generated address stays "active" before the countdown shows expired |
| `FRONTEND_ORIGIN` | `*` | CORS origin for the frontend |

## How real email arrives

The backend plugs in an **inbound email provider**. The default provider is **1secmail** (`https://www.1secmail.com`), a real public inbound email service:

- `GET /api/domains` → fetches the domains actually configured for the service
- `POST /api/email` → creates a real mailbox (`login@domain`) on that service
- `GET /api/inbox` → polls the service for messages that were genuinely sent to that address
- `GET /api/message` → returns the full body of a received message

Because the frontend polls `/api/inbox` every 8 seconds, incoming mail shows up automatically (near real-time). No messages are simulated — every item in the inbox was sent to the address over SMTP.

> **Privacy note:** 1secmail mailboxes are public — anyone who knows the address can read its inbox. For private production inboxes, swap the provider for **MailSlurp** (set `EMAIL_PROVIDER=mailslurp` + `MAILSLURP_API_KEY`), **AWS SES + SNS**, or **Mailgun Routes**. The provider interface is in `lib/providers/secmail.js`, so you can add an adapter there.

## Project structure

```
server.js              # Express backend + API routes
lib/providers/secmail.js  # 1secmail inbound provider (real email)
public/index.html      # Frontend markup (RTL + dark mode ready)
public/style.css       # All styles (no external CSS framework)
public/app.js          # Frontend logic, i18n, polling, OTP detection
.env.example           # Example configuration
package.json           # Node scripts: dev / start / test
```

## Production deployment

The app is a plain Express server — deploy anywhere Node runs (Render, Railway, Fly, DigitalOcean App Platform, a VPS, etc.):

```bash
npm install
npm start   # respects PORT from .env / environment
```

Then point your custom domain at it (or use the provider's domains as-is) and set `EMAIL_PROVIDER` / `MAILSLURP_API_KEY` if you need private inboxes.

## Testing

```bash
npm test   # placeholder (no test suite yet)
```

Manual test flow:
1. Open the site → an address is generated instantly.
2. Send a real email to that address from any other mailbox (e.g. a Gmail account).
3. Watch the inbox refresh and the message appear, with sender/subject/time/body.
4. If the message contains a verification code, it appears in the banner with Copy code.
5. Try: change username/domain, copy email, delete a message, clear inbox, toggle dark mode, switch to Arabic (RTL).

## License

MIT
