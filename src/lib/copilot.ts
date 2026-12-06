import type { useStore } from '../store'
import type { Role } from '../data/seed'
import { fcfa } from './format'
import { auditPortCall, computeCarbonFootprint, computeKyvReport } from './innovations'
import { computeCnsclAttestation, computeEscrowPackage, runFraudRadar } from './gameChangers'

export interface CopilotReply {
  text: string
  sources: string[]
}

export function repondre(question: string, s: ReturnType<typeof useStore.getState>, role: Role): CopilotReply {
  const q = question.trim().toLowerCase()
  const isPublicOrClient = role === 'client'

  // Recherche exacte d'un dossier BL/LTA/Escale
  const dossier = s.transitDossiers.find((d) => q.includes(d.id.toLowerCase()) || q.includes(d.containerOrLta.toLowerCase()) || q.includes(d.orbusRef.toLowerCase()))
  if (dossier) {
    return {
      text:
        `📦 **Dossier ${dossier.id}** (${dossier.mode})\n` +
        `• Client : ${isPublicOrClient ? 'Protégé' : dossier.clientName} · Trajet : ${dossier.origin} → ${dossier.destination}\n` +
        `• Référence douane : **${dossier.orbusRef}** · Statut : **${dossier.stage}** (${dossier.badStatus})\n` +
        `• Franchise surestaries : **J-${dossier.demurrageDaysLeft}** · Solde : **${fcfa(dossier.amountDue)}** (${dossier.paymentStatus === 'payee' ? 'Payé' : 'En attente'}).`,
      sources: ['Transit ORBUS & ECU', dossier.id]
    }
  }

  const call = s.portCalls.find((c) => q.includes(c.id.toLowerCase()) || q.includes(c.vesselName.toLowerCase()))
  if (call) {
    const fda = call.items.reduce((a, b) => a + b.actualAmount, 0)
    return {
      text:
        `⚓ **Escale ${call.id} — ${call.vesselName}** (${call.flag}, ${call.grt} GRT)\n` +
        `• Port / Poste : ${call.port} (${call.berth}) · Boarding Clerk : ${call.clerk}\n` +
        `• ETA ${call.eta} → ETD ${call.etd}\n` +
        `• Total PDA/FDA actuel : **${fcfa(fda)}** · Avance reçue : **${fcfa(call.advanceReceived)}**.`,
      sources: ['Maritalia E-Escale', call.id]
    }
  }

  if (isPublicOrClient && (q.includes('dg') || q.includes('validation') || q.includes('audit') || q.includes('trésorerie') || q.includes('marge'))) {
    return {
      text: 'Ces informations relèvent du pilotage interne de Maritalia Group SA. Connectez-vous avec un profil interne pour y accéder, ou consultez le suivi d’un BL/LTA ou nos services portuaires.',
      sources: ['Garde-fou Portail Client']
    }
  }

  if (q.includes('fraud') || q.includes('escrow') || q.includes('bancab') || q.includes('affactur')) {
    if (isPublicOrClient) {
      return {
        text: 'Le cockpit Fraud Radar & Bancabilité Escrow est réservé à la Direction et au Conseil.',
        sources: ['Garde-fou Portail Client']
      }
    }
    const radar = runFraudRadar({
      portCalls: s.portCalls,
      shipQuotes: s.shipQuotes,
      transitDossiers: s.transitDossiers,
      suppliers: s.suppliers,
      dgApprovals: s.dgApprovals
    })
    const bankable = s.portCalls.reduce((a, c) => a + computeEscrowPackage(c).factoringAdvance85Fcfa, 0)
    return {
      text:
        `🏦 **Fraud Radar & Bancabilité Escrow :**\n` +
        `• Score intégrité : **${radar.scoreIntegrite}/100** (${radar.alerts.length} alerte(s), exposition **${fcfa(radar.totalExposureFcfa)}**)\n` +
        `• Cash escomptable sous 24h (85 % FDA vérifiés 4-Way) : **${fcfa(bankable)}**.`,
      sources: ['Cockpit Conseil & Bancabilité', 'Fraud Radar IA']
    }
  }

  if (q.includes('cnscl') || q.includes('bosiet') || q.includes('offshore') || q.includes('marpol')) {
    const cnscl = computeCnsclAttestation(s.suppliers)
    const aptes = s.offshoreCrew.filter((m) => m.status === 'apte').length
    return {
      text:
        `🛢️ **Conformité Offshore & Contenu Local CNSCL :**\n` +
        `• Part Contenu Local ISO Sénégal certifiée : **${cnscl.senegalPct} %** (${fcfa(cnscl.localIsoVol, true)})\n` +
        `• Équipages BOSIET/HUET aptes : **${aptes} / ${s.offshoreCrew.length}** · Manifestes MARPOL : **${s.marpolManifests.length}**.`,
      sources: ['Passeport Offshore & CNSCL']
    }
  }

  if (q.includes('kyv') || q.includes('sanction') || q.includes('usd') || q.includes('spoof')) {
    if (isPublicOrClient) {
      return {
        text: 'Le screening KYV est réservé aux équipes conformité & consignation Maritalia.',
        sources: ['Garde-fou Portail Client']
      }
    }
    const reports = s.aisVessels.map((v) => ({ v, r: computeKyvReport(v) }))
    const blocked = reports.filter((x) => x.r.decision === 'bloque')
    return {
      text:
        `🛡️ **Screening KYV & Protection Bancaire USD (Windward / PurpleTRAC) :**\n` +
        `• **${reports.length} navires** analysés sur l'approche Dakar.\n` +
        `• Navire(s) bloqué(s) : **${blocked.length}** (${blocked.map((b) => `${b.v.vesselName} — Score ${b.r.score}/100`).join(', ') || 'aucun'}).`,
      sources: ['Radar AIS & KYV Sanctions']
    }
  }

  if (q.includes('carbone') || q.includes('co2') || q.includes('scope') || q.includes('cbam')) {
    const totalKg = s.transitDossiers.reduce((a, d) => a + computeCarbonFootprint(d).kgCo2e, 0)
    const savedKg = s.transitDossiers.reduce((a, d) => a + computeCarbonFootprint(d).savedVsAirKg, 0)
    return {
      text:
        `🌿 **Passeport Carbone Scope 3 (GLEC / seaexplorer) :**\n` +
        `• Empreinte cumulée suivie : **${(totalKg / 1000).toFixed(2)} tCO₂e** sur ${s.transitDossiers.length} expéditions.\n` +
        `• Économie vs fret aérien pur : **${(savedKg / 1000).toFixed(2)} tCO₂e** (exportable CSV CBAM dans l'Espace Client).`,
      sources: ['Control Tower & Carbone Scope 3']
    }
  }

  if (q.includes('inbox') || q.includes('sedna') || q.includes('ebl') || q.includes('dcsa')) {
    const pendingMail = s.inboxMessages.filter((m) => m.status === 'nouveau').length
    const surrendered = s.transitDossiers.filter((d) => d.eblStatus === 'eBL Surrendu').length
    return {
      text:
        `⚡ **Automatisation Inbox-to-ERP (SEDNA) & DCSA eBL :**\n` +
        `• **${pendingMail} message(s)** en attente d'injection 1-clic dans l'ERP.\n` +
        `• **${surrendered} / ${s.transitDossiers.length} dossiers** déjà surrendus via DCSA eBL (0 attente pli papier).`,
      sources: ['Cockpit Transit ORBUS & SEDNA']
    }
  }

  if (q.includes('escale') || q.includes('navire') || q.includes('fda') || q.includes('pda') || q.includes('harborlab')) {
    const lines = s.portCalls.map((c) => {
      const fda = c.items.reduce((a, b) => a + b.actualAmount, 0)
      const rep = auditPortCall(c)
      return `• **${c.vesselName}** (${c.id}) — ${c.port} · **${fcfa(fda)}** · Audit IA : ${rep.disputedCount} écart(s)`
    })
    return {
      text: `⚓ **Situation & Audit IA HarborLab des ${s.portCalls.length} escales :**\n${lines.join('\n')}`,
      sources: ['Module E-Escale (PDA/FDA)', 'Audit IA HarborLab']
    }
  }

  if (q.includes('stock') || q.includes('impa') || q.includes('shipchand') || q.includes('avitaillement') || q.includes('môle 10')) {
    const low = s.impaCatalog.filter((i) => i.stockQty <= i.minStock)
    const caShip = s.shipQuotes.reduce((a, qx) => a + qx.totalSale, 0)
    return {
      text:
        `📦 **ShipSupply Môle 10 (ISSA SN 0003) :**\n` +
        `• Catalogue actif : **${s.impaCatalog.length} références IMPA** · Devis/commandes : **${fcfa(caShip)}**\n` +
        `• Alertes seuil critique : **${low.length}** (${low.map((x) => `${x.impaCode} ${x.name}`).join(', ') || 'aucune'}).`,
      sources: ['Module ShipSupply IMPA']
    }
  }

  if (q.includes('dg') || q.includes('décision') || q.includes('parapheur') || q.includes('trésorerie') || q.includes('cash')) {
    const pending = s.dgApprovals.filter((a) => a.status === 'en_attente')
    const sumPending = pending.reduce((a, b) => a + b.amount, 0)
    const uncollected = s.portCalls
      .filter((c) => c.status !== 'clos')
      .reduce((acc, c) => acc + Math.max(0, c.items.reduce((x, y) => x + y.actualAmount, 0) - c.advanceReceived), 0)
    return {
      text:
        `🔐 **Synthèse Direction Générale :**\n` +
        `• Demandes d’engagement en attente : **${pending.length}** pour **${fcfa(sumPending)}**\n` +
        `• Débours escales à recouvrer : **${fcfa(uncollected)}**\n` +
        `• Empreintes chaînées au journal d’audit : **${s.audit.length} entrées SHA-256**.`,
      sources: ['Bureau DG', 'Contrôle Interne', 'Journal Audit']
    }
  }

  if (q.includes('ais') || q.includes('opportunit') || q.includes('prospect') || q.includes('radar')) {
    const prospects = s.aisVessels.filter((v) => !v.assignedAgent)
    const pot = prospects.reduce((a, b) => a + b.potentialFcfa, 0)
    return {
      text:
        `📡 **Radar AIS Approche Dakar :**\n` +
        `• **${prospects.length} navires** détectés sans consignataire attribué (potentiel **${fcfa(pot)}**)\n` +
        prospects.map((v) => `• **${v.vesselName}** (${v.flag}) — ${v.distanceNm} NM · ETA ${v.etaDakar} · Score ${v.opportunityScore}/100`).join('\n'),
      sources: ['Radar Commercial AIS Dakar']
    }
  }

  if (q.includes('iso') || q.includes('qhse') || q.includes('sécurité')) {
    const open = s.qhseRecords.filter((r) => r.status !== 'clos')
    return {
      text:
        `🛡️ **Conformité Triple ISO (9001 / 14001 / 45001) :**\n` +
        `• **${s.qhseRecords.length} fiches** enregistrées, dont **${open.length} action(s) en cours**.\n` +
        s.qhseRecords.map((r) => `• ${r.id} (${r.isoStandard}) : ${r.title} [${r.status}]`).join('\n'),
      sources: ['Portail QHSE Triple ISO']
    }
  }

  return {
    text:
      `Bonjour ! Je suis **Maritalia Copilot**, votre assistant connecté à tous les modules.\n` +
      `Exemples de questions :\n` +
      `• *« Quel est l’état du dossier ECU-DKR-2026-8841 ? »*\n` +
      `• *« Situation des escales PDA/FDA ? »*\n` +
      `• *« Quels stocks IMPA sont en alerte au Môle 10 ? »*\n` +
      `• *« Quelles opportunités navires sur le Radar AIS ? »*\n` +
      `• *« Combien de décisions attendent au Bureau DG ? »*`,
    sources: ['Maritalia Digital']
  }
}
