# GUNA Portal (Frontend)

React frontend for the Government Unified Numeric Assessment (GUNA) Tender Evaluation System.

## Overview

This is the public-facing web portal for the GUNA system. It provides three distinct interfaces:

- **Public Portal** -- Browse active tenders, search contractors by GSTIN, and view published evaluation results.
- **Contractor Portal** -- View performance metrics (0-100 rated), submit bids, track submissions, and file grievances.
- **Official Portal** -- Manage tenders, compute final rankings, and resolve grievances (password-protected).

## Tech Stack

- React 19
- TypeScript
- Vite
- React Router v7
- Vanilla CSS (no frameworks)

## Project Structure

```
guna_portal/
  public/                        # Static assets (emblem, favicon)
  src/
    api/
      client.ts                  # API client (all backend calls)
    components/
      Layout.tsx                 # Page shell (header, nav, footer)
      Layout.css                 # Layout styles
    pages/
      Home.tsx                   # Landing page with stats and role cards
      PublicPortal.tsx            # Public tender listing and GSTIN search
      ContractorPortal.tsx        # Score viewer, bid form, grievance filing
      OfficialPortal.tsx          # Admin: tenders, rankings, grievances
      pages.css                  # Shared page styles
    App.tsx                      # Route definitions (lazy-loaded)
    main.tsx                     # Entry point
    index.css                    # CSS reset
  index.html                    # HTML entry
  package.json                  # Dependencies
  vite.config.ts                # Build configuration
  tsconfig.json                 # TypeScript project references
  tsconfig.app.json             # App TypeScript config
  tsconfig.node.json            # Node TypeScript config
```

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| VITE_API_BASE | Yes | Backend API URL (e.g. https://guna-backend.onrender.com) |

Set this in Vercel project settings or in a local `.env` file.

## Local Development

```bash
npm install
npm run dev
```

The dev server starts at http://localhost:5173.

## Production Build

```bash
npm run build
```

Output goes to `dist/`.

## Deployment (Vercel)

1. Connect this repository to Vercel.
2. Framework preset: Vite.
3. Build command: `npm run build`
4. Output directory: `dist`
5. Add the VITE_API_BASE environment variable pointing to your Render backend URL.
