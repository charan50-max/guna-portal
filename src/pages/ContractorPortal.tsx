import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  api,
  type DisplayMetrics,
  type FinalTableResult,
  type GrievanceRow,
  type GunaScore,
  type TenderRow,
} from '../api/client'
import {
  AlertBanner,
  EmptyState,
  LoadingSkeleton,
  ModalDialog,
  PageHeader,
  Pagination,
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
  formatStateName,
  formatTenderJurisdiction,
  isValidGstinFormat,
  resolveJurisdictionCode,
} from '../utils/format'
import './pages.css'

type Tab = 'dashboard' | 'score' | 'bid' | 'bids' | 'grievance'

type ContractorBidRow = {
  tender_id: string
  bid_value: number
  description: string | null
  state_code: string | null
}

type SubmittedBidReceipt = {
  reference: string
  tenderId: string
  companyId: string
  bidValue: number
  submittedAt: string
}

const BIDS_PAGE_SIZE = 8

/* Preserved client-side display normalization (formulas unchanged) */
function buildDisplayMetrics(s: {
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
      desc: 'Based on 5-year Return on Equity trend. Higher score indicates stronger financial standing.',
    },
    OTP: {
      rating: clamp((s.OTP * 100) / 48),
      label: 'On-Time Delivery',
      desc: 'Proportion of historical projects completed on schedule.',
    },
    DLY: {
      rating: clamp(((s.DLY + 24) * 100) / 24),
      label: 'Schedule Adherence',
      desc: 'Adherence to agreed timelines across past contracts (100 = no recorded delays).',
    },
    COV: {
      rating: clamp(((s.COV + 24) * 100) / 24),
      label: 'Budget Control',
      desc: 'Adherence to approved project estimates (100 = no recorded cost overruns).',
    },
    GRV: {
      rating: clamp(((s.GRV + 50) * 100) / 50),
      label: 'Complaint Record',
      desc: 'Derived from classified severity of past complaints (100 = clean compliance record).',
    },
    Confidence: {
      rating: Math.round(s.Confidence * 100),
      label: 'Data Confidence',
      desc: 'Completeness of verified historical project and financial records.',
    },
  }
}

export function ContractorPortal() {
  const {
    contractor,
    signInContractor,
    signOutContractor,
    pushNotification,
    recordAudit,
  } = usePortalSession()

  // Auth form state
  const [authCompanyId, setAuthCompanyId] = useState('')
  const [authGstin, setAuthGstin] = useState('')
  const [authLoading, setAuthLoading] = useState(false)
  const [authErr, setAuthErr] = useState<string | null>(null)

  // Workspace navigation
  const [tab, setTab] = useState<Tab>('dashboard')

  // Live workspace data for authenticated contractor
  const [workspaceLoading, setWorkspaceLoading] = useState(false)
  const [workspaceErr, setWorkspaceErr] = useState<string | null>(null)
  const [score, setScore] = useState<GunaScore | null>(null)
  const [myBids, setMyBids] = useState<ContractorBidRow[]>([])
  const [allTenders, setAllTenders] = useState<TenderRow[]>([])
  const [myGrievances, setMyGrievances] = useState<GrievanceRow[]>([])

  // Step-based Bid for Tender state
  const [bidStep, setBidStep] = useState<1 | 2>(1)
  const [bidTid, setBidTid] = useState('')
  const [bidVal, setBidVal] = useState('')
  const [bidConfirmChecked, setBidConfirmChecked] = useState(false)
  const [bidSubmitting, setBidSubmitting] = useState(false)
  const [bidErr, setBidErr] = useState<string | null>(null)
  const [bidReceipt, setBidReceipt] = useState<SubmittedBidReceipt | null>(null)

  // My Bids filters & outcome inspection
  const [bidsQuery, setBidsQuery] = useState('')
  const [bidsStateFilter, setBidsStateFilter] = useState('ALL')
  const [bidsSort, setBidsSort] = useState<'tid_asc' | 'val_desc' | 'val_asc'>('tid_asc')
  const [bidsPage, setBidsPage] = useState(1)
  const [inspectBid, setInspectBid] = useState<ContractorBidRow | null>(null)
  const [inspectBidOutcome, setInspectBidOutcome] = useState<FinalTableResult | null>(null)
  const [inspectBidLoading, setInspectBidLoading] = useState(false)

  // Grievance submission state
  const [grvTid, setGrvTid] = useState('')
  const [grvText, setGrvText] = useState('')
  const [grvSubmitting, setGrvSubmitting] = useState(false)
  const [grvErr, setGrvErr] = useState<string | null>(null)
  const [grvReceiptId, setGrvReceiptId] = useState<number | null>(null)

  const refreshWorkspace = useCallback(async (companyId: string) => {
    setWorkspaceLoading(true)
    setWorkspaceErr(null)
    try {
      const [scoreData, bidsData, tendersData, grievancesData] = await Promise.all([
        api.gunaScore(companyId),
        api.myBids(companyId),
        api.tenders().catch(() => [] as TenderRow[]),
        api.grievances().catch(() => [] as GrievanceRow[]),
      ])
      setScore(scoreData)
      setMyBids(bidsData)
      setAllTenders(tendersData)
      setMyGrievances(grievancesData.filter((g) => g.company_id === companyId))
    } catch (err) {
      setWorkspaceErr(err instanceof Error ? err.message : 'Failed to load contractor workspace.')
    } finally {
      setWorkspaceLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!contractor) return
    void refreshWorkspace(contractor.companyId)
  }, [contractor, refreshWorkspace])

  async function handleContractorSignIn(e: React.FormEvent) {
    e.preventDefault()
    setAuthErr(null)

    const cid = authCompanyId.trim()
    const gst = authGstin.trim().toUpperCase()

    if (!cid || !gst) {
      setAuthErr('Enter both your registered Company ID and matching GSTIN.')
      return
    }
    if (!isValidGstinFormat(gst)) {
      setAuthErr('Enter a valid 12–15 character alphanumeric GSTIN.')
      return
    }

    setAuthLoading(true)
    try {
      const master = await api.contractorMaster(cid)
      if (!master || !master.gstin || master.gstin.trim().toUpperCase() !== gst) {
        setAuthErr(
          'Credential verification failed. Company ID and GSTIN do not match an accredited contractor record.'
        )
        return
      }

      signInContractor({
        companyId: master.companyid,
        gstin: master.gstin,
        projectsCompleted: master.projectscompleted ?? 0,
        authenticatedAt: new Date().toISOString(),
      })
      setAuthCompanyId('')
      setAuthGstin('')
      recordAudit({
        actor: master.companyid,
        action: 'Contractor workspace authenticated via GSTIN verification',
        target: master.gstin,
      })
    } catch (err) {
      setAuthErr(err instanceof Error ? err.message : 'Unable to verify contractor credentials.')
    } finally {
      setAuthLoading(false)
    }
  }

  // Selected tender for Step 1 of Bid Submission
  const selectedBidTender = useMemo(
    () => allTenders.find((t) => t.tender_id === bidTid.trim()) ?? null,
    [allTenders, bidTid]
  )

  const alreadyBidOnSelected = useMemo(
    () => myBids.some((b) => b.tender_id === bidTid.trim()),
    [myBids, bidTid]
  )

  function proceedToBidStep2(e: React.FormEvent) {
    e.preventDefault()
    setBidErr(null)
    setBidReceipt(null)
    if (!bidTid.trim()) {
      setBidErr('Enter or select a valid Tender ID.')
      return
    }
    if (!selectedBidTender) {
      setBidErr('Tender ID was not found in published tenders. Verify the Tender ID before proceeding.')
      return
    }
    if (alreadyBidOnSelected) {
      setBidErr('Your company has already submitted a bid for this tender.')
      return
    }
    setBidStep(2)
  }

  async function handleConfirmBid(e: React.FormEvent) {
    e.preventDefault()
    if (!contractor) return
    setBidErr(null)

    const amount = Number.parseFloat(bidVal)
    if (Number.isNaN(amount) || amount <= 0) {
      setBidErr('Enter a valid bid value greater than ₹ 0.00 Crore.')
      return
    }
    if (!bidConfirmChecked) {
      setBidErr('Please confirm the bid declaration before final submission.')
      return
    }

    setBidSubmitting(true)
    try {
      const res = await api.submitBid(bidTid.trim(), contractor.companyId, amount)
      if (res.error) {
        setBidErr(res.error)
        return
      }
      const submittedAt = new Date().toISOString()
      const ref = `BID-${bidTid.trim()}-${contractor.companyId}`
      setBidReceipt({
        reference: ref,
        tenderId: bidTid.trim(),
        companyId: contractor.companyId,
        bidValue: amount,
        submittedAt,
      })
      pushNotification({
        role: 'contractor',
        category: 'bid',
        title: 'Bid submitted',
        detail: `${formatCrore(amount)} recorded for Tender ${bidTid.trim()}`,
      })
      recordAudit({
        actor: contractor.companyId,
        action: `Submitted bid (${formatCrore(amount)})`,
        target: `Tender ${bidTid.trim()}`,
      })
      setBidVal('')
      setBidConfirmChecked(false)
      setBidStep(1)
      await refreshWorkspace(contractor.companyId)
    } catch (err) {
      setBidErr(err instanceof Error ? err.message : 'Bid submission failed.')
    } finally {
      setBidSubmitting(false)
    }
  }

  // Filtered & sorted My Bids
  const bidStates = useMemo(() => {
    const set = new Set(
      myBids
        .map((b) => resolveJurisdictionCode(b.tender_id, b.state_code))
        .filter(Boolean)
    )
    return Array.from(set).sort((a, b) => formatStateName(a).localeCompare(formatStateName(b)))
  }, [myBids])

  const filteredBids = useMemo(() => {
    const q = bidsQuery.trim().toLowerCase()
    const list = myBids.filter((b) => {
      const jurCode = resolveJurisdictionCode(b.tender_id, b.state_code)
      if (bidsStateFilter !== 'ALL' && jurCode !== bidsStateFilter) return false
      if (!q) return true
      return (
        b.tender_id.toLowerCase().includes(q) ||
        (b.description ?? '').toLowerCase().includes(q)
      )
    })

    return [...list].sort((a, b) => {
      if (bidsSort === 'val_desc') return b.bid_value - a.bid_value
      if (bidsSort === 'val_asc') return a.bid_value - b.bid_value
      return a.tender_id.localeCompare(b.tender_id)
    })
  }, [myBids, bidsQuery, bidsStateFilter, bidsSort])

  const pagedBids = useMemo(() => {
    const safePage = Math.min(bidsPage, Math.max(1, Math.ceil(filteredBids.length / BIDS_PAGE_SIZE)))
    const start = (safePage - 1) * BIDS_PAGE_SIZE
    return filteredBids.slice(start, start + BIDS_PAGE_SIZE)
  }, [filteredBids, bidsPage])

  async function openBidDetails(b: ContractorBidRow) {
    setInspectBid(b)
    setInspectBidOutcome(null)
    setInspectBidLoading(true)
    try {
      const outcome = await api.finalTable(b.tender_id)
      setInspectBidOutcome(outcome)
    } catch {
      setInspectBidOutcome(null)
    } finally {
      setInspectBidLoading(false)
    }
  }

  async function handleFileGrievance(e: React.FormEvent) {
    e.preventDefault()
    if (!contractor) return
    setGrvErr(null)
    setGrvReceiptId(null)

    if (!grvTid.trim() || !grvText.trim()) {
      setGrvErr('Provide both the related Tender ID and a clear description of the issue.')
      return
    }
    if (grvText.trim().length < 15) {
      setGrvErr('Issue description must be at least 15 characters for official review.')
      return
    }

    setGrvSubmitting(true)
    try {
      const created = await api.createGrievance({
        company_id: contractor.companyId,
        tender_id: grvTid.trim(),
        issue_text: grvText.trim(),
      })
      setGrvReceiptId(created.id)
      setGrvText('')
      pushNotification({
        role: 'contractor',
        category: 'grievance',
        title: `Grievance #${created.id} filed`,
        detail: `Submitted for Tender ${grvTid.trim()}`,
      })
      recordAudit({
        actor: contractor.companyId,
        action: `Filed Grievance #${created.id}`,
        target: `Tender ${grvTid.trim()}`,
      })
      await refreshWorkspace(contractor.companyId)
    } catch (err) {
      setGrvErr(err instanceof Error ? err.message : 'Unable to submit grievance.')
    } finally {
      setGrvSubmitting(false)
    }
  }

  function downloadScoreCsv() {
    if (!contractor || !score || score.GUNA_Score === 'NEW') return
    const dm = score.display_metrics ?? buildDisplayMetrics(score)
    downloadCsv(
      `GUNA_Score_Report_${contractor.companyId}.csv`,
      ['Company ID', 'GSTIN', 'Metric Code', 'Parameter', 'Normalized Rating (0-100)', 'Raw Component'],
      [
        [contractor.companyId, contractor.gstin, 'OVERALL', 'Normalized GUNA Score', score.Normalized_GUNA_Score, score.GUNA_Score],
        [contractor.companyId, contractor.gstin, 'FIN', dm.FIN.label, dm.FIN.rating, score.FIN],
        [contractor.companyId, contractor.gstin, 'OTP', dm.OTP.label, dm.OTP.rating, score.OTP],
        [contractor.companyId, contractor.gstin, 'DLY', dm.DLY.label, dm.DLY.rating, score.DLY],
        [contractor.companyId, contractor.gstin, 'COV', dm.COV.label, dm.COV.rating, score.COV],
        [contractor.companyId, contractor.gstin, 'GRV', dm.GRV.label, dm.GRV.rating, score.GRV],
        [contractor.companyId, contractor.gstin, 'CONF', dm.Confidence.label, dm.Confidence.rating, score.Confidence],
      ]
    )
  }

  function downloadBidsCsv() {
    if (!contractor || myBids.length === 0) return
    downloadCsv(
      `Contractor_Bids_${contractor.companyId}.csv`,
      ['Company ID', 'Tender ID', 'Jurisdiction', 'Description', 'Bid Value (INR Cr)'],
      myBids.map((b) => [
        contractor.companyId,
        b.tender_id,
        formatTenderJurisdiction(b.tender_id, b.state_code),
        b.description ?? '',
        b.bid_value,
      ])
    )
  }

  /* ── UNAUTHENTICATED VIEW: CONTRACTOR CREDENTIAL VERIFICATION ── */
  if (!contractor) {
    return (
      <div className="guna-workspace">
        <PageHeader
          eyebrow="Accredited Contractor Access"
          title="Contractor Portal"
          description="Verify your Company ID and registered GSTIN to access your company's GUNA accreditation scores, bid submissions, and grievance records."
        />

        <SegmentedTabs<Tab>
          ariaLabel="Contractor workspace sections"
          active={tab}
          onChange={setTab}
          tabs={[
            { id: 'dashboard', label: 'Dashboard' },
            { id: 'score', label: 'My GUNA Score' },
            { id: 'bid', label: 'Bid for Tender' },
            { id: 'bids', label: 'My Bids' },
            { id: 'grievance', label: 'Raise Grievance' },
          ]}
        />

        <section className="guna-card guna-card--narrow">
          <div className="guna-card-head">
            <div>
              <h2 className="guna-card-title">Contractor Workspace Sign-In</h2>
              <p className="guna-card-subtitle">
                Company records are restricted to verified entity credentials matching the GUNA master registry.
              </p>
            </div>
          </div>

          <form className="form-grid" onSubmit={handleContractorSignIn}>
            <label>
              Company ID
              <input
                type="text"
                className="mono"
                placeholder="e.g. 1"
                value={authCompanyId}
                onChange={(e) => setAuthCompanyId(e.target.value)}
                autoComplete="username"
              />
            </label>

            <label>
              Registered GSTIN
              <input
                type="text"
                className="mono"
                placeholder="e.g. 1912340001ZW"
                value={authGstin}
                onChange={(e) => setAuthGstin(e.target.value.toUpperCase())}
              />
              <span className="field-hint">
                Must match the GSTIN registered on your contractor master profile.
              </span>
            </label>

            {authErr && (
              <AlertBanner tone="error" title="Verification unsuccessful">
                {authErr}
              </AlertBanner>
            )}

            <button type="submit" className="btn" disabled={authLoading}>
              <ButtonLoader loading={authLoading} loadingText="Verifying…">
                Verify &amp; Access Workspace
              </ButtonLoader>
            </button>
          </form>
        </section>
      </div>
    )
  }

  /* ── AUTHENTICATED CONTRACTOR WORKSPACE ── */
  const openGrievancesCount = myGrievances.filter((g) => g.status !== 'Resolved').length
  const activeTenderIds = new Set(allTenders.map((t) => t.tender_id))
  const activeBidsCount = myBids.filter((b) => activeTenderIds.has(b.tender_id)).length
  const overallGunaDisplay =
    score && score.GUNA_Score !== 'NEW' ? `${score.Normalized_GUNA_Score}` : 'NEW'

  return (
    <div className="guna-workspace">
      <PageHeader
        eyebrow={`Verified Entity · GSTIN ${contractor.gstin}`}
        title={`Contractor Workspace — ${contractor.companyId}`}
        description="Manage tender bids, inspect your five-parameter GUNA accreditation standing, and track formal evaluation grievances."
        actions={
          <>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => void refreshWorkspace(contractor.companyId)}
              disabled={workspaceLoading}
            >
              <ButtonLoader loading={workspaceLoading} loadingText="Syncing…">
                Refresh Data
              </ButtonLoader>
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={signOutContractor}
            >
              Switch / Sign Out
            </button>
          </>
        }
      />

      {workspaceErr && (
        <AlertBanner tone="error" title="Workspace synchronization error">
          {workspaceErr}
        </AlertBanner>
      )}

      <SegmentedTabs<Tab>
        ariaLabel="Contractor workspace sections"
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'dashboard', label: 'Dashboard' },
          { id: 'score', label: 'My GUNA Score' },
          { id: 'bid', label: 'Bid for Tender' },
          { id: 'bids', label: 'My Bids', badge: myBids.length || undefined },
          { id: 'grievance', label: 'Raise Grievance', badge: openGrievancesCount || undefined },
        ]}
      />

      {/* ── A. CONTRACTOR DASHBOARD ── */}
      {tab === 'dashboard' && (
        <div className="guna-workspace" role="tabpanel" aria-label="Contractor Dashboard">
          {workspaceLoading && !score ? (
            <CardSkeleton items={4} />
          ) : (
            <>
              <div className="guna-kpi-grid">
                <div className="guna-kpi-card">
                  <div className="guna-kpi-label">Overall GUNA Score</div>
                  <div className="guna-kpi-value">{overallGunaDisplay}</div>
                  <div className="guna-kpi-meta">
                    {score && score.GUNA_Score !== 'NEW'
                      ? `0–100 normalized scale (${Math.round(score.Confidence * 100)}% data confidence)`
                      : 'Complete additional projects for composite rating'}
                  </div>
                </div>

                <div className="guna-kpi-card">
                  <div className="guna-kpi-label">Total Bids Submitted</div>
                  <div className="guna-kpi-value">{myBids.length}</div>
                  <div className="guna-kpi-meta">Recorded across all tenders</div>
                </div>

                <div className="guna-kpi-card">
                  <div className="guna-kpi-label">Active Tender Bids</div>
                  <div className="guna-kpi-value">{activeBidsCount}</div>
                  <div className="guna-kpi-meta">Linked to currently listed tenders</div>
                </div>

                <div className="guna-kpi-card">
                  <div className="guna-kpi-label">Open Grievances</div>
                  <div className="guna-kpi-value">{openGrievancesCount}</div>
                  <div className="guna-kpi-meta">
                    {myGrievances.length} total filed by {contractor.companyId}
                  </div>
                </div>
              </div>

              <div className="guna-split-grid">
                <section className="guna-card">
                  <div className="guna-card-head">
                    <div>
                      <h2 className="guna-card-title">Recent Contractor Activity</h2>
                      <p className="guna-card-subtitle">
                        Latest recorded bids and grievance submissions associated with {contractor.companyId}.
                      </p>
                    </div>
                  </div>

                  {myBids.length === 0 && myGrievances.length === 0 ? (
                    <EmptyState
                      title="No recent activity recorded"
                      description="Submitted bids and evaluation grievances will appear here."
                    />
                  ) : (
                    <div className="guna-timeline">
                      {myGrievances.slice(0, 3).map((g) => (
                        <div
                          key={`grv-${g.id}`}
                          className={`guna-timeline-item ${g.status === 'Resolved' ? 'is-complete' : ''}`}
                        >
                          <div className="guna-timeline-title">
                            Grievance #{g.id} — Tender <span className="mono">{g.tender_id}</span>{' '}
                            <StatusBadge tone={g.status === 'Resolved' ? 'success' : 'warning'}>
                              {g.status}
                            </StatusBadge>
                          </div>
                          <div className="guna-timeline-meta">
                            Filed {formatDateTime(g.created_at)}
                          </div>
                        </div>
                      ))}

                      {myBids.slice(0, 4).map((b) => (
                        <div key={`bid-${b.tender_id}`} className="guna-timeline-item is-complete">
                          <div className="guna-timeline-title">
                            Bid submitted on Tender <span className="mono">{b.tender_id}</span> —{' '}
                            <span className="tabular">{formatCrore(b.bid_value)}</span>
                          </div>
                          <div className="guna-timeline-meta">
                            {b.description ?? 'Published procurement notice'} ·{' '}
                            {formatTenderJurisdiction(b.tender_id, b.state_code)}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                <section className="guna-card">
                  <div className="guna-card-head">
                    <div>
                      <h2 className="guna-card-title">Workspace Actions</h2>
                      <p className="guna-card-subtitle">
                        Completed projects on master profile: <strong>{contractor.projectsCompleted}</strong>
                      </p>
                    </div>
                  </div>

                  <div className="guna-action-list">
                    <button type="button" className="guna-action-btn" onClick={() => setTab('score')}>
                      <span>Inspect GUNA Parameter Breakdown</span>
                      <span aria-hidden="true">→</span>
                    </button>
                    <button type="button" className="guna-action-btn" onClick={() => setTab('bid')}>
                      <span>Submit New Tender Bid</span>
                      <span aria-hidden="true">→</span>
                    </button>
                    <button type="button" className="guna-action-btn" onClick={() => setTab('bids')}>
                      <span>Manage Submitted Bids ({myBids.length})</span>
                      <span aria-hidden="true">→</span>
                    </button>
                    <button type="button" className="guna-action-btn" onClick={() => setTab('grievance')}>
                      <span>File or Track Evaluation Grievance</span>
                      <span aria-hidden="true">→</span>
                    </button>
                  </div>
                </section>
              </div>
            </>
          )}
        </div>
      )}

      {/* ── B. MY GUNA SCORE ── */}
      {tab === 'score' && (
        <section className="guna-card" role="tabpanel" aria-label="My GUNA Score">
          <div className="guna-card-head">
            <div>
              <h2 className="guna-card-title">Accreditation Score Breakdown</h2>
              <p className="guna-card-subtitle">
                Objective 0–100 evaluation ratings derived from verified historical records for{' '}
                <span className="mono">{contractor.companyId}</span>.
              </p>
            </div>
            {score && score.GUNA_Score !== 'NEW' && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={downloadScoreCsv}>
                Download Score Report (CSV)
              </button>
            )}
          </div>

          {workspaceLoading && !score && <CardSkeleton items={4} />}

          {score && score.GUNA_Score === 'NEW' && (
            <EmptyState
              title="Accreditation Status: NEW"
              description="Your contractor profile is registered in GUNA, but requires additional completed project history before a composite numeric score is generated."
            />
          )}

          {score && score.GUNA_Score !== 'NEW' && (() => {
            const dm = score.display_metrics ?? buildDisplayMetrics(score)
            return (
              <div style={{ display: 'grid', gap: '1.25rem' }}>
                <div className="guna-kv-grid">
                  <div className="guna-kv-item">
                    <span className="guna-kv-label">Company ID</span>
                    <span className="guna-kv-val mono">{contractor.companyId}</span>
                  </div>
                  <div className="guna-kv-item">
                    <span className="guna-kv-label">Normalized GUNA Score</span>
                    <span className="guna-kv-val tabular">{score.Normalized_GUNA_Score} / 100</span>
                  </div>
                  <div className="guna-kv-item">
                    <span className="guna-kv-label">Composite Raw Index</span>
                    <span className="guna-kv-val tabular">{score.GUNA_Score}</span>
                  </div>
                  <div className="guna-kv-item">
                    <span className="guna-kv-label">Historical Data Confidence</span>
                    <span className="guna-kv-val tabular">{dm.Confidence.rating}%</span>
                  </div>
                </div>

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

                <AlertBanner tone="info" title="Evaluation Methodology Note">
                  Each parameter is normalized to a 0–100 scale where higher values indicate stronger
                  historical performance. During tender ranking, GUNA combines your confidence-adjusted
                  quality score with bid competitiveness using a geometric mean.
                </AlertBanner>
              </div>
            )
          })()}
        </section>
      )}

      {/* ── C. BID FOR TENDER (2-STEP WORKFLOW) ── */}
      {tab === 'bid' && (
        <section className="guna-card" role="tabpanel" aria-label="Bid for Tender">
          <div className="guna-card-head">
            <div>
              <h2 className="guna-card-title">Submit Competitive Tender Bid</h2>
              <p className="guna-card-subtitle">
                Identify an active tender notice, verify project details, and submit your financial bid in ₹ Crore.
              </p>
            </div>
          </div>

          <div className="guna-stepper" aria-label="Bid submission progress">
            <div className={`guna-step ${bidStep === 1 ? 'is-active' : 'is-done'}`}>
              <span className="guna-step-num">1</span>
              <span>Step 1: Tender Identification</span>
            </div>
            <span style={{ color: 'var(--muted)' }} aria-hidden="true">→</span>
            <div className={`guna-step ${bidStep === 2 ? 'is-active' : ''}`}>
              <span className="guna-step-num">2</span>
              <span>Step 2: Financial Bid &amp; Confirmation</span>
            </div>
          </div>

          {bidReceipt && (
            <AlertBanner
              tone="success"
              title="Bid Submitted Successfully"
              onDismiss={() => setBidReceipt(null)}
            >
              <div style={{ display: 'grid', gap: '0.25rem', marginTop: '0.25rem' }}>
                <div>
                  <strong>Bid Reference:</strong> <span className="mono">{bidReceipt.reference}</span>
                </div>
                <div>
                  <strong>Tender ID:</strong> <CopyableTenderId tenderId={bidReceipt.tenderId} variant="plain" /> ·{' '}
                  <strong>Bid Value:</strong> <span className="tabular">{formatCrore(bidReceipt.bidValue)}</span>
                </div>
                <div>
                  <strong>Recorded At:</strong> {formatDateTime(bidReceipt.submittedAt)} ·{' '}
                  <StatusBadge tone="success">Submitted</StatusBadge>
                </div>
              </div>
            </AlertBanner>
          )}

          {bidErr && (
            <AlertBanner tone="error" title="Cannot proceed with bid">
              {bidErr}
            </AlertBanner>
          )}

          {bidStep === 1 && (
            <form className="form-grid" onSubmit={proceedToBidStep2}>
              <label>
                Select Published Tender
                <select
                  value={bidTid}
                  onChange={(e) => {
                    setBidTid(e.target.value)
                    setBidErr(null)
                  }}
                >
                  <option value="">— Select a tender or enter ID below —</option>
                  {allTenders.map((t) => (
                    <option key={t.tender_id} value={t.tender_id}>
                      {t.tender_id} — {t.description.slice(0, 50)} (
                      {formatTenderJurisdiction(t.tender_id, t.state_code)})
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Or Enter Tender ID Directly
                <input
                  type="text"
                  className="mono"
                  placeholder="e.g. 1920260001"
                  value={bidTid}
                  onChange={(e) => {
                    setBidTid(e.target.value)
                    setBidErr(null)
                  }}
                />
              </label>

              {selectedBidTender && (
                <div className="guna-kv-grid">
                  <div className="guna-kv-item">
                    <span className="guna-kv-label">Tender ID</span>
                    <CopyableTenderId tenderId={selectedBidTender.tender_id} variant="plain" />
                  </div>
                  <div className="guna-kv-item">
                    <span className="guna-kv-label">Jurisdiction</span>
                    <span className="guna-kv-val">
                      {formatTenderJurisdiction(
                        selectedBidTender.tender_id,
                        selectedBidTender.state_code,
                        true
                      )}
                    </span>
                  </div>
                  <div className="guna-kv-item" style={{ gridColumn: '1 / -1' }}>
                    <span className="guna-kv-label">Project Scope</span>
                    <span className="guna-kv-val">{selectedBidTender.description}</span>
                  </div>
                  {alreadyBidOnSelected && (
                    <div className="guna-kv-item" style={{ gridColumn: '1 / -1' }}>
                      <StatusBadge tone="warning">
                        Bid already recorded for this tender under {contractor.companyId}
                      </StatusBadge>
                    </div>
                  )}
                </div>
              )}

              <div>
                <button type="submit" className="btn" disabled={alreadyBidOnSelected}>
                  Continue to Bid Entry →
                </button>
              </div>
            </form>
          )}

          {bidStep === 2 && selectedBidTender && (
            <form className="form-grid" onSubmit={handleConfirmBid}>
              <div className="guna-kv-grid">
                <div className="guna-kv-item">
                  <span className="guna-kv-label">Tender ID</span>
                  <span className="guna-kv-val mono">{selectedBidTender.tender_id}</span>
                </div>
                <div className="guna-kv-item">
                  <span className="guna-kv-label">Bidding Contractor</span>
                  <span className="guna-kv-val mono">{contractor.companyId}</span>
                </div>
                <div className="guna-kv-item">
                  <span className="guna-kv-label">Verified GSTIN</span>
                  <CopyableId value={contractor.gstin} label="GSTIN" variant="plain" />
                </div>
                <div className="guna-kv-item">
                  <span className="guna-kv-label">Jurisdiction</span>
                  <span className="guna-kv-val">
                    {formatTenderJurisdiction(selectedBidTender.tender_id, selectedBidTender.state_code)}
                  </span>
                </div>
                <div className="guna-kv-item" style={{ gridColumn: '1 / -1' }}>
                  <span className="guna-kv-label">Scope</span>
                  <span className="guna-kv-val">{selectedBidTender.description}</span>
                </div>
              </div>

              <label>
                Financial Bid Value (₹ Crore)
                <input
                  type="number"
                  min={0.01}
                  step={0.01}
                  placeholder="e.g. 14.50"
                  value={bidVal}
                  onChange={(e) => setBidVal(e.target.value)}
                  required
                />
                <span className="field-hint">
                  Enter your total all-inclusive quote in Indian Rupees (Crores). One bid is permitted per tender.
                </span>
              </label>

              <label style={{ flexDirection: 'row', alignItems: 'flex-start', gap: '0.55rem' }}>
                <input
                  type="checkbox"
                  style={{ width: 'auto', marginTop: '0.2rem' }}
                  checked={bidConfirmChecked}
                  onChange={(e) => setBidConfirmChecked(e.target.checked)}
                />
                <span style={{ fontWeight: 400, fontSize: '0.82rem', color: 'var(--muted)' }}>
                  I confirm that this financial quote is authorized on behalf of{' '}
                  <strong style={{ color: 'var(--text)' }}>{contractor.companyId}</strong> and acknowledge that
                  duplicate bids on the same tender are not permitted.
                </span>
              </label>

              <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setBidStep(1)
                    setBidErr(null)
                  }}
                >
                  ← Back
                </button>
                <button type="submit" className="btn" disabled={bidSubmitting}>
                  <ButtonLoader loading={bidSubmitting} loadingText="Submitting…">
                    Confirm &amp; Submit Bid
                  </ButtonLoader>
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      {/* ── D. MY BIDS ── */}
      {tab === 'bids' && (
        <section className="guna-card" role="tabpanel" aria-label="My Bids">
          <div className="guna-card-head">
            <div>
              <h2 className="guna-card-title">Submitted Bids Register</h2>
              <p className="guna-card-subtitle">
                All tender bids submitted by <span className="mono">{contractor.companyId}</span>.
              </p>
            </div>
            {myBids.length > 0 && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={downloadBidsCsv}>
                Export Bid History (CSV)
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
                  placeholder="Search by Tender ID or description…"
                  value={bidsQuery}
                  onChange={(e) => {
                    setBidsQuery(e.target.value)
                    setBidsPage(1)
                  }}
                  aria-label="Search my bids"
                />
              </div>

              <select
                className="guna-select"
                value={bidsStateFilter}
                onChange={(e) => {
                  setBidsStateFilter(e.target.value)
                  setBidsPage(1)
                }}
                aria-label="Filter bids by state"
              >
                <option value="ALL">All Jurisdictions</option>
                {bidStates.map((sc) => (
                  <option key={sc} value={sc}>
                    {formatStateName(sc)}
                  </option>
                ))}
              </select>
            </div>

            <select
              className="guna-select"
              value={bidsSort}
              onChange={(e) => setBidsSort(e.target.value as 'tid_asc' | 'val_desc' | 'val_asc')}
              aria-label="Sort bids"
            >
              <option value="tid_asc">Tender ID (A–Z)</option>
              <option value="val_desc">Bid Value (High–Low)</option>
              <option value="val_asc">Bid Value (Low–High)</option>
            </select>
          </div>

          {workspaceLoading && myBids.length === 0 && (
            <TableSkeleton
              headers={[
                'Bid Reference',
                'Tender ID',
                'Description',
                'Jurisdiction',
                'Bid Value',
                'Status',
                'Actions',
              ]}
              rows={4}
            />
          )}

          {!workspaceLoading && myBids.length === 0 && (
            <EmptyState
              title="No bids placed yet"
              description="Submit your first tender bid from the Bid for Tender section."
              action={
                <button type="button" className="btn btn-sm" onClick={() => setTab('bid')}>
                  Bid for Tender
                </button>
              }
            />
          )}

          {myBids.length > 0 && pagedBids.length === 0 && (
            <EmptyState
              title="No bids match your filter"
              description="Clear your search text or jurisdiction filter to see all submitted bids."
            />
          )}

          {pagedBids.length > 0 && (
            <>
              <div className="data-table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Bid Reference</th>
                      <th>Tender ID</th>
                      <th>Description</th>
                      <th>Jurisdiction</th>
                      <th>Bid Value</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pagedBids.map((b) => (
                      <tr key={b.tender_id}>
                        <td className="mono">{`BID-${b.tender_id}-${contractor.companyId}`}</td>
                        <td>
                          <CopyableTenderId tenderId={b.tender_id} />
                        </td>
                        <td>{b.description ?? '—'}</td>
                        <td>{formatTenderJurisdiction(b.tender_id, b.state_code)}</td>
                        <td className="tabular">
                          <strong>{formatCrore(b.bid_value)}</strong>
                        </td>
                        <td>
                          <StatusBadge tone="navy">Recorded</StatusBadge>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => void openBidDetails(b)}
                          >
                            View Outcome
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <Pagination
                page={bidsPage}
                pageSize={BIDS_PAGE_SIZE}
                total={filteredBids.length}
                onPageChange={setBidsPage}
              />
            </>
          )}
        </section>
      )}

      {/* Bid Details & Published Result Modal */}
      <ModalDialog
        open={Boolean(inspectBid)}
        title={inspectBid ? `Bid Details — Tender ${inspectBid.tender_id}` : 'Bid Details'}
        subtitle={`Submitted by ${contractor.companyId}`}
        onClose={() => setInspectBid(null)}
        footer={
          <button type="button" className="btn btn-secondary" onClick={() => setInspectBid(null)}>
            Close
          </button>
        }
      >
        {inspectBid && (
          <div style={{ display: 'grid', gap: '1rem' }}>
            <div className="guna-kv-grid">
              <div className="guna-kv-item">
                <span className="guna-kv-label">Bid Reference</span>
                <span className="guna-kv-val mono">{`BID-${inspectBid.tender_id}-${contractor.companyId}`}</span>
              </div>
              <div className="guna-kv-item">
                <span className="guna-kv-label">Submitted Amount</span>
                <span className="guna-kv-val tabular">{formatCrore(inspectBid.bid_value)}</span>
              </div>
              <div className="guna-kv-item">
                <span className="guna-kv-label">Jurisdiction</span>
                <span className="guna-kv-val">
                  {formatTenderJurisdiction(inspectBid.tender_id, inspectBid.state_code, true)}
                </span>
              </div>
              <div className="guna-kv-item">
                <span className="guna-kv-label">Scope</span>
                <span className="guna-kv-val">{inspectBid.description ?? '—'}</span>
              </div>
            </div>

            {inspectBidLoading && <LoadingSkeleton rows={2} />}

            {!inspectBidLoading && inspectBidOutcome && !inspectBidOutcome.error && inspectBidOutcome.Results && (() => {
              const myStanding = inspectBidOutcome.Results.find(
                (r) => r.companyid === contractor.companyId
              )
              return myStanding ? (
                <AlertBanner tone="success" title="Published Evaluation Standing">
                  Ranked <strong>#{myStanding.rank}</strong> of{' '}
                  <strong>{inspectBidOutcome.Total_Bidders}</strong> evaluated bidders · Composite Score:{' '}
                  <strong>{myStanding.risk_adj_score}</strong> (Quality {myStanding.quality_pct}%, Value{' '}
                  {myStanding.value_pct}%).
                </AlertBanner>
              ) : (
                <AlertBanner tone="info" title="Evaluation Notice">
                  Rankings were computed for this tender, or your profile is currently marked NEW.
                </AlertBanner>
              )
            })()}

            {!inspectBidLoading && (!inspectBidOutcome || inspectBidOutcome.error) && (
              <AlertBanner tone="info" title="Evaluation Status">
                {inspectBidOutcome?.error ?? 'Evaluation results have not been published yet.'}
              </AlertBanner>
            )}
          </div>
        )}
      </ModalDialog>

      {/* ── E. RAISE GRIEVANCE & TIMELINE TRACKING ── */}
      {tab === 'grievance' && (
        <div className="guna-split-grid" role="tabpanel" aria-label="Raise Grievance">
          <section className="guna-card">
            <div className="guna-card-head">
              <div>
                <h2 className="guna-card-title">File an Evaluation Grievance</h2>
                <p className="guna-card-subtitle">
                  Submit a formal inquiry regarding a tender evaluation. A unique grievance ID will be issued for tracking.
                </p>
              </div>
            </div>

            {grvReceiptId !== null && (
              <AlertBanner
                tone="success"
                title={`Grievance #${grvReceiptId} Registered`}
                onDismiss={() => setGrvReceiptId(null)}
              >
                Your grievance has been logged under <span className="mono">{contractor.companyId}</span> and
                routed for official review. Track its status in the panel alongside.
              </AlertBanner>
            )}

            {grvErr && (
              <AlertBanner tone="error" title="Submission error">
                {grvErr}
              </AlertBanner>
            )}

            <form className="form-grid" onSubmit={handleFileGrievance}>
              <label>
                Authenticated Company ID
                <input type="text" className="mono" value={contractor.companyId} disabled />
              </label>

              <label>
                Related Tender ID
                <input
                  type="text"
                  className="mono"
                  list="contractor-tender-options"
                  placeholder="Enter or choose Tender ID (e.g. 1920260001)"
                  value={grvTid}
                  onChange={(e) => setGrvTid(e.target.value)}
                />
                <datalist id="contractor-tender-options">
                  {allTenders.map((t) => (
                    <option key={t.tender_id} value={t.tender_id}>
                      {t.description}
                    </option>
                  ))}
                </datalist>
              </label>

              <label>
                Issue Description
                <textarea
                  rows={5}
                  placeholder="Provide factual details regarding the tender evaluation or scoring concern…"
                  value={grvText}
                  onChange={(e) => setGrvText(e.target.value)}
                />
              </label>

              <button type="submit" className="btn" disabled={grvSubmitting}>
                <ButtonLoader loading={grvSubmitting} loadingText="Submitting…">
                  Submit Formal Grievance
                </ButtonLoader>
              </button>
            </form>
          </section>

          <section className="guna-card">
            <div className="guna-card-head">
              <div>
                <h2 className="guna-card-title">Grievance Status Timeline</h2>
                <p className="guna-card-subtitle">
                  Chronological status of grievances filed by <span className="mono">{contractor.companyId}</span>.
                </p>
              </div>
            </div>

            {myGrievances.length === 0 ? (
              <EmptyState
                title="No grievances filed"
                description="Any evaluation grievances submitted by your company will appear here with live resolution status."
              />
            ) : (
              <div style={{ display: 'grid', gap: '1rem' }}>
                {myGrievances.map((g) => {
                  const isResolved = g.status === 'Resolved'
                  return (
                    <div
                      key={g.id}
                      style={{
                        padding: '1rem',
                        borderRadius: 'var(--radius-sm)',
                        border: '1px solid var(--border)',
                        background: 'var(--surface-subtle)',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: '0.5rem',
                          marginBottom: '0.45rem',
                        }}
                      >
                        <strong className="mono">GRV-#{g.id}</strong>
                        <StatusBadge tone={isResolved ? 'success' : 'warning'}>
                          {g.status}
                        </StatusBadge>
                      </div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--muted)', marginBottom: '0.5rem' }}>
                        Tender <CopyableTenderId tenderId={g.tender_id} variant="plain" /> · Filed {formatDateTime(g.created_at)}
                      </div>
                      <p style={{ fontSize: '0.85rem', margin: '0 0 0.75rem' }}>{g.issue_text}</p>

                      <div className="guna-timeline" style={{ marginBottom: 0 }}>
                        <div className="guna-timeline-item is-complete">
                          <div className="guna-timeline-title">Submitted</div>
                          <div className="guna-timeline-meta">{formatDateTime(g.created_at)}</div>
                        </div>
                        <div className={`guna-timeline-item ${isResolved ? 'is-complete' : ''}`}>
                          <div className="guna-timeline-title">
                            {isResolved ? 'Resolved by Procurement Authority' : 'Pending Official Review'}
                          </div>
                          <div className="guna-timeline-meta">
                            {isResolved
                              ? 'Status updated to Resolved in official registry'
                              : 'Queued in Official Grievance Control Centre'}
                          </div>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  )
}
