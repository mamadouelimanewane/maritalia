import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ShieldAlert, Landmark, Award, Lock, CheckCircle2,
  Download, ArrowRight, Eye, Zap
} from 'lucide-react'
import { useStore } from '../../store'
import { Page, Card, Kpi, Badge, Tabs, Progress } from '../../components/ui'
import { Qr, verifUrl } from '../../components/Qr'
import { downloadCsv, fcfa, uid } from '../../lib/format'
import {
  computeEscrowPackage,
  evaluateSlaPerformance,
  runFraudRadar
} from '../../lib/gameChangers'

export default function ConseilBancabilite() {
  const s = useStore()
  const nav = useNavigate()
  const [tab, setTab] = useState('radar')
  const [ackedIds, setAckedIds] = useState<string[]>([])
  const [selectedCallId, setSelectedCallId] = useState(s.portCalls[0]?.id || '')

  const radar = runFraudRadar({
    portCalls: s.portCalls,
    shipQuotes: s.shipQuotes,
    transitDossiers: s.transitDossiers,
    suppliers: s.suppliers,
    dgApprovals: s.dgApprovals
  })
  const escrowPacks = s.portCalls.map(computeEscrowPackage)
  const selectedPack = escrowPacks.find((p) => p.callId === selectedCallId) || escrowPacks[0]
  const sla = evaluateSlaPerformance(s.portCalls, s.transitDossiers)
  const totalBankable = escrowPacks.reduce((a, b) => a + b.factoringAdvance85Fcfa, 0)

  const activeAlerts = radar.alerts.filter((a) => !ackedIds.includes(a.id))

  const simulateDuplicateReceipt = () => {
    const firstCall = s.portCalls[0]
    const dupRef = firstCall?.items[0]?.receiptRef || 'PAD-2026-8812'
    const targetCall = s.portCalls[1] || firstCall
    if (!targetCall) return
    s.update(
      'portCalls',
      targetCall.id,
      (c) => ({
        items: [
          ...c.items,
          {
            id: uid('IT'),
            category: 'Pilotage' as const,
            description: 'Tentative saisie doublon pièce (Test Fraud Radar)',
            pdaAmount: 950000,
            actualAmount: 950000,
            receiptRef: dupRef,
            verified: false
          }
        ]
      }),
      `Test Fraud Radar doublon ${dupRef}`
    )
    s.notify('dg', `ALERTE FRAUD RADAR : doublon détecté sur pièce ${dupRef} (950 000 FCFA bloqués)`, '/gouvernance-conseil')
    s.setToast(`Alerte Fraud Radar déclenchée instantanément sur doublon ${dupRef} !`)
  }

  const freezeAndAck = (alertId: string, title: string) => {
    setAckedIds((prev) => [...prev, alertId])
    s.log('Fraud Radar Conseil', `Blocage préventif & contrôle 4-yeux : ${title}`, alertId)
    s.setToast('Anomalie gelée et tracée au journal SHA-256 du Conseil !')
  }

  const exportBankPack = () => {
    if (!selectedPack) return
    downloadCsv(`pack_bancable_24h_${selectedPack.callId}.csv`, [
      {
        Escale: selectedPack.callId,
        SousCompte_Escrow: selectedPack.escrowIban,
        Total_FDA_FCFA: selectedPack.totalFdaFcfa,
        Avance_Recue_FCFA: selectedPack.advanceFcfa,
        Solde_Net_FCFA: selectedPack.netReceivableFcfa,
        Eligible_Escompte_24h: selectedPack.bankableEligible ? 'OUI' : 'NON',
        Avance_Bancaire_85Pct_FCFA: selectedPack.factoringAdvance85Fcfa,
        Controle_4Way: selectedPack.fourWayStatus,
        Empreinte_SHA256: selectedPack.certificateHash
      }
    ])
    s.log('Bancabilité 24h', `Export dossier escompte bancaire ${selectedPack.callId}`, selectedPack.certificateHash)
    s.setToast(`Pack Bancable 24h (${selectedPack.callId}) exporté pour la banque partenaire !`)
  }

  const exportBoardReport = () => {
    downloadCsv('maritalia_rapport_conseil_administration.csv', [
      { Indicateur: 'Score Intégrité Fraud Radar', Valeur: `${radar.scoreIntegrite}/100` },
      { Indicateur: 'Exposition Anomalies Actives (FCFA)', Valeur: radar.totalExposureFcfa },
      { Indicateur: 'Trésorerie Escomptable 24h (85 % FDA)', Valeur: totalBankable },
      { Indicateur: 'Respect SLA FDA < 48h', Valeur: `${sla.fdaUnder48hPct} %` },
      { Indicateur: 'Respect SLA BAD < 24h', Valeur: `${sla.badUnder24hPct} %` },
      { Indicateur: 'Bouclier Anti-Surestaries', Valeur: `${sla.demurrageShieldPct} %` },
      { Indicateur: 'Entrées Audit Chaînées SHA-256', Valeur: s.audit.length }
    ])
    s.setToast('Synthèse Conseil d’Administration / Commissaires aux Comptes exportée !')
  }

  return (
    <Page
      title="Cockpit Conseil, Fraud Radar & Bancabilité Escrow"
      subtitle="Bouclier financier anti-fuites (règle des 4 yeux), sous-comptes séquestres par escale avec escompte bancaire 24h et garanties contractuelles SLA."
      actions={
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <button className="btn btn-sm btn-secondary" onClick={exportBoardReport}>
            <Download size={14} /> Rapport Conseil (CSV)
          </button>
          <button className="btn btn-sm btn-danger" onClick={simulateDuplicateReceipt}>
            <Zap size={14} /> Simuler doublon reçu PAD
          </button>
        </div>
      }
    >
      <div className="grid grid-4 mb">
        <Kpi label="Score Intégrité Radar" value={`${radar.scoreIntegrite} / 100`} hint={`${activeAlerts.length} alerte(s) active(s)`} color={radar.criticalCount > 0 ? '#dc2626' : '#16a34a'} icon={<ShieldAlert size={18} />} />
        <Kpi label="Fuites / Risques détectés" value={fcfa(radar.totalExposureFcfa, true)} hint={`${radar.criticalCount} critique(s)`} color="#d97706" />
        <Kpi label="Cash Escomptable 24h" value={fcfa(totalBankable, true)} hint="85 % des FDA 4-Way vérifiés" color="#0B4F6C" icon={<Landmark size={18} />} />
        <Kpi label="Couverture SLA & Shield" value={`${sla.badUnder24hPct} %`} hint="BAD < 24h & Bouclier Surestaries" color="#20BF9F" icon={<Award size={18} />} />
      </div>

      <Tabs
        tabs={[
          { id: 'radar', label: 'Fraud Radar IA (4 Yeux)', count: activeAlerts.length },
          { id: 'escrow', label: 'Escrow & Pack Bancable 24h', count: escrowPacks.length },
          { id: 'sla', label: 'SLA Garantis & Demurrage Shield' },
          { id: 'conseil', label: 'Vue Conseil / Commissaires' }
        ]}
        active={tab}
        onChange={setTab}
      />

      {tab === 'radar' && (
        <Card title={<><ShieldAlert size={16} /> Détecteur IA d’Anomalies Financières & Blocage Décaissement</>} sub="Analyse en continu des doublons de pièces PAD, marges sous plancher 20 % et enlèvements LCL sans encaissement.">
          {activeAlerts.length === 0 ? (
            <div className="notice notice-ok">
              <CheckCircle2 size={18} />
              <div><b>Aucune anomalie active</b> — tous les contrôles 4-yeux sont conformes.</div>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 10 }}>
              {activeAlerts.map((a) => (
                <div key={a.id} className="card" style={{ padding: 14, borderLeft: `4px solid ${a.severity === 'critique' ? '#dc2626' : '#d97706'}` }}>
                  <div className="row between" style={{ flexWrap: 'wrap', gap: 8 }}>
                    <div>
                      <div className="row" style={{ gap: 6, marginBottom: 4 }}>
                        <Badge s={a.severity} />
                        <span className="chip">{a.category}</span>
                      </div>
                      <b>{a.title}</b>
                      <div className="small muted">{a.detail}</div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div className="bold" style={{ color: '#dc2626' }}>{fcfa(a.amountAtRiskFcfa)}</div>
                      <div className="row mt" style={{ gap: 6, justifyContent: 'flex-end' }}>
                        <button className="btn btn-xs btn-secondary" onClick={() => nav(a.targetRoute)}>
                          <ArrowRight size={12} /> Inspecter
                        </button>
                        <button className="btn btn-xs btn-lagoon" onClick={() => freezeAndAck(a.id, a.title)}>
                          <Lock size={12} /> Geler / Traiter
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {tab === 'escrow' && (
        <div className="grid grid-2" style={{ alignItems: 'start' }}>
          <Card title="Sous-Comptes Séquestres par Escale (Ring-Fenced Escrow)" sub="Aucune fongibilité de trésorerie entre navires — transparence totale armateur & banque.">
            <div style={{ display: 'grid', gap: 10 }}>
              {escrowPacks.map((p) => {
                const call = s.portCalls.find((c) => c.id === p.callId)
                return (
                  <button
                    key={p.callId}
                    className="card"
                    onClick={() => setSelectedCallId(p.callId)}
                    style={{
                      textAlign: 'left',
                      cursor: 'pointer',
                      borderLeft: `4px solid ${p.bankableEligible ? '#16a34a' : '#0B4F6C'}`,
                      background: selectedPack?.callId === p.callId ? '#f0f9ff' : '#fff'
                    }}
                  >
                    <div className="row between">
                      <b>{call?.vesselName} ({p.callId})</b>
                      <span className={`badge ${p.bankableEligible ? 'badge-green' : 'badge-amber'}`}>
                        {p.bankableEligible ? 'Bancable 24h' : p.netReceivableFcfa === 0 ? 'Couvert 100 %' : 'Pièces requises'}
                      </span>
                    </div>
                    <div className="mono small muted">{p.escrowIban}</div>
                    <div className="mt"><Progress value={p.coveragePct} label /></div>
                    <div className="small muted mt">Avance escomptable 85 % : <b>{fcfa(p.factoringAdvance85Fcfa)}</b></div>
                  </button>
                )
              })}
            </div>
          </Card>

          {selectedPack && (
            <Card
              title={<><Landmark size={16} /> Pack Bancable 24h — {selectedPack.callId}</>}
              sub="Dossier d'escompte / affacturage certifié pour les banques partenaires"
              right={
                <button className="btn btn-xs btn-lagoon" onClick={exportBankPack}>
                  <Download size={13} /> Export Banque CSV
                </button>
              }
            >
              <div className="grid grid-2 mb">
                <Kpi label="Solde net à financer" value={fcfa(selectedPack.netReceivableFcfa, true)} color="#0B4F6C" />
                <Kpi label="Cash mobilisable (85 %)" value={fcfa(selectedPack.factoringAdvance85Fcfa, true)} color="#16a34a" />
              </div>
              <dl className="kv mb">
                <dt>Compte Séquestre dédié</dt><dd className="mono bold">{selectedPack.escrowIban}</dd>
                <dt>Total FDA constaté</dt><dd>{fcfa(selectedPack.totalFdaFcfa)}</dd>
                <dt>Avance armateur affectée</dt><dd>{fcfa(selectedPack.advanceFcfa)} ({selectedPack.coveragePct} %)</dd>
                <dt>Statut 4-Way Match</dt><dd><Badge s={selectedPack.fourWayStatus === 'complet' ? 'conforme' : 'a_negocier'} /></dd>
              </dl>
              <div className={`notice ${selectedPack.bankableEligible ? 'notice-ok' : 'notice-warn'} mb`}>
                <div>{selectedPack.reason}</div>
              </div>
              <div className="row between" style={{ paddingTop: 10, borderTop: '1px solid var(--border)' }}>
                <div>
                  <div className="small muted">Sceau d'authenticité bancaire SHA-256</div>
                  <div className="mono">{selectedPack.certificateHash}</div>
                </div>
                <Qr value={verifUrl(selectedPack.certificateHash)} size={68} label="Certificat Banque" />
              </div>
            </Card>
          )}
        </div>
      )}

      {tab === 'sla' && (
        <Card title="Engagements Contractuels SLA & Bouclier Anti-Surestaries" sub="Transforme la traçabilité interne en promesse commerciale chiffrée pour gagner les grands comptes.">
          <div className="grid grid-3 mb">
            <Kpi label="FDA certifiés ≤ 48h" value={`${sla.fdaUnder48hPct} %`} hint="Respect SLA Consignation" color="#0B4F6C" />
            <Kpi label="BAD LCL émis ≤ 24h" value={`${sla.badUnder24hPct} %`} hint="Accéléré par DCSA eBL & Wave" color="#20BF9F" />
            <Kpi label="Exposition couverte" value={fcfa(sla.totalSurestariesProtectedFcfa, true)} hint={`Shield actif à ${sla.demurrageShieldPct} %`} color="#16a34a" />
          </div>
          <div className="notice notice-ok">
            <Award size={18} />
            <div>
              <b>Argument Commercial Maritalia Premium :</b> chaque escale ou lot corridor Dakar–Bamako bénéficie d'un suivi SLA transparent dans l'Espace Client, rendant le risque surestaries mesurable et maîtrisé.
            </div>
          </div>
        </Card>
      )}

      {tab === 'conseil' && (
        <Card title={<><Eye size={16} /> Mode Salle du Conseil &amp; Commissaires aux Comptes</>} sub="Vue consolidée en lecture contrôlée : piste d'audit immuable, visas DG et exposition financière.">
          <div className="grid grid-3 mb">
            <Kpi label="Visas DG approuvés" value={s.dgApprovals.filter((a) => a.status === 'approuve').length} color="#16a34a" />
            <Kpi label="Actes Parapheur signés" value={s.parapheur.filter((p) => p.statut === 'signe').length} color="#0B4F6C" />
            <Kpi label="Blocs Audit SHA-256" value={s.audit.length} hint="Chaînage 100 % continu" color="#7c3aed" />
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Horodatage</th><th>Direction / Acteur</th><th>Décision / Opération</th><th>Empreinte SHA-256</th></tr></thead>
              <tbody>
                {s.audit.slice(0, 8).map((a) => (
                  <tr key={a.id}>
                    <td className="small muted">{a.at.slice(0, 16).replace('T', ' ')}</td>
                    <td className="bold">{a.actor}</td>
                    <td>{a.action}</td>
                    <td className="mono" style={{ color: 'var(--ocean)' }}>{a.hash}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </Page>
  )
}
