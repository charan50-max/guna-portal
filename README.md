# GUNA Portal — Frontend

**Government Unified Numeric Assessment (GUNA) Tender Evaluation System**

A transparent, data-driven web portal for evaluating government tender contractors using multi-dimensional performance scoring. Built to combat corruption, reduce information asymmetry, and bring accountability to India's ₹18+ lakh crore public procurement ecosystem.

> **Live URL:** [https://guna-portal.vercel.app](https://guna-portal.vercel.app)  
> **Backend API:** [https://guna-backend.onrender.com](https://guna-backend.onrender.com)

---

## Table of Contents

1. [Problem Statement](#problem-statement)
2. [What Is GUNA?](#what-is-guna)
3. [Societal Impact](#societal-impact)
4. [System Architecture](#system-architecture)
5. [Portal Structure](#portal-structure)
6. [User Roles & Workflows](#user-roles--workflows)
7. [GUNA Score — The Five Pillars](#guna-score--the-five-pillars)
8. [How Rankings Work](#how-rankings-work)
9. [Tech Stack](#tech-stack)
10. [Project Structure](#project-structure)
11. [Local Development](#local-development)
12. [Deployment](#deployment)
13. [Future Roadmap](#future-roadmap)

---

## Problem Statement

India's public procurement system awards over **₹18 lakh crore** (~$216 billion) in government contracts annually. Yet the current process suffers from critical flaws:

| Problem | Consequence |
|---------|-------------|
| **Lowest-bid-wins (L1)** culture | Contractors underquote, then compromise on quality, delay timelines, or inflate costs through change orders |
| **No historical accountability** | A contractor who defaulted on 5 past projects can still win the next one by simply bidding lowest |
| **Opaque evaluation** | Selection criteria are subjective, creating openings for corruption and favoritism |
| **No grievance mechanism** | Contractors have no formal channel to dispute unfair evaluations |
| **Information asymmetry** | The public cannot verify who won a contract or why |

**GUNA addresses every one of these problems** by creating a transparent, data-backed scoring system that balances contractor quality with bid competitiveness.

---

## What Is GUNA?

GUNA stands for **Government Unified Numeric Assessment** — a composite scoring framework that evaluates contractors across **five evidence-based dimensions**:

```
GUNA Score = FIN + OTP + DLY + COV + GRV
```

| Dimension | Full Name | What It Measures | Score Range |
|-----------|-----------|-----------------|-------------|
| **FIN** | Financial Health | 5-year Return on Equity (RoE) trend | -50 to +50 |
| **OTP** | On-Time Performance | Percentage of projects delivered on schedule | 0 to +48 |
| **DLY** | Delay Record | Worst-case schedule overrun across projects | -24 to 0 |
| **COV** | Cost Overrun | Worst-case budget overrun across projects | -24 to 0 |
| **GRV** | Grievance/Complaint Record | Severity-weighted complaint analysis using ML | -50 to 0 |

The raw GUNA score (range: -148 to +98) is normalized to a **0–100 scale** for intuitive display, where **higher is always better**.

---

## Societal Impact

### 1. Combating Corruption in Public Procurement

By making contractor evaluation **algorithmic and auditable**, GUNA removes the subjective discretion that enables corruption. Every score component is traceable to verifiable data — financial statements, project completion records, and complaint history. Officials can no longer override rankings without a documented justification.

### 2. Breaking the L1 (Lowest Bid) Trap

India's L1 procurement culture has led to:
- Roads that deteriorate within months of construction
- Government buildings with structural defects
- Water supply projects that never reach completion

GUNA uses a **geometric mean** to balance quality and cost. A contractor cannot win by bidding unrealistically low — they must also demonstrate a strong track record. Conversely, a high-quality contractor cannot charge exorbitant prices and still win.

### 3. Rewarding Good Contractors

For the first time, contractors who consistently deliver on time, within budget, and with minimal complaints receive a **quantifiable competitive advantage**. This creates a positive feedback loop:

```
Good performance → Higher GUNA score → More contract wins → Incentive to maintain quality
```

### 4. Public Transparency

The **Public Portal** allows any citizen to:
- Search contractor records by GSTIN
- View active tenders
- See published evaluation results with full scoring breakdowns

This transforms public procurement from a black box into an open, verifiable process.

### 5. Contractor Empowerment

Through the **Contractor Portal**, companies can:
- View their own performance metrics (rated 0–100 with clear explanations)
- Understand exactly what affects their score and how to improve it
- File formal grievances against unfair evaluations
- Track their bid history across tenders

### 6. Data-Driven Governance

GUNA generates structured **procurement intelligence** that can drive policy:
- Which states/departments have the most delays?
- What is the average cost overrun by project type?
- Are complaint patterns correlated with specific contractor sizes?

---

## System Architecture

```
┌──────────────────────────────────────────────────────────┐
│                      GUNA PORTAL                         │
│              (React + TypeScript + Vite)                  │
│           Deployed on Vercel (CDN + Edge)                 │
│                                                          │
│  ┌─────────────┐  ┌──────────────┐  ┌──────────────────┐ │
│  │   Public     │  │  Contractor  │  │    Official      │ │
│  │   Portal     │  │   Portal     │  │    Portal        │ │
│  │             │  │             │  │  (Auth-gated)     │ │
│  └──────┬──────┘  └──────┬──────┘  └───────┬──────────┘ │
│         └──────────────┬─┘─────────────────┘             │
│                        │ REST API calls (HTTPS)          │
└────────────────────────┼─────────────────────────────────┘
                         │
                         ▼
┌──────────────────────────────────────────────────────────┐
│                    GUNA BACKEND                           │
│       (FastAPI + SQLAlchemy + scikit-learn)               │
│              Deployed on Render                           │
│                                                          │
│  ┌────────────┐  ┌────────────┐  ┌────────────────────┐  │
│  │ Scoring    │  │ Tender     │  │ Grievance          │  │
│  │ Engine     │  │ Management │  │ System             │  │
│  │ (5 metrics)│  │ + Ranking  │  │                    │  │
│  └──────┬─────┘  └──────┬─────┘  └────────┬───────────┘  │
│         └──────────────┬─┘────────────────┘              │
│                        │ SQLAlchemy ORM                   │
└────────────────────────┼─────────────────────────────────┘
                         │
                         ▼
┌──────────────────────────────────────────────────────────┐
│                 SUPABASE (PostgreSQL)                     │
│          Cloud-managed database (AWS Tokyo)               │
│                                                          │
│  contractor_master  │  financials        │  grievances    │
│  contractor_complaints │  otp_frequency  │  officials     │
│  delay_5projects    │  cost_overrun      │  tenders       │
│                     │                    │  tender_bidders │
└──────────────────────────────────────────────────────────┘
```

---

## Portal Structure

### Landing Page (/)

The home page provides:
- **Live statistics** — Registered contractors, active tenders, total bids (fetched in real-time from the backend)
- **Role selection cards** — Clear entry points for each user type
- **GUNA explainer** — Summary of the five scoring dimensions

### Public Portal (/public)

| Tab | Functionality |
|-----|---------------|
| **Tender List** | Browse all published tenders with state code, description, and creation date |
| **Contractor Search** | Look up any contractor by GSTIN to view their profile, projects completed, and complaint history |
| **Final Score Table** | Enter a tender ID to view the complete ranked results — GUNA scores, bids, quality %, value %, confidence, and final scores |

### Official Portal (/official)

Password-protected administrative interface with five sections:

| Tab | Functionality |
|-----|---------------|
| **Create Official** | Register government officials with name, department, and 2-letter state code |
| **Create Tender** | Publish new tenders linked to a registered official |
| **View Bids** | List all bids received for a specific tender |
| **Compute Rankings** | Trigger the geometric-mean ranking algorithm and view the recommended winner with detailed metric cards |
| **Grievances** | Review filed grievances with status tracking and one-click resolution |

### Contractor Portal (/contractor)

| Tab | Functionality |
|-----|---------------|
| **My GUNA Score** | Enter a company ID to view a detailed breakdown of all five performance metrics with visual 0-100 rating bars, color coding (green/amber/orange/red), and explanations |
| **Bid for Tender** | Submit a bid for any active tender |
| **My Bids** | Track all bid submissions with tender descriptions and state codes |
| **Raise Grievance** | File a formal complaint against a tender evaluation |

---

## User Roles & Workflows

### Workflow 1: Tender Lifecycle

```
Official creates tender
        ↓
Contractors browse tenders (Public Portal)
        ↓
Contractors submit bids (Contractor Portal)
        ↓
Official computes rankings (Official Portal)
        ↓
System applies GUNA scoring + geometric mean
        ↓
Winner recommended with full transparency
        ↓
Results published (Public Portal)
```

### Workflow 2: Contractor Self-Assessment

```
Contractor enters Company ID
        ↓
System retrieves 5 data tables from DB
        ↓
Scoring engine computes FIN, OTP, DLY, COV, GRV
        ↓
Raw scores converted to 0-100 display ratings
        ↓
Visual rating bars with color coding and explanations
        ↓
Contractor understands strengths and weaknesses
```

### Workflow 3: Grievance Resolution

```
Contractor files grievance (with tender ID + issue text)
        ↓
Official views pending grievances
        ↓
Official reviews and marks as "Resolved"
        ↓
Status change reflected system-wide
```

---

## GUNA Score — The Five Pillars

Each contractor is scored on five dimensions, displayed as intuitive 0–100 ratings:

### Financial Health (FIN) — *"Can they sustain the project financially?"*

| Display Rating | Raw Score Range | Interpretation |
|---------------|----------------|----------------|
| 75–100 (Green) | +25 to +50 | Strong, stable financials |
| 50–74 (Amber) | 0 to +24 | Adequate but not exceptional |
| 25–49 (Orange) | -25 to -1 | Below average; financial risk |
| 0–24 (Red) | -50 to -26 | Severe financial weakness |

### On-Time Delivery (OTP) — *"Do they deliver on schedule?"*

| Display Rating | Interpretation |
|---------------|----------------|
| 75–100 | Delivered ≥75% of projects on time |
| 50–74 | Moderate on-time record |
| 25–49 | Frequent delays |
| 0–24 | Chronic late delivery |

### Schedule Adherence (DLY) — *"How bad are their worst delays?"*

Measures the **worst-case delay** across 5 tracked projects. A rating of 100 means zero delays.

### Budget Control (COV) — *"Do they stay within budget?"*

Measures the **worst-case cost overrun** across 5 tracked projects. A rating of 100 means no overruns.

### Complaint Record (GRV) — *"Are there complaints against them?"*

Powered by a **machine learning classifier** (scikit-learn) that categorizes complaints as Severe, Mild, or Low. A rating of 100 means a clean record.

---

## How Rankings Work

The final tender ranking uses a **geometric mean** that optimally balances quality and affordability:

```
Final Score = √(Quality_Adjusted × Value_Normalized) × 100
```

This ensures neither dimension can dominate alone — a cheap but poor-quality bid loses, as does an expensive high-quality one. The geometric mean naturally finds the **optimal balance**.

See the [Backend README](https://github.com/your-repo/guna_system#readme) for the full mathematical specification.

---

## Tech Stack

| Layer | Technology | Why |
|-------|-----------|-----|
| **UI Framework** | React 19 | Component-based, declarative rendering |
| **Language** | TypeScript | Type safety across the entire codebase |
| **Build Tool** | Vite | Sub-second HMR, optimized production builds |
| **Routing** | React Router v7 | Declarative routing with lazy-loaded pages |
| **Styling** | Vanilla CSS | Full control, no framework lock-in, government-themed design |
| **API Client** | Fetch API (typed) | Zero dependencies, full type inference |
| **Hosting** | Vercel | Global CDN, automatic HTTPS, GitHub-triggered deploys |

### Design Philosophy

- **Government-themed UI** — India tricolor accents, formal typography, clean data tables
- **Accessible** — Semantic HTML, ARIA roles, keyboard navigable
- **Mobile responsive** — Works on phones, tablets, and desktops
- **Performance** — Lazy-loaded routes, minimal bundle size, no CSS frameworks

---

## Project Structure

```
guna_portal/
├── public/                          # Static assets (emblem, favicon)
├── src/
│   ├── api/
│   │   └── client.ts                # Typed API client — all backend calls
│   │                                  with error handling and type inference
│   ├── components/
│   │   ├── Layout.tsx               # Page shell (header, tricolor bar, nav, footer)
│   │   └── Layout.css               # Layout-specific styles
│   ├── pages/
│   │   ├── Home.tsx                 # Landing page with live stats + role cards
│   │   ├── PublicPortal.tsx         # Tender listing, GSTIN search, results viewer
│   │   ├── ContractorPortal.tsx     # Score viewer (rating bars), bid form, grievances
│   │   ├── OfficialPortal.tsx       # Admin: tenders, rankings, grievance resolution
│   │   └── pages.css               # Shared page styles (tables, forms, cards, tabs)
│   ├── App.tsx                      # Route definitions (lazy-loaded with Suspense)
│   ├── main.tsx                     # React DOM entry point
│   └── index.css                    # CSS reset and base variables
├── index.html                       # HTML entry with meta tags
├── package.json                     # Dependencies and scripts
├── vite.config.ts                   # Build and dev server configuration
├── tsconfig.json                    # TypeScript project references
├── tsconfig.app.json                # App-level TypeScript configuration
└── tsconfig.node.json               # Node-level TypeScript configuration
```

---

## Local Development

### Prerequisites

- Node.js 18+
- npm 9+

### Setup

```bash
# Clone the repository
git clone https://github.com/your-username/guna_portal.git
cd guna_portal

# Install dependencies
npm install

# Create environment file
echo "VITE_API_BASE=https://guna-backend.onrender.com" > .env

# Start dev server
npm run dev
```

The development server starts at **http://localhost:5173** with hot module replacement.

### Production Build

```bash
npm run build    # Output: dist/
npm run preview  # Preview production build locally
```

---

## Deployment

### Vercel (Recommended)

1. Connect this repository to [Vercel](https://vercel.com)
2. **Framework preset:** Vite
3. **Build command:** `npm run build`
4. **Output directory:** `dist`
5. **Environment variables:**

| Variable | Value |
|----------|-------|
| `VITE_API_BASE` | `https://guna-backend.onrender.com` |

Every push to `main` triggers automatic redeployment.

---

## Future Roadmap

| Phase | Feature | Impact |
|-------|---------|--------|
| **Phase 1** | Integration with GeM/CPPP portals | Real contractor data instead of synthetic |
| **Phase 2** | Aadhaar/DigiLocker-based authentication | Verified identities for officials and contractors |
| **Phase 3** | Multi-language support (Hindi, regional) | Wider accessibility across India |
| **Phase 4** | Real-time bid analytics dashboard | Live tracking of tender participation metrics |
| **Phase 5** | Blockchain-based audit trail | Immutable record of all scoring decisions |
| **Phase 6** | AI-powered bid anomaly detection | Flag suspiciously low/high bids automatically |

---

## License

This project is developed as part of academic research into transparent public procurement systems.

---

*Built with the goal of making government procurement transparent, accountable, and fair for every citizen of India.*
