import { useState } from 'react'
import { api, type GunaScore, type DisplayMetricItem, type DisplayMetrics } from '../api/client'
import './pages.css'

type Tab = 'score' | 'bid' | 'bids' | 'grievance'

/* ── Client-side fallback: build display metrics from raw scores ── */
function buildDisplayMetrics(s: {
  FIN: number; OTP: number; DLY: number; COV: number; GRV: number; Confidence: number
}): DisplayMetrics {
  const clamp = (v: number) => Math.round(Math.max(0, Math.min(100, v)) * 10) / 10
  return {
    FIN: { rating: clamp((s.FIN + 50) * 100 / 100), label: 'Financial Health',
           desc: 'Based on 5-year Return on Equity trend. Higher means stronger financials.' },
    OTP: { rating: clamp(s.OTP * 100 / 48), label: 'On-Time Delivery',
           desc: 'Percentage of past projects delivered on schedule.' },
    DLY: { rating: clamp((s.DLY + 24) * 100 / 24), label: 'Schedule Adherence',
           desc: 'How well the contractor stays within agreed timelines. 100 = no delays.' },
    COV: { rating: clamp((s.COV + 24) * 100 / 24), label: 'Budget Control',
           desc: 'How well the contractor stays within approved budgets. 100 = no cost overruns.' },
    GRV: { rating: clamp((s.GRV + 50) * 100 / 50), label: 'Complaint Record',
           desc: 'Based on severity of past complaints. 100 = clean record.' },
    Confidence: { rating: Math.round(s.Confidence * 100), label: 'Data Confidence',
                  desc: 'How much verified historical data is available. More data = more reliable score.' },
  }
}

/* ── Rating bar component ── */
function ratingColor(r: number) {
  if (r >= 75) return '#16a34a'
  if (r >= 50) return '#d97706'
  if (r >= 25) return '#ea580c'
  return '#dc2626'
}
function ratingLevel(r: number) {
  if (r >= 75) return 'Excellent'
  if (r >= 50) return 'Average'
  if (r >= 25) return 'Below avg.'
  return 'Poor'
}

function RatingBar({ code, m }: { code: string; m: DisplayMetricItem }) {
  const color = ratingColor(m.rating)
  return (
    <div className="rating-card">
      <div className="rating-head">
        <span className="rating-label">
          {m.label}
          {code && <span className="rating-code">{code}</span>}
        </span>
        <span className="rating-value" style={{ color }}>
          {m.rating}<small>/100</small>
          <span className="rating-level">{ratingLevel(m.rating)}</span>
        </span>
      </div>
      <div className="rating-track">
        <div className="rating-fill" style={{ width: `${m.rating}%`, background: color }} />
      </div>
      <p className="rating-desc">{m.desc}</p>
    </div>
  )
}

export function ContractorPortal() {
  const [tab, setTab] = useState<Tab>('score')

  const [cidScore, setCidScore] = useState('')
  const [score, setScore] = useState<GunaScore | null>(null)
  const [scoreErr, setScoreErr] = useState<string | null>(null)
  const [scoreLoading, setScoreLoading] = useState(false)

  const [bidTid, setBidTid] = useState('')
  const [bidCid, setBidCid] = useState('')
  const [bidVal, setBidVal] = useState('')
  const [bidMsg, setBidMsg] = useState<string | null>(null)

  const [myCid, setMyCid] = useState('')
  const [myBids, setMyBids] = useState<
    { tender_id: string; bid_value: number; description: string | null; state_code: string | null }[]
  >([])
  const [bidsErr, setBidsErr] = useState<string | null>(null)

  const [grvCid, setGrvCid] = useState('')
  const [grvTid, setGrvTid] = useState('')
  const [grvText, setGrvText] = useState('')
  const [grvMsg, setGrvMsg] = useState<string | null>(null)

  function loadScore() {
    setScore(null)
    setScoreErr(null)
    if (!cidScore.trim()) {
      setScoreErr('Enter company ID.')
      return
    }
    setScoreLoading(true)
    api
      .gunaScore(cidScore.trim())
      .then(setScore)
      .catch((e: Error) => setScoreErr(e.message))
      .finally(() => setScoreLoading(false))
  }

  function submitBid(e: React.FormEvent) {
    e.preventDefault()
    setBidMsg(null)
    const v = parseFloat(bidVal)
    if (!bidTid.trim() || !bidCid.trim() || Number.isNaN(v)) {
      setBidMsg('Fill tender ID, company ID, and a valid bid amount.')
      return
    }
    api
      .submitBid(bidTid.trim(), bidCid.trim(), v)
      .then((r) => {
        if (r.error) setBidMsg(r.error)
        else setBidMsg(r.message ?? 'Submitted.')
      })
      .catch((e: Error) => setBidMsg(e.message))
  }

  function loadMyBids() {
    setMyBids([])
    setBidsErr(null)
    if (!myCid.trim()) {
      setBidsErr('Enter company ID.')
      return
    }
    api
      .myBids(myCid.trim())
      .then((rows) => {
        setMyBids(rows)
        if (rows.length === 0) setBidsErr('You have not placed any bids yet.')
      })
      .catch((e: Error) => setBidsErr(e.message))
  }

  function submitGrievance(e: React.FormEvent) {
    e.preventDefault()
    setGrvMsg(null)
    if (!grvCid.trim() || !grvTid.trim() || !grvText.trim()) {
      setGrvMsg('All fields are required.')
      return
    }
    api
      .createGrievance({
        company_id: grvCid.trim(),
        tender_id: grvTid.trim(),
        issue_text: grvText.trim(),
      })
      .then(() => {
        setGrvMsg('Grievance filed successfully. It will be reviewed by the concerned official.')
        setGrvText('')
      })
      .catch((e: Error) => setGrvMsg(e.message))
  }

  return (
    <>
      <header className="page-head">
        <h1 className="page-title">Contractor portal</h1>
        <p className="page-lead">
          GUNA metrics, bids, and grievances — use the tabs below to move between tasks
          quickly.
        </p>
      </header>

      <div className="tabs" role="tablist">
        <button
          type="button"
          className={tab === 'score' ? 'tab active' : 'tab'}
          onClick={() => setTab('score')}
        >
          My GUNA score
        </button>
        <button
          type="button"
          className={tab === 'bid' ? 'tab active' : 'tab'}
          onClick={() => setTab('bid')}
        >
          Bid for tender
        </button>
        <button
          type="button"
          className={tab === 'bids' ? 'tab active' : 'tab'}
          onClick={() => setTab('bids')}
        >
          My bids
        </button>
        <button
          type="button"
          className={tab === 'grievance' ? 'tab active' : 'tab'}
          onClick={() => setTab('grievance')}
        >
          Raise grievance
        </button>
      </div>

      {tab === 'score' && (
        <div className="tab-panel">
          <div className="form-grid">
            <label>
              Company ID
              <input
                value={cidScore}
                onChange={(e) => setCidScore(e.target.value)}
                placeholder="Your company ID"
                onKeyDown={(e) => e.key === 'Enter' && loadScore()}
              />
            </label>
            <button type="button" className="btn" onClick={loadScore} disabled={scoreLoading}>
              {scoreLoading ? 'Loading…' : 'View score'}
            </button>
          </div>
          {scoreErr && <div className="msg msg-error">{scoreErr}</div>}
          {score && score.GUNA_Score === 'NEW' && (
            <div className="info-panel">
              <h3>Score status</h3>
              <p>
                Your company is marked as <strong>NEW</strong>. Complete more projects to
                receive a full GUNA score.
              </p>
            </div>
          )}
          {score && score.GUNA_Score !== 'NEW' && (() => {
            const dm = ('display_metrics' in score && score.display_metrics)
              ? score.display_metrics
              : buildDisplayMetrics(score)
            return (
            <>
              <h3 style={{ marginTop: '1rem', color: 'var(--navy)' }}>
                Your performance metrics
              </h3>
              <p className="page-lead" style={{ marginBottom: '0.75rem' }}>
                Each metric is rated on a <strong>0–100 scale</strong> where{' '}
                <strong>100 is the best possible</strong> score, derived from your
                historical project data.
              </p>

              {/* Metric bars */}
              {(['FIN', 'OTP', 'DLY', 'COV', 'GRV'] as const).map((key) => (
                <RatingBar key={key} code={key} m={dm[key]} />
              ))}

              <div className="tricolor-hr" />

              {/* Confidence */}
              <div style={{ maxWidth: 420 }}>
                <RatingBar code="" m={dm.Confidence} />
              </div>

              {/* Legend */}
              <div className="info-panel" style={{ marginTop: '1rem' }}>
                <h3>How to read your scores</h3>
                <ul className="rating-legend">
                  <li><span className="legend-dot" style={{ background: '#16a34a' }} /> <strong>75–100</strong> — Excellent</li>
                  <li><span className="legend-dot" style={{ background: '#d97706' }} /> <strong>50–74</strong> — Average</li>
                  <li><span className="legend-dot" style={{ background: '#ea580c' }} /> <strong>25–49</strong> — Below average</li>
                  <li><span className="legend-dot" style={{ background: '#dc2626' }} /> <strong>0–24</strong> — Poor</li>
                </ul>
                <p style={{ fontSize: '0.8125rem', color: 'var(--muted)', marginTop: '0.65rem' }}>
                  These ratings are for informational purposes. The final tender ranking
                  uses a proprietary algorithm that combines these factors with bid competitiveness.
                </p>
              </div>
            </>
            )
          })()}
        </div>
      )}

      {tab === 'bid' && (
        <div className="tab-panel">
          <h3 style={{ marginTop: 0, color: 'var(--navy)' }}>Submit a bid</h3>
          <form className="form-grid" onSubmit={submitBid}>
            <label>
              Tender ID
              <input value={bidTid} onChange={(e) => setBidTid(e.target.value)} />
            </label>
            <label>
              Your company ID
              <input value={bidCid} onChange={(e) => setBidCid(e.target.value)} />
            </label>
            <label>
              Bid value (₹ Crore)
              <input
                type="number"
                min={0.01}
                step={0.01}
                value={bidVal}
                onChange={(e) => setBidVal(e.target.value)}
              />
            </label>
            <button type="submit" className="btn">
              Submit bid
            </button>
          </form>
          {bidMsg && (
            <div
              className={
                bidMsg.includes('success') || bidMsg.includes('Submitted')
                  ? 'msg msg-success'
                  : 'msg msg-error'
              }
            >
              {bidMsg}
            </div>
          )}
        </div>
      )}

      {tab === 'bids' && (
        <div className="tab-panel">
          <div className="form-grid">
            <label>
              Company ID
              <input value={myCid} onChange={(e) => setMyCid(e.target.value)} />
            </label>
            <button type="button" className="btn" onClick={loadMyBids}>
              Load my bids
            </button>
          </div>
          {bidsErr && (
            <div
              className={
                myBids.length === 0 && !bidsErr.includes('placed')
                  ? 'msg msg-error'
                  : 'msg msg-info'
              }
            >
              {bidsErr}
            </div>
          )}
          {myBids.length > 0 && (
            <div className="data-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Tender ID</th>
                    <th>Description</th>
                    <th>Bid (₹ Cr)</th>
                    <th>State</th>
                  </tr>
                </thead>
                <tbody>
                  {myBids.map((b) => (
                    <tr key={b.tender_id}>
                      <td>{b.tender_id}</td>
                      <td>{b.description ?? '—'}</td>
                      <td>{b.bid_value}</td>
                      <td>{b.state_code ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'grievance' && (
        <div className="tab-panel">
          <h3 style={{ marginTop: 0, color: 'var(--navy)' }}>File a grievance</h3>
          <p className="page-lead" style={{ marginBottom: '1rem' }}>
            If you have concerns about a tender evaluation, describe the issue below. A
            reference will be generated for tracking.
          </p>
          <form className="form-grid" onSubmit={submitGrievance}>
            <label>
              Company ID
              <input value={grvCid} onChange={(e) => setGrvCid(e.target.value)} />
            </label>
            <label>
              Related tender ID
              <input value={grvTid} onChange={(e) => setGrvTid(e.target.value)} />
            </label>
            <label>
              Issue description
              <textarea
                rows={5}
                value={grvText}
                onChange={(e) => setGrvText(e.target.value)}
              />
            </label>
            <button type="submit" className="btn">
              Submit grievance
            </button>
          </form>
          {grvMsg && (
            <div
              className={
                grvMsg.includes('success') ? 'msg msg-success' : 'msg msg-error'
              }
            >
              {grvMsg}
            </div>
          )}
        </div>
      )}
    </>
  )
}

