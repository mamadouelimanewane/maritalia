import React, { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowRight, ShieldCheck, Globe } from 'lucide-react'
import { useStore } from '../store'
import { ROLE_LABELS, type Role, type User } from '../data/seed'

export interface EntreePortailProps {
  badge: string
  titre: React.ReactNode
  description: string
  stats: { valeur: string; libelle: string }[]
  comptes: User[]
  rolesAutorises?: Role[]
  messageRefus?: string
  defautEmail: string
  defautMotDePasse: string
  destination: (role: Role) => string
  lienPublic?: boolean
}

export const EntreePortail: React.FC<EntreePortailProps> = ({
  badge,
  titre,
  description,
  stats,
  comptes,
  rolesAutorises,
  messageRefus,
  defautEmail,
  defautMotDePasse,
  destination,
  lienPublic = true
}) => {
  const login = useStore((s) => s.login)
  const logout = useStore((s) => s.logout)
  const nav = useNavigate()
  const [sp] = useSearchParams()
  const suite = sp.get('suite')
  const [email, setEmail] = useState(defautEmail)
  const [pwd, setPwd] = useState(defautMotDePasse)
  const [err, setErr] = useState('')
  const [profils, setProfils] = useState(false)

  const submit = (e?: React.FormEvent) => {
    e?.preventDefault()
    const r = login(email, pwd)
    if (!r.ok) {
      setErr(r.error || '')
      return
    }
    const role = useStore.getState().session?.role as Role
    if (rolesAutorises && !rolesAutorises.includes(role)) {
      logout()
      setErr(messageRefus || 'Ce compte ne correspond pas à ce portail.')
      return
    }
    const dest = destination(role)
    nav(suite && (!rolesAutorises || suite.startsWith(dest.split('/').slice(0, 2).join('/'))) ? suite : dest)
  }

  return (
    <div className="portail-entree">
      <section className="pe-gauche">
        <span className="pe-badge">
          <Globe size={14} /> {badge}
        </span>
        <h1>{titre}</h1>
        <p>{description}</p>
        <div className="pe-stats">
          {stats.map((s) => (
            <div key={s.libelle}>
              <b>{s.valeur}</b>
              <span>{s.libelle}</span>
            </div>
          ))}
        </div>
        {lienPublic && (
          <a href="/public" className="pe-lien">
            <Globe size={15} /> Consulter le portail public & tracking sans compte <ArrowRight size={14} />
          </a>
        )}
      </section>

      <section className="pe-droite">
        <form className="pe-form" onSubmit={submit}>
          <span className="pe-shield">
            <ShieldCheck size={26} />
          </span>
          <h2>Espace sécurisé</h2>
          <p className="pe-sub">Identifiez-vous pour accéder au portail Maritalia Digital.</p>
          <div className="field">
            <label htmlFor="login-email">Adresse e-mail professionnelle</label>
            <input id="login-email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="field" style={{ marginTop: 12 }}>
            <label htmlFor="login-pwd">Mot de passe</label>
            <input id="login-pwd" autoComplete="current-password" type="password" value={pwd} onChange={(e) => setPwd(e.target.value)} />
          </div>
          {err && <div className="pe-err">{err}</div>}
          <button className="btn pe-cta">
            Accéder au portail <ArrowRight size={15} />
          </button>
          <button type="button" className="pe-toggle" onClick={() => setProfils((v) => !v)} aria-expanded={profils}>
            {profils ? 'Masquer les profils de démonstration' : 'Choisir un profil de démonstration'}
          </button>
          {profils && (
            <div className="pe-profils">
              {comptes.map((u) => (
                <button
                  type="button"
                  key={u.id}
                  onClick={() => {
                    setEmail(u.email)
                    setPwd(u.password)
                    setErr('')
                  }}
                >
                  <span>
                    <b>{ROLE_LABELS[u.role]}</b>
                    <span className="muted">{u.name}</span>
                  </span>
                  <span className="mono">{u.email}</span>
                </button>
              ))}
            </div>
          )}
          <p className="pe-note">Démonstrateur confidentiel — proposition digitale pour Maritalia Group SA. Données fictives de démonstration.</p>
        </form>
      </section>
    </div>
  )
}
