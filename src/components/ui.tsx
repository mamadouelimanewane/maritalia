import React, { useEffect, useState, useId } from 'react'
import { X, Inbox, Search as SearchIcon } from 'lucide-react'
import { useStore } from '../store'

export const Page: React.FC<{
  title: React.ReactNode
  subtitle?: string
  actions?: React.ReactNode
  hero?: boolean
  children: React.ReactNode
}> = ({ title, subtitle, actions, hero, children }) => {
  const long = !hero && !!subtitle && subtitle.length > 120
  const [more, setMore] = useState(false)
  return (
    <div>
      <div className={hero ? 'page-hero' : 'page-head'}>
        <div style={{ minWidth: 0, flex: 1 }}>
          <h1>{title}</h1>
          {subtitle && <p className={long && !more ? 'clamp1' : ''}>{subtitle}</p>}
          {long && (
            <button className="more" onClick={() => setMore(!more)}>
              {more ? 'Réduire' : 'En savoir plus'}
            </button>
          )}
        </div>
        {actions && <div className="actions">{actions}</div>}
      </div>
      {children}
    </div>
  )
}

export const Card: React.FC<{
  title?: React.ReactNode
  sub?: string
  right?: React.ReactNode
  children: React.ReactNode
  style?: React.CSSProperties
  className?: string
}> = ({ title, sub, right, children, style, className }) => (
  <div className={`card ${className || ''}`} style={style}>
    {(title || right) && (
      <div className="card-title">
        <div>
          <h3>{title}</h3>
          {sub && <div className="sub">{sub}</div>}
        </div>
        {right}
      </div>
    )}
    {children}
  </div>
)

export const Kpi: React.FC<{ label: string; value: React.ReactNode; hint?: string; color?: string; icon?: React.ReactNode }> = ({
  label,
  value,
  hint,
  color,
  icon
}) => (
  <div className="kpi" style={{ ['--kpi-color' as any]: color }}>
    {icon && <div className="icon">{icon}</div>}
    <div className="label">{label}</div>
    <div className="value">{value}</div>
    {hint && <div className="hint">{hint}</div>}
  </div>
)

const BADGE_MAP: Record<string, string> = {
  attendu: 'amber',
  en_cours: 'ocean',
  fda_en_cours: 'violet',
  clos: 'green',
  devis: 'amber',
  commande: 'blue',
  livre: 'green',
  en_attente: 'amber',
  payee: 'green',
  approuve: 'green',
  rejete: 'red',
  nouveau: 'blue',
  conforme: 'green',
  mineure: 'amber',
  majeure: 'red',
  ouvert: 'red',
  a_prospecter: 'amber',
  offre_envoyee: 'blue',
  actif: 'green',
  surveillance: 'amber',
  vigilance: 'amber',
  bloque: 'red',
  injecte: 'green',
  ecart_favorable: 'green',
  a_negocier: 'amber',
  non_justifie: 'red',
  critique: 'red',
  eleve: 'amber',
  modere: 'ocean',
  apte: 'green',
  expire_bientot: 'amber',
  certifie: 'green'
}

const LABELS: Record<string, string> = {
  attendu: 'Attendu',
  en_cours: 'En cours',
  fda_en_cours: 'FDA à clôturer',
  clos: 'Clôturé',
  devis: 'Devis envoyé',
  commande: 'Commandé',
  livre: 'Livré e-BDN',
  en_attente: 'En attente',
  payee: 'Payé',
  approuve: 'Approuvé DG',
  rejete: 'Rejeté',
  nouveau: 'Nouveau',
  conforme: 'Conforme',
  mineure: 'Mineure',
  majeure: 'Majeure',
  ouvert: 'Ouvert',
  a_prospecter: 'À prospecter',
  offre_envoyee: 'Offre envoyée',
  actif: 'Actif',
  surveillance: 'Surveillance',
  vigilance: 'Vigilance KYV',
  bloque: 'Bloqué KYV',
  injecte: 'Injecté ERP',
  ecart_favorable: 'Écart favorable',
  a_negocier: 'À négocier',
  non_justifie: 'Pièce manquante',
  critique: 'Critique',
  eleve: 'Risque élevé',
  modere: 'À surveiller',
  apte: 'Apte Offshore',
  expire_bientot: 'Expire ≤ 7j',
  certifie: 'Certifié MARPOL'
}

export const label = (s: string) => LABELS[s] || s

export const Badge: React.FC<{ s: string; children?: React.ReactNode }> = ({ s, children }) => (
  <span className={`badge badge-${BADGE_MAP[s] || 'gray'}`}>{children ?? label(s)}</span>
)

export const Modal: React.FC<{
  open: boolean
  onClose: () => void
  title: string
  children: React.ReactNode
  footer?: React.ReactNode
  wide?: boolean
}> = ({ open, onClose, title, children, footer, wide }) => {
  useEffect(() => {
    if (!open) return
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className={`modal ${wide ? 'wide' : ''}`} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>{title}</h3>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  )
}

export const Field: React.FC<{ label: string; help?: string; full?: boolean; children: React.ReactNode }> = ({
  label,
  help,
  full,
  children
}) => {
  const id = useId()
  const child =
    React.isValidElement(children) && typeof children.type === 'string' && ['input', 'select', 'textarea'].includes(children.type)
      ? React.cloneElement(children as React.ReactElement<any>, { id: (children.props as any).id || id })
      : children
  const forId = child !== children ? (children as any).props.id || id : undefined
  return (
    <div className={`field ${full ? 'full' : ''}`}>
      <label htmlFor={forId}>{label}</label>
      {child}
      {help && <span className="help">{help}</span>}
    </div>
  )
}

export const Empty: React.FC<{ text: string }> = ({ text }) => (
  <div className="empty">
    <Inbox size={36} />
    <div>{text}</div>
  </div>
)

export const Search: React.FC<{ value: string; onChange: (v: string) => void; placeholder?: string }> = ({
  value,
  onChange,
  placeholder
}) => (
  <div className="search">
    <SearchIcon size={15} color="#8a9bab" />
    <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder || 'Rechercher…'} />
  </div>
)

export const Tabs: React.FC<{ tabs: { id: string; label: string; count?: number }[]; active: string; onChange: (id: string) => void }> = ({
  tabs,
  active,
  onChange
}) => (
  <div className="tabs">
    {tabs.map((t) => (
      <button key={t.id} className={`tab ${active === t.id ? 'active' : ''}`} onClick={() => onChange(t.id)}>
        {t.label}
        {t.count != null && <span className="muted"> ({t.count})</span>}
      </button>
    ))}
  </div>
)

export const Progress: React.FC<{ value: number; color?: 'ocean' | 'sand' | 'red' | ''; label?: boolean }> = ({
  value,
  color = '',
  label: showLabel
}) => (
  <div className="row" style={{ gap: 8 }}>
    <div className={`progress ${color}`} style={{ flex: 1 }}>
      <div style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
    {showLabel && (
      <span className="small bold" style={{ minWidth: 36, textAlign: 'right' }}>
        {Math.round(value)} %
      </span>
    )}
  </div>
)

export const Notice: React.FC<{ kind?: 'info' | 'warn' | 'ok' | 'danger' | 'demo'; children: React.ReactNode }> = ({
  kind = 'info',
  children
}) =>
  kind === 'demo' ? (
    <details className="notice notice-demo">
      <summary>Démonstrateur — hypothèses et version de production</summary>
      <div className="notice-body">{children}</div>
    </details>
  ) : (
    <div className={`notice notice-${kind}`}>{children}</div>
  )

export const Toast: React.FC = () => {
  const toast = useStore((s) => s.toast)
  const setToast = useStore((s) => s.setToast)
  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToast(null), 3500)
      return () => clearTimeout(t)
    }
  }, [toast, setToast])
  if (!toast) return null
  return <div className="toast" role="status" aria-live="polite">{toast}</div>
}

export const Stepper: React.FC<{ steps: string[]; current: number }> = ({ steps, current }) => (
  <div className="stepper">
    {steps.map((s, i) => (
      <div key={s} className={`step ${i < current ? 'done' : i === current ? 'active' : ''}`} data-n={i + 1}>
        {s}
      </div>
    ))}
  </div>
)

export const useForm = <T extends Record<string, any>>(init: T) => {
  const [v, setV] = useState<T>(init)
  const bind = <K extends keyof T>(k: K) => ({
    value: v[k] ?? '',
    onChange: (e: React.ChangeEvent<any>) => setV({ ...v, [k]: e.target.type === 'number' ? Number(e.target.value) : e.target.value })
  })
  return { v, setV, bind, reset: () => setV(init) }
}
