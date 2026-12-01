import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { ThemeToggle } from './ThemeToggle'
import { usePortalSession } from '../context/portalSessionStore'
import { formatDateTime } from '../utils/format'
import './Layout.css'

const nav = [
  { to: '/', label: 'Home', hint: 'Overview & framework' },
  { to: '/public', label: 'Public', hint: 'Tenders & published results' },
  { to: '/contractor', label: 'Contractor', hint: 'Scores, bids & grievances' },
  { to: '/official', label: 'Official', hint: 'Administrative control' },
] as const

const pathTitles: Record<string, string> = {
  '/': 'Home',
  '/public': 'Public Portal',
  '/official': 'Official Portal',
  '/contractor': 'Contractor Portal',
}

export function Layout() {
  const loc = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)

  const {
    contractor,
    official,
    notifications,
    signOutContractor,
    signOutOfficial,
    markAllNotificationsRead,
  } = usePortalSession()

  const isHome = loc.pathname === '/'
  const pageTitle = pathTitles[loc.pathname] ?? 'GUNA'

  // Filter notifications relevant to current active session(s)
  const visibleNotifications = notifications.filter((n) => {
    if (n.role === 'official') return Boolean(official)
    if (n.role === 'contractor') return Boolean(contractor)
    return true
  })
  const unreadCount = visibleNotifications.filter((n) => !n.read).length

  return (
    <div className="portal-root">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <div className="identity-bar">
        <div className="shell identity-bar-inner">
          <a
            href="https://mohua.gov.in/"
            target="_blank"
            rel="noopener noreferrer"
            className="identity-ministry-link"
            title="Visit Ministry of Housing and Urban Affairs official website"
          >
            Government of India · Ministry of Housing &amp; Urban Affairs ↗
          </a>
          <span className="identity-acronym">
            GUNA — Graded Unified Norms for Accreditation
          </span>
        </div>
      </div>

      <header className="nav-sticky">
        <div className="shell primary-nav">
          <Link
            to="/"
            className="nav-brand"
            onClick={() => {
              setMenuOpen(false)
              if (official) signOutOfficial(false)
            }}
          >
            <img
              src="/emblem-of-india-seeklogo.png"
              width={32}
              height={32}
              alt="National Emblem of India"
              className="nav-brand-emblem"
            />
            <div className="nav-brand-copy">
              <span className="nav-brand-name">GUNA</span>
              <span className="nav-brand-sub">MoHUA Procurement</span>
            </div>
          </Link>

          <nav className="nav-desktop" aria-label="Primary">
            {nav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  isActive ? 'nav-pill is-active' : 'nav-pill'
                }
                title={item.hint}
                onClick={() => {
                  if (item.to !== '/official' && official) {
                    signOutOfficial(false)
                  }
                }}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="nav-right-actions">
            {/* Authenticated Account / Profile Indicator */}
            {contractor && loc.pathname === '/contractor' && (
              <div className="account-chip" title={`GSTIN: ${contractor.gstin}`}>
                <span className="account-dot account-dot--contractor" aria-hidden="true" />
                <span className="account-label mono">{contractor.companyId}</span>
                <button
                  type="button"
                  className="account-signout"
                  onClick={signOutContractor}
                  title="Sign out of Contractor session"
                >
                  Sign out
                </button>
              </div>
            )}

            {official && loc.pathname === '/official' && (
              <div className="account-chip">
                <span className="account-dot account-dot--official" aria-hidden="true" />
                <span className="account-label">Official</span>
                <button
                  type="button"
                  className="account-signout"
                  onClick={() => signOutOfficial(false)}
                  title="Sign out of Official session"
                >
                  Sign out
                </button>
              </div>
            )}

            {/* Notification Centre */}
            <div className="notif-wrapper">
              <button
                type="button"
                className="icon-control-btn"
                aria-label="Notifications"
                aria-expanded={notifOpen}
                onClick={() => {
                  const next = !notifOpen
                  setNotifOpen(next)
                  if (next && unreadCount > 0) {
                    markAllNotificationsRead()
                  }
                }}
              >
                <svg
                  width="17"
                  height="17"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
                  <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
                </svg>
                {unreadCount > 0 && (
                  <span className="notif-badge">{unreadCount > 9 ? '9+' : unreadCount}</span>
                )}
              </button>

              {notifOpen && (
                <div className="notif-popover" role="region" aria-label="Notification centre">
                  <div className="notif-head">
                    <strong>Notifications</strong>
                    <button
                      type="button"
                      className="guna-icon-btn"
                      onClick={() => setNotifOpen(false)}
                      aria-label="Close notifications"
                    >
                      ×
                    </button>
                  </div>
                  {visibleNotifications.length === 0 ? (
                    <div className="notif-empty">
                      No recent system notifications in this session.
                    </div>
                  ) : (
                    <ul className="notif-list">
                      {visibleNotifications.slice(0, 8).map((n) => (
                        <li key={n.id} className="notif-item">
                          <div className="notif-item-title">{n.title}</div>
                          <div className="notif-item-detail">{n.detail}</div>
                          <div className="notif-item-time">{formatDateTime(n.timestamp)}</div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            <ThemeToggle />

            <button
              type="button"
              className="nav-burger"
              aria-expanded={menuOpen}
              aria-controls="mobile-drawer"
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              onClick={() => setMenuOpen((o) => !o)}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                {menuOpen ? (
                  <path d="M18 6 6 18M6 6l12 12" />
                ) : (
                  <path d="M4 7h16M4 12h16M4 17h16" />
                )}
              </svg>
            </button>
          </div>
        </div>

        {menuOpen && (
          <div id="mobile-drawer" className="mobile-drawer">
            <div className="shell mobile-drawer-inner">
              {nav.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  onClick={() => {
                    setMenuOpen(false)
                    if (item.to !== '/official' && official) {
                      signOutOfficial(false)
                    }
                  }}
                  className={({ isActive }) =>
                    isActive ? 'mobile-nav-link is-active' : 'mobile-nav-link'
                  }
                >
                  <span>{item.label}</span>
                  <span className="mobile-nav-hint">{item.hint}</span>
                </NavLink>
              ))}
            </div>
          </div>
        )}
      </header>

      {!isHome && (
        <div className="breadcrumb-shell">
          <nav className="shell breadcrumb-inner" aria-label="Breadcrumb">
            <Link to="/" className="bc-link">
              Home
            </Link>
            <span className="bc-sep" aria-hidden="true">
              /
            </span>
            <span className="bc-current">{pageTitle}</span>
          </nav>
        </div>
      )}

      <main
        id="main-content"
        className={isHome ? 'main-home' : 'shell main-content'}
        tabIndex={-1}
      >
        <Outlet />
      </main>

      <footer className="site-footer">
        <div className="footer-tricolor" aria-hidden="true" />
        <div className="shell footer-inner">
          <div className="footer-left">
            <strong>GUNA Platform</strong> · Ministry of Housing &amp; Urban Affairs, Government of India
          </div>
          <div className="footer-right">
            Graded Unified Norms for Accreditation · Procurement Transparency Portal
          </div>
        </div>
      </footer>
    </div>
  )
}
