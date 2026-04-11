import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, type StatsSummary } from '../api/client'
import './pages.css'

export function Home() {
  const [stats, setStats] = useState<StatsSummary | null>(null)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    api
      .stats()
      .then(setStats)
      .catch((e: Error) => setErr(e.message))
  }, [])

  return (
    <>
      <header className="page-head">
        <h1 className="page-title">Welcome to the GUNA Portal</h1>
        <p className="page-lead">
          Choose a portal for tenders, contractor services, or official workflows. All
          evaluation follows the Government Unified Numeric Assessment (GUNA) framework.
        </p>
      </header>

      {err && <div className="msg msg-error">{err}</div>}

      {stats && (
        <div className="stats-row" aria-live="polite">
          <div className="stat-box">
            <div className="label">Registered contractors</div>
            <div className="value">{stats.contractors}</div>
          </div>
          <div className="stat-box">
            <div className="label">Active tenders</div>
            <div className="value">{stats.tenders}</div>
          </div>
          <div className="stat-box">
            <div className="label">Total bids</div>
            <div className="value">{stats.bids}</div>
          </div>
        </div>
      )}

      <div className="role-grid">
        <Link className="role-card" to="/public">
          <div className="role-card-icon" aria-hidden="true">
            ◉
          </div>
          <h2>General public</h2>
          <p>
            Tenders, GSTIN lookup, and published evaluation results in one place.
          </p>
        </Link>
        <Link className="role-card" to="/official">
          <div className="role-card-icon" aria-hidden="true">
            ◆
          </div>
          <h2>Government official</h2>
          <p>
            Tenders, bids, GUNA rankings, and grievance resolution (secure access).
          </p>
        </Link>
        <Link className="role-card" to="/contractor">
          <div className="role-card-icon" aria-hidden="true">
            ▣
          </div>
          <h2>Contractor</h2>
          <p>
            Performance metrics, bid submission, bid history, and grievance filing.
          </p>
        </Link>
      </div>

      <div className="info-panel">
        <h3>About GUNA scoring</h3>
        <p style={{ marginBottom: '0.65rem', color: 'var(--muted)', fontSize: '0.9rem' }}>
          Each contractor is evaluated on five areas, rated <strong>0–100</strong> (higher is better):
        </p>
        <ul>
          <li>
            <strong>Financial Health</strong> (FIN) — Stability based on 5-year financial trends
          </li>
          <li>
            <strong>On-Time Delivery</strong> (OTP) — Track record of completing projects on schedule
          </li>
          <li>
            <strong>Schedule Adherence</strong> (DLY) — Ability to stay within agreed timelines
          </li>
          <li>
            <strong>Budget Control</strong> (COV) — Ability to stay within approved budgets
          </li>
          <li>
            <strong>Complaint Record</strong> (GRV) — Severity of past complaints (100 = clean record)
          </li>
        </ul>
      </div>
    </>
  )
}
