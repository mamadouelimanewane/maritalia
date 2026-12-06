import React, { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  ChevronDown, Search as SearchIcon, Bot, Globe, Radio, Calculator,
  LayoutGrid, Map, Anchor, PackageCheck, Ship, MessageCircle, ShieldCheck,
  ScrollText, Menu, Lock, X, LogOut, Bell, RotateCcw, PenLine, BarChart3,
  Radar, Store, GraduationCap, Inbox, Compass, Landmark, Flame
} from 'lucide-react'
import { useStore } from '../store'
import { APP_CONFIG, BANNER_TEXT } from '../lib/config'
import { ROLE_LABELS, type Role } from '../data/seed'
import { DialogHost, confirmer } from '../lib/dialog'
import { Assistance } from './Assistance'
import { dateTimeFr } from '../lib/format'
import { PILOTE_ROLES } from '../lib/escalePilote'
import { COMMERCIAL_ROLES } from '../lib/escaleCommercial'

type Item = { to: string; label: string; icon: React.ReactNode; roles?: Role[]; end?: boolean }
type Section = { title: string; items: Item[] }

const INTERNE: Role[] = ['dg', 'consignation', 'shipchandling', 'transit', 'qhse', 'admin']
const DIR: Role[] = ['dg', 'admin']

export const NAV: Section[] = [
  {
    title: 'Piloter',
    items: [
      { to: '/hub', label: 'Tableau de bord', icon: <LayoutGrid size={18} />, end: true },
      { to: '/pilotage/bureau', label: 'Bureau du DG (10 min)', icon: <PenLine size={18} />, roles: DIR },
      { to: '/gouvernance-conseil', label: 'Fraud Radar & Escrow 24h', icon: <Landmark size={18} />, roles: ['dg', 'consignation', 'qhse', 'admin'] },
      { to: '/copilot', label: 'Maritalia Copilot (IA)', icon: <Bot size={18} /> },
      { to: '/observatoire', label: 'Observatoire & marges', icon: <BarChart3 size={18} />, roles: INTERNE },
      { to: '/war-room', label: 'War Room Môle 10 / Rade', icon: <Radio size={18} />, roles: INTERNE },
      { to: '/carte-ports', label: 'Carte SIG des ports', icon: <Map size={18} />, roles: INTERNE }
    ]
  },
  {
    title: 'Espace Client',
    items: [
      { to: '/client', label: 'Suivi BL / LTA & RFQ', icon: <Compass size={18} />, roles: ['client'], end: true },
      { to: '/simulateur', label: 'Simulateur PDA escale', icon: <Calculator size={18} />, roles: ['client'] }
    ]
  },
  {
    title: 'Consignation & Escales',
    items: [
      { to: '/offres-escale', label: 'Offres d’escale et flotte', icon: <PenLine size={18} />, roles: COMMERCIAL_ROLES },
      { to: '/escale-pilote', label: 'Maritalia Escale', icon: <Ship size={18} />, roles: PILOTE_ROLES },
      { to: '/escales', label: 'E-Escale (PDA / FDA / SOF)', icon: <Anchor size={18} />, roles: ['dg', 'consignation', 'admin'], end: true },
      { to: '/radar-ais', label: 'Radar AIS approche Dakar', icon: <Radar size={18} />, roles: ['dg', 'consignation', 'shipchandling', 'admin'] },
      { to: '/simulateur', label: 'Simulateur coûts escale', icon: <Calculator size={18} />, roles: INTERNE }
    ]
  },
  {
    title: 'Shipchandling Môle 10',
    items: [
      { to: '/shipsupply', label: 'ShipSupply IMPA & e-BDN', icon: <PackageCheck size={18} />, roles: ['dg', 'shipchandling', 'consignation', 'admin'] },
      { to: '/offshore-cnscl', label: 'Offshore, BOSIET & CNSCL', icon: <Flame size={18} />, roles: ['dg', 'consignation', 'shipchandling', 'qhse', 'admin'] },
      { to: '/contenu-local', label: 'Fournisseurs locaux', icon: <Store size={18} />, roles: INTERNE }
    ]
  },
  {
    title: 'Transit ORBUS & ECU',
    items: [
      { to: '/transit', label: 'Dossiers ORBUS & Aérien', icon: <Ship size={18} />, roles: ['dg', 'transit', 'admin'], end: true },
      { to: '/transit/lcl', label: 'Dégroupage LCL & WhatsApp', icon: <MessageCircle size={18} />, roles: ['dg', 'transit', 'admin'] },
      { to: '/concierge-whatsapp', label: 'Concierge WhatsApp & Audio', icon: <MessageCircle size={18} />, roles: INTERNE },
      { to: '/rfqs', label: 'Smart RFQ entrantes', icon: <Inbox size={18} />, roles: INTERNE }
    ]
  },
  {
    title: 'Gouvernance & Triple ISO',
    items: [
      { to: '/qhse', label: 'QHSE Triple ISO & Visas DG', icon: <ShieldCheck size={18} />, roles: ['dg', 'qhse', 'shipchandling', 'admin'] },
      { to: '/admin/audit', label: 'Journal d’audit SHA-256', icon: <ScrollText size={18} />, roles: ['dg', 'qhse', 'admin'] },
      { to: '/academie', label: 'Académie portuaire', icon: <GraduationCap size={18} /> }
    ]
  },
  {
    title: 'Transparence',
    items: [
      { to: '/public', label: 'Portail public (sans compte)', icon: <Globe size={18} /> }
    ]
  }
]

export const canSee = (item: Item, role: Role) => !item.roles || item.roles.includes(role)

const GlobalSearch: React.FC<{ role: Role }> = ({ role }) => {
  const s = useStore()
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const ql = q.trim().toLowerCase()

  const can = (to: string) => {
    const it = NAV.flatMap((n) => n.items).find((i) => to.startsWith(i.to))
    return !it || canSee(it, role)
  }

  const results =
    !ql || ql.length < 2
      ? []
      : [
          ...s.portCalls
            .filter((c) => `${c.id} ${c.vesselName} ${c.owner}`.toLowerCase().includes(ql))
            .map((c) => ({ k: 'Escale', t: `${c.id} — ${c.vesselName} (${c.port})`, to: '/escales' })),
          ...s.transitDossiers
            .filter((d) => `${d.id} ${d.clientName} ${d.containerOrLta} ${d.orbusRef}`.toLowerCase().includes(ql))
            .map((d) => ({ k: 'Transit', t: `${d.id} — ${d.clientName} · ${d.stage}`, to: role === 'client' ? '/client' : '/transit' })),
          ...s.impaCatalog
            .filter((i) => `${i.impaCode} ${i.name}`.toLowerCase().includes(ql))
            .map((i) => ({ k: 'IMPA', t: `[${i.impaCode}] ${i.name} (${i.stockQty} ${i.unit})`, to: '/shipsupply' })),
          ...s.aisVessels
            .filter((v) => `${v.vesselName} ${v.flag} ${v.mmsi}`.toLowerCase().includes(ql))
            .map((v) => ({ k: 'Radar AIS', t: `${v.vesselName} (${v.flag}) — ${v.distanceNm} NM`, to: '/radar-ais' })),
          ...s.qhseRecords
            .filter((r) => `${r.id} ${r.title}`.toLowerCase().includes(ql))
            .map((r) => ({ k: 'QHSE', t: `${r.id} — ${r.title}`, to: '/qhse' }))
        ]
          .filter((r) => can(r.to))
          .slice(0, 10)

  return (
    <div style={{ position: 'relative' }} className="hide-mobile">
      <div className="search" style={{ minWidth: 300 }}>
        <SearchIcon size={15} color="#8a9bab" />
        <input
          aria-label="Recherche globale"
          placeholder="Rechercher un navire, BL, IMPA, ORBUS…"
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
        />
      </div>
      {open && results.length > 0 && (
        <div className="card" style={{ position: 'absolute', top: 40, left: 0, width: 420, padding: 0, zIndex: 1060, maxHeight: 380, overflowY: 'auto' }}>
          {results.map((r, i) => (
            <div
              key={i}
              onMouseDown={() => {
                nav(r.to)
                setQ('')
                setOpen(false)
              }}
              style={{ padding: '9px 12px', borderBottom: '1px solid var(--border)', cursor: 'pointer', fontSize: 13 }}
            >
              <span className="chip" style={{ marginRight: 8, fontSize: 11 }}>{r.k}</span>
              {r.t}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default function Layout() {
  const session = useStore((s) => s.session)
  const logout = useStore((s) => s.logout)
  const reset = useStore((s) => s.reset)
  const notifications = useStore((s) => s.notifications)
  const markRead = useStore((s) => s.markRead)

  const [open, setOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => {
    try {
      return JSON.parse(localStorage.getItem('maritalia-nav') || '{}')
    } catch {
      return {}
    }
  })

  const toggleGroup = (k: string, v: boolean) => {
    const n = { ...openGroups, [k]: v }
    setOpenGroups(n)
    try {
      localStorage.setItem('maritalia-nav', JSON.stringify(n))
    } catch {}
  }

  const loc = useLocation()
  const nav = useNavigate()

  useEffect(() => {
    setOpen(false)
    setNotifOpen(false)
  }, [loc.pathname])

  useEffect(() => {
    const charger = () => void import('recharts').catch(() => {})
    setTimeout(charger, 1500)
  }, [])

  if (!session) return null
  const role = session.role
  const mine = notifications.filter((n) => n.to === 'all' || n.to === role)
  const unread = mine.filter((n) => !n.lu).length
  const crumbs = loc.pathname.split('/').filter(Boolean)
  const surAccueil = loc.pathname === '/hub' || loc.pathname === '/client'

  const tous = NAV.flatMap((n) => n.items).filter((i) => canSee(i, role))
  const accueil = tous.find((i) => i.to === (role === 'client' ? '/client' : '/hub'))
  const epingles = [accueil, tous.find((i) => i.to === '/copilot')].filter(Boolean) as typeof tous

  return (
    <div className="app">
      {open && <div className="mobile-overlay" onClick={() => setOpen(false)} />}
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="sidebar-logo">
          <div className="mark">MG</div>
          <div className="name">
            Maritalia Digital<small>Maritalia Group SA</small>
          </div>
          <button className="burger" aria-label="Fermer le menu" style={{ marginLeft: 'auto', color: '#fff' }} onClick={() => setOpen(false)}>
            <X size={20} />
          </button>
        </div>

        <nav className="nav">
          <div className="nav-pinned">
            {epingles.map((i) => (
              <NavLink key={i.to} to={i.to} end={i.end} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                {i.icon}
                <span>{i.label}</span>
              </NavLink>
            ))}
          </div>

          {NAV.map((sec) => {
            const items = sec.items.filter((i) => canSee(i, role)).filter((i) => !epingles.includes(i))
            if (!items.length) return null
            const active = items.some((i) => (i.end ? loc.pathname === i.to : loc.pathname.startsWith(i.to)))
            const isOpen = active || (openGroups[sec.title] !== false && (openGroups[sec.title] === true || items.length <= 3))
            return (
              <div key={sec.title} className={`nav-group ${isOpen ? 'open' : ''}`}>
                <button className="nav-section" onClick={() => toggleGroup(sec.title, !isOpen)} aria-expanded={isOpen}>
                  {sec.title}
                  <span className="count">{items.length}</span>
                  <ChevronDown size={14} className="chev" />
                </button>
                {isOpen &&
                  items.map((i) => (
                    <NavLink key={i.to + i.label} to={i.to} end={i.end} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                      {i.icon}
                      <span>{i.label}</span>
                    </NavLink>
                  ))}
              </div>
            )
          })}
        </nav>

        <div className="sidebar-user">
          <div className="avatar">
            {session.name.split(' ').map((x) => x[0]).slice(0, 2).join('')}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{session.name}</div>
            <div className="role">{ROLE_LABELS[role]}</div>
          </div>
          <button
            className="btn btn-ghost btn-sm"
            style={{ color: '#fff' }}
            title="Déconnexion"
            aria-label="Déconnexion"
            onClick={() => {
              logout()
              nav('/')
            }}
          >
            <LogOut size={16} />
          </button>
        </div>
      </aside>

      <div className="main">
        <div className="bandeau-confidentiel">
          <Lock size={12} />
          <span>{BANNER_TEXT}</span>
        </div>
        <header className={`topbar ${surAccueil ? 'topbar-accueil' : ''}`}>
          <div className="row">
            <button className="burger" aria-label="Ouvrir le menu" onClick={() => setOpen(true)}>
              <Menu size={22} />
            </button>
            <GlobalSearch role={role} />
            <div className="crumbs hide-mobile" style={{ marginLeft: 8 }}>
              {crumbs.map((c, i) => (
                <React.Fragment key={i}>
                  <span>/</span>
                  {i === crumbs.length - 1 ? <strong>{c}</strong> : <span>{c}</span>}
                </React.Fragment>
              ))}
            </div>
          </div>
          <div className="topbar-actions">
            <span className="chip hide-mobile">{session.org}</span>
            {APP_CONFIG.isDemo && (
              <button
                className="btn btn-ghost btn-sm"
                title="Réinitialiser les données de démonstration"
                onClick={async () => {
                  if (
                    await confirmer(
                      'Réinitialiser les données de démonstration',
                      'Toutes les saisies de cette session seront perdues et le jeu de données initial restauré.',
                      { ok: 'Réinitialiser', danger: true }
                    )
                  )
                    reset()
                }}
              >
                <RotateCcw size={16} />
              </button>
            )}
            <div style={{ position: 'relative' }}>
              <button
                className="btn btn-ghost btn-sm"
                aria-label={`Notifications (${unread} non lues)`}
                title="Notifications"
                onClick={() => setNotifOpen(!notifOpen)}
                style={{ position: 'relative' }}
              >
                <Bell size={18} />
                {unread > 0 && (
                  <span
                    style={{
                      position: 'absolute',
                      top: 2,
                      right: 2,
                      background: 'var(--red)',
                      color: '#fff',
                      borderRadius: 99,
                      fontSize: 11,
                      lineHeight: '14px',
                      minWidth: 16,
                      textAlign: 'center',
                      padding: '1px 4px',
                      fontWeight: 700
                    }}
                  >
                    {unread}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="card" style={{ position: 'absolute', right: 0, top: 40, width: 340, padding: 0, zIndex: 1060 }}>
                  <div style={{ padding: '10px 14px', borderBottom: '1px solid var(--border)', fontWeight: 700, fontSize: 13 }}>
                    Notifications
                  </div>
                  <div style={{ maxHeight: 360, overflowY: 'auto' }}>
                    {mine.map((n) => (
                      <div
                        key={n.id}
                        onClick={() => {
                          markRead(n.id)
                          if (n.lien) nav(n.lien)
                        }}
                        style={{
                          padding: '10px 14px',
                          borderBottom: '1px solid var(--border)',
                          cursor: 'pointer',
                          background: n.lu ? '#fff' : '#f0f7fb',
                          fontSize: 12.5
                        }}
                      >
                        <div>{n.text}</div>
                        <div className="muted" style={{ fontSize: 11, marginTop: 3 }}>{dateTimeFr(n.at)}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>
      <DialogHost />
      <Assistance />
    </div>
  )
}

export const RequireRole: React.FC<{ roles?: Role[]; children: React.ReactNode }> = ({ roles, children }) => {
  const session = useStore((s) => s.session)
  if (!session) return null
  if (roles && !roles.includes(session.role)) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: 40 }}>
        <ShieldCheck size={40} style={{ opacity: 0.3 }} />
        <h3 style={{ marginTop: 10 }}>Accès restreint</h3>
        <p className="muted">Votre profil ({ROLE_LABELS[session.role]}) n'a pas accès à ce module.</p>
      </div>
    )
  }
  return <>{children}</>
}
