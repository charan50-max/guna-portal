import { useEffect, useRef, useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { api, type StatsSummary } from '../api/client'
import { ThemeToggle } from '../components/ThemeToggle'
import './Home.css'

const navItems = [
  { to: '/', label: 'Home' },
  { to: '/public', label: 'Public' },
  { to: '/contractor', label: 'Contractor' },
  { to: '/official', label: 'Official' },
] as const

function AnimatedNumber({
  target,
  active,
  duration = 1400,
}: {
  target: number
  active: boolean
  duration?: number
}) {
  const [value, setValue] = useState(0)

  useEffect(() => {
    if (!active) {
      setValue(0)
      return
    }
    if (target <= 0) {
      setValue(0)
      return
    }

    let rafId = 0
    const start = performance.now()

    const tick = (now: number) => {
      const elapsed = now - start
      const progress = Math.min(elapsed / duration, 1)
      // Ease-out cubic
      const eased = 1 - Math.pow(1 - progress, 3)
      setValue(Math.round(eased * target))
      if (progress < 1) {
        rafId = requestAnimationFrame(tick)
      }
    }

    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [target, active, duration])

  return <>{value.toLocaleString()}</>
}

export function Home() {
  const [stats, setStats] = useState<StatsSummary | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [statsVisible, setStatsVisible] = useState(false)
  const statsRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    api
      .stats()
      .then(setStats)
      .catch((e: Error) => setErr(e.message))
  }, [])

  useEffect(() => {
    const el = statsRef.current
    if (!el) return

    const observer = new IntersectionObserver(
      ([entry]) => {
        setStatsVisible(entry.isIntersecting)
      },
      { threshold: 0.25 }
    )

    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return (
    <div className="landing-page">
      {/* Hero Section with background.jpg and middle-aligned top navigation */}
      <section className="landing-hero">
        <div className="landing-hero-overlay" aria-hidden="true" />

        <header className="landing-topbar">
          <div className="landing-brand">
            <img
              src="/emblem-of-india-seeklogo.png"
              width={32}
              height={32}
              alt="National Emblem of India"
              className="landing-emblem"
            />
            <span className="landing-brand-name">GUNA Portal</span>
          </div>

          <nav className="landing-nav" aria-label="Primary">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  isActive ? 'landing-nav-link is-active' : 'landing-nav-link'
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="landing-right-actions">
            <div className="landing-ministry-tag">
              Ministry of Housing &amp; Urban Affairs
            </div>
            <ThemeToggle />
          </div>
        </header>

        <div className="landing-hero-content">
          <p className="landing-eyebrow">Graded Unified Norms for Accreditation</p>
          <h1 className="landing-title">
            Transparent Tender Evaluation,
            <br />
            Unified by GUNA
          </h1>
          <p className="landing-subtitle">
            Choose a portal for tenders, contractor services, or official workflows.
          </p>
          <div className="landing-hero-actions">
            <a href="#portals" className="landing-cta">
              Explore Portals
            </a>
          </div>
        </div>
      </section>

      {/* Dark Stats Section inspired by Nightsable Card */}
      <section ref={statsRef} className="landing-stats-section" aria-live="polite">
        <div className="landing-section-head">
          <span className="landing-kicker">Live Platform Metrics</span>
          <h2 className="landing-section-title">Why GUNA Framework?</h2>
          <p className="landing-section-desc">
            Real-time transparency across registered contractors, active government tenders,
            and evaluated bids.
          </p>
        </div>

        {err && <div className="landing-error">{err}</div>}

        <div className="landing-stats-grid">
          <div className="landing-stat-card">
            <div className="landing-stat-value">
              {stats ? <AnimatedNumber target={stats.contractors} active={statsVisible} /> : '—'}
              <span className="landing-stat-plus">+</span>
            </div>
            <h3 className="landing-stat-label">Registered Contractors</h3>
            <p className="landing-stat-text">
              Verified contractors evaluated across financial health, on-time delivery,
              and compliance records.
            </p>
            <Link to="/public" className="landing-stat-link">
              Learn more <span aria-hidden="true">↗</span>
            </Link>
          </div>

          <div className="landing-stat-card">
            <div className="landing-stat-value">
              {stats ? <AnimatedNumber target={stats.tenders} active={statsVisible} /> : '—'}
            </div>
            <h3 className="landing-stat-label">Active Tenders</h3>
            <p className="landing-stat-text">
              Open public infrastructure and urban development tenders currently accepting
              competitive bids.
            </p>
            <Link to="/contractor" className="landing-stat-link">
              Learn more <span aria-hidden="true">↗</span>
            </Link>
          </div>

          <div className="landing-stat-card">
            <div className="landing-stat-value">
              {stats ? <AnimatedNumber target={stats.bids} active={statsVisible} /> : '—'}
              <span className="landing-stat-plus">+</span>
            </div>
            <h3 className="landing-stat-label">Total Bids Evaluated</h3>
            <p className="landing-stat-text">
              Submissions scored objectively using the 0–100 Graded Unified Norms for
              Accreditation scale.
            </p>
            <Link to="/official" className="landing-stat-link">
              Learn more <span aria-hidden="true">↗</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Portals & Scoring Section */}
      <section id="portals" className="landing-portals-section">
        <div className="landing-role-grid">
          <Link className="landing-role-card" to="/public">
            <div className="landing-role-icon" aria-hidden="true">
              ◉
            </div>
            <h2>General public</h2>
            <p>Tenders, GSTIN lookup, and published evaluation results in one place.</p>
          </Link>

          <Link className="landing-role-card" to="/official">
            <div className="landing-role-icon" aria-hidden="true">
              ◆
            </div>
            <h2>Government official</h2>
            <p>Tenders, bids, GUNA rankings, and grievance resolution (secure access).</p>
          </Link>

          <Link className="landing-role-card" to="/contractor">
            <div className="landing-role-icon" aria-hidden="true">
              ▣
            </div>
            <h2>Contractor</h2>
            <p>Performance metrics, bid submission, bid history, and grievance filing.</p>
          </Link>
        </div>

        <div className="landing-info-panel">
          <h3>About GUNA scoring</h3>
          <p className="landing-info-lead">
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
      </section>
    </div>
  )
}
