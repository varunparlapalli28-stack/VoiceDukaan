# VoiceDukaan — Run Your Business With Your Voice

> **India Runs on Voice — Scaler × Wispr Flow Hackathon Prototype**
> Problem Statement: *Voice for Small Businesses*

VoiceDukaan is a voice-first business management application designed for Indian kirana stores, small retailers, street vendors, and local shopkeepers. It enables owners to manage **sales, expenses, customer credit (khata), repayments, inventory, and live business reports** using natural spoken commands in **Telugu** (native script & romanized), **English**, **Hindi** (Devanagari & Hinglish), and mixed-language speech.

---

## Key Features

- **Voice-First Transaction Engine**:
  - Browser Web Speech API (`te-IN`, `en-IN`, `hi-IN`) with animated audio waveform and listening/processing/responding states.
  - Spoken responses via Web Speech Synthesis API.
  - Editable transcript & external dictation input compatible with **Wispr Flow** and OS dictation tools, plus graceful unsupported-browser/permission fallbacks.
  - **Deterministic Multilingual Rule Parser** works 100% offline with zero external API keys. Optional server-side Gemini fallback (`GEMINI_API_KEY`) is strictly schema-validated before execution.
  - **Mandatory Confirmation & Voice Corrections**: All financial write actions show a structured preview card (with Confirm, Inline Edit, and Cancel). Supports context-aware voice corrections (`"500 kaadu, 350 rupayalu"`), clarification prompts for missing fields, duplicate prevention, and safe transaction reversal (`"Undo last transaction"`).
- **Live SQLite Business Dashboard**:
  - Today's sales, today's expenses, net cash flow, outstanding customer credit, low-stock alerts, recent transactions, weekly Recharts analytics, and clearly tagged demonstration data.
- **Full Business Modules**:
  - **Sales Management**: Cash, UPI, and Credit sales with automatic inventory deduction, search/filters, itemized bill view, and safe reversal.
  - **Expenses Management**: Categorized expenses with daily/monthly totals, filters, and safe reversal.
  - **Customer Credit Ledger**: Customer creation, accurate balance math (`SUM(credits) - SUM(repayments)`), due dates, repayment recording, and full history.
  - **Inventory Management**: Stock additions, low-stock threshold alerts, negative-stock prevention, and movement logs.
  - **Reports**: Date-range filtering, daily/weekly summaries, net cash flow (explicitly distinguished from accounting profit), outstanding credit report, low-stock report, and CSV export.
  - **Settings**: Shop name, owner name, preferred language (`te` / `en` / `hi`), spoken response toggle, high-contrast theme option, and confirmed demo data reset.

---

## Tech Stack

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS v4, Framer Motion, GSAP + ScrollTrigger, Lenis, Three.js (WebGL), Lucide React, Recharts
- **Backend**: Node.js 24, Express, TypeScript, Zod validation
- **Database**: SQLite (`node:sqlite` `DatabaseSync`) with WAL mode, integer paise currency precision, parameterized SQL, and persistent volume support
- **Voice**: Web Speech API (`SpeechRecognition`), Speech Synthesis API, rule-based multilingual parser + optional Gemini API integration
- **Containerization**: Multi-stage `Dockerfile` + `docker-compose.yml` on port `3000`

---

## Supported Voice Commands (Examples)

| Command | Language / Style | Action |
|---|---|---|
| `Ravi ki 500 rupayalu appu rayi.` | Romanized Telugu | Preview ₹500 credit for Ravi |
| `రవికి 500 రూపాయలు అప్పు రాయి` | Telugu Script | Preview ₹500 credit for Ravi |
| `500 kaadu, 350 rupayalu.` | Romanized Telugu | Update pending draft amount to ₹350 |
| `Confirm.` / `అవును` / `Avunu` | English / Telugu | Confirm & execute pending transaction |
| `Suresh 300 rupayalu ichadu.` | Romanized Telugu | Preview ₹300 repayment from Suresh |
| `Current bill 1500 kattanu.` | Mixed Telugu/English | Preview ₹1,500 utilities expense |
| `Ee roju sales entha?` | Romanized Telugu | Query today's sales from SQLite |
| `Sugar entha stock undhi?` | Mixed Telugu/English | Query Sugar stock & low-stock status |
| `2 kg rice 120 rupees ki ammanu.` | Mixed Telugu/English | Preview ₹120 Rice sale & deduct 2 kg |
| `Add 20 packets of biscuits to stock.` | English | Preview +20 packets Biscuits restock |
| `Record a sale of 250 rupees.` | English | Preview ₹250 quick sale |
| `Show pending customer payments.` | English | List customers with pending credit |
| `How much did I spend today?` | English | Query today's expense total |
| `Cancel transaction.` / `రద్దు చేయి` | English / Telugu | Discard pending draft |
| `Undo last transaction.` | English | Preview safe reversal of last entry |

---

## Running Locally (Zero API Keys Required)

1. **Install dependencies**:
   ```bash
   npm install
   ```
2. **Development mode** (Vite frontend + Express API):
   ```bash
   npm run dev
   ```
   - Backend API: `http://localhost:3000`
   - Vite Dev Server: `http://localhost:5173` (proxied to `/api`)
3. **Production build & single-port run**:
   ```bash
   npm run build
   npm start
   ```
   Open `http://localhost:3000`.
4. **Run automated tests**:
   ```bash
   npm test
   ```

---

## Running with Docker Compose

No `.env` file or secret API keys are required.

```bash
docker compose up --build
```

Then open `http://localhost:3000`.

SQLite data is persisted in the named Docker volume `voicedukaan_data` mounted at `/app/data`.

---

## Project Architecture

```text
├── server/
│   ├── app.ts                  # Express factory, health check, static SPA serving
│   ├── index.ts                # Port 3000 HTTP entrypoint
│   ├── db/
│   │   ├── database.ts         # SQLite schema (9 tables), WAL, transactions
│   │   └── seed.ts             # Deterministic demo records (is_demo = 1)
│   ├── middleware/
│   │   └── errorHandler.ts     # Centralized Zod/SQLite/AppError handler
│   ├── routes/                 # REST API routers (/api/dashboard, sales, expenses, credit, inventory, reports, settings, voice)
│   └── services/               # Business logic, reversal engine, rule-based & optional Gemini voice parsers
├── shared/
│   └── types.ts                # Shared TypeScript interfaces & paise helpers
├── src/
│   ├── components/             # Layout, VoiceDock, Waveform, TransactionPreviewCard, StatCard
│   ├── context/                # AppContext & VoiceContext (Web Speech + TTS + draft workflow)
│   ├── i18n/translations.ts    # Telugu, English, Hindi UI strings & voice suggestions
│   ├── lib/                    # API client, INR formatters, Speech API wrappers
│   └── pages/                  # Dashboard, Voice Assistant, Sales, Expenses, Credit Ledger, Inventory, Reports, Settings
├── tests/                      # Vitest unit, API/DB persistence, and full journey tests
├── Dockerfile
└── docker-compose.yml
```

---

## Known Limitations

- **Web Speech API Browser Support**: Live microphone recognition depends on browser support (`SpeechRecognition` / `webkitSpeechRecognition`, best supported in Chromium-based browsers on HTTPS or `localhost`). When unavailable or permission is denied, VoiceDukaan clearly notifies the user and provides an editable text input compatible with Wispr Flow and OS dictation.
- **No Real Payment Gateway**: Recording Cash, UPI, or Credit payment methods updates ledger records only; live UPI/card payment processing is intentionally out of scope for this prototype.
- **Optional Gemini Fallback**: Natural language commands outside the built-in multilingual rule patterns require a server-side `GEMINI_API_KEY` to invoke Gemini fallback; all core commands work offline without it.
