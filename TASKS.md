# VoiceDukaan — Implementation Checklist (`TASKS.md`)

> Product: **VoiceDukaan** — *Run Your Business With Your Voice.*
> Hackathon: India Runs on Voice — Scaler × Wispr Flow

## Phase 1: Architecture, Dependencies & Project Structure
- [x] Inspect workspace and runtime (`Node v24.18.0`, `npm 11.16.0`, built-in `node:sqlite`)
- [x] Initialize `package.json` and `package-lock.json` with React 18, Vite 6, Tailwind CSS v4, Framer Motion, Lucide React, Recharts, Express, TypeScript, Zod, and Vitest
- [x] Configure TypeScript (`tsconfig.json`, `tsconfig.server.json`), Vite, Tailwind CSS, `.gitignore`, `.dockerignore`, `.env.example`
- [x] Define shared domain types (`shared/types.ts`) using integer paise for exact INR representation

## Phase 2: Backend, SQLite Database & REST API
- [x] Implement SQLite schema (`shop_settings`, `customers`, `products`, `sales`, `sale_items`, `expenses`, `credit_transactions`, `stock_movements`, `voice_command_logs`) with parameterized queries and atomic transactions
- [x] Implement deterministic demo seed data (`is_demo = 1`) and confirmed demo reset
- [x] Implement service layer: `dashboardService`, `salesService`, `expensesService`, `creditService`, `inventoryService`, `reportsService`, `settingsService`, `transactionsService`
- [x] Implement duplicate submission prevention (idempotency keys + 15-second guard), negative stock prevention, and safe transaction reversal
- [x] Implement REST API routes + Zod validation + centralized error handling + `/api/health`

## Phase 3: Voice Recognition, Multilingual Command Parsing & Confirmation Workflow
- [x] Implement rule-based multilingual parser for Telugu (native script + romanized), Hindi (Devanagari + Hinglish), English, and mixed-language commands
- [x] Implement structured entity extraction (intent, customer, product, amount, quantity, unit, payment method, date, category, missing information)
- [x] Implement context-aware corrections (`"500 kaadu, 350 rupayalu"`), clarification prompts, confirm/cancel, and safe undo-last
- [x] Implement optional server-side Gemini API parser (`GEMINI_API_KEY` only if present) with strict Zod schema validation
- [x] Implement Web Speech API recognition, Speech Synthesis spoken responses, editable transcript, and Wispr Flow / external dictation compatibility

## Phase 4 & 5: Responsive Frontend, Dashboard, Voice Workspace & Business Modules
- [x] Build design system (`#12372A`, `#16A34A`, `#F7F8F2`), collapsible desktop sidebar, mobile bottom nav, persistent mic & quick voice drawer
- [x] Implement multilingual UI translations (Telugu, English, Hindi)
- [x] Build Dashboard connected to live SQLite stats, Recharts analytics, low-stock alerts, recent transactions, demo badges
- [x] Build Dedicated Voice Assistant view with animated waveform, suggestions, conversation history, structured preview card (Confirm/Edit/Cancel)
- [x] Build Sales Management (create sale, Cash/UPI/Credit, inventory deduction, history, filters, safe reversal)
- [x] Build Expenses Management (create expense, categories, daily/monthly totals, filters, safe reversal)
- [x] Build Customer Credit Ledger (customers, balances from ledger, credit & repayment recording, due dates, history, safe reversal)
- [x] Build Inventory Management (products, categories, thresholds, stock additions, low-stock alerts, search/filters, movement logs)
- [x] Build Reports (daily/weekly sales, expenses, net cash flow with accounting-profit disclaimer, outstanding credit, low stock, CSV export)
- [x] Build Settings (shop name, owner name, preferred language, voice toggle, theme contrast, confirmed demo data reset)

## Phase 6, 7 & 8: Polish, Tests, Docker & Verification
- [x] Create automated tests (`tests/voiceParser.test.ts`, `tests/apiAndDb.test.ts`, `tests/journey.test.ts`, `tests/motionUtilities.test.ts`) — 20/20 passing
- [x] Upgrade motion architecture (`src/styles/animations.css`, `src/lib/motionConfig.ts`, `src/lib/motionUtilities.ts`, `src/hooks/*`, `src/components/motion/*`, dimensional Canvas 2D `VoiceOrb`, kinetic `TextReveal`, `AnimatedCounter`, `ScrollReveal`, `ParallaxLayer`, `PageTransition`)
- [x] Create `Dockerfile` and `docker-compose.yml` exposing port `3000` with persistent SQLite volume
- [x] Write complete `README.md`
- [x] Run TypeScript check (`npm run typecheck`), production build (`npm run build`), Vitest suite (`npm test`), and live `http://localhost:3000` HTTP end-to-end checks
- [ ] Live Docker Compose build verification (not executed: `docker` CLI not installed in this Windows environment)
- [ ] Live Chrome DevTools browser inspection (blocked: Chrome remote debugging `DevToolsActivePort` not enabled on this host)
