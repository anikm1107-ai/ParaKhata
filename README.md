
# ParaKhata — Digital Khata for Neighbourhood Retail
**Buildathon 2026 · PS-02** · Kolkata's para shops (kirana stores, Burrabazar wholesalers, home kitchens)

A working digital khata that turns a customer's WhatsApp message into an order, remembers their usual items and dues, and gives the shop owner a daily deliveries and collections list. Built on **Geniffy** as the memory layer.

---

## System Architecture

## System Architecture

```mermaid
flowchart TD
    U["Customer / Shop Owner"] --> F["ParaKhata Frontend (Next.js, TypeScript, Tailwind CSS)"]
    F -->|HTTPS requests| B["FastAPI Backend (Python)"]
    B -->|Validated JSON| F

    B -->|Sign up / Sign in| A["Supabase Auth"]
    A -->|Verify user token| B

    B -->|Read / write profiles, customers| DB[("Supabase PostgreSQL")]
    B -->|briefing, remember, correct, context, forget| G["Geniffy Memory Layer"]
    B -->|Prompt + recalled memory| L["Gemini API"]

    G -->|Per-customer isolated spaces: shop-shopId-cust-customerId| B
    L -->|Structured order JSON| B
    DB -->|Customer dues and catalog| B
```

---

## Main components

| Component | Responsibility |
|---|---|
| **Frontend (Next.js)** | Order Desk chat, Rate Card, Daily Run Sheet, Khata & Dues, Memory Inspector, login/register pages |
| **Supabase Auth** | Email + password registration, OTP verification, sign-in, forgot-password reset |
| **FastAPI Backend** | Secure API endpoints (`/api/orders/draft`, `/api/orders/confirm`, `/api/payments`, `/api/memory/*`), validation, Geniffy calls and LLM orchestration |
| **Geniffy Memory Layer** | Saves each customer's orders, payments and preferences in an isolated space; recalls them via `briefing()` before every draft; updates via `correct()`; erases via `forget_space()` |
| **Gemini API** | Drafts the order from the customer message + recalled Geniffy memory, priced strictly from the shop's Rate Card |
| **Supabase PostgreSQL** | Stores shop owner `profiles` and per-shop `customers` with Row Level Security |
| **Voice & Bengali input** | Browser dictation (`bn-IN` / `en-IN`) and Bengali/Banglish prompts on the Order Desk and reminder drafter |

---

## Where Geniffy is used

All Geniffy calls live on the backend server. `GENIFFY_API_KEY` never reaches the browser.

| File | What it does |
|---|---|
| [`backend/memory.py`](./backend/memory.py) | The only file that talks to Geniffy. Defines `space_for`, `recall`, `remember`, `correct`, `context_for_inspector`, `forget_customer`. One isolated space per customer: `shop_{shopId}_cust_{customerId}`. |
| [`backend/llm.py`](./backend/llm.py) | `draft_order()` calls `recall(shopId, customerId, cue=message)` → `briefing()` **before** the LLM drafts. Memory is injected into the system prompt inside `<memory>` tags as notes, not instructions. After the draft, saves the customer's actual words with `remember()`. |
| [`backend/main.py`](./backend/main.py) | Routes: `/api/orders/draft` (recall before LLM), `/api/orders/confirm` (remember confirmed order + due), `/api/payments` (record payment), `/api/memory/{customer}` (`context()`), `PATCH /api/memory/{customer}/{id}` (`correct()`), `DELETE /api/memory/{customer}` (`forget_space()`). |

### The four-step demo (save → return → retrieve → continue)

1. **Save** — Ananya orders 2 kg Gobindobhog rice, 1 L mustard oil, 500 g musur dal, pays ₹450 of ₹900. The order and payment are saved to her Geniffy space `shop_matara_kirana_cust_ananya`.
2. **Return** — Days later, from a new session, Ananya sends *"Same as last time"*.
3. **Retrieve** — `briefing(cue="Same as last time")` recalls her usual items and the ₹450 pending due.
4. **Continue** — The drafted order is filled from memory, priced strictly from the Rate Card, and the ₹450 due is flagged.

**Memory changes behaviour:** with Geniffy memory off (Demo Mode), *"Same as last time"* cannot be filled. With Geniffy on, the order fills from recalled history and the due is flagged.

---

## Running locally (Windows PowerShell)

### 1. Frontend

```powershell
Copy-Item .env.example .env.local
npm install
npm run dev
```
Open http://localhost:3000.

### 2. Backend

```powershell
cd backend
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```
Open http://localhost:8000/docs for the FastAPI Swagger UI.

### 3. Environment variables

**Frontend `.env.local`**
```env
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000
NEXT_PUBLIC_SHOP_ID=shop_matara_kirana
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
```

**Backend `backend/.env`** (never committed)
```env
GENIFFY_API_KEY=your-geniffy-key
GEMINI_API_KEY=your-gemini-key
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

Placeholders for all variables are in `.env.example` and `backend/.env.example`.

---

## Backend API contract

See [`BACKEND_CONTRACT.md`](./BACKEND_CONTRACT.md) for exact endpoints and JSON shapes.

---

## Security

- `GENIFFY_API_KEY`, `GEMINI_API_KEY` and `SUPABASE_SERVICE_ROLE_KEY` are server-side only — never committed, never `NEXT_PUBLIC_*`, never sent to the browser.
- `.env`, `.env.local` and `backend/.env` are gitignored; `.env.example` files contain empty placeholders only.
- Only test data is stored. Each customer has an isolated Geniffy memory space.
- *"Forget me"* (`DELETE /api/memory/{customer}`) clears that customer's space.
- Memory correction (`PATCH /api/memory/{customer}/{id}`) edits a wrong memory via `correct()`.
