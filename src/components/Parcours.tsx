import React from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { useStore } from '../store'
import type { Famille, Carte } from '../data/parcours'
import type { Role } from '../data/seed'

const visible = (c: Carte, role: Role) => !c.roles || c.roles.includes(role)

export const CarteParcours: React.FC<{ carte: Carte; couleur: string; connexionTo: string }> = ({ carte, couleur, connexionTo }) => {
  const connecte = useStore((s) => !!s.session)
  const to = connecte ? carte.to : `${connexionTo}?suite=${encodeURIComponent(carte.to)}`
  return (
    <Link to={to} className="pc" style={{ ['--pc' as string]: couleur }}>
      {carte.nouveau && <span className="pc-new">Nouveau</span>}
      <span className="pc-ic">{carte.icon}</span>
      <h3>{carte.titre}</h3>
      <p>{carte.desc}</p>
      <span className="pc-go">
        Accéder <ArrowRight size={14} />
      </span>
    </Link>
  )
}

export const Parcours: React.FC<{
  familles: Famille[]
  role: Role
  tout?: boolean
  decalage?: number
  connexionTo?: string
}> = ({ familles, role, tout, decalage = 0, connexionTo = '/connexion' }) => (
  <div className="parcours">
    {familles
      .map((f) => ({ ...f, cartes: tout ? f.cartes : f.cartes.filter((c) => visible(c, role)) }))
      .filter((f) => f.cartes.length > 0)
      .map((f, i) => (
        <section key={f.titre} className="pf">
          <header className="pf-head" style={{ ['--pc' as string]: f.couleur }}>
            <h2>
              {i + 1 + decalage}. {f.titre}
            </h2>
          </header>
          <div className="pf-grid">
            {f.cartes.map((c, j) => (
              <CarteParcours
                key={c.to + c.titre}
                carte={c}
                couleur={f.palette?.[j % f.palette.length] || f.couleur}
                connexionTo={connexionTo}
              />
            ))}
          </div>
        </section>
      ))}
  </div>
)
