import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { LifeBuoy, X, Bot, MessageCircle, Phone, Mail, Calculator } from 'lucide-react'
import { useStore } from '../store'

export const Assistance: React.FC = () => {
  const [ouvert, setOuvert] = useState(false)
  const nav = useNavigate()
  const role = useStore((s) => s.session?.role)
  if (!role) return null
  const isClient = role === 'client'
  const liens = [
    { icon: <Bot size={16} />, titre: 'Maritalia Copilot', desc: 'Interroger les modules en direct', action: () => nav('/copilot') },
    isClient
      ? { icon: <Calculator size={16} />, titre: 'Simulateur PDA', desc: 'Estimer un coût d’escale à Dakar', action: () => nav('/simulateur') }
      : { icon: <MessageCircle size={16} />, titre: 'Canal WhatsApp LCL', desc: 'Avis d’arrivée & relances clients', action: () => nav('/transit/lcl') }
  ]

  return (
    <>
      <button
        className="fab-aide"
        aria-label={ouvert ? "Fermer l'assistance" : "Ouvrir l'assistance"}
        onClick={() => setOuvert((o) => !o)}
        title="Besoin d'aide ?"
      >
        {ouvert ? <X size={20} /> : <LifeBuoy size={20} />}
      </button>
      {ouvert && (
        <div className="panneau-aide card" role="dialog" aria-label="Assistance">
          <h3 style={{ fontSize: 14.5, marginBottom: 2 }}>Assistance Maritalia</h3>
          <p className="small muted" style={{ marginBottom: 10 }}>
            {isClient ? 'Permanence maritime & consignation 24/7.' : 'Support interne Maritalia Digital.'}
          </p>
          {liens.map((l) => (
            <button
              key={l.titre}
              className="ligne-aide"
              onClick={() => {
                l.action()
                setOuvert(false)
              }}
            >
              <span className="ic">{l.icon}</span>
              <span>
                <b>{l.titre}</b>
                <span className="small muted">{l.desc}</span>
              </span>
            </button>
          ))}
          <div className="small muted mt" style={{ lineHeight: 1.8, borderTop: '1px solid var(--border)', paddingTop: 8 }}>
            <div><Phone size={12} /> +221 33 849 48 48 / +221 77 637 04 82</div>
            <div><Mail size={12} /> {isClient ? 'clients.maritime@maritaliagroup.com' : 'maritalia@maritaliagroup.com'}</div>
          </div>
        </div>
      )}
    </>
  )
}
