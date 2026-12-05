# GUNA Portal — Frontend Application

**Graded Unified Norms for Accreditation (GUNA)** is a government-oriented tender evaluation and contractor accreditation platform developed for the **Ministry of Housing & Urban Affairs (MoHUA)**.

This repository contains the **React + TypeScript + Vite** frontend portal providing four role-based experiences: **Home**, **Public Portal**, **Contractor Portal**, and **Official Control Centre**.

---

## Tech Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Framework** | React 19 + TypeScript 5.9 | Component-driven UI with strict type safety |
| **Build Tool** | Vite 8 | Fast HMR dev server & production bundling |
| **Routing** | React Router DOM v7 | Client-side SPA routing (`/`, `/public`, `/contractor`, `/official`) |
| **Animations** | Motion (`motion/react`) | `TextAnimate` blur-in-up character/word reveals & reduced-motion support |
| **Utilities** | `clsx`, `tailwind-merge` | Class merging (`cn()`), CSV export, Indian state/GSTIN formatting |
| **Typography** | Inter & JetBrains Mono | Tabular numerals (`tabular-nums`) and monospaced technical IDs |
| **Deployment** | Vercel (`vercel.json`) | SPA fallback rewrites to `/index.html` |

---

## System Architecture & Routing

```mermaid
flowchart TD
    A[Browser / Vercel SPA Rewrite] --> B[App.tsx]
    B --> C[ToastProvider]
    C --> D[PortalSessionProvider]
    D --> E[Layout.tsx - Sticky Header, Notifications, Dark Mode]

    E --> F["/ (Home.tsx)"]
    E --> G["/public (PublicPortal.tsx)"]
    E --> H["/contractor (ContractorPortal.tsx)"]
    E --> I["/official (OfficialPortal.tsx)"]

    F & G & H & I --> J[api/client.ts]
    J --> K[(GUNA FastAPI Backend)]
```

---

## Authentication & Session Lifecycle

```mermaid
sequenceDiagram
    participant U as User
    participant CP as Contractor Portal
    participant OP as Official Portal
    participant API as Backend API

    Note over U,CP: Contractor Workspace Verification
    U->>CP: Enter Company ID + GSTIN
    CP->>API: GET /contractor/{companyId}/master
    API-->>CP: { companyid, gstin, projectscompleted }
    CP->>CP: Verify GSTIN match & store session

    Note over U,OP: Official Control Centre
    U->>OP: Enter Administrative Password
    OP->>API: POST /api/auth/official
    API-->>OP: { ok: true }
    OP->>OP: Start 45-min in-memory session
    U->>OP: Navigate away from /official
    OP->>OP: Auto-sign-out immediately on unmount
```

---

## Portal Capabilities

### 1. Home (`/`)
- **Hero Section**: Character-by-character `TextAnimate` (`blurInUp`) reveal, Indian tricolour gradient tagline, and direct CTAs.
- **Live Procurement Metrics**: Real-time counts from `/stats/summary` with scroll-triggered number animations.
- **Methodology & Workflow**: Breakdown of the 5 GUNA parameters (`FIN`, `OTP`, `DLY`, `COV`, `GRV`) on a `0–100` scale.

### 2. Public Portal (`/public`)
- **Published Tenders**: Search by Tender ID/scope, filter by jurisdiction (derived from the first 2 digits of `tender_id` mapped to the `states` table) and date, sort, paginate, and inspect details in a blurred modal.
- **Contractor Search**: GSTIN format validation, public profile lookup, 5-parameter `ScoreBar` breakdown, and complaint disclosures.
- **Final Score Table**: Published evaluation lookup with Rank #1 highlight, parameter breakdown modal, and **CSV export**.

### 3. Contractor Portal (`/contractor`)
- **Dashboard**: Live KPIs (Overall GUNA Score, Total Bids, Active Bids, Open Grievances) and recent activity timeline.
- **My GUNA Score**: Parameter-wise `0–100` ratings, data confidence score, and downloadable CSV report.
- **Bid for Tender**: 2-step guided bid submission with tender verification and bid reference receipt.
- **My Bids & Grievances**: Filterable bid register with outcome lookup, plus formal grievance filing with chronological status tracking.

### 4. Official Portal (`/official`)
- **Control Centre**: Live administrative KPIs, session audit trail, Official registration, Tender publication, Tender-centric Bid comparison, confirmation-gated GUNA ranking computation, and Grievance review/resolution.

---

## Project Structure

```text
guna-portal/
├── public/                 # Static assets (emblem, groovepaper.png)
├── src/
│   ├── api/client.ts       # Typed fetch wrapper & API contracts
│   ├── components/
│   │   ├── Layout.tsx      # Global sticky header, notifications, theme toggle
│   │   └── ui/             # Primitives, Loading skeletons, Toast, TextAnimate, CopyableTenderId
│   ├── context/            # PortalSessionProvider & session store
│   ├── lib/utils.ts        # cn() class utility
│   ├── pages/              # Home, PublicPortal, ContractorPortal, OfficialPortal
│   └── utils/              # format.ts (state/GSTIN/INR), exportCsv.ts
└── vercel.json             # SPA rewrite rules for Vercel
```

---

## Local Development & Build

```bash
# Install dependencies
npm install

# Start Vite dev server
npm run dev

# Run ESLint
npm run lint

# Type-check & build production bundle
npm run build
```

Configure the backend URL in `.env` (not committed):
```env
VITE_API_BASE=https://guna-backend.onrender.com
```
