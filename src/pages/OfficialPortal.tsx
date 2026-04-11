import { useEffect, useState } from 'react'
import {
  api,
  type FinalRow,
  type FinalTableResult,
  type GrievanceRow,
  type OfficialRow,
} from '../api/client'
import './pages.css'

type Tab = 'official' | 'tender' | 'bids' | 'rank' | 'grievance'

export function OfficialPortal() {
  const [authed, setAuthed] = useState(false)
  const [pwd, setPwd] = useState('')
  const [loginErr, setLoginErr] = useState<string | null>(null)

  const [tab, setTab] = useState<Tab>('official')
  const [officials, setOfficials] = useState<OfficialRow[]>([])

  const [offName, setOffName] = useState('')
  const [offDept, setOffDept] = useState('')
  const [offState, setOffState] = useState('')
  const [offMsg, setOffMsg] = useState<string | null>(null)

  const [tenderOffId, setTenderOffId] = useState('')
  const [tenderDesc, setTenderDesc] = useState('')
  const [tenderMsg, setTenderMsg] = useState<string | null>(null)

  const [bidsTid, setBidsTid] = useState('')
  const [bidders, setBidders] = useState<{ companyid: string; bid_value: number }[]>([])
  const [bidsErr, setBidsErr] = useState<string | null>(null)

  const [rankTid, setRankTid] = useState('')
  const [rankRes, setRankRes] = useState<FinalTableResult | null>(null)
  const [rankErr, setRankErr] = useState<string | null>(null)

  const [grievances, setGrievances] = useState<GrievanceRow[]>([])
  const [grvLoadErr, setGrvLoadErr] = useState<string | null>(null)

  useEffect(() => {
    if (!authed || tab !== 'tender') return
    api
      .officials()
      .then((rows) => {
        setOfficials(rows)
        if (rows.length && !tenderOffId) {
          setTenderOffId(String(rows[0].official_id))
        }
      })
      .catch(() => setOfficials([]))
  }, [authed, tab])

  useEffect(() => {
    if (!authed || tab !== 'grievance') return
    setGrvLoadErr(null)
    api
      .grievances()
      .then(setGrievances)
      .catch((e: Error) => setGrvLoadErr(e.message))
  }, [authed, tab])

  function login(e: React.FormEvent) {
    e.preventDefault()
    setLoginErr(null)
    api
      .officialLogin(pwd)
      .then(() => {
        setAuthed(true)
        setPwd('')
      })
      .catch(() => setLoginErr('Incorrect password.'))
  }

  function createOfficial(e: React.FormEvent) {
    e.preventDefault()
    setOffMsg(null)
    if (!offName.trim() || !offDept.trim() || !offState.trim()) {
      setOffMsg('All fields are required.')
      return
    }
    if (offState.trim().length !== 2) {
      setOffMsg('State code must be 2 characters.')
      return
    }
    api
      .createOfficial(offName.trim(), offDept.trim(), offState.trim().toUpperCase())
      .then((o) => {
        setOffMsg(`Official created with ID: ${o.official_id}`)
        setOffName('')
        setOffDept('')
        setOffState('')
      })
      .catch((e: Error) => setOffMsg(e.message))
  }

  function createTender(e: React.FormEvent) {
    e.preventDefault()
    setTenderMsg(null)
    const oid = parseInt(tenderOffId, 10)
    if (Number.isNaN(oid) || !tenderDesc.trim()) {
      setTenderMsg('Select an official and enter description.')
      return
    }
    api
      .createTender(oid, tenderDesc.trim())
      .then((t) => {
        if ('error' in t && t.error) setTenderMsg(t.error)
        else if ('tender_id' in t)
          setTenderMsg(`Tender created: ${t.tender_id}`)
      })
      .catch((e: Error) => setTenderMsg(e.message))
  }

  function loadBids() {
    setBidders([])
    setBidsErr(null)
    if (!bidsTid.trim()) {
      setBidsErr('Enter tender ID.')
      return
    }
    api
      .bidders(bidsTid.trim())
      .then((rows) => {
        setBidders(rows)
        if (rows.length === 0) setBidsErr('No bids for this tender yet.')
      })
      .catch((e: Error) => setBidsErr(e.message))
  }

  function computeRankings() {
    setRankRes(null)
    setRankErr(null)
    if (!rankTid.trim()) {
      setRankErr('Enter tender ID.')
      return
    }
    api
      .finalTable(rankTid.trim())
      .then(setRankRes)
      .catch((e: Error) => setRankErr(e.message))
  }

  async function resolveGrievance(id: number) {
    try {
      await api.resolveGrievance(id)
      const rows = await api.grievances()
      setGrievances(rows)
    } catch (e) {
      setGrvLoadErr(e instanceof Error ? e.message : 'Failed to resolve')
    }
  }

  if (!authed) {
    return (
      <>
        <header className="page-head">
          <h1 className="page-title">Official login</h1>
          <p className="page-lead">
            Restricted access. Sign in with the password issued by your system
            administrator.
          </p>
        </header>
        <div className="tab-panel" style={{ maxWidth: 400 }}>
          <form className="form-grid" onSubmit={login}>
            <label>
              Password
              <input
                type="password"
                value={pwd}
                onChange={(e) => setPwd(e.target.value)}
                autoComplete="current-password"
              />
            </label>
            <button type="submit" className="btn">
              Login
            </button>
          </form>
          {loginErr && <div className="msg msg-error">{loginErr}</div>}
        </div>
      </>
    )
  }

  const top: FinalRow | undefined = rankRes?.Results?.[0]
  const runner: FinalRow | undefined = rankRes?.Results?.[1]

  return (
    <>
      <header className="page-head">
        <div className="page-toolbar">
          <h1 className="page-heading">Official portal</h1>
          <button type="button" className="btn btn-secondary" onClick={() => setAuthed(false)}>
            Log out
          </button>
        </div>
        <p className="page-lead">
          Tenders, bids, GUNA rankings, and grievances — switch sections with the tabs
          below.
        </p>
      </header>

      <div className="tabs" role="tablist">
        <button type="button" className={tab === 'official' ? 'tab active' : 'tab'} onClick={() => setTab('official')}>
          Create official
        </button>
        <button type="button" className={tab === 'tender' ? 'tab active' : 'tab'} onClick={() => setTab('tender')}>
          Create tender
        </button>
        <button type="button" className={tab === 'bids' ? 'tab active' : 'tab'} onClick={() => setTab('bids')}>
          View bids
        </button>
        <button type="button" className={tab === 'rank' ? 'tab active' : 'tab'} onClick={() => setTab('rank')}>
          Compute rankings
        </button>
        <button type="button" className={tab === 'grievance' ? 'tab active' : 'tab'} onClick={() => setTab('grievance')}>
          Grievances
        </button>
      </div>

      {tab === 'official' && (
        <div className="tab-panel">
          <h3 style={{ marginTop: 0, color: 'var(--navy)' }}>Register new official</h3>
          <form className="form-grid" onSubmit={createOfficial}>
            <label>
              Full name
              <input value={offName} onChange={(e) => setOffName(e.target.value)} />
            </label>
            <label>
              Department
              <input value={offDept} onChange={(e) => setOffDept(e.target.value)} />
            </label>
            <label>
              State code (2 letters)
              <input
                maxLength={2}
                value={offState}
                onChange={(e) => setOffState(e.target.value.toUpperCase())}
              />
            </label>
            <button type="submit" className="btn">
              Create official
            </button>
          </form>
          {offMsg && (
            <div className={offMsg.includes('ID') ? 'msg msg-success' : 'msg msg-error'}>{offMsg}</div>
          )}
        </div>
      )}

      {tab === 'tender' && (
        <div className="tab-panel">
          <h3 style={{ marginTop: 0, color: 'var(--navy)' }}>Create new tender</h3>
          {officials.length === 0 && (
            <div className="msg msg-info">Please create an official first.</div>
          )}
          {officials.length > 0 && (
            <form className="form-grid" onSubmit={createTender}>
              <label>
                Select official
                <select
                  value={tenderOffId}
                  onChange={(e) => setTenderOffId(e.target.value)}
                >
                  {officials.map((o) => (
                    <option key={o.official_id} value={o.official_id}>
                      {o.official_id} — {o.name} ({o.state_code})
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Tender description
                <textarea
                  rows={4}
                  value={tenderDesc}
                  onChange={(e) => setTenderDesc(e.target.value)}
                />
              </label>
              <button type="submit" className="btn">
                Create tender
              </button>
            </form>
          )}
          {tenderMsg && (
            <div
              className={
                tenderMsg.includes('created') ? 'msg msg-success' : 'msg msg-error'
              }
            >
              {tenderMsg}
            </div>
          )}
        </div>
      )}

      {tab === 'bids' && (
        <div className="tab-panel">
          <div className="form-grid">
            <label>
              Tender ID
              <input value={bidsTid} onChange={(e) => setBidsTid(e.target.value)} />
            </label>
            <button type="button" className="btn" onClick={loadBids}>
              Load bids
            </button>
          </div>
          {bidsErr && (
            <div className={bidders.length === 0 ? 'msg msg-info' : ''}>{bidsErr}</div>
          )}
          {bidders.length > 0 && (
            <div className="data-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Company ID</th>
                    <th>Bid value (₹ Cr)</th>
                  </tr>
                </thead>
                <tbody>
                  {bidders.map((b) => (
                    <tr key={b.companyid}>
                      <td>{b.companyid}</td>
                      <td>{b.bid_value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'rank' && (
        <div className="tab-panel">
          <h3 style={{ marginTop: 0, color: 'var(--navy)' }}>Compute final score table</h3>
          <div className="form-grid">
            <label>
              Tender ID
              <input value={rankTid} onChange={(e) => setRankTid(e.target.value)} />
            </label>
            <button type="button" className="btn" onClick={computeRankings}>
              Compute rankings
            </button>
          </div>
          {rankErr && <div className="msg msg-error">{rankErr}</div>}
          {rankRes?.error && <div className="msg msg-error">{rankRes.error}</div>}
          {rankRes && !rankRes.error && rankRes.Results && rankRes.Results.length > 0 && top && (
            <>
              <div className="msg msg-success">
                Rankings computed for <strong>{rankRes.Total_Bidders}</strong> bidders.
              </div>
              <div className="winner-card">
                <h3>Recommended contractor (Rank 1)</h3>
                <table className="winner-table">
                  <tbody>
                    <tr>
                      <td>Company ID</td>
                      <td>{top.companyid}</td>
                    </tr>
                    <tr>
                      <td>GSTIN</td>
                      <td>{top.gstin}</td>
                    </tr>
                    <tr>
                      <td>GUNA quality score</td>
                      <td>
                        {top.norm_guna_score} / 100
                      </td>
                    </tr>
                    <tr>
                      <td>Bid amount</td>
                      <td>₹ {top.bid} Crore</td>
                    </tr>
                    <tr>
                      <td>Quality rating</td>
                      <td>{top.quality_pct}%</td>
                    </tr>
                    <tr>
                      <td>Value-for-money rating</td>
                      <td>{top.value_pct}%</td>
                    </tr>
                    <tr>
                      <td>Data confidence</td>
                      <td>{Math.round(top.confidence * 100)}%</td>
                    </tr>
                    <tr>
                      <td>Overall score</td>
                      <td>
                        <strong>{top.risk_adj_score}</strong> / 100
                      </td>
                    </tr>
                  </tbody>
                </table>
                {runner && (
                  <p style={{ marginTop: '0.75rem', fontSize: '0.875rem', color: 'var(--muted)' }}>
                    First runner-up: {runner.companyid} (final score {runner.risk_adj_score})
                  </p>
                )}
              </div>
              <div className="info-panel">
                <h3>How the winner was selected</h3>
                <p>
                  The GUNA system ranks contractors by balancing <strong>quality</strong>{' '}
                  (historical GUNA performance) and <strong>affordability</strong> (bid
                  competitiveness). A geometric mean ensures neither an extremely low bid
                  nor an extremely high quality score alone determines the outcome — both
                  dimensions must be strong.
                </p>
              </div>
              <div className="data-table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Rank</th>
                      <th>Company ID</th>
                      <th>GSTIN</th>
                      <th>GUNA score</th>
                      <th>Bid (₹ Cr)</th>
                      <th>Quality %</th>
                      <th>Value %</th>
                      <th>Confidence</th>
                      <th>Final score</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rankRes.Results.map((r) => (
                      <tr key={r.companyid}>
                        <td>{r.rank}</td>
                        <td>{r.companyid}</td>
                        <td>{r.gstin}</td>
                        <td>{r.norm_guna_score}</td>
                        <td>{r.bid}</td>
                        <td>{r.quality_pct}</td>
                        <td>{r.value_pct}</td>
                        <td>{r.confidence}</td>
                        <td>{r.risk_adj_score}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {tab === 'grievance' && (
        <div className="tab-panel">
          <h3 style={{ marginTop: 0, color: 'var(--navy)' }}>Contractor grievances</h3>
          {grvLoadErr && <div className="msg msg-error">{grvLoadErr}</div>}
          {!grvLoadErr && grievances.length === 0 && (
            <div className="msg msg-info">No grievances have been filed.</div>
          )}
          {grievances.map((g) => (
            <div key={g.id} className="grievance-card">
              <div className="grievance-head">
                <h3>
                  Grievance #{g.id} — Tender {g.tender_id}
                </h3>
                <span
                  className={
                    g.status === 'Resolved' ? 'badge badge-resolved' : 'badge badge-pending'
                  }
                >
                  {g.status}
                </span>
              </div>
              <p style={{ fontSize: '0.875rem', color: 'var(--muted)' }}>
                <strong>Company:</strong> {g.company_id} &nbsp;|&nbsp;{' '}
                <strong>Filed:</strong> {g.created_at?.slice(0, 19) ?? '—'}
              </p>
              <p>{g.issue_text}</p>
              {g.status !== 'Resolved' && (
                <button type="button" className="btn" onClick={() => resolveGrievance(g.id)}>
                  Mark resolved
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </>
  )
}
