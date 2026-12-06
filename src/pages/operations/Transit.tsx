import React, { useState } from 'react'
import {
  Ship, MessageCircle, CreditCard, AlertTriangle, ArrowRightCircle,
  Plus, MailCheck, FileCheck2, Sparkles, Zap, Search, Download, QrCode, ArrowUpRight
} from 'lucide-react'
import { useStore } from '../../store'
import { Page, Card, Kpi, Badge, Modal, Field, Tabs, useForm } from '../../components/ui'
import { Qr, verifUrl } from '../../components/Qr'
import { downloadCsv, fcfa, hash, today, uid } from '../../lib/format'
import { computeCarbonFootprint, parseMaritimeMessage } from '../../lib/innovations'
import TransitBlockers from './TransitBlockers'

export default function Transit({ initialTab = 'dossiers' }: { initialTab?: string }) {
  const s = useStore()
  const [tab, setTab] = useState(initialTab)
  const [searchQ, setSearchQ] = useState('')
  const [modeFilter, setModeFilter] = useState('Tous')
  const [waPreview, setWaPreview] = useState('')
  const [openNew, setOpenNew] = useState(false)
  const [detailId, setDetailId] = useState<string | null>(null)
  const [rawInput, setRawInput] = useState(
    'Bonjour Maritalia, devis urgent pour MV Ocean Explorer (3400 GRT) à Dakar Môle 10 : 001105 x 90, 590210 x 15.'
  )
  const { v: form, bind, reset } = useForm({
    mode: 'Maritime LCL (ECU)',
    containerOrLta: 'MSCU4918273',
    clientName: '',
    clientPhone: '+221 77 ',
    origin: 'Anvers (BE)',
    destination: 'Dakar (PAD)',
    amountDue: 450000
  })

  const createDossier = (e: React.FormEvent) => {
    e.preventDefault()
    const id = form.mode.includes('Aérien') ? `MAR-AIR-2026-${3110 + s.transitDossiers.length}` : `ECU-DKR-2026-${8845 + s.transitDossiers.length}`
    s.add('transitDossiers', {
      id,
      mode: form.mode as any,
      containerOrLta: form.containerOrLta,
      clientName: form.clientName,
      clientPhone: form.clientPhone,
      origin: form.origin,
      destination: form.destination,
      orbusRef: `ORB-2026-${44200 + s.transitDossiers.length}`,
      badStatus: 'En attente',
      stage: 'En douane ORBUS',
      demurrageDaysLeft: 5,
      demurrageDailyRate: 50000,
      amountDue: Number(form.amountDue) || 450000,
      paymentStatus: 'en_attente',
      whatsappNotified: false,
      eblRef: `DCSA-EBL-${id.slice(-4)}`,
      eblStandard: 'DCSA 3.0',
      eblStatus: 'eBL Émis',
      predictiveEta: '2026-12-05 11:00 (Prédictif)',
      iotTemp: '+20.0°C · OK',
      weightTons: 4.5,
      distanceKm: 4800,
      hash: hash(id + form.clientName)
    }, `Ouverture dossier ${id}`)
    setOpenNew(false)
    reset()
    s.setToast(`Dossier ${id} enregistré & transmis vers ORBUS + DCSA eBL`)
  }

  const advance = (id: string) => {
    const d = s.transitDossiers.find((x) => x.id === id)
    if (!d) return
    const stages: any[] = ['Manifesté', 'En douane ORBUS', 'BAD Émis', 'En livraison', 'Livré']
    const next = stages[Math.min(stages.indexOf(d.stage) + 1, stages.length - 1)]
    const bad = next === 'BAD Émis' ? 'BAD Électronique Émis' : next === 'Livré' ? 'Enlevé' : d.badStatus
    s.update('transitDossiers', id, { stage: next, badStatus: bad }, `Avancement ${id} -> ${next}`)
    s.setToast(`${id} → ${next}`)
  }

  const surrenderEbl = (id: string) => {
    s.update(
      'transitDossiers',
      id,
      { eblStatus: 'eBL Surrendu', badStatus: 'BAD Électronique Émis' },
      `Surrender DCSA eBL ${id}`
    )
    s.setToast(`DCSA eBL ${id} surrendu numériquement (3–5 jours de pli DHL économisés) !`)
  }

  const sendWa = (id: string) => {
    const d = s.transitDossiers.find((x) => x.id === id)
    if (!d) return
    s.update('transitDossiers', id, { whatsappNotified: true }, `Avis WhatsApp ${id}`)
    setWaPreview(
      `Bonjour ${d.clientName}, votre lot ${d.id} (${d.containerOrLta}) est suivi sous ORBUS ${d.orbusRef} | ETA prédictive : ${d.predictiveEta || d.stage}. Montant : ${fcfa(d.amountDue)}. Réglez via Wave/Orange Money pour libérer votre BAD électronique sans délai.`
    )
    s.setToast(`Avis d'arrivée WhatsApp envoyé à ${d.clientName}`)
  }

  const bulkRemindDemurrage = () => {
    const urgents = s.transitDossiers.filter((d) => d.demurrageDaysLeft <= 2)
    urgents.forEach((d) => s.update('transitDossiers', d.id, { whatsappNotified: true }))
    s.log('Transit WhatsApp', `Relance groupée surestaries (${urgents.length} dossiers J≤2)`)
    setWaPreview(
      urgents.map((d) => `• ${d.clientName} (${d.clientPhone}) — ${d.id} : franchise J-${d.demurrageDaysLeft} (${fcfa(d.demurrageDailyRate || 50000)}/jour)`).join('\n')
    )
    s.setToast(`${urgents.length} alerte(s) WhatsApp surestaries envoyée(s) !`)
  }

  const pay = (id: string, method: string) => {
    s.update('transitDossiers', id, { paymentStatus: 'payee', paymentMethod: method, badStatus: 'BAD Électronique Émis', stage: 'BAD Émis' }, `Paiement ${method} ${id}`)
    s.setToast(`Paiement ${method} validé → BAD Électronique libéré !`)
  }

  const convertRfq = (rfqId: string) => {
    const r = s.rfqs.find((x) => x.id === rfqId)
    if (!r) return
    if (r.serviceType === 'Transit LCL' || r.serviceType === 'Fret Aérien') {
      const id = r.serviceType === 'Fret Aérien' ? `MAR-AIR-2026-${3110 + s.transitDossiers.length}` : `ECU-DKR-2026-${8845 + s.transitDossiers.length}`
      s.add('transitDossiers', {
        id,
        mode: r.serviceType === 'Fret Aérien' ? 'Fret Aérien (AIBD)' : 'Maritime LCL (ECU)',
        containerOrLta: `RFQ-${r.id.slice(-3)}`,
        clientName: r.companyName,
        clientPhone: r.phone || '+221 77 000 00 00',
        origin: 'Europe / International',
        destination: r.port,
        orbusRef: `ORB-2026-${44300 + s.transitDossiers.length}`,
        badStatus: 'En attente',
        stage: 'En douane ORBUS',
        demurrageDaysLeft: 5,
        demurrageDailyRate: 50000,
        amountDue: r.estimatedValue || 650000,
        paymentStatus: 'en_attente',
        whatsappNotified: false,
        eblRef: `DCSA-${id.slice(-4)}`,
        eblStandard: 'DCSA 3.0',
        eblStatus: 'eBL Émis',
        predictiveEta: '2026-12-06 14:00',
        iotTemp: '+20.0°C · OK',
        weightTons: 3.5,
        distanceKm: 4700,
        hash: hash(id + r.companyName)
      }, `Conversion RFQ ${r.id} → ${id}`)
      s.update('rfqs', r.id, { status: 'devis' })
      setTab('dossiers')
      s.setToast(`RFQ ${r.id} convertie en dossier ORBUS ${id} !`)
      return
    }
    const qId = `SHP-2026-${301 + s.shipQuotes.length}`
    s.add('shipQuotes', {
      id: qId,
      vesselName: r.companyName,
      port: r.port,
      createdAt: today(),
      totalCost: Math.round((r.estimatedValue || 1800000) * 0.74),
      totalSale: r.estimatedValue || 1800000,
      marginPct: 26,
      status: 'devis',
      hash: hash(`${qId}|${r.companyName}`),
      lines: [{ impaCode: '001105', description: r.details.slice(0, 48), qty: 50, unitPrice: 36000, total: r.estimatedValue || 1800000 }]
    }, `Conversion RFQ ${r.id} → ${qId}`)
    s.update('rfqs', r.id, { status: 'devis' })
    s.setToast(`RFQ ${r.id} convertie en devis ${qId} !`)
  }

  const injectFromText = (msgId: string | null, rawText: string, senderLabel: string) => {
    const parsed = parseMaritimeMessage(rawText)
    if (parsed.detectedKind === 'ShipSupply IMPA') {
      const qId = `SHP-2026-${301 + s.shipQuotes.length}`
      const lines = parsed.impaCodes.map((c) => {
        const it = s.impaCatalog.find((x) => x.impaCode === c.impaCode)
        const price = it?.unitPrice || 18500
        return { impaCode: c.impaCode, description: it?.name || `Article IMPA ${c.impaCode}`, qty: c.qty, unitPrice: price, total: price * c.qty }
      })
      const totalSale = lines.reduce((a, b) => a + b.total, 0)
      const totalCost = Math.round(totalSale * 0.74)
      s.add('shipQuotes', {
        id: qId,
        vesselName: parsed.entityName,
        port: parsed.port,
        createdAt: today(),
        totalCost,
        totalSale,
        marginPct: 26,
        status: 'devis',
        hash: hash(`${qId}|${parsed.entityName}`),
        lines
      }, `Injection Inbox IA → ${qId}`)
      if (msgId) s.update('inboxMessages', msgId, { status: 'injecte', injectedRef: qId })
      s.setToast(`Inbox IA : Devis IMPA ${qId} créé (${fcfa(totalSale)}) sans aucune ressaisie !`)
      return
    }

    if (parsed.detectedKind === 'Consignation PDA') {
      const escId = `ESC-DKR-26-0${41 + s.portCalls.length}`
      const grtMatch = rawText.match(/(\d{3,5})\s*(?:grt|ums|gt)/i)
      const grt = Number(grtMatch?.[1] || 3200)
      s.add('portCalls', {
        id: escId,
        vesselName: parsed.entityName,
        flag: 'International',
        imo: '9854120',
        vesselType: 'Navire approché Inbox IA',
        grt,
        port: parsed.port,
        berth: 'Môle 10 / Base SSB',
        eta: '2026-12-06 08:00',
        etd: '2026-12-08 18:00',
        owner: senderLabel,
        clerk: 'Moustapha Mbodj',
        status: 'attendu',
        advanceReceived: 0,
        items: [
          { id: uid('IT'), category: 'Droits PAD', description: `Droits portuaires (${grt} GRT)`, pdaAmount: Math.round(grt * 860), actualAmount: Math.round(grt * 860), verified: false },
          { id: uid('IT'), category: 'Pilotage', description: 'Pilotage entrée / sortie', pdaAmount: Math.round(grt * 500), actualAmount: Math.round(grt * 500), verified: false },
          { id: uid('IT'), category: 'Honoraires Agence', description: 'Forfait consignation Maritalia SA', pdaAmount: 950000, actualAmount: 950000, receiptRef: `MAR-${escId}`, verified: true }
        ],
        sof: [{ id: uid('S'), time: new Date().toISOString().slice(0, 16).replace('T', ' '), label: 'Dossier ouvert automatiquement par Inbox IA (SEDNA)', by: 'Maritalia IA' }],
        hash: hash(`${escId}|${parsed.entityName}`)
      }, `Injection Inbox IA → ${escId}`)
      if (msgId) s.update('inboxMessages', msgId, { status: 'injecte', injectedRef: escId })
      s.setToast(`Inbox IA : Escale PDA ${escId} ouverte pour ${parsed.entityName} !`)
      return
    }

    const dId = `ECU-DKR-2026-${8845 + s.transitDossiers.length}`
    s.add('transitDossiers', {
      id: dId,
      mode: 'Maritime LCL (ECU)',
      containerOrLta: parsed.reference,
      clientName: parsed.entityName,
      clientPhone: '+221 77 400 10 20',
      origin: 'Rotterdam (NL)',
      destination: parsed.port,
      orbusRef: `ORB-2026-${44250 + s.transitDossiers.length}`,
      badStatus: 'En attente',
      stage: 'En douane ORBUS',
      demurrageDaysLeft: 4,
      demurrageDailyRate: 50000,
      amountDue: parsed.estimatedFcfa,
      paymentStatus: 'en_attente',
      whatsappNotified: false,
      eblRef: `DCSA-${parsed.reference}`,
      eblStandard: 'DCSA 3.0',
      eblStatus: 'eBL Émis',
      predictiveEta: '2026-12-06 10:00 (Prédictif)',
      iotTemp: '+19.5°C · OK',
      weightTons: 4.2,
      distanceKm: 4720,
      hash: hash(dId + parsed.reference)
    }, `Injection Inbox IA → ${dId}`)
    if (msgId) s.update('inboxMessages', msgId, { status: 'injecte', injectedRef: dId })
    s.setToast(`Inbox IA : Dossier ORBUS ${dId} créé automatiquement !`)
  }

  const pendingAmount = s.transitDossiers.filter((d) => d.paymentStatus === 'en_attente').reduce((a, b) => a + b.amountDue, 0)
  const alertsCount = s.transitDossiers.filter((d) => d.demurrageDaysLeft <= 2).length
  const newInbox = s.inboxMessages.filter((m) => m.status === 'nouveau').length
  const liveParsed = parseMaritimeMessage(rawInput)
  const filteredDossiers = s.transitDossiers.filter((d) => {
    const okQ = !searchQ.trim() || `${d.id} ${d.clientName} ${d.containerOrLta} ${d.orbusRef} ${d.destination}`.toLowerCase().includes(searchQ.toLowerCase())
    const okMode = modeFilter === 'Tous' || d.mode === modeFilter
    return okQ && okMode
  })
  const detailDossier = s.transitDossiers.find((d) => d.id === detailId) || null
  const detailCarbon = detailDossier ? computeCarbonFootprint(detailDossier) : null
  const showBlockers = s.session && ['transit', 'dg', 'admin'].includes(s.session.role)

  return (
    <Page
      title="Cockpit Transit ORBUS, DCSA eBL & Inbox IA (SEDNA)"
      subtitle="Commissionnaire AGR-1999-099 : dédouanement ORBUS, connaissements électroniques DCSA eBL, extraction automatique d’e-mails/PDF et encaissement Wave/OM libérant le BAD."
      actions={
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <button className="btn btn-sm btn-secondary" onClick={() => { downloadCsv('maritalia_transit_orbus.csv', s.transitDossiers); s.setToast('Dossiers ORBUS exportés en CSV !') }}>
            <Download size={14} /> CSV
          </button>
          <button className="btn btn-sm btn-lagoon" onClick={bulkRemindDemurrage}>
            <MessageCircle size={14} /> Relancer surestaries J≤2
          </button>
          <button className="btn btn-sm" onClick={() => setOpenNew(true)}><Plus size={15} /> Nouveau Dossier</button>
        </div>
      }
    >
      <div className="grid grid-4 mb">
        <Kpi label="Dossiers actifs" value={s.transitDossiers.length} hint="ECU, FCL, AIBD & Mali" color="#0B4F6C" />
        <Kpi label="Alertes surestaries" value={alertsCount} hint="Franchise ≤ 2 jours" color="#dc2626" />
        <Kpi label="Créances à encaisser" value={fcfa(pendingAmount, true)} hint="Libération BAD instantanée" color="#d97706" />
        <Kpi label="Inbox IA à injecter" value={newInbox} hint="Mails / PDF / WhatsApp" color="#20BF9F" />
      </div>

      <Tabs
        tabs={[
          { id: 'dossiers', label: 'Dossiers ORBUS & DCSA eBL', count: s.transitDossiers.length },
          ...(showBlockers ? [{ id: 'blocages', label: 'Blocages d’enlèvement' }] : []),
          { id: 'inbox', label: 'Inbox-to-ERP IA (SEDNA)', count: newInbox },
          { id: 'rfqs', label: 'Smart RFQ Entrantes', count: s.rfqs.length }
        ]}
        active={tab}
        onChange={setTab}
      />
      {showBlockers && tab === 'blocages' && <TransitBlockers />}

      {waPreview && (
        <div className="notice notice-ok mb" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <b>Aperçu notification WhatsApp Business envoyée :</b>
            <pre className="mono mt" style={{ marginTop: 4, whiteSpace: 'pre-wrap' }}>{waPreview}</pre>
          </div>
          <button className="btn btn-xs btn-secondary" onClick={() => setWaPreview('')}>Fermer</button>
        </div>
      )}

      {tab === 'dossiers' && (
        <Card>
          <div className="row mb" style={{ gap: 8, flexWrap: 'wrap' }}>
            <div className="search" style={{ flex: 1, minWidth: 220 }}>
              <Search size={14} color="#8a9bab" />
              <input value={searchQ} onChange={(e) => setSearchQ(e.target.value)} placeholder="Rechercher client, BL/LTA, conteneur ou ORBUS…" />
            </div>
            <select value={modeFilter} onChange={(e) => setModeFilter(e.target.value)} style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid var(--border)' }}>
              <option value="Tous">Tous modes</option>
              <option value="Maritime LCL (ECU)">Maritime LCL (ECU)</option>
              <option value="Maritime FCL">Maritime FCL</option>
              <option value="Fret Aérien (AIBD)">Fret Aérien (AIBD)</option>
              <option value="Corridor Mali">Corridor Mali</option>
            </select>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Réf. / Mode &amp; ETA Prédictif</th>
                  <th>Client / Conteneur</th>
                  <th>ORBUS &amp; DCSA eBL</th>
                  <th>Surestaries</th>
                  <th className="num">Montant</th>
                  <th>Paiement &amp; BAD</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredDossiers.map((d) => (
                  <tr key={d.id}>
                    <td>
                      <div className="bold">{d.id}</div>
                      <div className="small muted">{d.mode}</div>
                      {d.predictiveEta && <div className="small" style={{ color: 'var(--ocean)' }}>{d.predictiveEta}</div>}
                    </td>
                    <td>
                      <div className="bold">{d.clientName}</div>
                      <div className="small muted">{d.containerOrLta} · {d.origin} → {d.destination}</div>
                    </td>
                    <td>
                      <div className="mono">{d.orbusRef}</div>
                      <div className="row" style={{ gap: 4, marginTop: 4 }}>
                        <span className="badge badge-ocean">{d.stage}</span>
                        {d.eblStatus && (
                          <span className={`badge ${d.eblStatus === 'eBL Surrendu' ? 'badge-green' : 'badge-amber'}`}>
                            {d.eblStatus}
                          </span>
                        )}
                      </div>
                    </td>
                    <td>
                      <span className={`badge ${d.demurrageDaysLeft <= 2 ? 'badge-red' : 'badge-gray'}`}>
                        {d.demurrageDaysLeft <= 2 && <AlertTriangle size={12} />} J-{d.demurrageDaysLeft}
                      </span>
                      {d.demurrageDailyRate && <div className="small muted">{fcfa(d.demurrageDailyRate)}/j</div>}
                    </td>
                    <td className="num bold">{fcfa(d.amountDue)}</td>
                    <td>
                      <Badge s={d.paymentStatus}>{d.paymentMethod ? `Payé (${d.paymentMethod})` : 'En attente'}</Badge>
                      <div className="small muted">{d.badStatus}</div>
                    </td>
                    <td className="actions">
                      <button className="btn btn-xs btn-secondary" onClick={() => setDetailId(d.id)} title="Checklist ORBUS & QR BAD">
                        <QrCode size={13} /> Fiche
                      </button>
                      <button className="btn btn-xs btn-secondary" onClick={() => advance(d.id)}><ArrowRightCircle size={13} /> Étape+</button>
                      {d.eblStatus !== 'eBL Surrendu' && (
                        <button className="btn btn-xs btn-secondary" onClick={() => surrenderEbl(d.id)} title="Remise connaissement électronique DCSA 3.0">
                          <FileCheck2 size={13} /> Surrendre eBL
                        </button>
                      )}
                      <button className="btn btn-xs btn-lagoon" onClick={() => sendWa(d.id)}><MessageCircle size={13} /> WA</button>
                      {d.paymentStatus === 'en_attente' && (
                        <>
                          <button className="btn btn-xs" onClick={() => pay(d.id, 'Wave')}><CreditCard size={13} /> Wave</button>
                          <button className="btn btn-xs btn-sand" onClick={() => pay(d.id, 'Orange Money')}>OM</button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === 'inbox' && (
        <div style={{ display: 'grid', gap: 16 }}>
          <Card title={<><Sparkles size={16} /> File Inbox-to-ERP IA (Inspiration SEDNA / Flexport)</>} sub="Lecture et structuration automatique des e-mails, PDF BL et requêtes WhatsApp vers PDA, Devis IMPA ou ORBUS.">
            <div style={{ display: 'grid', gap: 10 }}>
              {s.inboxMessages.map((m) => {
                const parsed = parseMaritimeMessage(m.rawBody)
                return (
                  <div key={m.id} className="card" style={{ padding: 14 }}>
                    <div className="row between" style={{ marginBottom: 6 }}>
                      <div>
                        <span className="badge badge-ocean" style={{ marginRight: 6 }}>{m.channel}</span>
                        <b>{m.subject}</b>
                        <div className="small muted">De : {m.sender} · {m.receivedAt}</div>
                      </div>
                      <Badge s={m.status} />
                    </div>
                    <p className="small" style={{ margin: '6px 0 10px', color: 'var(--text-2)' }}>{m.rawBody}</p>
                    <div className="row between" style={{ paddingTop: 8, borderTop: '1px solid var(--border)', flexWrap: 'wrap', gap: 8 }}>
                      <div className="small">
                        <span className="badge badge-green" style={{ marginRight: 6 }}>IA → {parsed.detectedKind}</span>
                        <b>{parsed.summary}</b> · Est. {fcfa(parsed.estimatedFcfa)}
                      </div>
                      {m.status === 'nouveau' ? (
                        <button className="btn btn-xs" onClick={() => injectFromText(m.id, m.rawBody, m.sender)}>
                          <Zap size={12} /> Injecter en 1 clic dans Maritalia
                        </button>
                      ) : (
                        <span className="small bold" style={{ color: 'var(--green)' }}>
                          <MailCheck size={13} /> Créé : {m.injectedRef}
                        </span>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </Card>

          <Card title="Testeur d'Extraction Libre (Coller un e-mail, BL ou liste IMPA)" sub="Démontrez en direct au DG la transformation zéro-ressaisie d'un texte brut en dossier structuré.">
            <textarea
              value={rawInput}
              onChange={(e) => setRawInput(e.target.value)}
              rows={3}
              style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid var(--border)', fontFamily: 'inherit' }}
            />
            <div className="row between mt" style={{ flexWrap: 'wrap', gap: 10 }}>
              <div className="small">
                Détection live : <span className="badge badge-ocean">{liveParsed.detectedKind}</span> <b>{liveParsed.summary}</b>
              </div>
              <button className="btn btn-sm btn-lagoon" onClick={() => injectFromText(null, rawInput, 'Import Texte Libre')}>
                <Zap size={14} /> Créer le dossier / devis automatiquement
              </button>
            </div>
          </Card>
        </div>
      )}

      {tab === 'rfqs' && (
        <Card title="Demandes de Cotation Reçues (Portail MyMaritalia)">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr><th>Réf.</th><th>Service</th><th>Client</th><th>Port</th><th>Besoin</th><th>Statut</th><th>Conversion</th></tr>
              </thead>
              <tbody>
                {s.rfqs.map((r) => (
                  <tr key={r.id}>
                    <td className="bold">{r.id}</td>
                    <td><span className="badge badge-ocean">{r.serviceType}</span></td>
                    <td><div><b>{r.companyName}</b></div><div className="small muted">{r.contactName} · {r.email}</div></td>
                    <td>{r.port}</td>
                    <td className="small">{r.details}</td>
                    <td>
                      <select
                        value={r.status}
                        onChange={(e) => s.update('rfqs', r.id, { status: e.target.value as any }, `RFQ ${r.id} -> ${e.target.value}`)}
                      >
                        <option value="nouveau">Nouveau</option>
                        <option value="en_cours">En cours</option>
                        <option value="devis">Devis envoyé</option>
                        <option value="clos">Clôturé</option>
                      </select>
                    </td>
                    <td>
                      <button className="btn btn-xs" onClick={() => convertRfq(r.id)}>
                        <ArrowUpRight size={12} /> Convertir ERP
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal open={!!detailDossier} onClose={() => setDetailId(null)} title={`Fiche Douane ORBUS & BAD — ${detailDossier?.id || ''}`}>
        {detailDossier && detailCarbon && (
          <div style={{ display: 'grid', gap: 14 }}>
            <div className="row between">
              <div>
                <b>{detailDossier.clientName}</b> ({detailDossier.mode})
                <div className="small muted">{detailDossier.containerOrLta} · {detailDossier.origin} → {detailDossier.destination}</div>
              </div>
              <Badge s={detailDossier.paymentStatus}>{detailDossier.badStatus}</Badge>
            </div>
            <div className="stepper">
              {['Manifesté', 'En douane ORBUS', 'BAD Émis', 'En livraison', 'Livré'].map((st, idx) => {
                const curr = ['Manifesté', 'En douane ORBUS', 'BAD Émis', 'En livraison', 'Livré'].indexOf(detailDossier.stage)
                return <div key={st} className={`step ${idx < curr ? 'done' : idx === curr ? 'active' : ''}`} data-n={idx + 1}>{st}</div>
              })}
            </div>
            <dl className="kv">
              <dt>Référence ORBUS</dt><dd className="mono">{detailDossier.orbusRef}</dd>
              <dt>Connaissement DCSA eBL</dt><dd>{detailDossier.eblRef || 'Standard'} ({detailDossier.eblStatus || 'En cours'})</dd>
              <dt>Télémétrie IoT / ETA Prédictive</dt><dd>{detailDossier.iotTemp || 'Standard'} · {detailDossier.predictiveEta || 'En route'}</dd>
              <dt>Empreinte Carbone Scope 3</dt><dd>{detailCarbon.kgCo2e} kg CO₂e ({detailCarbon.savedVsAirKg} kg évités vs aérien)</dd>
            </dl>
            <div className="row between" style={{ paddingTop: 10, borderTop: '1px solid var(--border)' }}>
              <div>
                <div className="small muted">Empreinte BAD / Paiement SHA-256</div>
                <div className="mono">{detailDossier.hash}</div>
              </div>
              <Qr value={verifUrl(detailDossier.hash)} size={68} label="BAD QR" />
            </div>
          </div>
        )}
      </Modal>

      <Modal open={openNew} onClose={() => setOpenNew(false)} title="Nouveau Dossier Transit / Dégroupage LCL">
        <form onSubmit={createDossier} className="form-grid">
          <Field label="Mode">
            <select {...bind('mode')}>
              <option>Maritime LCL (ECU)</option>
              <option>Maritime FCL</option>
              <option>Fret Aérien (AIBD)</option>
              <option>Corridor Mali</option>
            </select>
          </Field>
          <Field label="N° Conteneur ou LTA *"><input required {...bind('containerOrLta')} /></Field>
          <Field label="Client destinataire *"><input required {...bind('clientName')} /></Field>
          <Field label="Téléphone WhatsApp"><input {...bind('clientPhone')} /></Field>
          <Field label="Origine"><input {...bind('origin')} /></Field>
          <Field label="Destination"><input {...bind('destination')} /></Field>
          <Field label="Montant à recouvrer (FCFA)"><input type="number" {...bind('amountDue')} /></Field>
          <div className="field full"><button type="submit" className="btn"><Ship size={15} /> Créer dossier ORBUS + DCSA eBL</button></div>
        </form>
      </Modal>
    </Page>
  )
}
