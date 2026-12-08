import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  api,
  type ContractorMasterRow,
  type FinalRow,
  type FinalTableResult,
  type GrievanceRow,
  type GunaScore,
  type OfficialRow,
  type StatsSummary,
  type TenderRow,
} from '../api/client'
import {
  AlertBanner,
  EmptyState,
  LoadingSkeleton,
  ModalDialog,
  PageHeader,
  ScoreBar,
  SegmentedTabs,
  StatusBadge,
} from '../components/ui/Primitives'
import { ButtonLoader, CardSkeleton, TableSkeleton } from '../components/ui/Loading'
import { CopyableId, CopyableTenderId } from '../components/ui/CopyableTenderId'
import { usePortalSession } from '../context/portalSessionStore'
import { downloadCsv } from '../utils/exportCsv'
import {
  formatCrore,
  formatDateTime,
  formatStateWithCode,
  formatTenderJurisdiction,
} from '../utils/format'
import './pages.css'

type Tab = 'dashboard' | 'official' | 'tender' | 'bids' | 'rank' | 'grievance'

type BidderRow = {
  companyid: string
  bid_value: number
}

type ComputationAudit = {
  tenderId: string
  computedAt: string
  evaluatedCount: number
  algorithmVersion: string
}

export function OfficialPortal() {
  const {
    official,
    officialExpired,
    auditTrail,
    signInOfficial,
    signOutOfficial,
    clearOfficialExpiredFlag,
    pushNotification,
    recordAudit,
  } = usePortalSession()

  // Login state
  const [pwd, setPwd] = useState('')
  const [showPwd, setShowPwd] = useState(false)
  const [loginLoading, setLoginLoading] = useState(false)
  const [loginErr, setLoginErr] = useState<string | null>(null)

  // Control centre tab & core datasets
  const [tab, setTab] = useState<Tab>('dashboard')
  const [dataLoading, setDataLoading] = useState(false)
  const [dataErr, setDataErr] = useState<string | null>(null)
  const [stats, setStats] = useState<StatsSummary | null>(null)
  const [officials, setOfficials] = useState<OfficialRow[]>([])
  const [tenders, setTenders] = useState<TenderRow[]>([])
  const [grievances, setGrievances] = useState<GrievanceRow[]>([])

  // Create Official state
  const [offName, setOffName] = useState('')
  const [offDept, setOffDept] = useState('')
  const [offState, setOffState] = useState('')
  const [offSubmitting, setOffSubmitting] = useState(false)
  const [offErr, setOffErr] = useState<string | null>(null)
  const [createdOfficial, setCreatedOfficial] = useState<OfficialRow | null>(null)

  // Create Tender state
  const [tenderOffId, setTenderOffId] = useState('')
  const [tenderDesc, setTenderDesc] = useState('')
  const [tenderSubmitting, setTenderSubmitting] = useState(false)
  const [tenderErr, setTenderErr] = useState<string | null>(null)
  const [createdTender, setCreatedTender] = useState<TenderRow | null>(null)

  // View Bids state
  const [bidsTid, setBidsTid] = useState('')
  const [bidders, setBidders] = useState<BidderRow[]>([])
  const [bidsLoading, setBidsLoading] = useState(false)
  const [bidsErr, setBidsErr] = useState<string | null>(null)
  const [bidsLoadedTid, setBidsLoadedTid] = useState<string | null>(null)
  const [bidsQuery, setBidsQuery] = useState('')
  const [bidsSort, setBidsSort] = useState<'bid_asc' | 'bid_desc' | 'cid_asc'>('bid_asc')
  const [inspectBidderId, setInspectBidderId] = useState<string | null>(null)
  const [inspectBidderMaster, setInspectBidderMaster] = useState<ContractorMasterRow | null>(null)
  const [inspectBidderScore, setInspectBidderScore] = useState<GunaScore | null>(null)
  const [inspectBidderLoading, setInspectBidderLoading] = useState(false)

  // Compute Rankings state
  const [rankTid, setRankTid] = useState('')
  const [rankPrecheckCount, setRankPrecheckCount] = useState<number | null>(null)
  const [rankPrecheckLoading, setRankPrecheckLoading] = useState(false)
  const [confirmRankModal, setConfirmRankModal] = useState(false)
  const [rankComputing, setRankComputing] = useState(false)
  const [rankErr, setRankErr] = useState<string | null>(null)
  const [rankRes, setRankRes] = useState<FinalTableResult | null>(null)
  const [rankAudit, setRankAudit] = useState<ComputationAudit | null>(null)
  const [inspectRankRow, setInspectRankRow] = useState<FinalRow | null>(null)

  // Grievance management state
  const [grvFilter, setGrvFilter] = useState<'ALL' | 'OPEN' | 'RESOLVED'>('ALL')
  const [grvSearch, setGrvSearch] = useState('')
  const [selectedGrievance, setSelectedGrievance] = useState<GrievanceRow | null>(null)
  const [resolvingId, setResolvingId] = useState<number | null>(null)

  const refreshAdminData = useCallback(async () => {
    setDataLoading(true)
    setDataErr(null)
    try {
      const [st, offs, tends, grvs] = await Promise.all([
        api.stats(),
        api.officials(),
        api.tenders(),
        api.grievances(),
      ])
      setStats(st)
      setOfficials(offs)
      setTenders(tends)
      setGrievances(grvs)
      setTenderOffId((prev) => (prev || (offs[0] ? String(offs[0].official_id) : '')))
    } catch (err) {
      setDataErr(err instanceof Error ? err.message : 'Unable to synchronize administrative records.')
    } finally {
      setDataLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!official) return
    void refreshAdminData()
  }, [official, refreshAdminData])

  // Auto-sign-out Official session immediately when switching away from Official Portal
  useEffect(() => {
    return () => {
      signOutOfficial(false)
    }
  }, [signOutOfficial])

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setLoginErr(null)
    clearOfficialExpiredFlag()

    if (!pwd.trim()) {
      setLoginErr('Please enter your administrative access password.')
      return
    }

    setLoginLoading(true)
    try {
      await api.officialLogin(pwd)
      signInOfficial()
      setPwd('')
      recordAudit({
        actor: 'MoHUA Official',
        action: 'Authenticated into Official Control Centre',
        target: 'Official Session',
      })
    } catch {
      setLoginErr('Authentication failed. Incorrect administrative password.')
    } finally {
      setLoginLoading(false)
    }
  }

  async function handleCreateOfficial(e: React.FormEvent) {
    e.preventDefault()
    setOffErr(null)
    setCreatedOfficial(null)

    const cleanName = offName.trim()
    const cleanDept = offDept.trim()
    const cleanState = offState.trim().toUpperCase()

    if (!cleanName || !cleanDept || !cleanState) {
      setOffErr('Full Name, Department, and State Code are all required.')
      return
    }
    if (cleanState.length !== 2) {
      setOffErr('State code must be a 2-character state or GST jurisdiction code (e.g. 19 or DL).')
      return
    }

    setOffSubmitting(true)
    try {
      const created = await api.createOfficial(cleanName, cleanDept, cleanState)
      setCreatedOfficial(created)
      setOffName('')
      setOffDept('')
      setOffState('')
      recordAudit({
        actor: 'MoHUA Official',
        action: `Registered Official #${created.official_id} (${created.name})`,
        target: `${created.department} · ${created.state_code}`,
      })
      await refreshAdminData()
    } catch (err) {
      setOffErr(err instanceof Error ? err.message : 'Could not register official.')
    } finally {
      setOffSubmitting(false)
    }
  }

  async function handleCreateTender(e: React.FormEvent) {
    e.preventDefault()
    setTenderErr(null)
    setCreatedTender(null)

    const oid = Number.parseInt(tenderOffId, 10)
    if (Number.isNaN(oid) || !tenderDesc.trim()) {
      setTenderErr('Select an issuing official and enter a comprehensive tender description.')
      return
    }
    if (tenderDesc.trim().length < 10) {
      setTenderErr('Tender description should be at least 10 characters.')
      return
    }

    setTenderSubmitting(true)
    try {
      const res = await api.createTender(oid, tenderDesc.trim())
      if ('error' in res && res.error) {
        setTenderErr(res.error)
        return
      }
      if ('tender_id' in res) {
        setCreatedTender(res)
        setTenderDesc('')
        pushNotification({
          role: 'official',
          category: 'tender',
          title: `Tender ${res.tender_id} published`,
          detail: res.description,
        })
        recordAudit({
          actor: `Official #${oid}`,
          action: `Published Tender ${res.tender_id}`,
          target: formatTenderJurisdiction(res.tender_id, res.state_code),
        })
        await refreshAdminData()
      }
    } catch (err) {
      setTenderErr(err instanceof Error ? err.message : 'Tender creation failed.')
    } finally {
      setTenderSubmitting(false)
    }
  }

  async function handleLoadBids(tidOverride?: string) {
    const targetTid = (tidOverride ?? bidsTid).trim()
    setBidsErr(null)
    setBidders([])
    setBidsLoadedTid(null)

    if (!targetTid) {
      setBidsErr('Select or enter a Tender ID to inspect submitted bids.')
      return
    }

    setBidsLoading(true)
    try {
      const rows = await api.bidders(targetTid)
      setBidders(rows)
      setBidsLoadedTid(targetTid)
    } catch (err) {
      setBidsErr(err instanceof Error ? err.message : 'Failed to load tender bids.')
    } finally {
      setBidsLoading(false)
    }
  }

  async function openBidderInspection(companyId: string) {
    setInspectBidderId(companyId)
    setInspectBidderMaster(null)
    setInspectBidderScore(null)
    setInspectBidderLoading(true)
    try {
      const [m, s] = await Promise.all([
        api.contractorMaster(companyId),
        api.gunaScore(companyId).catch(() => null),
      ])
      setInspectBidderMaster(m)
      setInspectBidderScore(s)
    } finally {
      setInspectBidderLoading(false)
    }
  }

  // Precheck bid count when rankTid changes via button or selection
  async function precheckTenderReadiness(tid: string) {
    setRankTid(tid)
    setRankErr(null)
    setRankRes(null)
    setRankPrecheckCount(null)
    if (!tid.trim()) return

    setRankPrecheckLoading(true)
    try {
      const rows = await api.bidders(tid.trim())
      setRankPrecheckCount(rows.length)
    } catch {
      setRankPrecheckCount(null)
    } finally {
      setRankPrecheckLoading(false)
    }
  }

  function requestRankingConfirmation() {
    setRankErr(null)
    if (!rankTid.trim()) {
      setRankErr('Select or enter a Tender ID before computing rankings.')
      return
    }
    setConfirmRankModal(true)
  }

  async function executeComputeRankings() {
    setConfirmRankModal(false)
    setRankComputing(true)
    setRankErr(null)
    setRankRes(null)

    const cleanTid = rankTid.trim()
    try {
      const res = await api.finalTable(cleanTid)
      setRankRes(res)
      if (!res.error && res.Results) {
        const auditRecord: ComputationAudit = {
          tenderId: cleanTid,
          computedAt: new Date().toISOString(),
          evaluatedCount: res.Total_Bidders ?? res.Results.length,
          algorithmVersion: 'GUNA Geometric-Mean v1.0 (50% Quality / 50% Value)',
        }
        setRankAudit(auditRecord)
        pushNotification({
          role: 'official',
          category: 'evaluation',
          title: `Rankings computed for ${cleanTid}`,
          detail: `${auditRecord.evaluatedCount} eligible contractors ranked`,
        })
        recordAudit({
          actor: 'MoHUA Official',
          action: `Computed GUNA rankings (${auditRecord.evaluatedCount} bidders)`,
          target: `Tender ${cleanTid}`,
        })
      }
    } catch (err) {
      setRankErr(err instanceof Error ? err.message : 'Ranking computation failed.')
    } finally {
      setRankComputing(false)
    }
  }

  async function handleResolveGrievance(id: number) {
    setResolvingId(id)
    try {
      await api.resolveGrievance(id)
      const updated = await api.grievances()
      setGrievances(updated)
      const found = updated.find((g) => g.id === id) ?? null
      setSelectedGrievance(found)
      pushNotification({
        role: 'official',
        category: 'grievance',
        title: `Grievance #${id} marked Resolved`,
        detail: found ? `Company ${found.company_id} · Tender ${found.tender_id}` : '',
      })
      recordAudit({
        actor: 'MoHUA Official',
        action: `Resolved Grievance #${id}`,
        target: found ? `Tender ${found.tender_id}` : `GRV-#${id}`,
      })
    } catch (err) {
      setDataErr(err instanceof Error ? err.message : 'Unable to resolve grievance.')
    } finally {
      setResolvingId(null)
    }
  }

  function exportOfficialRankingsCsv() {
    if (!rankRes?.Results || !rankRes.TenderID) return
    downloadCsv(
      `Official_GUNA_Evaluation_${rankRes.TenderID}.csv`,
      [
        'Rank',
        'Company ID',
        'GSTIN',
        'GUNA Score',
        'Bid Value (INR Cr)',
        'Quality (%)',
        'Value (%)',
        'Confidence (%)',
        'Composite Score',
      ],
      rankRes.Results.map((r) => [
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

  function exportGrievancesCsv() {
    if (grievances.length === 0) return
    downloadCsv(
      'Official_Grievances_Register.csv',
      ['Grievance ID', 'Company ID', 'Tender ID', 'Status', 'Filed Timestamp', 'Description'],
      grievances.map((g) => [
        `GRV-${g.id}`,
        g.company_id,
        g.tender_id,
        g.status,
        g.created_at ?? '',
        g.issue_text,
      ])
    )
  }

  const tenderMap = useMemo(() => {
    const m = new Map<string, TenderRow>()
    tenders.forEach((t) => m.set(t.tender_id, t))
    return m
  }, [tenders])

  const filteredBidders = useMemo(() => {
    const q = bidsQuery.trim().toLowerCase()
    const list = bidders.filter((b) => !q || b.companyid.toLowerCase().includes(q))
    return [...list].sort((a, b) => {
      if (bidsSort === 'bid_desc') return b.bid_value - a.bid_value
      if (bidsSort === 'cid_asc') return a.companyid.localeCompare(b.companyid)
      return a.bid_value - b.bid_value
    })
  }, [bidders, bidsQuery, bidsSort])

  const filteredGrievances = useMemo(() => {
    const q = grvSearch.trim().toLowerCase()
    return grievances.filter((g) => {
      if (grvFilter === 'OPEN' && g.status === 'Resolved') return false
      if (grvFilter === 'RESOLVED' && g.status !== 'Resolved') return false
      if (!q) return true
      return (
        String(g.id).includes(q) ||
        g.company_id.toLowerCase().includes(q) ||
        g.tender_id.toLowerCase().includes(q) ||
        g.issue_text.toLowerCase().includes(q)
      )
    })
  }, [grievances, grvFilter, grvSearch])

  /* ── A. OFFICIAL LOGIN (UNAUTHENTICATED) ── */
  if (!official) {
    return (
      <div className="guna-workspace">
        <PageHeader
          eyebrow="Authorized Procurement Administration"
          title="Official Portal"
          description="Restricted administrative gateway for MoHUA and state procurement officials."
        />

        <section className="guna-card guna-card--narrow">
          <div className="guna-card-head">
            <div>
              <h2 className="guna-card-title">Administrative Sign-In</h2>
              <p className="guna-card-subtitle">
                Access is restricted to authorized government personnel. Unauthorised access attempts are prohibited.
              </p>
            </div>
            <StatusBadge tone="warning">Restricted</StatusBadge>
          </div>

          {officialExpired && (
            <AlertBanner
              tone="warning"
              title="Session Expired"
              onDismiss={clearOfficialExpiredFlag}
            >
              Your administrative session timed out for security. Please authenticate again to continue.
            </AlertBanner>
          )}

          <form className="form-grid" onSubmit={handleLogin}>
            <label>
              Administrative Password
              <div className="input-with-action">
                <input
                  type={showPwd ? 'text' : 'password'}
                  value={pwd}
                  onChange={(e) => setPwd(e.target.value)}
                  autoComplete="current-password"
                  placeholder="Enter issued administrator password"
                />
                <button
                  type="button"
                  className="input-inline-btn"
                  onClick={() => setShowPwd((s) => !s)}
                  aria-label={showPwd ? 'Hide password' : 'Show password'}
                >
                  {showPwd ? 'Hide' : 'Show'}
                </button>
              </div>
            </label>

            {loginErr && (
              <AlertBanner tone="error" title="Sign-in failed">
                {loginErr}
              </AlertBanner>
            )}

            <button type="submit" className="btn" disabled={loginLoading}>
              <ButtonLoader loading={loginLoading} loadingText="Signing in…">
                Sign In to Official Control Centre
              </ButtonLoader>
            </button>
          </form>
        </section>
      </div>
    )
  }

  /* ── AUTHENTICATED OFFICIAL CONTROL CENTRE ── */
  const openGrievancesCount = grievances.filter((g) => g.status !== 'Resolved').length
  const selectedBidsTender = bidsLoadedTid ? tenderMap.get(bidsLoadedTid) ?? null : null
  const selectedRankTender = rankTid.trim() ? tenderMap.get(rankTid.trim()) ?? null : null
  const lowestBid =
    bidders.length > 0 ? Math.min(...bidders.map((b) => b.bid_value)) : null

  const topWinner = rankRes?.Results?.[0]
  const runnerUp = rankRes?.Results?.[1]

  return (
    <div className="guna-workspace">
      <PageHeader
        eyebrow="MoHUA Procurement Administration"
        title="Official Control Centre"
        description="Administer procurement officials, publish tenders, inspect received bids, compute GUNA rankings, and resolve contractor grievances."
        actions={
          <>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => void refreshAdminData()}
              disabled={dataLoading}
            >
              <ButtonLoader loading={dataLoading} loadingText="Syncing…">
                Refresh Registry
              </ButtonLoader>
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => signOutOfficial(false)}
            >
              Sign Out
            </button>
          </>
        }
      />

      {dataErr && (
        <AlertBanner tone="error" title="Administrative sync issue" onDismiss={() => setDataErr(null)}>
          {dataErr}
        </AlertBanner>
      )}

      <SegmentedTabs<Tab>
        ariaLabel="Official control centre sections"
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'dashboard', label: 'Dashboard' },
          { id: 'official', label: 'Create Official', badge: officials.length || undefined },
          { id: 'tender', label: 'Create Tender', badge: tenders.length || undefined },
          { id: 'bids', label: 'View Bids' },
          { id: 'rank', label: 'Compute Rankings' },
          { id: 'grievance', label: 'Grievances', badge: openGrievancesCount || undefined },
        ]}
      />

      {/* ── B. OFFICIAL DASHBOARD ── */}
      {tab === 'dashboard' && (
        <div className="guna-workspace" role="tabpanel" aria-label="Official Dashboard">
          {dataLoading && !stats ? (
            <CardSkeleton items={4} />
          ) : (
            <>
              <div className="guna-kpi-grid">
                <div className="guna-kpi-card">
                  <div className="guna-kpi-label">Total Published Tenders</div>
                  <div className="guna-kpi-value">{tenders.length}</div>
                  <div className="guna-kpi-meta">Active notices in procurement registry</div>
                </div>

                <div className="guna-kpi-card">
                  <div className="guna-kpi-label">Total Recorded Bids</div>
                  <div className="guna-kpi-value">{stats?.bids ?? '—'}</div>
                  <div className="guna-kpi-meta">
                    Across {stats?.contractors ?? '—'} accredited contractors
                  </div>
                </div>

                <div className="guna-kpi-card">
                  <div className="guna-kpi-label">Registered Officials</div>
                  <div className="guna-kpi-value">{officials.length}</div>
                  <div className="guna-kpi-meta">Authorized tender-issuing officers</div>
                </div>

                <div className="guna-kpi-card">
                  <div className="guna-kpi-label">Open Grievances</div>
                  <div className="guna-kpi-value">{openGrievancesCount}</div>
                  <div className="guna-kpi-meta">{grievances.length} total grievances logged</div>
                </div>
              </div>

              <div className="guna-split-grid">
                <section className="guna-card">
                  <div className="guna-card-head">
                    <div>
                      <h2 className="guna-card-title">Administrative Activity &amp; Audit Log</h2>
                      <p className="guna-card-subtitle">
                        Traceable record of recent tenders, grievances, and session actions.
                      </p>
                    </div>
                  </div>

                  {auditTrail.length === 0 && tenders.length === 0 && grievances.length === 0 ? (
                    <EmptyState
                      title="No administrative events yet"
                      description="Actions performed in this control centre and newly issued tenders will appear here."
                    />
                  ) : (
                    <div className="guna-timeline">
                      {auditTrail.slice(0, 4).map((a) => (
                        <div key={a.id} className="guna-timeline-item is-complete">
                          <div className="guna-timeline-title">
                            {a.action} — <span className="mono">{a.target}</span>
                          </div>
                          <div className="guna-timeline-meta">
                            {a.actor} · {formatDateTime(a.timestamp)}
                          </div>
                        </div>
                      ))}

                      {grievances.slice(0, 3).map((g) => (
                        <div
                          key={`grv-${g.id}`}
                          className={`guna-timeline-item ${g.status === 'Resolved' ? 'is-complete' : ''}`}
                        >
                          <div className="guna-timeline-title">
                            Grievance <span className="mono">GRV-#{g.id}</span> ({g.company_id}) —{' '}
                            <StatusBadge tone={g.status === 'Resolved' ? 'success' : 'warning'}>
                              {g.status}
                            </StatusBadge>
                          </div>
                          <div className="guna-timeline-meta">
                            Tender {g.tender_id} · {formatDateTime(g.created_at)}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                <section className="guna-card">
                  <div className="guna-card-head">
                    <div>
                      <h2 className="guna-card-title">Quick Administrative Actions</h2>
                      <p className="guna-card-subtitle">Direct shortcuts to core procurement workflows.</p>
                    </div>
                  </div>

                  <div className="guna-action-list">
                    <button type="button" className="guna-action-btn" onClick={() => setTab('tender')}>
                      <span>Publish New Tender Notice</span>
                      <span aria-hidden="true">→</span>
                    </button>
                    <button type="button" className="guna-action-btn" onClick={() => setTab('bids')}>
                      <span>Inspect Tender Bids</span>
                      <span aria-hidden="true">→</span>
                    </button>
                    <button type="button" className="guna-action-btn" onClick={() => setTab('rank')}>
                      <span>Compute GUNA Evaluation Rankings</span>
                      <span aria-hidden="true">→</span>
                    </button>
                    <button type="button" className="guna-action-btn" onClick={() => setTab('grievance')}>
                      <span>Review Open Grievances ({openGrievancesCount})</span>
                      <span aria-hidden="true">→</span>
                    </button>
                  </div>
                </section>
              </div>
            </>
          )}
        </div>
      )}

      {/* ── C. CREATE OFFICIAL ── */}
      {tab === 'official' && (
        <div className="guna-split-grid" role="tabpanel" aria-label="Create Official">
          <section className="guna-card">
            <div className="guna-card-head">
              <div>
                <h2 className="guna-card-title">Register Procurement Official</h2>
                <p className="guna-card-subtitle">
                  Enroll an authorized government officer permitted to issue tenders under their state jurisdiction.
                </p>
              </div>
            </div>

            {createdOfficial && (
              <AlertBanner
                tone="success"
                title={`Official Registered — ID #${createdOfficial.official_id}`}
                onDismiss={() => setCreatedOfficial(null)}
              >
                <strong>{createdOfficial.name}</strong> ({createdOfficial.department}) is now active for{' '}
                {formatStateWithCode(createdOfficial.state_code)}.
              </AlertBanner>
            )}

            {offErr && (
              <AlertBanner tone="error" title="Validation error">
                {offErr}
              </AlertBanner>
            )}

            <form className="form-grid" onSubmit={handleCreateOfficial}>
              <label>
                Full Name
                <input
                  type="text"
                  placeholder="e.g. Rajesh Sharma"
                  value={offName}
                  onChange={(e) => setOffName(e.target.value)}
                />
              </label>

              <label>
                Department / Nodal Agency
                <input
                  type="text"
                  placeholder="e.g. CPWD Urban Infrastructure Division"
                  value={offDept}
                  onChange={(e) => setOffDept(e.target.value)}
                />
              </label>

              <label>
                State / Jurisdiction Code (2 characters)
                <input
                  type="text"
                  className="mono"
                  maxLength={2}
                  placeholder="e.g. 19 or DL"
                  value={offState}
                  onChange={(e) => setOffState(e.target.value.toUpperCase())}
                />
                <span className="field-hint">
                  Enter the 2-digit database state code (e.g. 19 for Maharashtra, 20 for Karnataka, 21 for Gujarat, 22 for Goa).
                </span>
              </label>

              <button type="submit" className="btn" disabled={offSubmitting}>
                <ButtonLoader loading={offSubmitting} loadingText="Saving…">
                  Create Official
                </ButtonLoader>
              </button>
            </form>
          </section>

          <section className="guna-card">
            <div className="guna-card-head">
              <div>
                <h2 className="guna-card-title">Registered Officials ({officials.length})</h2>
                <p className="guna-card-subtitle">Active officers authorized to publish tenders.</p>
              </div>
            </div>

            {officials.length === 0 ? (
              <EmptyState
                title="No officials registered"
                description="Register an official using the form to begin issuing tenders."
              />
            ) : (
              <div className="data-table-wrap" style={{ maxHeight: '340px', overflowY: 'auto' }}>
                <table className="data-table">
                  <thead style={{ position: 'sticky', top: 0, zIndex: 1 }}>
                    <tr>
                      <th>ID</th>
                      <th>Name</th>
                      <th>Department</th>
                      <th>Jurisdiction</th>
                    </tr>
                  </thead>
                  <tbody>
                    {officials.map((o) => (
                      <tr key={o.official_id}>
                        <td className="mono">#{o.official_id}</td>
                        <td>{o.name}</td>
                        <td>{o.department}</td>
                        <td>{formatStateWithCode(o.state_code)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* ── D. CREATE TENDER ── */}
      {tab === 'tender' && (
        <section className="guna-card" role="tabpanel" aria-label="Create Tender">
          <div className="guna-card-head">
            <div>
              <h2 className="guna-card-title">Publish New Tender</h2>
              <p className="guna-card-subtitle">
                Generate a uniquely numbered procurement notice linked to an issuing official and state jurisdiction.
              </p>
            </div>
          </div>

          {createdTender && (
            <AlertBanner
              tone="success"
              title="Tender Published Successfully"
              onDismiss={() => setCreatedTender(null)}
            >
              <div style={{ display: 'grid', gap: '0.25rem', marginTop: '0.25rem' }}>
                <div>
                  <strong>Generated Tender ID:</strong>{' '}
                  <CopyableTenderId tenderId={createdTender.tender_id} />
                </div>
                <div>
                  <strong>Jurisdiction:</strong>{' '}
                  {formatTenderJurisdiction(createdTender.tender_id, createdTender.state_code, true)} ·{' '}
                  <strong>Issued:</strong> {formatDateTime(createdTender.created_at)}
                </div>
                <div>
                  <strong>Scope:</strong> {createdTender.description}
                </div>
              </div>
            </AlertBanner>
          )}

          {tenderErr && (
            <AlertBanner tone="error" title="Cannot publish tender">
              {tenderErr}
            </AlertBanner>
          )}

          {officials.length === 0 ? (
            <EmptyState
              title="Issuing official required"
              description="At least one official must be registered before a tender can be created."
              action={
                <button type="button" className="btn btn-sm" onClick={() => setTab('official')}>
                  Register Official First
                </button>
              }
            />
          ) : (
            <form className="form-grid" onSubmit={handleCreateTender}>
              <label>
                Issuing Official
                <select
                  value={tenderOffId}
                  onChange={(e) => setTenderOffId(e.target.value)}
                >
                  {officials.map((o) => (
                    <option key={o.official_id} value={o.official_id}>
                      #{o.official_id} — {o.name} · {o.department} ({formatStateWithCode(o.state_code)})
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Tender Scope &amp; Project Description
                <textarea
                  rows={4}
                  placeholder="Describe the civil works, urban infrastructure scope, and key deliverables…"
                  value={tenderDesc}
                  onChange={(e) => setTenderDesc(e.target.value)}
                />
              </label>

              <div>
                <button type="submit" className="btn" disabled={tenderSubmitting}>
                  <ButtonLoader loading={tenderSubmitting} loadingText="Publishing…">
                    Publish Tender Notice
                  </ButtonLoader>
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      {/* ── E. VIEW BIDS ── */}
      {tab === 'bids' && (
        <section className="guna-card" role="tabpanel" aria-label="View Bids">
          <div className="guna-card-head">
            <div>
              <h2 className="guna-card-title">Tender Bid Management</h2>
              <p className="guna-card-subtitle">
                Inspect submitted financial quotes by tender. Note: Lowest financial quote (L1) does not automatically
                receive Rank #1 — final standing is determined via GUNA quality-adjusted computation.
              </p>
            </div>
          </div>

          <div className="guna-toolbar">
            <div className="guna-toolbar-group">
              <select
                className="guna-select"
                value={bidsTid}
                onChange={(e) => {
                  setBidsTid(e.target.value)
                  if (e.target.value) void handleLoadBids(e.target.value)
                }}
                aria-label="Select tender"
              >
                <option value="">— Select published tender —</option>
                {tenders.map((t) => (
                  <option key={t.tender_id} value={t.tender_id}>
                    {t.tender_id} — {t.description.slice(0, 48)} (
                    {formatTenderJurisdiction(t.tender_id, t.state_code)})
                  </option>
                ))}
              </select>

              <input
                type="text"
                className="guna-input mono"
                style={{ maxWidth: '200px' }}
                placeholder="Or enter Tender ID"
                value={bidsTid}
                onChange={(e) => setBidsTid(e.target.value)}
              />

              <button
                type="button"
                className="btn"
                onClick={() => void handleLoadBids()}
                disabled={bidsLoading}
              >
                <ButtonLoader loading={bidsLoading} loadingText="Loading…">
                  Load Bids
                </ButtonLoader>
              </button>
            </div>
          </div>

          {bidsErr && (
            <AlertBanner tone="error" title="Bid lookup error">
              {bidsErr}
            </AlertBanner>
          )}

          {bidsLoading && (
            <TableSkeleton
              headers={['Company ID', 'Financial Bid Value', 'Relative to Lowest Quote', 'Contractor Details']}
              rows={4}
            />
          )}

          {!bidsLoading && bidsLoadedTid && (
            <div style={{ display: 'grid', gap: '1rem', marginTop: '0.5rem' }}>
              <div className="guna-kv-grid">
                <div className="guna-kv-item">
                  <span className="guna-kv-label">Tender ID</span>
                  <CopyableTenderId tenderId={bidsLoadedTid} variant="plain" />
                </div>
                <div className="guna-kv-item">
                  <span className="guna-kv-label">Jurisdiction</span>
                  <span className="guna-kv-val">
                    {formatTenderJurisdiction(bidsLoadedTid, selectedBidsTender?.state_code, true)}
                  </span>
                </div>
                <div className="guna-kv-item">
                  <span className="guna-kv-label">Submitted Bids</span>
                  <span className="guna-kv-val tabular">{bidders.length}</span>
                </div>
                <div className="guna-kv-item">
                  <span className="guna-kv-label">Lowest Quote (Reference)</span>
                  <span className="guna-kv-val tabular">
                    {lowestBid !== null ? formatCrore(lowestBid) : '—'}
                  </span>
                </div>
                {selectedBidsTender && (
                  <div className="guna-kv-item" style={{ gridColumn: '1 / -1' }}>
                    <span className="guna-kv-label">Scope</span>
                    <span className="guna-kv-val">{selectedBidsTender.description}</span>
                  </div>
                )}
              </div>

              {bidders.length === 0 ? (
                <EmptyState
                  title="No bids received for this tender"
                  description="Submitted contractor quotes will appear here once recorded."
                />
              ) : (
                <>
                  <div className="guna-toolbar" style={{ marginBottom: 0 }}>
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
                        placeholder="Filter by Company ID…"
                        value={bidsQuery}
                        onChange={(e) => setBidsQuery(e.target.value)}
                      />
                    </div>

                    <div style={{ display: 'flex', gap: '0.65rem', alignItems: 'center' }}>
                      <select
                        className="guna-select"
                        value={bidsSort}
                        onChange={(e) => setBidsSort(e.target.value as 'bid_asc' | 'bid_desc' | 'cid_asc')}
                      >
                        <option value="bid_asc">Quote: Low to High</option>
                        <option value="bid_desc">Quote: High to Low</option>
                        <option value="cid_asc">Company ID (A–Z)</option>
                      </select>

                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => {
                          void precheckTenderReadiness(bidsLoadedTid)
                          setTab('rank')
                        }}
                      >
                        Proceed to Ranking →
                      </button>
                    </div>
                  </div>

                  <div className="data-table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Company ID</th>
                          <th>Financial Bid Value</th>
                          <th>Relative to Lowest Quote</th>
                          <th>Contractor Details</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredBidders.map((b) => {
                          const diffPct =
                            lowestBid && lowestBid > 0
                              ? Math.round(((b.bid_value - lowestBid) / lowestBid) * 1000) / 10
                              : 0
                          return (
                            <tr key={b.companyid}>
                              <td className="mono">{b.companyid}</td>
                              <td className="tabular">
                                <strong>{formatCrore(b.bid_value)}</strong>
                              </td>
                              <td className="tabular">
                                {diffPct === 0 ? (
                                  <StatusBadge tone="neutral">Lowest Financial Quote</StatusBadge>
                                ) : (
                                  `+${diffPct}% above lowest`
                                )}
                              </td>
                              <td>
                                <button
                                  type="button"
                                  className="btn btn-secondary btn-sm"
                                  onClick={() => void openBidderInspection(b.companyid)}
                                >
                                  View Profile
                                </button>
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          )}
        </section>
      )}

      {/* Bidder Contractor Inspection Modal */}
      <ModalDialog
        open={Boolean(inspectBidderId)}
        title={inspectBidderId ? `Contractor Profile — ${inspectBidderId}` : 'Contractor Profile'}
        subtitle="Master registry & GUNA accreditation standing"
        onClose={() => setInspectBidderId(null)}
        footer={
          <button type="button" className="btn btn-secondary" onClick={() => setInspectBidderId(null)}>
            Close
          </button>
        }
      >
        {inspectBidderLoading ? (
          <LoadingSkeleton rows={3} />
        ) : (
          <div style={{ display: 'grid', gap: '1rem' }}>
            {inspectBidderMaster ? (
              <div className="guna-kv-grid">
                <div className="guna-kv-item">
                  <span className="guna-kv-label">Company ID</span>
                  <span className="guna-kv-val mono">{inspectBidderMaster.companyid}</span>
                </div>
                <div className="guna-kv-item">
                  <span className="guna-kv-label">GSTIN</span>
                  <CopyableId value={inspectBidderMaster.gstin} label="GSTIN" variant="plain" />
                </div>
                <div className="guna-kv-item">
                  <span className="guna-kv-label">Completed Projects</span>
                  <span className="guna-kv-val tabular">{inspectBidderMaster.projectscompleted ?? 0}</span>
                </div>
                <div className="guna-kv-item">
                  <span className="guna-kv-label">Base GUNA Standing</span>
                  <span className="guna-kv-val tabular">
                    {inspectBidderScore && inspectBidderScore.GUNA_Score !== 'NEW'
                      ? `${inspectBidderScore.Normalized_GUNA_Score} / 100`
                      : 'NEW'}
                  </span>
                </div>
              </div>
            ) : (
              <AlertBanner tone="warning">Master profile details unavailable.</AlertBanner>
            )}
          </div>
        )}
      </ModalDialog>

      {/* ── F. COMPUTE RANKINGS ── */}
      {tab === 'rank' && (
        <section className="guna-card" role="tabpanel" aria-label="Compute Rankings">
          <div className="guna-card-head">
            <div>
              <h2 className="guna-card-title">Compute GUNA Composite Rankings</h2>
              <p className="guna-card-subtitle">
                Evaluate all eligible bidders on a tender by balancing confidence-adjusted GUNA quality and
                financial bid competitiveness.
              </p>
            </div>
            {rankRes && !rankRes.error && rankRes.Results && rankRes.Results.length > 0 && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={exportOfficialRankingsCsv}>
                Export Evaluation Report (CSV)
              </button>
            )}
          </div>

          <div className="guna-toolbar">
            <div className="guna-toolbar-group">
              <select
                className="guna-select"
                value={rankTid}
                onChange={(e) => void precheckTenderReadiness(e.target.value)}
                aria-label="Select tender for ranking"
              >
                <option value="">— Select tender to evaluate —</option>
                {tenders.map((t) => (
                  <option key={t.tender_id} value={t.tender_id}>
                    {t.tender_id} — {t.description.slice(0, 48)} (
                    {formatTenderJurisdiction(t.tender_id, t.state_code)})
                  </option>
                ))}
              </select>

              <input
                type="text"
                className="guna-input mono"
                style={{ maxWidth: '200px' }}
                placeholder="Or enter Tender ID"
                value={rankTid}
                onChange={(e) => void precheckTenderReadiness(e.target.value)}
              />

              <button
                type="button"
                className="btn"
                onClick={requestRankingConfirmation}
                disabled={rankComputing}
              >
                <ButtonLoader loading={rankComputing} loadingText="Computing…">
                  Compute Rankings
                </ButtonLoader>
              </button>
            </div>
          </div>

          {/* Pre-computation Readiness Summary */}
          {rankTid.trim() && (
            <div className="guna-kv-grid" style={{ marginBottom: '1rem' }}>
              <div className="guna-kv-item">
                <span className="guna-kv-label">Selected Tender ID</span>
                <span className="guna-kv-val mono">{rankTid.trim()}</span>
              </div>
              <div className="guna-kv-item">
                <span className="guna-kv-label">Tender Scope</span>
                <span className="guna-kv-val">
                  {selectedRankTender ? selectedRankTender.description : 'Custom / Manual Tender ID'}
                </span>
              </div>
              <div className="guna-kv-item">
                <span className="guna-kv-label">Submitted Bids</span>
                <span className="guna-kv-val tabular">
                  {rankPrecheckLoading
                    ? 'Checking…'
                    : rankPrecheckCount !== null
                      ? rankPrecheckCount
                      : '—'}
                </span>
              </div>
              <div className="guna-kv-item">
                <span className="guna-kv-label">Evaluation Readiness</span>
                <span>
                  {rankPrecheckCount === 0 ? (
                    <StatusBadge tone="warning">Awaiting Bids</StatusBadge>
                  ) : (
                    <StatusBadge tone="success">Ready for Computation</StatusBadge>
                  )}
                </span>
              </div>
            </div>
          )}

          {rankErr && (
            <AlertBanner tone="error" title="Ranking computation error">
              {rankErr}
            </AlertBanner>
          )}

          {rankRes?.error && (
            <AlertBanner tone="warning" title="Cannot finalize ranking table">
              {rankRes.error}
            </AlertBanner>
          )}

          {rankComputing && (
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

          {rankRes && !rankRes.error && rankRes.Results && rankRes.Results.length > 0 && topWinner && (
            <div style={{ display: 'grid', gap: '1.25rem', marginTop: '0.5rem' }}>
              {rankAudit && (
                <div className="guna-kv-grid">
                  <div className="guna-kv-item">
                    <span className="guna-kv-label">Audit Tender ID</span>
                    <span className="guna-kv-val mono">{rankAudit.tenderId}</span>
                  </div>
                  <div className="guna-kv-item">
                    <span className="guna-kv-label">Computation Timestamp</span>
                    <span className="guna-kv-val tabular">{formatDateTime(rankAudit.computedAt)}</span>
                  </div>
                  <div className="guna-kv-item">
                    <span className="guna-kv-label">Evaluated Bidders</span>
                    <span className="guna-kv-val tabular">{rankAudit.evaluatedCount}</span>
                  </div>
                  <div className="guna-kv-item">
                    <span className="guna-kv-label">Scoring Engine</span>
                    <span className="guna-kv-val">{rankAudit.algorithmVersion}</span>
                  </div>
                </div>
              )}

              <AlertBanner tone="success" title={`Highest Ranked Contractor — ${topWinner.companyid} (Rank #1)`}>
                <div>
                  Composite Score: <strong>{topWinner.risk_adj_score} / 100</strong> · GUNA Quality:{' '}
                  <strong>{topWinner.norm_guna_score}</strong> ({topWinner.quality_pct}%) · Bid:{' '}
                  <strong>{formatCrore(topWinner.bid)}</strong> (Value {topWinner.value_pct}%) · Confidence:{' '}
                  <strong>{Math.round(topWinner.confidence * 100)}%</strong>.
                  {runnerUp && (
                    <div style={{ marginTop: '0.25rem' }}>
                      Runner-up (#2): <span className="mono">{runnerUp.companyid}</span> — Composite Score{' '}
                      <strong>{runnerUp.risk_adj_score}</strong> ({formatCrore(runnerUp.bid)}).
                    </div>
                  )}
                </div>
              </AlertBanner>

              <div className="data-table-wrap" style={{ maxHeight: '340px', overflowY: 'auto' }}>
                <table className="data-table">
                  <thead style={{ position: 'sticky', top: 0, zIndex: 1 }}>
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
                    {rankRes.Results.map((r) => (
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
                            <StatusBadge tone="success">#1 Recommended</StatusBadge>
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
                              onClick={() => setInspectRankRow(r)}
                            >
                              5 Parameters
                            </button>
                          ) : (
                            '—'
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

      {/* Confirm Ranking Computation Modal */}
      <ModalDialog
        open={confirmRankModal}
        title="Confirm GUNA Ranking Computation"
        subtitle={`Tender ${rankTid.trim()}`}
        onClose={() => setConfirmRankModal(false)}
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setConfirmRankModal(false)}
            >
              Cancel
            </button>
            <button type="button" className="btn" onClick={() => void executeComputeRankings()}>
              Confirm &amp; Compute Rankings
            </button>
          </>
        }
      >
        <div style={{ display: 'grid', gap: '0.85rem', fontSize: '0.9rem' }}>
          <p style={{ margin: 0 }}>
            You are about to run the official GUNA evaluation engine for Tender{' '}
            <strong className="mono">{rankTid.trim()}</strong>.
          </p>
          <div className="guna-kv-grid">
            <div className="guna-kv-item">
              <span className="guna-kv-label">Submitted Bids</span>
              <span className="guna-kv-val tabular">
                {rankPrecheckCount !== null ? rankPrecheckCount : 'Pending check'}
              </span>
            </div>
            <div className="guna-kv-item">
              <span className="guna-kv-label">Weighting Formula</span>
              <span className="guna-kv-val">Geometric Mean (50% Quality · 50% Value)</span>
            </div>
          </div>
          <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--muted)' }}>
            Note: In the current backend architecture, computed evaluation results for eligible bidders
            are served directly by the final evaluation table endpoint.
          </p>
        </div>
      </ModalDialog>

      {/* Parameter Breakdown Modal for Official Ranking Row */}
      <ModalDialog
        open={Boolean(inspectRankRow)}
        title={inspectRankRow ? `Parameter Scores — ${inspectRankRow.companyid}` : 'Parameter Scores'}
        subtitle={inspectRankRow ? `Rank #${inspectRankRow.rank} · GSTIN ${inspectRankRow.gstin}` : undefined}
        onClose={() => setInspectRankRow(null)}
        footer={
          <button type="button" className="btn btn-secondary" onClick={() => setInspectRankRow(null)}>
            Close
          </button>
        }
      >
        {inspectRankRow?.display_metrics && (
          <div className="guna-score-grid">
            {(['FIN', 'OTP', 'DLY', 'COV', 'GRV'] as const).map((code) => (
              <ScoreBar
                key={code}
                code={code}
                label={inspectRankRow.display_metrics![code].label}
                score={inspectRankRow.display_metrics![code].rating}
                description={inspectRankRow.display_metrics![code].desc}
              />
            ))}
            <ScoreBar
              code="CONF"
              label={inspectRankRow.display_metrics.Confidence.label}
              score={inspectRankRow.display_metrics.Confidence.rating}
              description={inspectRankRow.display_metrics.Confidence.desc}
            />
          </div>
        )}
      </ModalDialog>

      {/* ── G. GRIEVANCE MANAGEMENT ── */}
      {tab === 'grievance' && (
        <section className="guna-card" role="tabpanel" aria-label="Grievance Management">
          <div className="guna-card-head">
            <div>
              <h2 className="guna-card-title">Contractor Grievance Register</h2>
              <p className="guna-card-subtitle">
                Review formal contractor inquiries, inspect linked tender context, and record resolutions.
              </p>
            </div>
            {grievances.length > 0 && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={exportGrievancesCsv}>
                Export Grievances (CSV)
              </button>
            )}
          </div>

          <div className="guna-toolbar">
            <div className="guna-toolbar-group">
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
                  placeholder="Search by Grievance ID, Company ID, Tender ID, or description…"
                  value={grvSearch}
                  onChange={(e) => setGrvSearch(e.target.value)}
                />
              </div>

              <select
                className="guna-select"
                value={grvFilter}
                onChange={(e) => setGrvFilter(e.target.value as 'ALL' | 'OPEN' | 'RESOLVED')}
                aria-label="Filter grievances by status"
              >
                <option value="ALL">All Statuses ({grievances.length})</option>
                <option value="OPEN">Open / Pending ({openGrievancesCount})</option>
                <option value="RESOLVED">
                  Resolved ({grievances.length - openGrievancesCount})
                </option>
              </select>
            </div>
          </div>

          {dataLoading && grievances.length === 0 && (
            <TableSkeleton
              headers={[
                'Reference',
                'Tender ID',
                'Company ID',
                'Filed Timestamp',
                'Issue Summary',
                'Status',
                'Actions',
              ]}
              rows={4}
            />
          )}

          {!dataLoading && grievances.length === 0 && (
            <EmptyState
              title="No grievances on record"
              description="Formal contractor grievances will appear here for administrative review."
            />
          )}

          {grievances.length > 0 && filteredGrievances.length === 0 && (
            <EmptyState
              title="No matching grievances"
              description="Adjust your status filter or search query."
            />
          )}

          {filteredGrievances.length > 0 && (
            <div className="data-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Reference</th>
                    <th>Tender ID</th>
                    <th>Company ID</th>
                    <th>Filed Timestamp</th>
                    <th>Issue Summary</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredGrievances.map((g) => {
                    const isResolved = g.status === 'Resolved'
                    return (
                      <tr key={g.id}>
                        <td className="mono">GRV-#{g.id}</td>
                        <td>
                          <CopyableTenderId tenderId={g.tender_id} />
                        </td>
                        <td className="mono">{g.company_id}</td>
                        <td className="tabular">{formatDateTime(g.created_at)}</td>
                        <td>
                          {g.issue_text.length > 70
                            ? `${g.issue_text.slice(0, 70)}…`
                            : g.issue_text}
                        </td>
                        <td>
                          <StatusBadge tone={isResolved ? 'success' : 'warning'}>
                            {g.status}
                          </StatusBadge>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => setSelectedGrievance(g)}
                          >
                            Review
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Grievance Review & Resolution Modal */}
      <ModalDialog
        open={Boolean(selectedGrievance)}
        title={selectedGrievance ? `Grievance GRV-#${selectedGrievance.id}` : 'Grievance Review'}
        subtitle={
          selectedGrievance
            ? `Filed by ${selectedGrievance.company_id} · Tender ${selectedGrievance.tender_id}`
            : undefined
        }
        onClose={() => setSelectedGrievance(null)}
        footer={
          selectedGrievance && (
            <>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setSelectedGrievance(null)}
              >
                Close
              </button>
              {selectedGrievance.status !== 'Resolved' && (
                <button
                  type="button"
                  className="btn btn-success"
                  disabled={resolvingId === selectedGrievance.id}
                  onClick={() => void handleResolveGrievance(selectedGrievance.id)}
                >
                  <ButtonLoader
                    loading={resolvingId === selectedGrievance.id}
                    loadingText="Updating…"
                  >
                    Mark Grievance Resolved
                  </ButtonLoader>
                </button>
              )}
            </>
          )
        }
      >
        {selectedGrievance && (() => {
          const linkedTender = tenderMap.get(selectedGrievance.tender_id)
          const isResolved = selectedGrievance.status === 'Resolved'
          return (
            <div style={{ display: 'grid', gap: '1rem' }}>
              <div className="guna-kv-grid">
                <div className="guna-kv-item">
                  <span className="guna-kv-label">Reference</span>
                  <span className="guna-kv-val mono">GRV-#{selectedGrievance.id}</span>
                </div>
                <div className="guna-kv-item">
                  <span className="guna-kv-label">Current Status</span>
                  <span>
                    <StatusBadge tone={isResolved ? 'success' : 'warning'}>
                      {selectedGrievance.status}
                    </StatusBadge>
                  </span>
                </div>
                <div className="guna-kv-item">
                  <span className="guna-kv-label">Filing Contractor</span>
                  <span className="guna-kv-val mono">{selectedGrievance.company_id}</span>
                </div>
                <div className="guna-kv-item">
                  <span className="guna-kv-label">Submitted At</span>
                  <span className="guna-kv-val tabular">{formatDateTime(selectedGrievance.created_at)}</span>
                </div>
                <div className="guna-kv-item" style={{ gridColumn: '1 / -1' }}>
                  <span className="guna-kv-label">Related Tender</span>
                  <span className="guna-kv-val">
                    <span className="mono">{selectedGrievance.tender_id}</span>
                    {linkedTender ? ` — ${linkedTender.description}` : ''}
                  </span>
                </div>
              </div>

              <div>
                <div className="guna-kv-label" style={{ marginBottom: '0.35rem' }}>
                  Complete Grievance Statement
                </div>
                <div
                  style={{
                    padding: '0.9rem 1rem',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border)',
                    background: 'var(--surface-subtle)',
                    fontSize: '0.9rem',
                    lineHeight: 1.55,
                  }}
                >
                  {selectedGrievance.issue_text}
                </div>
              </div>

              <div>
                <div className="guna-kv-label" style={{ marginBottom: '0.35rem' }}>
                  Status History
                </div>
                <div className="guna-timeline">
                  <div className="guna-timeline-item is-complete">
                    <div className="guna-timeline-title">Grievance Submitted by Contractor</div>
                    <div className="guna-timeline-meta">{formatDateTime(selectedGrievance.created_at)}</div>
                  </div>
                  <div className={`guna-timeline-item ${isResolved ? 'is-complete' : ''}`}>
                    <div className="guna-timeline-title">
                      {isResolved ? 'Resolved by Official Authority' : 'Awaiting Official Resolution'}
                    </div>
                    <div className="guna-timeline-meta">
                      {isResolved
                        ? 'Marked Resolved via Official Control Centre (visible in Contractor Portal)'
                        : 'Pending administrative action'}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )
        })()}
      </ModalDialog>
    </div>
  )
}
