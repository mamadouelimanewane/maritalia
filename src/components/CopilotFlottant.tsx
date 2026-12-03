import React, { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bot, X, Send, ArrowRight, Sparkles } from 'lucide-react'
import { useStore } from '../store'
import { repondre } from '../lib/copilot'
import { Md } from './Markdown'

interface Msg {
  role: 'user' | 'bot'
  text: string
}

const SUGGESTIONS_PUBLIQUES = [
  'Quel est le statut du dossier ECU-DKR-2026-8841 ?',
  'Situation de l’escale ESC-DKR-26-041 ?',
  'Quels sont vos ports couverts et certifications ?'
]

export const CopilotFlottant: React.FC<{ connexionTo?: string }> = ({ connexionTo = '/clients/connexion' }) => {
  const s = useStore()
  const [ouvert, setOuvert] = useState(false)
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [q, setQ] = useState('')
  const [thinking, setThinking] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [msgs, thinking])

  const ask = (question: string) => {
    if (!question.trim()) return
    setMsgs((m) => [...m, { role: 'user', text: question }])
    setQ('')
    setThinking(true)
    setTimeout(() => {
      const rep = repondre(question, s, 'client')
      setMsgs((m) => [...m, { role: 'bot', text: rep.text }])
      setThinking(false)
    }, 350)
  }

  return (
    <>
      <button
        className="fab-copilot"
        onClick={() => setOuvert((o) => !o)}
        aria-label={ouvert ? "Fermer l'assistant Maritalia" : "Discuter avec l'assistant Maritalia"}
      >
        {ouvert ? (
          <X size={20} />
        ) : (
          <>
            <span className="fab-copilot-avatar">
              <Bot size={22} />
              <span className="fab-copilot-dot" />
            </span>
            <span className="fab-copilot-label">Discuter avec l’assistant</span>
          </>
        )}
      </button>
      {ouvert && (
        <div className="panneau-copilot card" role="dialog" aria-label="Assistant Maritalia">
          <div className="row" style={{ gap: 9, marginBottom: 8 }}>
            <span className="fab-copilot-avatar" style={{ position: 'static', width: 34, height: 34 }}>
              <Bot size={18} />
            </span>
            <div>
              <b style={{ fontSize: 13.5 }}>Assistant Maritalia</b>
              <div className="small muted">Tracking BL, LTA, escales & devis 24/7</div>
            </div>
          </div>
          <div style={{ flex: 1, overflowY: 'auto', maxHeight: 320 }}>
            {msgs.length === 0 && (
              <div className="small muted" style={{ padding: '2px 0 6px' }}>
                Bonjour ! Interrogez-moi sur un suivi BL/LTA, une escale au Môle 10 ou nos agréments.
                <div className="row mt" style={{ gap: 6, flexWrap: 'wrap' }}>
                  {SUGGESTIONS_PUBLIQUES.map((sg) => (
                    <button key={sg} className="btn btn-xs btn-secondary" onClick={() => ask(sg)}>
                      {sg}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {msgs.map((m, i) => (
              <div key={i} style={{ display: 'flex', justifyContent: m.role === 'user' ? 'flex-end' : 'flex-start', marginBottom: 8 }}>
                <div
                  style={{
                    maxWidth: '88%',
                    background: m.role === 'user' ? 'var(--ocean)' : 'var(--surface-2)',
                    color: m.role === 'user' ? '#fff' : 'var(--text)',
                    borderRadius: 12,
                    padding: '8px 11px'
                  }}
                >
                  <Md text={m.text} />
                </div>
              </div>
            ))}
            {thinking && (
              <div className="small muted" style={{ padding: '2px 0' }}>
                <Bot size={13} /> L’assistant réfléchit…
              </div>
            )}
            <div ref={endRef} />
          </div>
          <div className="row mt" style={{ gap: 6 }}>
            <input
              className="search"
              style={{ flex: 1 }}
              placeholder="Votre question…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && ask(q)}
            />
            <button className="btn btn-sm" onClick={() => ask(q)} aria-label="Envoyer">
              <Send size={14} />
            </button>
          </div>
          <Link to={connexionTo} className="btn btn-sm btn-secondary mt" style={{ justifyContent: 'center', fontSize: 12.5 }}>
            <Sparkles size={13} /> Se connecter à l’espace client <ArrowRight size={12} />
          </Link>
        </div>
      )}
    </>
  )
}
