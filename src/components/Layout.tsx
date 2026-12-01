import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import './Layout.css'

const nav = [
  { to: '/', label: 'Home', hint: 'Overview & stats' },
  { to: '/public', label: 'Public', hint: 'Tenders & results' },
  { to: '/contractor', label: 'Contractor', hint: 'Bids & scores' },
  { to: '/official', label: 'Official', hint: 'Secure access' },
] as const

const pathTitles: Record<string, string> = {
  '/': 'Home',
  '/public': 'Public portal',
  '/official': 'Official portal',
  '/contractor': 'Contractor portal',
}

export function Layout() {
  const loc = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    setMenuOpen(false)
  }, [loc.pathname])

  const pageTitle = pathTitles[loc.pathname] ?? 'GUNA'

  if (loc.pathname === '/') {
    return (
      <div className="portal-root portal-root--landing">
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>
        <main id="main-content" tabIndex={-1}>
          <Outlet />
        </main>
      </div>
    )
  }

  return (
    <div className="portal-root">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <header className="site-header">
        <div className="utility-strip">
          <div className="shell utility-inner">
            <span className="utility-govt">
              भारत सरकार <span className="dot">·</span> Government of India
            </span>
            <span className="utility-links" aria-hidden="true">
              हिंदी · Accessibility · Contact
            </span>
          </div>
        </div>
        <div className="tricolor-band" aria-hidden="true" />
        <div className="shell header-main">
          <div className="brand-row">
            <div className="site-emblem">
              <img
                src="/emblem-of-india-seeklogo.png"
                width={48}
                height={48}
                alt="National Emblem of India"
                decoding="async"
                fetchPriority="high"
              />
            </div>
            <div className="brand-text">
              <p className="ministry-line">
                Ministry of Housing and Urban Affairs
                <span className="ministry-hi"> · आवासन और शहरी कार्य मंत्रालय</span>
              </p>
              <h1 className="portal-title">GUNA Tender Evaluation</h1>
              <p className="portal-tagline">Graded Unified Norms for Accreditation</p>
            </div>
          </div>
        </div>
      </header>

      <div className="nav-sticky">
        <nav className="shell primary-nav" aria-label="Primary">
          <div className="nav-desktop">
            {nav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  isActive ? 'nav-pill is-active' : 'nav-pill'
                }
                title={item.hint}
              >
                <span className="nav-pill-label">{item.label}</span>
              </NavLink>
            ))}
          </div>
          <button
            type="button"
            className="nav-burger"
            aria-expanded={menuOpen}
            aria-controls="mobile-drawer"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            onClick={() => setMenuOpen((o) => !o)}
          >
            <span className="burger-lines" aria-hidden="true" />
          </button>
        </nav>
        <div
          id="mobile-drawer"
          className={menuOpen ? 'mobile-drawer is-open' : 'mobile-drawer'}
          aria-hidden={!menuOpen}
        >
          <div className="shell mobile-drawer-inner">
            {nav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  isActive ? 'mobile-nav-link is-active' : 'mobile-nav-link'
                }
              >
                <span className="mobile-nav-strong">{item.label}</span>
                <span className="mobile-nav-hint">{item.hint}</span>
              </NavLink>
            ))}
          </div>
        </div>
      </div>

      <div className="breadcrumb-shell">
        <div className="shell breadcrumb-inner">
          <Link to="/" className="bc-link">
            Home
          </Link>
          {loc.pathname !== '/' && (
            <>
              <span className="bc-sep" aria-hidden="true">
                /
              </span>
              <span className="bc-current">{pageTitle}</span>
            </>
          )}
        </div>
      </div>

      <main id="main-content" className="main-content shell" tabIndex={-1}>
        <Outlet />
      </main>

      <footer className="site-footer">
        <div className="footer-accent" aria-hidden="true" />
        <div className="shell footer-inner">
          <p>
            <strong>MoHUA</strong>, Government of India · GUNA v1.0
          </p>
          <p className="footer-muted">Digital India · NIC guidelines</p>
        </div>
      </footer>
    </div>
  )
}
