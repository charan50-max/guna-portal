import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'motion/react'
import { api, type StatsSummary } from '../api/client'
import { AlertBanner, StatusBadge } from '../components/ui/Primitives'
import { TextAnimate } from '../components/ui/TextAnimate'
import { usePortalSession } from '../context/portalSessionStore'
import { formatDateTime } from '../utils/format'
import './Home.css'

function AnimatedMetric({
  target,
  active,
  duration = 950,
}: {
  target: number
  active: boolean
  duration?: number
}) {
  const [value, setValue] = useState(0)

  useEffect(() => {
    if (!active || target <= 0) return

    let rafId = 0
    const start = performance.now()

    const tick = (now: number) => {
      const elapsed = now - start
      const progress = Math.min(elapsed / duration, 1)
      const eased = 1 - Math.pow(1 - progress, 3)
      setValue(Math.round(eased * target))
      if (progress < 1) {
        rafId = requestAnimationFrame(tick)
      }
    }

    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [target, active, duration])

  const shown = !active || target <= 0 ? 0 : value
  return <>{shown.toLocaleString('en-IN')}</>
}

const PARAMETERS = [
  {
    code: 'FIN',
    name: 'Financial Health',
    desc: 'Evaluates multi-year financial stability and Return on Equity trajectory.',
    note: 'Higher score indicates stronger fiscal resilience',
  },
  {
    code: 'OTP',
    name: 'On-Time Delivery',
    desc: 'Measures the historical proportion of contracted works completed on schedule.',
    note: '100 represents consistent on-schedule completion',
  },
  {
    code: 'DLY',
    name: 'Schedule Adherence',
    desc: 'Quantifies timeline discipline and absence of execution delays across projects.',
    note: '100 indicates zero recorded schedule delays',
  },
  {
    code: 'COV',
    name: 'Budget Control',
    desc: 'Tracks adherence to sanctioned project estimates without cost overruns.',
    note: '100 indicates zero recorded cost overruns',
  },
  {
    code: 'GRV',
    name: 'Complaint Record',
    desc: 'Assesses the frequency and classified severity of verified project complaints.',
    note: '100 represents an unblemished compliance record',
  },
] as const

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Contractor Registration',
    detail: 'Verified GSTIN & master profile enrollment',
  },
  {
    step: '02',
    title: 'Data Assessment',
    detail: 'Historical project, financial & compliance records',
  },
  {
    step: '03',
    title: 'Parameter Scoring',
    detail: 'Objective 0–100 rating across FIN, OTP, DLY, COV & GRV',
  },
  {
    step: '04',
    title: 'Unified Evaluation',
    detail: 'Confidence-weighted quality & bid competitiveness balance',
  },
  {
    step: '05',
    title: 'Published Outcome',
    detail: 'Auditable rankings accessible for public verification',
  },
] as const

export function Home() {
  const [stats, setStats] = useState<StatsSummary | null>(null)
  const [fetchedAt, setFetchedAt] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [statsVisible, setStatsVisible] = useState(false)
  const statsRef = useRef<HTMLElement | null>(null)

  const { contractor, official } = usePortalSession()
  const prefersReducedMotion = useReducedMotion()

  useEffect(() => {
    api
      .stats()
      .then((res) => {
        setStats(res)
        setFetchedAt(new Date().toISOString())
        api.prefetchCore()
      })
      .catch((e: Error) => setErr(e.message))
  }, [])

  useEffect(() => {
    const el = statsRef.current
    if (!el) return

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setStatsVisible(true)
          observer.disconnect()
        }
      },
      { threshold: 0.2 }
    )

    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return (
    <div className="home-root">
      {/* A. Hero Section */}
      <section className="home-hero">
        <div className="shell home-hero-inner">
          <div className="home-hero-badge-row">
            <motion.span
              className="guna-gradient-text"
              initial={prefersReducedMotion ? false : { opacity: 0, filter: 'blur(8px)', y: 14 }}
              whileInView={{ opacity: 1, filter: 'blur(0px)', y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.22, delay: 0.03 }}
            >
              Graded Unified Norms for Accreditation
            </motion.span>
            <TextAnimate
              as="span"
              animation="blurInUp"
              by="word"
              delay={0.06}
              duration={0.2}
              className="home-hero-ministry"
            >
              Ministry of Housing &amp; Urban Affairs
            </TextAnimate>
          </div>

          <TextAnimate
            as="h1"
            animation="blurInUp"
            by="character"
            delay={0.08}
            duration={0.32}
            className="home-hero-title"
          >
            Transparent Tender Evaluation, Unified by GUNA
          </TextAnimate>

          <TextAnimate
            as="p"
            animation="blurInUp"
            by="word"
            delay={0.18}
            duration={0.22}
            className="home-hero-lead"
          >
            A standardized public procurement and contractor accreditation platform that combines verified historical performance with competitive bid evaluation.
          </TextAnimate>

          <motion.div
            className="home-hero-actions"
            initial={prefersReducedMotion ? false : { opacity: 0, filter: 'blur(8px)', y: 14 }}
            whileInView={{ opacity: 1, filter: 'blur(0px)', y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.22, delay: 0.26 }}
          >
            <a href="#portals" className="btn home-btn-lg">
              Explore Portals
            </a>
            <a href="#framework" className="btn btn-secondary home-btn-lg">
              Understand GUNA Framework
            </a>
          </motion.div>
        </div>
      </section>

      {/* B. Live Platform Metrics */}
      <section ref={statsRef} className="home-section" aria-live="polite">
        <div className="shell">
          <div className="home-section-header">
            <div>
              <span className="guna-eyebrow">Platform Telemetry</span>
              <h2 className="home-section-title">Live Procurement Metrics</h2>
            </div>
            {fetchedAt && (
              <span className="home-timestamp">
                Synced {formatDateTime(fetchedAt)}
              </span>
            )}
          </div>

          {err && (
            <AlertBanner tone="error" title="Unable to load live platform metrics">
              {err}
            </AlertBanner>
          )}

          <div className="home-metrics-grid">
            <article className="home-metric-card">
              <div className="home-metric-top">
                <span className="home-metric-icon" aria-hidden="true">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                    <circle cx="9" cy="7" r="4" />
                    <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                  </svg>
                </span>
                <span className="home-metric-label">Registered Contractors</span>
              </div>
              <div className="home-metric-number tabular">
                {stats ? <AnimatedMetric target={stats.contractors} active={statsVisible} /> : '—'}
              </div>
              <p className="home-metric-desc">
                Accredited entities with GSTIN-linked compliance and historical execution records.
              </p>
              <Link to="/public?tab=search" className="home-metric-link">
                Verify contractor records →
              </Link>
            </article>

            <article className="home-metric-card">
              <div className="home-metric-top">
                <span className="home-metric-icon" aria-hidden="true">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <path d="M14 2v6h6" />
                    <path d="M16 13H8M16 17H8M10 9H8" />
                  </svg>
                </span>
                <span className="home-metric-label">Active Tenders</span>
              </div>
              <div className="home-metric-number tabular">
                {stats ? <AnimatedMetric target={stats.tenders} active={statsVisible} /> : '—'}
              </div>
              <p className="home-metric-desc">
                Published government infrastructure and urban development tenders on record.
              </p>
              <Link to="/public?tab=tenders" className="home-metric-link">
                Browse published tenders →
              </Link>
            </article>

            <article className="home-metric-card">
              <div className="home-metric-top">
                <span className="home-metric-icon" aria-hidden="true">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <path d="M3 3v18h18" />
                    <path d="m19 9-5 5-4-4-3 3" />
                  </svg>
                </span>
                <span className="home-metric-label">Total Bids Evaluated</span>
              </div>
              <div className="home-metric-number tabular">
                {stats ? <AnimatedMetric target={stats.bids} active={statsVisible} /> : '—'}
              </div>
              <p className="home-metric-desc">
                Contractor bid submissions recorded under the unified GUNA assessment model.
              </p>
              <Link to="/public?tab=results" className="home-metric-link">
                View evaluation outcomes →
              </Link>
            </article>
          </div>
        </div>
      </section>

      {/* C. Portal Access Cards */}
      <section id="portals" className="home-section home-section--alt">
        <div className="shell">
          <div className="home-section-header">
            <div>
              <span className="guna-eyebrow">Role-Based Workspaces</span>
              <h2 className="home-section-title">Select Your Portal</h2>
              <p className="home-section-sub">
                Dedicated interfaces for public transparency, registered contractors, and
                authorized procurement officials.
              </p>
            </div>
          </div>

          <div className="home-portals-grid">
            <Link to="/public" className="home-portal-card">
              <div className="home-portal-head">
                <span className="home-portal-icon" aria-hidden="true">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <circle cx="11" cy="11" r="8" />
                    <path d="m21 21-4.3-4.3" />
                  </svg>
                </span>
                <StatusBadge tone="success">Open Access</StatusBadge>
              </div>
              <h3 className="home-portal-title">General Public</h3>
              <p className="home-portal-desc">
                Search published tenders, verify contractor profiles via GSTIN, and inspect
                final evaluation score tables without signing in.
              </p>
              <span className="home-portal-cta">Open Public Portal →</span>
            </Link>

            <Link to="/contractor" className="home-portal-card">
              <div className="home-portal-head">
                <span className="home-portal-icon" aria-hidden="true">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <rect x="2" y="7" width="20" height="14" rx="2" />
                    <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
                  </svg>
                </span>
                <StatusBadge tone={contractor ? 'success' : 'neutral'}>
                  {contractor ? `Signed in: ${contractor.companyId}` : 'GSTIN Verification'}
                </StatusBadge>
              </div>
              <h3 className="home-portal-title">Contractor</h3>
              <p className="home-portal-desc">
                Access your verified company workspace to review GUNA parameter ratings,
                submit tender bids, track bid history, and file grievances.
              </p>
              <span className="home-portal-cta">
                {contractor ? 'Continue to Workspace →' : 'Verify & Enter Workspace →'}
              </span>
            </Link>

            <Link to="/official" className="home-portal-card">
              <div className="home-portal-head">
                <span className="home-portal-icon" aria-hidden="true">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  </svg>
                </span>
                <StatusBadge tone={official ? 'success' : 'warning'}>
                  {official ? 'Session Active' : 'Restricted Access'}
                </StatusBadge>
              </div>
              <h3 className="home-portal-title">Government Official</h3>
              <p className="home-portal-desc">
                Authorized procurement administration for registering officials, publishing
                tenders, reviewing bids, computing rankings, and resolving grievances.
              </p>
              <span className="home-portal-cta">
                {official ? 'Open Control Centre →' : 'Official Sign-In →'}
              </span>
            </Link>
          </div>
        </div>
      </section>

      {/* D. About GUNA Scoring */}
      <section id="framework" className="home-section">
        <div className="shell">
          <div className="home-section-header">
            <div>
              <span className="guna-eyebrow">Accreditation Methodology</span>
              <h2 className="home-section-title">GUNA Five-Parameter Evaluation</h2>
              <p className="home-section-sub">
                Every accredited contractor is assessed across five standardized parameters
                normalized to a <strong>0–100 scale</strong>, where higher scores always
                represent stronger performance — including Complaint Record (100 = clean
                record with no adverse findings).
              </p>
            </div>
          </div>

          <div className="home-params-grid">
            {PARAMETERS.map((p) => (
              <article key={p.code} className="home-param-card">
                <div className="home-param-top">
                  <span className="guna-mono-tag">{p.code}</span>
                  <span className="home-param-scale tabular">0 – 100 Scale</span>
                </div>
                <h3 className="home-param-title">{p.name}</h3>
                <p className="home-param-desc">{p.desc}</p>
                <div className="home-param-bar-wrap" aria-hidden="true">
                  <div className="home-param-bar">
                    <div className="home-param-bar-fill" />
                  </div>
                  <div className="home-param-ticks tabular">
                    <span>0</span>
                    <span>50</span>
                    <span>100 (Best)</span>
                  </div>
                </div>
                <p className="home-param-note">{p.note}</p>
              </article>
            ))}
          </div>

          {/* Workflow Explanation */}
          <div className="home-workflow-box">
            <div className="home-workflow-head">
              <h3 className="home-workflow-title">End-to-End Evaluation Workflow</h3>
              <p className="home-workflow-sub">
                How GUNA connects contractor accreditation records with tender bid rankings.
              </p>
            </div>
            <div className="home-workflow-steps">
              {WORKFLOW_STEPS.map((w) => (
                <div key={w.step} className="home-workflow-step">
                  <span className="home-workflow-num mono">{w.step}</span>
                  <strong className="home-workflow-name">{w.title}</strong>
                  <span className="home-workflow-detail">{w.detail}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
