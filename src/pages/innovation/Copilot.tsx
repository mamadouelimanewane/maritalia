import { useState } from 'react'
import { Bot, Send } from 'lucide-react'
import { useStore } from '../../store'
import { Page, Card } from '../../components/ui'
import { Md } from '../../components/Markdown'
import { repondre } from '../../lib/copilot'

const SUGGESTIONS = [
  'Synthèse Fraud Radar & cash escomptable Escrow ?',
  'Score Contenu Local CNSCL & équipages BOSIET ?',
  'Situation et Audit IA HarborLab des escales ?',
  'Screening KYV & navires bloqués sanctions USD ?',
  'Inbox SEDNA & connaissements DCSA eBL ?',
  'Empreinte Carbone Scope 3 des dossiers ?'
]

export default function Copilot() {
  const s = useStore()
  const role = s.session!.role
  const [q, setQ] = useState('')
  const [msgs, setMsgs] = useState<{ role: 'user' | 'bot'; text: string; sources?: string[] }[]>([
    {
      role: 'bot',
      text: 'Bonjour ! Je suis **Maritalia Copilot**, connecté en direct aux données E-Escale, ShipSupply IMPA, Transit ORBUS, QHSE Triple ISO et Radar AIS. Posez votre question ci-dessous.',
      sources: ['Maritalia Digital']
    }
  ])

  const send = (question: string) => {
    if (!question.trim()) return
    const rep = repondre(question, s, role)
    setMsgs((m) => [...m, { role: 'user', text: question }, { role: 'bot', text: rep.text, sources: rep.sources }])
    setQ('')
  }

  return (
    <Page title="Maritalia Copilot (Assistant IA)" subtitle="Interroge l’ensemble des modules Maritalia en langage naturel et cite ses sources.">
      <Card>
        <div className="row wrap mb" style={{ gap: 6 }}>
          {SUGGESTIONS.map((sg) => (
            <button key={sg} className="btn btn-xs btn-secondary" onClick={() => send(sg)}>
              {sg}
            </button>
          ))}
        </div>

        <div style={{ display: 'grid', gap: 12, maxHeight: 420, overflowY: 'auto', padding: 12, background: 'var(--surface-2)', borderRadius: 12 }}>
          {msgs.map((m, i) => (
            <div key={i} style={{ display: 'flex', justifyContent: m.role === 'user' ? 'flex-end' : 'flex-start' }}>
              <div
                style={{
                  maxWidth: '82%',
                  background: m.role === 'user' ? 'var(--ocean)' : '#fff',
                  color: m.role === 'user' ? '#fff' : 'var(--text)',
                  border: m.role === 'user' ? 'none' : '1px solid var(--border)',
                  borderRadius: 12,
                  padding: '10px 14px'
                }}
              >
                <Md text={m.text} />
                {m.sources && (
                  <div className="row mt" style={{ gap: 6, marginTop: 8 }}>
                    {m.sources.map((src) => (
                      <span key={src} className="chip" style={{ fontSize: 11 }}>{src}</span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="row mt" style={{ gap: 8 }}>
          <div className="search" style={{ flex: 1 }}>
            <Bot size={16} color="var(--ocean)" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && send(q)}
              placeholder="Posez une question sur une escale, un BL, un code IMPA ou un indicateur…"
            />
          </div>
          <button className="btn" onClick={() => send(q)}>
            <Send size={15} /> Envoyer
          </button>
        </div>
      </Card>
    </Page>
  )
}
