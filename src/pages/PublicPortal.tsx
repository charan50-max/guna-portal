import { useEffect, useState } from 'react'
import { api, type ContractorByGstin, type FinalTableResult, type TenderRow } from '../api/client'
import './pages.css'

type Tab = 'tenders' | 'search' | 'results'

export function PublicPortal() {
  const [tab, setTab] = useState<Tab>('tenders')
  const [tenders, setTenders] = useState<TenderRow[]>([])
  const [loading, setLoading] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const [gstin, setGstin] = useState('')
  const [contractor, setContractor] = useState<ContractorByGstin | null>(null)
  const [searchErr, setSearchErr] = useState<string | null>(null)

  const [resultTid, setResultTid] = useState('')
  const [finalRes, setFinalRes] = useState<FinalTableResult | null>(null)

  useEffect(() => {
    if (tab !== 'tenders') return
    setLoading(true)
    setErr(null)
    api
      .tenders()
      .then(setTenders)
      .catch((e: Error) => setErr(e.message))
      .finally(() => setLoading(false))
  }, [tab])

  function searchContractor() {
    setSearchErr(null)
    setContractor(null)
    if (!gstin.trim()) {
      setSearchErr('Please enter a GSTIN.')
      return
    }
    api
      .contractorByGstin(gstin.trim())
      .then(setContractor)
      .catch((e: Error) => setSearchErr(e.message))
  }

  function loadResults() {
    setFinalRes(null)
    setErr(null)
    if (!resultTid.trim()) {
      setErr('Enter a tender ID.')
      return
    }
    api
      .finalTable(resultTid.trim())
      .then(setFinalRes)
      .catch((e: Error) => setErr(e.message))
  }

  return (
    <>
      <header className="page-head">
        <h1 className="page-title">Public portal</h1>
        <p className="page-lead">
          Browse tenders, verify contractor records by GSTIN, and view published
          evaluation outcomes.
        </p>
      </header>

      <div className="tabs" role="tablist">
        <button
          type="button"
          role="tab"
          className={tab === 'tenders' ? 'tab active' : 'tab'}
          onClick={() => setTab('tenders')}
        >
          Tender list
        </button>
        <button
          type="button"
          role="tab"
          className={tab === 'search' ? 'tab active' : 'tab'}
          onClick={() => setTab('search')}
        >
          Contractor search
        </button>
        <button
          type="button"
          role="tab"
          className={tab === 'results' ? 'tab active' : 'tab'}
          onClick={() => setTab('results')}
        >
          Final score table
        </button>
      </div>

      {tab === 'tenders' && (
        <div className="tab-panel" role="tabpanel">
          {loading && <p className="loading">Loading tenders…</p>}
          {err && <div className="msg msg-error">{err}</div>}
          {!loading && !err && tenders.length === 0 && (
            <div className="msg msg-info">No tenders have been published yet.</div>
          )}
          {tenders.length > 0 && (
            <div className="data-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Tender ID</th>
                    <th>State</th>
                    <th>Description</th>
                    <th>Created</th>
                  </tr>
                </thead>
                <tbody>
                  {tenders.map((t) => (
                    <tr key={t.tender_id}>
                      <td>{t.tender_id}</td>
                      <td>{t.state_code}</td>
                      <td>{t.description}</td>
                      <td>{t.created_at?.slice(0, 19) ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'search' && (
        <div className="tab-panel" role="tabpanel">
          <div className="form-grid">
            <label>
              Contractor GSTIN
              <input
                type="text"
                placeholder="e.g. 1912340001ZW"
                value={gstin}
                onChange={(e) => setGstin(e.target.value)}
              />
            </label>
            <button type="button" className="btn" onClick={searchContractor}>
              Search
            </button>
          </div>
          {searchErr && <div className="msg msg-error">{searchErr}</div>}
          {contractor && (
            <div className="info-panel" style={{ marginTop: '1rem' }}>
              <h3>Contractor profile</h3>
              <div className="data-table-wrap">
                <table className="data-table">
                  <tbody>
                    <tr>
                      <th>Company ID</th>
                      <td>{contractor.companyid}</td>
                    </tr>
                    <tr>
                      <th>GSTIN</th>
                      <td>{contractor.gstin}</td>
                    </tr>
                    <tr>
                      <th>State code</th>
                      <td>{contractor.state_code ?? '—'}</td>
                    </tr>
                    <tr>
                      <th>Projects completed</th>
                      <td>{contractor.projectscompleted}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              {contractor.complaints.length > 0 ? (
                <>
                  <p style={{ marginTop: '1rem', fontWeight: 600 }}>
                    Complaints on record ({contractor.complaints.length})
                  </p>
                  <ol>
                    {contractor.complaints.map((c, i) => (
                      <li key={i}>{c}</li>
                    ))}
                  </ol>
                </>
              ) : (
                <p className="msg msg-success" style={{ marginTop: '1rem' }}>
                  No complaint narratives on record for this profile.
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {tab === 'results' && (
        <div className="tab-panel" role="tabpanel">
          <div className="form-grid">
            <label>
              Tender ID
              <input
                type="text"
                value={resultTid}
                onChange={(e) => setResultTid(e.target.value)}
                placeholder="Enter tender ID"
              />
            </label>
            <button type="button" className="btn" onClick={loadResults}>
              View results
            </button>
          </div>
          {err && <div className="msg msg-error">{err}</div>}
          {finalRes?.error && <div className="msg msg-error">{finalRes.error}</div>}
          {finalRes && !finalRes.error && finalRes.Results && (
            <>
              <p style={{ marginTop: '1rem' }}>
                <strong>Tender:</strong> {finalRes.TenderID} &nbsp;|&nbsp;{' '}
                <strong>Total bidders:</strong> {finalRes.Total_Bidders}
              </p>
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
                    {finalRes.Results.map((r) => (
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
    </>
  )
}
