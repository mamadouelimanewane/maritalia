import { useState } from 'react'
import { MessageCircle, Mic, Send, Zap, CheckCircle2, Globe } from 'lucide-react'
import { useStore } from '../../store'
import { Page, Card, Kpi } from '../../components/ui'
import { fcfa, hash, today, uid } from '../../lib/format'
import { processWhatsAppConcierge } from '../../lib/gameChangers'

const PRESETS: { label: string; lang: 'fr' | 'en' | 'es' | 'it'; text: string }[] = [
  {
    label: '🇮🇹 Capitaine Thonier (Liste IMPA)',
    lang: 'it',
    text: 'Buongiorno Maritalia, provviste urgenti per MV Mare Nostrum Molo 10: 001105 x 100 kg carne, 003812 x 180 acqua.'
  },
  {
    label: '🎙️ Note Vocale Boarding Clerk Quai',
    lang: 'fr',
    text: 'Note vocale Môle 10 : Pilote débarqué 01h50, fin débarquement thons cale 2, tout est amarré pour départ.'
  },
  {
    label: '📦 Importateur Bamako (Suivi & Wave)',
    lang: 'fr',
    text: 'Bonjour, où est mon dossier ECU-DKR-2026-8841 ? Je veux le lien Wave pour payer et récupérer le BAD.'
  },
  {
    label: '🇬🇧 Offshore Supply Master (Provisions)',
    lang: 'en',
    text: 'Hi Maritalia, urgent IMPA provisions for AHTS Teranga Offshore: 174101 x 4 drums SAE 40 and 330101 x 15 lifejackets.'
  }
]

export default function WhatsappConcierge() {
  const s = useStore()
  const [lang, setLang] = useState<'fr' | 'en' | 'es' | 'it'>('fr')
  const [text, setText] = useState(PRESETS[0].text)
  const [executedLogs, setExecutedLogs] = useState<{ at: string; action: string }[]>([])

  const outcome = processWhatsAppConcierge(text, lang, {
    transitDossiers: s.transitDossiers,
    portCalls: s.portCalls
  })

  const executeAction = () => {
    const timeStr = new Date().toISOString().slice(11, 16)
    if (outcome.intent === 'devis_impa') {
      const codes = outcome.impaCodes || [{ impaCode: '001105', qty: 60 }]
      const lines = codes.map((c) => {
        const it = s.impaCatalog.find((x) => x.impaCode === c.impaCode)
        const price = it?.unitPrice || 18500
        return { impaCode: c.impaCode, description: it?.name || `IMPA ${c.impaCode}`, qty: c.qty, unitPrice: price, total: price * c.qty }
      })
      const totalSale = lines.reduce((a, b) => a + b.total, 0)
      const qId = `SHP-2026-${301 + s.shipQuotes.length}`
      s.add('shipQuotes', {
        id: qId,
        vesselName: outcome.vesselName || 'Navire WhatsApp',
        port: 'Dakar (Môle 10)',
        createdAt: today(),
        totalCost: Math.round(totalSale * 0.74),
        totalSale,
        marginPct: 26,
        status: 'devis',
        hash: hash(`${qId}|WA`),
        lines
      }, `Concierge WhatsApp → Devis ${qId}`)
      setExecutedLogs((prev) => [{ at: timeStr, action: `Devis IMPA ${qId} créé (${fcfa(totalSale)}) pour ${outcome.vesselName}` }, ...prev])
      s.setToast(`WhatsApp Concierge : Devis ${qId} généré et envoyé au capitaine !`)
      return
    }

    if (outcome.intent === 'sof_vocal') {
      const call = s.portCalls[0]
      if (!call) return
      s.update('portCalls', call.id, (c) => ({
        sof: [{ id: uid('S'), time: new Date().toISOString().slice(0, 16).replace('T', ' '), label: `[Vocal WhatsApp] ${text.slice(0, 90)}`, by: s.session?.name || 'Boarding Clerk' }, ...c.sof]
      }), `Note vocale WhatsApp → SOF ${call.id}`)
      setExecutedLogs((prev) => [{ at: timeStr, action: `Événement SOF horodaté sur ${call.vesselName} (${call.id})` }, ...prev])
      s.setToast(`Note vocale transcrite et scellée dans le SOF de ${call.vesselName} !`)
      return
    }

    const dId = outcome.dossierRef || s.transitDossiers[0]?.id
    if (dId) {
      s.update('transitDossiers', dId, { whatsappNotified: true }, `Concierge WhatsApp → ${dId}`)
      setExecutedLogs((prev) => [{ at: timeStr, action: `Lien Wave/OM + Statut ORBUS envoyé via WhatsApp sur ${dId}` }, ...prev])
      s.setToast(`Réponse multilingue + lien Wave envoyés sur ${dId} !`)
    }
  }

  return (
    <Page
      title="WhatsApp Agentic Concierge Multilingue & Note Vocale Quai"
      subtitle="Zéro application à installer : commandants (FR/EN/ES/IT), Boarding Clerks Môle 10 et importateurs Mali interagissent directement via WhatsApp."
    >
      <div className="grid grid-3 mb">
        <Kpi label="Langues natives gérées" value="FR · EN · ES · IT" color="#25d366" icon={<Globe size={18} />} />
        <Kpi label="Délai moyen devis IMPA" value="< 2 min" hint="Vs 4h en traitement manuel" color="#0B4F6C" icon={<MessageCircle size={18} />} />
        <Kpi label="Actions exécutées" value={executedLogs.length} hint="Injectées dans l'ERP" color="#20BF9F" icon={<Mic size={18} />} />
      </div>

      <div className="grid grid-2" style={{ alignItems: 'start' }}>
        <Card title={<><MessageCircle size={16} /> Simulateur Message / Audio WhatsApp Entrant</>}>
          <div className="row wrap mb" style={{ gap: 6 }}>
            {PRESETS.map((p) => (
              <button
                key={p.label}
                className="btn btn-xs btn-secondary"
                onClick={() => {
                  setLang(p.lang)
                  setText(p.text)
                }}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="row between mb" style={{ gap: 10 }}>
            <span className="small bold">Langue de réponse souhaitée :</span>
            <select value={lang} onChange={(e) => setLang(e.target.value as any)} style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid var(--border)' }}>
              <option value="fr">Français</option>
              <option value="en">English</option>
              <option value="es">Español</option>
              <option value="it">Italiano</option>
            </select>
          </div>
          <textarea
            rows={4}
            value={text}
            onChange={(e) => setText(e.target.value)}
            style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid var(--border)', fontFamily: 'inherit' }}
          />
          <button className="btn mt" style={{ width: '100%', justifyContent: 'center' }} onClick={executeAction}>
            <Zap size={15} /> {outcome.actionLabel}
          </button>
        </Card>

        <Card title={<><Send size={16} /> Réponse Automatique &amp; Action ERP</>} sub={`Intention détectée : ${outcome.extractedSummary}`}>
          <div className="notice notice-ok mb" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 6 }}>
            <div className="small bold">Aperçu bulle WhatsApp Business envoyée au destinataire :</div>
            <div style={{ fontSize: 13.5, lineHeight: 1.5 }}>{outcome.replyLocalized}</div>
          </div>

          <div className="small bold mb">Journal des injections terrain :</div>
          {executedLogs.length === 0 ? (
            <div className="small muted">Cliquez sur le bouton d'action à gauche pour injecter le message dans ShipSupply, E-Escale SOF ou Transit ORBUS.</div>
          ) : (
            <div style={{ display: 'grid', gap: 8 }}>
              {executedLogs.map((l, idx) => (
                <div key={idx} className="row small" style={{ gap: 8, color: 'var(--green)' }}>
                  <CheckCircle2 size={14} />
                  <span><b>{l.at}</b> — {l.action}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </Page>
  )
}
