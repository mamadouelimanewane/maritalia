import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Radar, Send, ShieldAlert, ShieldCheck, CheckCircle2, AlertTriangle, Lock, Anchor, Plus } from 'lucide-react'
import { useStore } from '../../store'
import { Page, Card, Kpi, Badge, Modal, Field, useForm } from '../../components/ui'
import { MapView } from '../../components/MapView'
import { Qr, verifUrl } from '../../components/Qr'
import { fcfa, hash, uid } from '../../lib/format'
import { computeKyvReport } from '../../lib/innovations'

export default function RadarAis() {
  const s = useStore()
  const nav = useNavigate()
  const [inspectId, setInspectId] = useState<string | null>(null)
  const [riskFilter, setRiskFilter] = useState<'tous' | 'approuve' | 'vigilance' | 'bloque'>('tous')
  const [openAdd, setOpenAdd] = useState(false)
  const { v: newShip, bind, reset } = useForm({
    vesselName: '',
    mmsi: '247991200',
    flag: 'Italie',
    vesselType: 'Thonier Congélateur',
    distanceNm: 38,
    potentialFcfa: 4900000,
    darkGaps: 0
  })

  const reports = s.aisVessels.map((v) => ({ vessel: v, kyv: computeKyvReport(v) }))
  const visible = riskFilter === 'tous' ? reports : reports.filter((r) => r.kyv.decision === riskFilter)
  const prospects = reports.filter((x) => !x.vessel.assignedAgent && x.kyv.decision !== 'bloque')
  const blockedCount = reports.filter((x) => x.kyv.decision === 'bloque').length
  const potential = prospects.reduce((a, b) => a + b.vessel.potentialFcfa, 0)

  const inspected = reports.find((r) => r.vessel.id === inspectId) || null

  const sendOffer = (id: string, name: string, blocked: boolean) => {
    if (blocked) {
      s.setToast(`Blocage KYV actif sur ${name} : risques sanctions / AIS détectés (protection bancaire USD).`)
      return
    }
    s.update('aisVessels', id, { outreachStatus: 'offre_envoyee' }, `Prospection AIS ${name}`)
    s.setToast(`Offre agence & avitaillement envoyée à ${name} !`)
  }

  const sealKyv = (id: string, name: string, certHash: string, decision: 'approuve' | 'vigilance' | 'bloque') => {
    s.update('aisVessels', id, { kyvDecision: decision, kyvCertificateHash: certHash }, `Scellement KYV ${name} (${decision})`)
    s.setToast(`Certificat KYV ${name} (${decision.toUpperCase()}) scellé au journal SHA-256 !`)
    setInspectId(null)
  }

  const convertToPortCall = (vId: string) => {
    const item = reports.find((r) => r.vessel.id === vId)
    if (!item || item.kyv.decision === 'bloque') return
    const v = item.vessel
    const id = `ESC-DKR-26-0${41 + s.portCalls.length}`
    s.add('portCalls', {
      id,
      vesselName: v.vesselName,
      flag: v.flag,
      imo: v.imo || '9500120',
      vesselType: v.vesselType,
      grt: 2900,
      port: 'Dakar',
      berth: 'Môle 10',
      eta: v.etaDakar,
      etd: '2026-12-06 18:00',
      owner: `Armement (${v.flag})`,
      clerk: s.session?.name || 'Moustapha Mbodj',
      status: 'attendu',
      advanceReceived: 0,
      items: [
        { id: uid('IT'), category: 'Droits PAD', description: 'Droits de port estimés Dakar', pdaAmount: 2494000, actualAmount: 2494000, verified: false },
        { id: uid('IT'), category: 'Pilotage', description: 'Pilotage entrée / sortie', pdaAmount: 1450000, actualAmount: 1450000, verified: false },
        { id: uid('IT'), category: 'Honoraires Agence', description: 'Forfait consignation Maritalia SA', pdaAmount: 950000, actualAmount: 950000, receiptRef: `MAR-${id}`, verified: true }
      ],
      sof: [{ id: uid('S'), time: new Date().toISOString().slice(0, 16).replace('T', ' '), label: `Converti depuis Radar AIS (KYV ${item.kyv.score}/100)`, by: s.session?.name || 'Radar AIS' }],
      hash: hash(`${id}|${v.vesselName}`)
    }, `Conversion AIS → ${id}`)
    s.update('aisVessels', v.id, { assignedAgent: 'Maritalia SA', outreachStatus: 'actif' })
    s.setToast(`${v.vesselName} converti en escale officielle ${id} !`)
    nav('/escales')
  }

  const addShip = (e: React.FormEvent) => {
    e.preventDefault()
    const id = `AIS-${s.aisVessels.length + 1}`
    s.add('aisVessels', {
      id,
      mmsi: newShip.mmsi,
      vesselName: newShip.vesselName,
      flag: newShip.flag,
      vesselType: newShip.vesselType,
      lat: 14.5 + (s.aisVessels.length % 4) * 0.04,
      lng: -17.7 - (s.aisVessels.length % 3) * 0.05,
      distanceNm: Number(newShip.distanceNm) || 35,
      speedKn: 11.5,
      etaDakar: '2026-12-05 15:00',
      opportunityScore: 89,
      potentialFcfa: Number(newShip.potentialFcfa) || 4900000,
      outreachStatus: 'a_prospecter',
      darkGaps: Number(newShip.darkGaps) || 0,
      spoofingRisk: Number(newShip.darkGaps) > 1 ? 'eleve' : 'faible',
      stsTransfers: 0,
      flagChanges12m: 0,
      sanctionsListMatch: false
    }, `Détection AIS ${newShip.vesselName}`)
    setOpenAdd(false)
    reset()
    s.setToast(`Navire ${newShip.vesselName} ajouté au Radar AIS & analysé KYV !`)
  }

  return (
    <Page
      title="Radar Commercial AIS & Screening KYV — Approche Dakar"
      subtitle="Détection proactive des navires approchant Dakar sans consignataire + filtrage comportemental Windward/PurpleTRAC (sanctions OFAC/UE, dark gaps AIS, spoofing GNSS, protection USD)."
      actions={<button className="btn btn-sm" onClick={() => setOpenAdd(true)}><Plus size={14} /> Simuler détection AIS</button>}
    >
      <div className="grid grid-4 mb">
        <Kpi label="Navires surveillés" value={s.aisVessels.length} color="#0B4F6C" icon={<Radar size={18} />} />
        <Kpi label="Opportunités éligibles" value={prospects.length} hint="KYV conforme / vigilance" color="#d97706" />
        <Kpi label="Alertes blocage KYV" value={blockedCount} hint="Protection clearing USD" color="#dc2626" icon={<ShieldAlert size={18} />} />
        <Kpi label="Potentiel sécurisé" value={fcfa(potential, true)} color="#16a34a" />
      </div>

      <Card title="Positionnement AIS Temps Réel & Risque Sanctions (Dakar / Môle 10)" className="mb">
        <MapView
          center={[14.52, -17.72]}
          zoom={9}
          legend={[
            { label: 'Opportunité éligible', color: '#d97706' },
            { label: 'Client actif Maritalia', color: '#16a34a' },
            { label: 'Bloqué KYV (Sanctions / Spoofing)', color: '#dc2626' },
            { label: 'Implantation Maritalia', color: '#0B4F6C' }
          ]}
          points={[
            ...reports.map(({ vessel: v, kyv }) => ({
              id: v.id,
              lat: v.lat,
              lng: v.lng,
              color: kyv.decision === 'bloque' ? '#dc2626' : v.assignedAgent ? '#16a34a' : '#d97706',
              radius: 9,
              label: `${v.vesselName} (${v.distanceNm} NM)`,
              popup: (
                <div>
                  <b>{v.vesselName}</b> ({v.flag})
                  <div className="small">{v.vesselType} · ETA {v.etaDakar}</div>
                  <div className="small">Score KYV : <b>{kyv.score}/100</b> ({kyv.decision})</div>
                  <div className="small bold">Potentiel : {fcfa(v.potentialFcfa)}</div>
                </div>
              )
            })),
            ...s.ports.slice(0, 2).map((p) => ({
              id: p.id,
              lat: p.lat,
              lng: p.lng,
              color: '#0B4F6C',
              radius: 7,
              label: p.name
            }))
          ]}
        />
      </Card>

      <Card
        title="File de Prospection & Diligence KYV (Know Your Vessel)"
        sub="Aucun mandat d'agence n'est émis sans contrôle des coupures AIS, transferts STS et listes sanctions."
        right={
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            {(['tous', 'approuve', 'vigilance', 'bloque'] as const).map((k) => (
              <button
                key={k}
                className={`btn btn-xs ${riskFilter === k ? '' : 'btn-secondary'}`}
                onClick={() => setRiskFilter(k)}
              >
                {k === 'tous' ? 'Tous' : k === 'approuve' ? 'Éligibles' : k === 'vigilance' ? 'Vigilance' : 'Bloqués'}
              </button>
            ))}
          </div>
        }
      >
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Navire / MMSI</th>
                <th>Pavillon &amp; Type</th>
                <th>Distance / ETA</th>
                <th>Conformité KYV &amp; USD</th>
                <th className="num">Potentiel</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {visible.map(({ vessel: v, kyv }) => {
                const blocked = kyv.decision === 'bloque'
                return (
                  <tr key={v.id}>
                    <td>
                      <b>{v.vesselName}</b>
                      <div className="mono small muted">MMSI {v.mmsi} · IMO {v.imo || '—'} · Score comm. {v.opportunityScore}/100</div>
                    </td>
                    <td>{v.flag} · {v.vesselType}</td>
                    <td>
                      <div>{v.distanceNm} NM · {v.speedKn} nds</div>
                      <div className="small muted">{v.etaDakar}</div>
                    </td>
                    <td>
                      <div className="row" style={{ gap: 6 }}>
                        <Badge s={kyv.decision} />
                        <span className="mono small">{kyv.score}/100</span>
                      </div>
                      <div className="small muted">
                        {kyv.usdBankSafe ? 'Clearing USD sûr' : 'Risque gel bancaire USD'} · Dark gaps : {v.darkGaps || 0}
                      </div>
                    </td>
                    <td className="num bold">{fcfa(v.potentialFcfa)}</td>
                    <td className="actions">
                      <button className="btn btn-xs btn-secondary" onClick={() => setInspectId(v.id)}>
                        <ShieldCheck size={12} /> Audit KYV
                      </button>
                      {v.assignedAgent ? (
                        <span className="badge badge-green">{v.assignedAgent}</span>
                      ) : (
                        <>
                          {v.outreachStatus === 'a_prospecter' ? (
                            <button
                              className={`btn btn-xs ${blocked ? 'btn-danger' : ''}`}
                              onClick={() => sendOffer(v.id, v.vesselName, blocked)}
                            >
                              {blocked ? <Lock size={12} /> : <Send size={12} />} {blocked ? 'Bloqué' : 'Offre 1-clic'}
                            </button>
                          ) : (
                            <Badge s={v.outreachStatus} />
                          )}
                          {!blocked && (
                            <button className="btn btn-xs btn-lagoon" onClick={() => convertToPortCall(v.id)}>
                              <Anchor size={12} /> Ouvrir PDA
                            </button>
                          )}
                        </>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={!!inspected} onClose={() => setInspectId(null)} title={`Rapport KYV (Know Your Vessel) — ${inspected?.vessel.vesselName || ''}`}>
        {inspected && (
          <div style={{ display: 'grid', gap: 14 }}>
            <div className="row between">
              <div>
                <div className="small muted">IMO {inspected.vessel.imo || '—'} · MMSI {inspected.vessel.mmsi} · {inspected.vessel.flag}</div>
                <div style={{ fontSize: 22, fontWeight: 800, color: inspected.kyv.decision === 'bloque' ? '#dc2626' : '#0B4F6C' }}>
                  Score Conformité KYV : {inspected.kyv.score} / 100
                </div>
              </div>
              <Badge s={inspected.kyv.decision} />
            </div>

            <div style={{ display: 'grid', gap: 8 }}>
              {inspected.kyv.checks.map((chk, i) => (
                <div
                  key={i}
                  className={`notice ${chk.ok ? 'notice-ok' : 'notice-warn'}`}
                  style={{ alignItems: 'flex-start', justifyContent: 'space-between' }}
                >
                  <div className="row" style={{ gap: 8 }}>
                    {chk.ok ? <CheckCircle2 size={16} color="#16a34a" /> : <AlertTriangle size={16} color="#dc2626" />}
                    <div>
                      <b>{chk.label}</b>
                      <div className="small">{chk.detail}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="row between" style={{ paddingTop: 10, borderTop: '1px solid var(--border)' }}>
              <div>
                <div className="small muted">Empreinte Certificat KYV (Opposable Majors Oil &amp; Gas / Banques)</div>
                <div className="mono">{inspected.kyv.certificateHash}</div>
              </div>
              <Qr value={verifUrl(inspected.kyv.certificateHash)} size={68} label="Certificat KYV" />
            </div>

            <div className="row end" style={{ gap: 8 }}>
              <button className="btn btn-sm btn-secondary" onClick={() => setInspectId(null)}>Fermer</button>
              <button
                className="btn btn-sm"
                onClick={() => sealKyv(inspected.vessel.id, inspected.vessel.vesselName, inspected.kyv.certificateHash, inspected.kyv.decision)}
              >
                <ShieldCheck size={14} /> Sceller Certificat KYV (SHA-256)
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={openAdd} onClose={() => setOpenAdd(false)} title="Simuler une détection Radar AIS">
        <form onSubmit={addShip} className="form-grid">
          <Field label="Nom du navire *"><input required {...bind('vesselName')} placeholder="Ex: MV Atlantic Breeze" /></Field>
          <Field label="MMSI"><input required {...bind('mmsi')} /></Field>
          <Field label="Pavillon"><input {...bind('flag')} /></Field>
          <Field label="Type"><input {...bind('vesselType')} /></Field>
          <Field label="Distance (NM)"><input type="number" {...bind('distanceNm')} /></Field>
          <Field label="Potentiel (FCFA)"><input type="number" {...bind('potentialFcfa')} /></Field>
          <Field label="Coupures AIS (dark gaps)"><input type="number" min={0} max={5} {...bind('darkGaps')} /></Field>
          <div className="field full">
            <button type="submit" className="btn btn-sm"><Radar size={14} /> Injecter &amp; Calculer Score KYV</button>
          </div>
        </form>
      </Modal>
    </Page>
  )
}
