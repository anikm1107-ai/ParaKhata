# ParaKhata — Frontend (Buildathon 2026 · PS-02)

Digital Khata for Kolkata's neighbourhood retail (*kirana* stores, Burrabazar wholesalers, and home kitchens). Built with **Next.js (App Router) + TypeScript + Tailwind CSS**.

This repository contains the **frontend only**. It runs immediately in **Demo Mode** (with realistic Kolkata test data and simulated Geniffy memory recall) and switches cleanly to your partner's Geniffy backend by setting `NEXT_PUBLIC_API_BASE_URL` in `.env.local`.

## Quick Start (Windows PowerShell 5.1 / VS Code)

```powershell
cd parakhata-frontend
Copy-Item .env.example .env.local
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

> **PowerShell 5.1 tip:** Run each command on its own line (or separate with `;`) rather than `&&`.

## What's Built

1. **Order Desk (`/`)** — WhatsApp-style customer chat with one-click test prompts (`"same as last time"`, `"same as last week, plus 2 kg atta"`, Bengali orders), voice-note dictation (`bn-IN` / `en-IN`), live Geniffy `briefing()` recall banner, editable drafted order card, and payment recording (`correct()`).
2. **Daily Run Sheet (`/daily`)** — Today's deliveries checklist and payment collections queue with status updates and quick payment settlement.
3. **Khata & Dues (`/dues`)** — Per-customer dues ledger and WhatsApp reminder drafter in **English**, **Bengali (বাংলা)**, and **Banglish**.
4. **Memory Inspector (`/memory`)** — *"What do you remember?"* view backed by `context()`, inline memory correction (`correct()`), and guarded *"Forget me"* (`forget_space`).

## Connecting Your Partner's Backend

1. Open `.env.local` and set:
   ```env
   NEXT_PUBLIC_API_BASE_URL=http://localhost:8000
   ```
2. Restart `npm run dev` (or flip the **Demo / Live API** pill in the top header).
3. See [`BACKEND_CONTRACT.md`](./BACKEND_CONTRACT.md) for the exact REST endpoints and JSON shapes expected by `src/lib/api.ts`.

## Security Rule

`GENIFFY_API_KEY` is **never** used in this frontend. All Geniffy calls (`space_for`, `recall`, `remember`, `correct`, `context`, `forget`) live strictly on the partner's backend server.
