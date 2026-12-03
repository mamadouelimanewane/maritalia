import React from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../../store'
import { Page } from '../../components/ui'
import { Parcours } from '../../components/Parcours'
import { PARCOURS_MARITALIA } from '../../data/parcours'
import { decisionsDuJour } from '../../lib/bureau'
import { fcfa } from '../../lib/format'

export default function Hub() {
  const s = useStore()
  const nav = useNavigate()
  const role = s.session!.role

  React.useEffect(() => {
    if (role === 'client') nav('/client', { replace: true })
  }, [role, nav])

  return (
    <Page
      hero
      title={role === 'dg' ? 'Tableau de bord — Direction Générale' : `Bonjour, ${s.session!.name.split(' ')[0]}`}
      subtitle="Tous les modules de l'écosystème Maritalia Digital, classés par ce que vous avez à faire."
    >
      {['dg', 'admin'].includes(role) && <BandeauDecisions />}
      <Parcours familles={PARCOURS_MARITALIA} role={role} />
    </Page>
  )
}

function BandeauDecisions() {
  const s = useStore()
  const nav = useNavigate()
  const d = decisionsDuJour(s)
  if (!d.length) return null
  const enjeux = d.reduce((a, x) => a + (x.enjeu || 0), 0)
  return (
    <button
      className="card"
      onClick={() => nav('/pilotage/bureau')}
      style={{ width: '100%', textAlign: 'left', cursor: 'pointer', borderLeft: '4px solid #be123c', marginBottom: 18 }}
    >
      <b>{d.length} décision(s) préparée(s) vous attendent au Bureau du DG</b>
      <span className="small muted"> · {fcfa(enjeux, true)} en jeu · lire et signer en quelques minutes →</span>
    </button>
  )
}
