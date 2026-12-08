import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  api,
  type ContractorByGstin,
  type DisplayMetrics,
  type FinalRow,
  type FinalTableResult,
  type GunaScore,
  type OfficialRow,
  type TenderRow,
} from '../api/client'
import {
  AlertBanner,
  EmptyState,
  ModalDialog,
  PageHeader,
  Pagination,
  ScoreBar,
  SegmentedTabs,
  StatusBadge,
} from '../components/ui/Primitives'
import { ButtonLoader, CardSkeleton, TableSkeleton } from '../components/ui/Loading'
import { CopyableId, CopyableTenderId } from '../components/ui/CopyableTenderId'
import { downloadCsv } from '../utils/exportCsv'
import {
  formatCrore,
  formatDateOnly,
  formatDateTime,
  formatStateName,
  formatStateWithCode,
  formatTenderJurisdiction,
  isValidGstinFormat,
  resolveJurisdictionCode,
} from '../utils/format'
import './pages.css'

type Tab = 'tenders' | 'search' | 'results'
type SortKey = 'newest' | 'oldest' | 'id_asc' | 'state_asc'
type DateFilter = 'all' | '30d' | 'year'

const PAGE_SIZE = 5

function fallbackDisplayMetrics(s: {
  FIN: number
  OTP: number
  DLY: number
  COV: number
  GRV: number
  Confidence: number
}): DisplayMetrics {
  const clamp = (v: number) => Math.round(Math.max(0, Math.min(100, v)) * 10) / 10
  return {
    FIN: {
      rating: clamp(((s.FIN + 50) * 100) / 100),
      label: 'Financial Health',
      desc: '5-year Return on Equity trajectory.',
    },
    OTP: {
      rating: clamp((s.OTP * 100) / 48),
      label: 'On-Time Delivery',
      desc: 'Proportion of past projects completed on schedule.',
    },
    DLY: {
      rating: clamp(((s.DLY + 24) * 100) / 24),
      label: 'Schedule Adherence',
      desc: 'Adherence to contracted timelines (100 = no delays).',
    },
    COV: {
      rating: clamp(((s.COV + 24) * 100) / 24),
      label: 'Budget Control',
      desc: 'Adherence to sanctioned estimates (100 = no overruns).',
    },
    GRV: {
      rating: clamp(((s.GRV + 50) * 100) / 50),
      label: 'Complaint Record',
      desc: 'Severity-weighted complaint standing (100 = clean record).',
    },
    Confidence: {
      rating: Math.round(s.Confidence * 100),
      label: 'Data Confidence',
      desc: 'Completeness of verified historical records.',
    },
  }
}

export function PublicPortal() {
  const [searchParams, setSearchParams] = useSearchParams()
  const paramTab = searchParams.get('tab')
  const initialTab: Tab =
    paramTab === 'search' || paramTab === 'results' ? paramTab : 'tenders'

  const [tab, setTab] = useState<Tab>(initialTab)

  // Tender Directory state
  const [tenders, setTenders] = useState<TenderRow[]>([])
  const [officials, setOfficials] = useState<OfficialRow[]>([])
  const [tendersLoading, setTendersLoading] = useState(true)
  const [tendersErr, setTendersErr] = useState<string | null>(null)

  const [query, setQuery] = useState('')
  const [stateFilter, setStateFilter] = useState('ALL')
  const [dateFilter, setDateFilter] = useState<DateFilter>('all')
  const [sortBy, setSortBy] = useState<SortKey>('newest')
  const [page, setPage] = useState(1)
  const [selectedTender, setSelectedTender] = useState<TenderRow | null>(null)

  // Contractor Verification state
  const [gstin, setGstin] = useState('')
  const [searchLoading, setSearchLoading] = useState(false)
  const [contractor, setContractor] = useState<ContractorByGstin | null>(null)
  const [contractorScore, setContractorScore] = useState<GunaScore | null>(null)
  const [searchValidationErr, setSearchValidationErr] = useState<string | null>(null)
  const [searchNotFound, setSearchNotFound] = useState(false)
  const [searchApiErr, setSearchApiErr] = useState<string | null>(null)

  // Published Evaluation Lookup state
  const [resultTid, setResultTid] = useState('')
  const [resultsLoading, setResultsLoading] = useState(false)
  const [resultsValidationErr, setResultsValidationErr] = useState<string | null>(null)
  const [resultsApiErr, setResultsApiErr] = useState<string | null>(null)
  const [finalRes, setFinalRes] = useState<FinalTableResult | null>(null)
  const [inspectRow, setInspectRow] = useState<FinalRow | null>(null)

  const loadTenders = useCallback(() => {
    setTendersLoading(true)
    setTendersErr(null)
    Promise.all([
      api.tenders(),
      api.officials().catch(() => [] as OfficialRow[]),
    ])
      .then(([tRows, oRows]) => {
        setTenders(tRows)
        setOfficials(oRows)
      })
      .catch((e: Error) => {
        setTendersErr(e.message)
      })
      .finally(() => {
        setTendersLoading(false)
      })
  }, [])

  useEffect(() => {
    loadTenders()
  }, [loadTenders])

  function handleTabChange(next: Tab) {
    setTab(next)
    setSearchParams({ tab: next }, { replace: true })
  }

  const officialMap = useMemo(() => {
    const map = new Map<number, OfficialRow>()
    officials.forEach((o) => map.set(o.official_id, o))
    return map
  }, [officials])

  const availableStates = useMemo(() => {
    const codes = Array.from(
      new Set(
        tenders
          .map((t) => resolveJurisdictionCode(t.tender_id, t.state_code))
          .filter(Boolean)
      )
    )
    return codes.sort((a, b) => formatStateName(a).localeCompare(formatStateName(b)))
  }, [tenders])

  const filteredTenders = useMemo(() => {
    const q = query.trim().toLowerCase()
    const now = Date.now()
    const currentYear = new Date().getFullYear()

    const list = tenders.filter((t) => {
      const jurCode = resolveJurisdictionCode(t.tender_id, t.state_code)
      if (stateFilter !== 'ALL' && jurCode !== stateFilter) return false

      if (dateFilter !== 'all' && t.created_at) {
        const dt = new Date(t.created_at.replace(' ', 'T'))
        if (!Number.isNaN(dt.getTime())) {
          if (dateFilter === '30d' && now - dt.getTime() > 30 * 86400 * 1000) {
            return false
          }
          if (dateFilter === 'year' && dt.getFullYear() !== currentYear) {
            return false
          }
        }
      }

      if (!q) return true
      return (
        t.tender_id.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        formatTenderJurisdiction(t.tender_id, t.state_code).toLowerCase().includes(q)
      )
    })

    return [...list].sort((a, b) => {
      if (sortBy === 'id_asc') return a.tender_id.localeCompare(b.tender_id)
      if (sortBy === 'state_asc') {
        return formatTenderJurisdiction(a.tender_id, a.state_code).localeCompare(
          formatTenderJurisdiction(b.tender_id, b.state_code)
        )
      }
      const ta = a.created_at ? new Date(a.created_at.replace(' ', 'T')).getTime() : 0
      const tb = b.created_at ? new Date(b.created_at.replace(' ', 'T')).getTime() : 0
      return sortBy === 'oldest' ? ta - tb : tb - ta
    })
  }, [tenders, query, stateFilter, dateFilter, sortBy])

  const pagedTenders = useMemo(() => {
    const safePage = Math.min(page, Math.max(1, Math.ceil(filteredTenders.length / PAGE_SIZE)))
    const start = (safePage - 1) * PAGE_SIZE
    return filteredTenders.slice(start, start + PAGE_SIZE)
  }, [filteredTenders, page])

  async function handleContractorSearch(e: React.FormEvent) {
    e.preventDefault()
    setSearchValidationErr(null)
    setSearchNotFound(false)
    setSearchApiErr(null)
    setContractor(null)
    setContractorScore(null)

    const clean = gstin.trim().toUpperCase()
    if (!clean) {
      setSearchValidationErr('Please enter a contractor GSTIN to verify.')
      return
    }
    if (!isValidGstinFormat(clean)) {
      setSearchValidationErr(
        'Invalid GSTIN format. Enter a valid 12–15 character alphanumeric GSTIN starting with a 2-digit state code (e.g. 1912340001ZW).'
      )
      return
    }

    setSearchLoading(true)
    try {
      const profile = await api.contractorByGstin(clean)
      setContractor(profile)
      if (profile.guna_score) {
        setContractorScore(profile.guna_score)
      } else {
        try {
          const gs = await api.gunaScore(profile.companyid)
          setContractorScore(gs)
        } catch {
          setContractorScore(null)
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Lookup failed'
      if (msg.toLowerCase().includes('no contractor found') || msg.includes('404')) {
        setSearchNotFound(true)
      } else {
        setSearchApiErr(msg)
      }
    } finally {
      setSearchLoading(false)
    }
  }

  async function runEvaluationLookup(tidToLookup: string) {
    setResultsValidationErr(null)
    setResultsApiErr(null)
    setFinalRes(null)

    const clean = tidToLookup.trim()
    if (!clean) {
      setResultsValidationErr('Please enter a valid Tender ID (e.g. 1920260001).')
      return
    }
    if (!/^[A-Za-z0-9_-]{4,24}$/.test(clean)) {
      setResultsValidationErr('Tender ID must contain 4–24 alphanumeric characters.')
      return
    }

    setResultsLoading(true)
    try {
      const res = await api.finalTable(clean)
      setFinalRes(res)
    } catch (err) {
      setResultsApiErr(err instanceof Error ? err.message : 'Unable to fetch evaluation results.')
    } finally {
      setResultsLoading(false)
    }
  }

  function handleEvaluationSubmit(e: React.FormEvent) {
    e.preventDefault()
    void runEvaluationLookup(resultTid)
  }

  function jumpToEvaluation(tid: string) {
    setSelectedTender(null)
    setResultTid(tid)
    handleTabChange('results')
    void runEvaluationLookup(tid)
  }

  function exportEvaluationCsv() {
    if (!finalRes?.Results || !finalRes.TenderID) return
    downloadCsv(
      `GUNA_Evaluation_${finalRes.TenderID}.csv`,
      [
        'Rank',
        'Company ID',
        'GSTIN',
        'GUNA Score',
        'Bid Value (INR Cr)',
        'Quality (%)',
        'Value (%)',
        'Confidence (%)',
        'Final Composite Score',
      ],
      finalRes.Results.map((r) => [
        r.rank,
        r.companyid,
        r.gstin,
        r.norm_guna_score,
        r.bid,
        r.quality_pct,
        r.value_pct,
        Math.round(r.confidence * 100),
        r.risk_adj_score,
      ])
    )
  }

  const matchedEvalTender = useMemo(
    () => tenders.find((t) => t.tender_id === finalRes?.TenderID) ?? null,
    [tenders, finalRes]
  )

  return (
    <div className="guna-workspace">
      <PageHeader
        eyebrow="Public Procurement Transparency"
        title="Public Portal"
        description="Inspect published government tenders, verify registered contractor credentials via GSTIN, and review published GUNA evaluation outcomes."
      />

      <SegmentedTabs<Tab>
        ariaLabel="Public portal sections"
        active={tab}
        onChange={handleTabChange}
        tabs={[
          { id: 'tenders', label: 'Tender List', badge: tenders.length || undefined },
          { id: 'search', label: 'Contractor Search' },
          { id: 'results', label: 'Final Score Table' },
        ]}
      />

      {/* ── TAB 1: TENDER LIST ── */}
      {tab === 'tenders' && (
        <section className="guna-card" role="tabpanel" aria-label="Published Tenders">
          <div className="guna-card-head">
            <div>
              <h2 className="guna-card-title">Published Tenders</h2>
              <p className="guna-card-subtitle">
                Directory of publicly issued government tenders across participating states and departments.
              </p>
            </div>
          </div>

          <div className="guna-toolbar guna-toolbar--single-line">
            <div className="guna-search-box">
              <span className="guna-search-icon" aria-hidden="true">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="11" cy="11" r="8" />
                  <path d="m21 21-4.3-4.3" />
                </svg>
              </span>
              <input
                type="search"
                className="guna-search-input"
                placeholder="Search Tender ID, scope, or state…"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value)
                  setPage(1)
                }}
                aria-label="Search tenders"
              />
              {query && (
                <button
                  type="button"
                  className="guna-clear-btn"
                  onClick={() => {
                    setQuery('')
                    setPage(1)
                  }}
                  aria-label="Clear search"
                >
                  ×
                </button>
              )}
            </div>

            <select
              className="guna-select"
              value={stateFilter}
              onChange={(e) => {
                setStateFilter(e.target.value)
                setPage(1)
              }}
              aria-label="Filter by state"
            >
              <option value="ALL">All Jurisdictions</option>
              {availableStates.map((sc) => (
                <option key={sc} value={sc}>
                  {formatStateName(sc)}
                </option>
              ))}
            </select>

            <select
              className="guna-select"
              value={dateFilter}
              onChange={(e) => {
                setDateFilter(e.target.value as DateFilter)
                setPage(1)
              }}
              aria-label="Filter by publication period"
            >
              <option value="all">All Dates</option>
              <option value="30d">Last 30 Days</option>
              <option value="year">Current Year</option>
            </select>

            <select
              className="guna-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              aria-label="Sort tenders"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="id_asc">Tender ID (A–Z)</option>
              <option value="state_asc">Jurisdiction (A–Z)</option>
            </select>
          </div>

          {tendersLoading && (
            <TableSkeleton
              headers={[
                'Tender ID',
                'Jurisdiction',
                'Scope / Description',
                'Issuing Authority',
                'Published Date',
                'Actions',
              ]}
              rows={5}
              colWidths={['112px', '110px', '220px', '150px', '105px', '96px']}
            />
          )}

          {tendersErr && (
            <AlertBanner tone="error" title="Could not retrieve published tenders">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                <span>{tendersErr}</span>
                <button type="button" className="btn btn-secondary btn-sm" onClick={loadTenders}>
                  Retry
                </button>
              </div>
            </AlertBanner>
          )}

          {!tendersLoading && !tendersErr && tenders.length === 0 && (
            <EmptyState
              title="No published tenders yet"
              description="Tenders issued by authorized procurement officials will appear in this public directory."
            />
          )}

          {!tendersLoading && !tendersErr && tenders.length > 0 && filteredTenders.length === 0 && (
            <EmptyState
              title="No matching tenders"
              description="Adjust your search keywords, jurisdiction filter, or date range."
              action={
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setQuery('')
                    setStateFilter('ALL')
                    setDateFilter('all')
                    setPage(1)
                  }}
                >
                  Reset Filters
                </button>
              }
            />
          )}

          {!tendersLoading && !tendersErr && pagedTenders.length > 0 && (
            <>
              <div className="data-table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Tender ID</th>
                      <th>Jurisdiction</th>
                      <th>Scope / Description</th>
                      <th>Issuing Authority</th>
                      <th>Published Date</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pagedTenders.map((t) => {
                      const issuer = officialMap.get(t.official_id)
                      return (
                        <tr key={t.tender_id}>
                          <td>
                            <CopyableTenderId tenderId={t.tender_id} />
                          </td>
                          <td>{formatTenderJurisdiction(t.tender_id, t.state_code)}</td>
                          <td>{t.description}</td>
                          <td>
                            {issuer ? `${issuer.department} (${issuer.name})` : `Official #${t.official_id}`}
                          </td>
                          <td>{formatDateOnly(t.created_at)}</td>
                          <td>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => setSelectedTender(t)}
                            >
                              View Details
                            </button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              <Pagination
                page={page}
                pageSize={PAGE_SIZE}
                total={filteredTenders.length}
                onPageChange={setPage}
              />
            </>
          )}
        </section>
      )}

      {/* Tender Details Modal */}
      <ModalDialog
        open={Boolean(selectedTender)}
        title={selectedTender ? `Tender ${selectedTender.tender_id}` : 'Tender Details'}
        subtitle="Public procurement notice record"
        onClose={() => setSelectedTender(null)}
        footer={
          selectedTender && (
            <>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setSelectedTender(null)}
              >
                Close
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => jumpToEvaluation(selectedTender.tender_id)}
              >
                Check Published Evaluation
              </button>
            </>
          )
        }
      >
        {selectedTender && (() => {
          const issuer = officialMap.get(selectedTender.official_id)
          return (
            <div style={{ display: 'grid', gap: '1rem' }}>
              <div className="guna-kv-grid">
                <div className="guna-kv-item">
                  <span className="guna-kv-label">Tender ID</span>
                  <CopyableTenderId tenderId={selectedTender.tender_id} variant="plain" />
                </div>
                <div className="guna-kv-item">
                  <span className="guna-kv-label">Jurisdiction</span>
                  <span className="guna-kv-val">
                    {formatTenderJurisdiction(selectedTender.tender_id, selectedTender.state_code, true)}
                  </span>
                </div>
                <div className="guna-kv-item">
                  <span className="guna-kv-label">Publication Timestamp</span>
                  <span className="guna-kv-val tabular">{formatDateTime(selectedTender.created_at)}</span>
                </div>
                <div className="guna-kv-item">
                  <span className="guna-kv-label">Notice Status</span>
                  <span>
                    <StatusBadge tone="success">Published</StatusBadge>
                  </span>
                </div>
                <div className="guna-kv-item">
                  <span className="guna-kv-label">Issuing Official</span>
                  <span className="guna-kv-val">
                    {issuer ? issuer.name : `Official #${selectedTender.official_id}`}
                  </span>
                </div>
                <div className="guna-kv-item">
                  <span className="guna-kv-label">Department</span>
                  <span className="guna-kv-val">{issuer ? issuer.department : 'MoHUA Nodal Office'}</span>
                </div>
              </div>

              <div>
                <div className="guna-kv-label" style={{ marginBottom: '0.35rem' }}>
                  Project Scope &amp; Description
                </div>
                <div
                  style={{
                    padding: '0.85rem 1rem',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border)',
                    background: 'var(--surface-subtle)',
                    fontSize: '0.9rem',
                  }}
                >
                  {selectedTender.description}
                </div>
              </div>
            </div>
          )
        })()}
      </ModalDialog>

      {/* ── TAB 2: CONTRACTOR SEARCH ── */}
      {tab === 'search' && (
        <section className="guna-card" role="tabpanel" aria-label="Verify a Registered Contractor">
          <div className="guna-card-head">
            <div>
              <h2 className="guna-card-title">Verify a Registered Contractor</h2>
              <p className="guna-card-subtitle">
                Search publicly available contractor information using a valid GSTIN.
              </p>
            </div>
          </div>

          <form onSubmit={handleContractorSearch} className="guna-toolbar" style={{ marginBottom: '1.25rem' }}>
            <div className="guna-search-box" style={{ maxWidth: '440px' }}>
              <span className="guna-search-icon" aria-hidden="true">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="11" cy="11" r="8" />
                  <path d="m21 21-4.3-4.3" />
                </svg>
              </span>
              <input
                type="text"
                className="guna-search-input mono"
                placeholder="Enter GSTIN (e.g. 1912340001ZW)"
                value={gstin}
                onChange={(e) => setGstin(e.target.value.toUpperCase())}
                aria-label="Contractor GSTIN"
              />
              {gstin && (
                <button
                  type="button"
                  className="guna-clear-btn"
                  onClick={() => {
                    setGstin('')
                    setContractor(null)
                    setContractorScore(null)
                    setSearchValidationErr(null)
                    setSearchNotFound(false)
                    setSearchApiErr(null)
                  }}
                  aria-label="Clear GSTIN input"
                >
                  ×
                </button>
              )}
            </div>
            <button type="submit" className="btn" disabled={searchLoading}>
              <ButtonLoader loading={searchLoading} loadingText="Searching…">
                Verify Contractor
              </ButtonLoader>
            </button>
          </form>

          {searchValidationErr && (
            <AlertBanner tone="warning" title="Invalid GSTIN input">
              {searchValidationErr}
            </AlertBanner>
          )}

          {searchApiErr && (
            <AlertBanner tone="error" title="Verification request failed">
              {searchApiErr}
            </AlertBanner>
          )}

          {searchLoading && <CardSkeleton items={6} />}

          {searchNotFound && (
            <EmptyState
              title="No contractor found for this GSTIN"
              description={`No accredited contractor record matches "${gstin.trim()}". Check the GSTIN digits and state prefix before retrying.`}
            />
          )}

          {contractor && (
            <div style={{ display: 'grid', gap: '1.25rem', marginTop: '0.5rem' }}>
              <div className="guna-kv-grid">
                <div className="guna-kv-item">
                  <span className="guna-kv-label">Company Identifier</span>
                  <span className="guna-kv-val mono">{contractor.companyid}</span>
                </div>
                <div className="guna-kv-item">
                  <span className="guna-kv-label">Registered GSTIN</span>
                  <CopyableId value={contractor.gstin} label="GSTIN" variant="plain" />
                </div>
                <div className="guna-kv-item">
                  <span className="guna-kv-label">Registration State</span>
                  <span className="guna-kv-val">{formatStateWithCode(contractor.state_code)}</span>
                </div>
                <div className="guna-kv-item">
                  <span className="guna-kv-label">Completed Projects</span>
                  <span className="guna-kv-val tabular">{contractor.projectscompleted}</span>
                </div>
                <div className="guna-kv-item">
                  <span className="guna-kv-label">Registry Status</span>
                  <span>
                    <StatusBadge tone="success">Registered in GUNA</StatusBadge>
                  </span>
                </div>
                <div className="guna-kv-item">
                  <span className="guna-kv-label">Overall GUNA Score</span>
                  <span className="guna-kv-val tabular">
                    {contractorScore && contractorScore.GUNA_Score !== 'NEW'
                      ? `${contractorScore.Normalized_GUNA_Score} / 100`
                      : 'NEW (Insufficient project history)'}
                  </span>
                </div>
              </div>

              {contractorScore && contractorScore.GUNA_Score !== 'NEW' && (() => {
                const dm = contractorScore.display_metrics ?? fallbackDisplayMetrics(contractorScore)
                return (
                  <div>
                    <h3 className="guna-card-title" style={{ marginBottom: '0.75rem' }}>
                      Accreditation Parameter Breakdown
                    </h3>
                    <div className="guna-score-grid">
                      {(['FIN', 'OTP', 'DLY', 'COV', 'GRV'] as const).map((code) => (
                        <ScoreBar
                          key={code}
                          code={code}
                          label={dm[code].label}
                          score={dm[code].rating}
                          description={dm[code].desc}
                        />
                      ))}
                      <ScoreBar
                        code="CONF"
                        label={dm.Confidence.label}
                        score={dm.Confidence.rating}
                        description={dm.Confidence.desc}
                      />
                    </div>
                  </div>
                )
              })()}

              <div>
                <h3 className="guna-card-title" style={{ marginBottom: '0.5rem' }}>
                  Public Compliance &amp; Complaint Disclosures ({contractor.complaints.length})
                </h3>
                {contractor.complaints.length === 0 ? (
                  <AlertBanner tone="success">
                    No adverse complaint narratives are recorded against this contractor profile.
                  </AlertBanner>
                ) : (
                  <div className="data-table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th style={{ width: '70px' }}>#</th>
                          <th>Recorded Complaint Summary</th>
                        </tr>
                      </thead>
                      <tbody>
                        {contractor.complaints.map((c, idx) => (
                          <tr key={idx}>
                            <td className="mono">{idx + 1}</td>
                            <td>{c}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {/* ── TAB 3: FINAL SCORE TABLE ── */}
      {tab === 'results' && (
        <section className="guna-card" role="tabpanel" aria-label="Published Tender Evaluation Results">
          <div className="guna-card-head">
            <div>
              <h2 className="guna-card-title">Published Tender Evaluation Results</h2>
              <p className="guna-card-subtitle">
                Explore contractor rankings and published GUNA evaluation outcomes.
              </p>
            </div>
            {finalRes && !finalRes.error && finalRes.Results && finalRes.Results.length > 0 && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={exportEvaluationCsv}>
                Download Evaluation CSV
              </button>
            )}
          </div>

          <form onSubmit={handleEvaluationSubmit} className="guna-toolbar" style={{ marginBottom: '1.25rem' }}>
            <div className="guna-search-box" style={{ maxWidth: '420px' }}>
              <span className="guna-search-icon" aria-hidden="true">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="11" cy="11" r="8" />
                  <path d="m21 21-4.3-4.3" />
                </svg>
              </span>
              <input
                type="text"
                className="guna-search-input mono"
                placeholder="Enter Tender ID (e.g. 1920260001)"
                value={resultTid}
                onChange={(e) => setResultTid(e.target.value)}
                aria-label="Tender ID"
              />
              {resultTid && (
                <button
                  type="button"
                  className="guna-clear-btn"
                  onClick={() => {
                    setResultTid('')
                    setFinalRes(null)
                    setResultsValidationErr(null)
                    setResultsApiErr(null)
                  }}
                  aria-label="Clear Tender ID"
                >
                  ×
                </button>
              )}
            </div>
            <button type="submit" className="btn" disabled={resultsLoading}>
              <ButtonLoader loading={resultsLoading} loadingText="Loading…">
                Lookup Evaluation
              </ButtonLoader>
            </button>
          </form>

          {resultsValidationErr && (
            <AlertBanner tone="warning" title="Invalid Tender ID">
              {resultsValidationErr}
            </AlertBanner>
          )}

          {resultsApiErr && (
            <AlertBanner tone="error" title="Evaluation lookup failed">
              {resultsApiErr}
            </AlertBanner>
          )}

          {resultsLoading && (
            <TableSkeleton
              headers={[
                'Rank',
                'Company ID',
                'GSTIN',
                'GUNA Score',
                'Bid Value',
                'Quality (%)',
                'Value (%)',
                'Confidence',
                'Composite Score',
                'Parameters',
              ]}
              rows={4}
            />
          )}

          {finalRes?.error && (
            <EmptyState
              title={
                finalRes.error.toLowerCase().includes('not found')
                  ? 'Tender record not found'
                  : 'Evaluation outcome not yet available'
              }
              description={
                finalRes.error.toLowerCase().includes('no bidders')
                  ? 'No evaluated contractor bids have been published for this tender yet.'
                  : finalRes.error
              }
            />
          )}

          {finalRes && !finalRes.error && finalRes.Results && (
            <div style={{ display: 'grid', gap: '1.15rem' }}>
              <div className="guna-kv-grid">
                <div className="guna-kv-item">
                  <span className="guna-kv-label">Tender ID</span>
                  <CopyableTenderId tenderId={finalRes.TenderID ?? ''} variant="plain" />
                </div>
                <div className="guna-kv-item">
                  <span className="guna-kv-label">Jurisdiction</span>
                  <span className="guna-kv-val">
                    {formatTenderJurisdiction(finalRes.TenderID, matchedEvalTender?.state_code, true)}
                  </span>
                </div>
                {matchedEvalTender && (
                  <div className="guna-kv-item">
                    <span className="guna-kv-label">Tender Scope</span>
                    <span className="guna-kv-val">{matchedEvalTender.description}</span>
                  </div>
                )}
                <div className="guna-kv-item">
                  <span className="guna-kv-label">Evaluated Contractors</span>
                  <span className="guna-kv-val tabular">{finalRes.Total_Bidders ?? finalRes.Results.length}</span>
                </div>
                <div className="guna-kv-item">
                  <span className="guna-kv-label">Outcome Status</span>
                  <span>
                    <StatusBadge tone="success">Published Evaluation</StatusBadge>
                  </span>
                </div>
              </div>

              <div className="data-table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Rank</th>
                      <th>Company ID</th>
                      <th>GSTIN</th>
                      <th>GUNA Score</th>
                      <th>Bid Value</th>
                      <th>Quality (%)</th>
                      <th>Value (%)</th>
                      <th>Confidence</th>
                      <th>Composite Score</th>
                      <th>Parameters</th>
                    </tr>
                  </thead>
                  <tbody>
                    {finalRes.Results.map((r) => (
                      <tr
                        key={r.companyid}
                        className={r.rank === 1 ? 'row-highlight' : undefined}
                        style={r.filtered ? { opacity: 0.7 } : undefined}
                      >
                        <td style={{ maxWidth: '140px' }}>
                          {r.filtered ? (
                            <StatusBadge tone="error">
                              <span style={{ whiteSpace: 'normal', textAlign: 'center', lineHeight: 1.25 }}>
                                {r.filter_reason ?? 'Filtered'}
                              </span>
                            </StatusBadge>
                          ) : r.rank === 1 ? (
                            <StatusBadge tone="success">#1 Highest Ranked</StatusBadge>
                          ) : (
                            <span className="mono">#{r.rank}</span>
                          )}
                        </td>
                        <td className="mono">{r.companyid}</td>
                        <td>
                          <CopyableId value={r.gstin} label="GSTIN" variant="plain" />
                        </td>
                        <td className="tabular">{r.norm_guna_score}</td>
                        <td className="tabular">{formatCrore(r.bid)}</td>
                        <td className="tabular">{r.quality_pct}%</td>
                        <td className="tabular">{r.value_pct}%</td>
                        <td className="tabular">{Math.round(r.confidence * 100)}%</td>
                        <td className="tabular">
                          <strong>{r.risk_adj_score}</strong>
                        </td>
                        <td>
                          {r.display_metrics ? (
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => setInspectRow(r)}
                            >
                              Breakdown
                            </button>
                          ) : (
                            <span style={{ color: 'var(--muted)', fontSize: '0.78rem' }}>—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Parameter Breakdown Modal for Final Score Row */}
      <ModalDialog
        open={Boolean(inspectRow)}
        title={inspectRow ? `Parameter Scores — ${inspectRow.companyid}` : 'Parameter Breakdown'}
        subtitle={inspectRow ? `Rank #${inspectRow.rank} · GSTIN ${inspectRow.gstin}` : undefined}
        onClose={() => setInspectRow(null)}
        footer={
          <button type="button" className="btn btn-secondary" onClick={() => setInspectRow(null)}>
            Close
          </button>
        }
      >
        {inspectRow?.display_metrics && (
          <div className="guna-score-grid">
            {(['FIN', 'OTP', 'DLY', 'COV', 'GRV'] as const).map((code) => (
              <ScoreBar
                key={code}
                code={code}
                label={inspectRow.display_metrics![code].label}
                score={inspectRow.display_metrics![code].rating}
                description={inspectRow.display_metrics![code].desc}
              />
            ))}
            <ScoreBar
              code="CONF"
              label={inspectRow.display_metrics.Confidence.label}
              score={inspectRow.display_metrics.Confidence.rating}
              description={inspectRow.display_metrics.Confidence.desc}
            />
          </div>
        )}
      </ModalDialog>
    </div>
  )
}
