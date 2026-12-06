import type {
  DgApproval,
  LocalSupplier,
  MarpolManifest,
  OffshoreCrewMember,
  PortCall,
  ShipQuote,
  TransitDossier
} from '../data/seed'
import { hash } from './format'
import { auditPortCall } from './innovations'

export interface FraudAlert {
  id: string
  severity: 'critique' | 'eleve' | 'modere'
  category: 'Doublon Reçu' | 'Sortie LCL Impayée' | 'Marge Sous Plancher' | 'Débours Non Justifié' | 'Contenu Local / ISO'
  title: string
  detail: string
  amountAtRiskFcfa: number
  targetRoute: string
}

export interface FraudRadarSummary {
  alerts: FraudAlert[]
  totalExposureFcfa: number
  criticalCount: number
  scoreIntegrite: number
}

/**
 * Game Changer #2: Real-time AI Fraud & Leakage Radar for Managing Director & Board of Directors.
 */
export function runFraudRadar(input: {
  portCalls: PortCall[]
  shipQuotes: ShipQuote[]
  transitDossiers: TransitDossier[]
  suppliers: LocalSupplier[]
  dgApprovals: DgApproval[]
}): FraudRadarSummary {
  const alerts: FraudAlert[] = []

  // 1. Détection de doublons de n° reçu PAD / fournisseur entre rubriques ou escales
  const seenReceipts = new Map<string, { callId: string; amount: number }>()
  for (const call of input.portCalls) {
    for (const it of call.items) {
      const ref = it.receiptRef?.trim()
      if (!ref) {
        if (it.actualAmount >= 500000) {
          alerts.push({
            id: `FRD-NO-REC-${call.id}-${it.id}`,
            severity: 'eleve',
            category: 'Débours Non Justifié',
            title: `Débours ≥ 500k sans pièce justificative (${call.id})`,
            detail: `${it.category} — ${it.description} (${it.actualAmount.toLocaleString('fr-FR')} FCFA) sans n° de reçu PAD/fournisseur.`,
            amountAtRiskFcfa: it.actualAmount,
            targetRoute: '/escales'
          })
        }
        continue
      }
      const prev = seenReceipts.get(ref)
      if (prev) {
        alerts.push({
          id: `FRD-DUP-${ref}-${call.id}`,
          severity: 'critique',
          category: 'Doublon Reçu',
          title: `Suspicion doublon pièce ${ref}`,
          detail: `Le justificatif ${ref} apparaît sur ${prev.callId} et ${call.id} — blocage décaissement 4-yeux recommandé.`,
          amountAtRiskFcfa: it.actualAmount,
          targetRoute: '/escales'
        })
      } else {
        seenReceipts.set(ref, { callId: call.id, amount: it.actualAmount })
      }
    }
  }

  // 2. Sortie LCL / BAD émis sans encaissement confirmé
  for (const d of input.transitDossiers) {
    if (d.paymentStatus === 'en_attente' && (d.badStatus !== 'En attente' || d.stage === 'BAD Émis' || d.stage === 'En livraison')) {
      alerts.push({
        id: `FRD-LCL-${d.id}`,
        severity: 'critique',
        category: 'Sortie LCL Impayée',
        title: `BAD / Enlèvement sans encaissement (${d.id})`,
        detail: `${d.clientName} : statut « ${d.stage} » avec paiement encore en attente (${d.amountDue.toLocaleString('fr-FR')} FCFA).`,
        amountAtRiskFcfa: d.amountDue,
        targetRoute: '/transit/lcl'
      })
    }
  }

  // 3. Marge ShipSupply sous plancher (20 %) sans validation DG
  for (const q of input.shipQuotes) {
    if (q.marginPct < 20) {
      alerts.push({
        id: `FRD-MRG-${q.id}`,
        severity: 'eleve',
        category: 'Marge Sous Plancher',
        title: `Marge IMPA sous plancher 20 % (${q.id})`,
        detail: `${q.vesselName} : marge à ${q.marginPct} % (< 20 %) — dérogation PIN Direction Générale requise.`,
        amountAtRiskFcfa: Math.round(q.totalSale * 0.05),
        targetRoute: '/shipsupply'
      })
    }
  }

  // 4. Sous-traitants critiques > 50 M FCFA en attente d'audit ISO
  for (const sup of input.suppliers) {
    if (!sup.isoCompliant && sup.annualVolumeFcfa >= 50000000) {
      alerts.push({
        id: `FRD-ISO-${sup.id}`,
        severity: 'modere',
        category: 'Contenu Local / ISO',
        title: `Volume élevé hors conformité ISO (${sup.name})`,
        detail: `${(sup.annualVolumeFcfa / 1e6).toFixed(0)} M FCFA/an sans certification ISO validée.`,
        amountAtRiskFcfa: Math.round(sup.annualVolumeFcfa * 0.03),
        targetRoute: '/contenu-local'
      })
    }
  }

  const totalExposureFcfa = alerts.reduce((a, b) => a + b.amountAtRiskFcfa, 0)
  const criticalCount = alerts.filter((a) => a.severity === 'critique').length
  const penalty = criticalCount * 12 + (alerts.length - criticalCount) * 4
  const scoreIntegrite = Math.max(45, 100 - penalty)

  return { alerts, totalExposureFcfa, criticalCount, scoreIntegrite }
}

export interface EscrowPackage {
  callId: string
  escrowIban: string
  totalFdaFcfa: number
  advanceFcfa: number
  netReceivableFcfa: number
  coveragePct: number
  bankableEligible: boolean
  factoringAdvance85Fcfa: number
  fourWayStatus: 'complet' | 'partiel'
  certificateHash: string
  reason: string
}

/**
 * Game Changer #1: Ring-Fenced Port Escrow Account & 24h Bankable Factoring Pack (85% advance on verified FDA).
 */
export function computeEscrowPackage(call: PortCall): EscrowPackage {
  const audit = auditPortCall(call)
  const totalFdaFcfa = audit.totalActual
  const advanceFcfa = call.advanceReceived
  const netReceivableFcfa = Math.max(0, totalFdaFcfa - advanceFcfa)
  const coveragePct = totalFdaFcfa > 0 ? Math.min(100, Math.round((advanceFcfa / totalFdaFcfa) * 100)) : 100
  const bankableEligible = netReceivableFcfa > 0 && audit.missingReceiptsCount === 0
  const factoringAdvance85Fcfa = bankableEligible ? Math.round(netReceivableFcfa * 0.85) : 0
  const suffix = call.id.replace(/[^A-Z0-9]/g, '').slice(-6).padStart(6, '0')
  const escrowIban = `SN08-MAR-${suffix}-DKR`

  const reason = netReceivableFcfa === 0
    ? 'Couvert à 100 % par avance séquestre armateur.'
    : bankableEligible
      ? `Éligible escompte bancaire 24h (85 % = ${factoringAdvance85Fcfa.toLocaleString('fr-FR')} FCFA) — 0 pièce manquante.`
      : `Non escomptable : ${audit.missingReceiptsCount} pièce(s) justificative(s) manquante(s).`

  return {
    callId: call.id,
    escrowIban,
    totalFdaFcfa,
    advanceFcfa,
    netReceivableFcfa,
    coveragePct,
    bankableEligible,
    factoringAdvance85Fcfa,
    fourWayStatus: audit.fourWayStatus,
    certificateHash: hash(`ESCROW|${call.id}|${totalFdaFcfa}|${factoringAdvance85Fcfa}`),
    reason
  }
}

export interface SlaMetrics {
  fdaUnder48hPct: number
  badUnder24hPct: number
  demurrageShieldPct: number
  totalSurestariesProtectedFcfa: number
}

/**
 * Game Changer #3: Contractual SLA Guarantees & Demurrage Shield scoring.
 */
export function evaluateSlaPerformance(portCalls: PortCall[], transitDossiers: TransitDossier[]): SlaMetrics {
  const fdaCompliant = portCalls.filter((c) => auditPortCall(c).missingReceiptsCount === 0).length
  const fdaUnder48hPct = portCalls.length ? Math.round((fdaCompliant / portCalls.length) * 100) : 100
  const badReady = transitDossiers.filter((d) => d.badStatus !== 'En attente' || d.eblStatus === 'eBL Surrendu').length
  const badUnder24hPct = transitDossiers.length ? Math.round((badReady / transitDossiers.length) * 100) : 100
  const protectedDossiers = transitDossiers.filter((d) => d.demurrageDaysLeft >= 2).length
  const demurrageShieldPct = transitDossiers.length ? Math.round((protectedDossiers / transitDossiers.length) * 100) : 100
  const totalSurestariesProtectedFcfa = transitDossiers.reduce((a, d) => a + (d.demurrageDailyRate || 50000) * 5, 0)

  return {
    fdaUnder48hPct,
    badUnder24hPct,
    demurrageShieldPct,
    totalSurestariesProtectedFcfa
  }
}

export interface ConciergeOutcome {
  intent: 'devis_impa' | 'sof_vocal' | 'tracking_wave'
  replyLocalized: string
  extractedSummary: string
  actionLabel: string
  impaCodes?: { impaCode: string; qty: number }[]
  vesselName?: string
  dossierRef?: string
}

/**
 * Game Changer #4: Multilingual WhatsApp Agentic Concierge (FR / EN / ES / IT) for captains, boarding clerks & Mali shippers.
 */
export function processWhatsAppConcierge(
  rawText: string,
  lang: 'fr' | 'en' | 'es' | 'it',
  state: { transitDossiers: TransitDossier[]; portCalls: PortCall[] }
): ConciergeOutcome {
  const txt = rawText.trim()
  const lower = txt.toLowerCase()

  const impaMatches = Array.from(txt.matchAll(/\b(\d{6})\b(?:\s*[x×*:]\s*(\d+))?/g)).map((m) => ({
    impaCode: m[1],
    qty: Math.max(1, Number(m[2] || 10))
  }))
  const vesselMatch = txt.match(/\b((?:MV|FV|AHTS|OSV)\s+[A-ZÀ-ÿa-z0-9\s-]{3,24})/i)

  // 1. Devis photo/liste IMPA capitaine
  if (impaMatches.length > 0 || lower.includes('impa') || lower.includes('provisions') || lower.includes('viveres') || lower.includes('provviste')) {
    const vesselName = vesselMatch?.[1]?.trim() || 'MV Mare Nostrum'
    const codes = impaMatches.length ? impaMatches : [{ impaCode: '001105', qty: 60 }, { impaCode: '003812', qty: 120 }]
    const labels = {
      fr: `Bonjour Commandant (${vesselName}) ✅ Liste reçue (${codes.length} références IMPA). Devis prêt en < 2 min pour livraison Môle 10 / Rade avec e-BDN tactile.`,
      en: `Hello Captain (${vesselName}) ✅ Provision list parsed (${codes.length} IMPA codes). Instant quotation ready for Dakar Mole 10 / Anchorage with digital e-BDN.`,
      es: `Hola Capitán (${vesselName}) ✅ Lista IMPA procesada (${codes.length} códigos). Cotización lista en 2 min para Dakar Muelle 10 con e-BDN táctil.`,
      it: `Buongiorno Comandante (${vesselName}) ✅ Lista IMPA acquisita (${codes.length} codici). Preventivo pronto per Dakar Molo 10 con e-BDN digitale.`
    }
    return {
      intent: 'devis_impa',
      replyLocalized: labels[lang],
      extractedSummary: `${codes.length} code(s) IMPA pour ${vesselName}`,
      actionLabel: 'Générer le devis IMPA dans ShipSupply',
      impaCodes: codes,
      vesselName
    }
  }

  // 2. Note vocale Boarding Clerk -> SOF E-Escale
  if (lower.includes('pilote') || lower.includes('quai') || lower.includes('thon') || lower.includes('berth') || lower.includes('amarr') || lower.includes('sof')) {
    const targetCall = state.portCalls[0]?.vesselName || 'MV Atlantic Tuna'
    const labels = {
      fr: `🎙️ Note vocale Boarding Clerk transcrite et horodatée pour ${targetCall} : prête à être scellée dans le Statement of Facts (E-Escale).`,
      en: `🎙️ Boarding Clerk voice note transcribed for ${targetCall}: ready to timestamp in Statement of Facts (E-Escale).`,
      es: `🎙️ Nota de voz del agente de muelle transcrita para ${targetCall}: lista para registrar en el SOF.`,
      it: `🎙️ Nota vocale del Boarding Clerk trascritta per ${targetCall}: pronta per lo Statement of Facts.`
    }
    return {
      intent: 'sof_vocal',
      replyLocalized: labels[lang],
      extractedSummary: `Événement SOF sur ${targetCall}`,
      actionLabel: 'Injecter dans le SOF E-Escale',
      vesselName: targetCall
    }
  }

  // 3. Importateur Dakar / Corridor Bamako -> Tracking + Lien Wave / BAD
  const matched =
    state.transitDossiers.find((d) => lower.includes(d.id.toLowerCase()) || lower.includes(d.containerOrLta.toLowerCase())) ||
    state.transitDossiers[0]
  const labels = {
    fr: `📦 Dossier ${matched.id} (${matched.orbusRef}) — Étape : ${matched.stage} (${matched.destination}). Reste à payer : ${matched.amountDue.toLocaleString('fr-FR')} FCFA. Lien Wave / OM prêt pour libération immédiate du BAD.`,
    en: `📦 Shipment ${matched.id} (${matched.orbusRef}) — Stage: ${matched.stage} (${matched.destination}). Balance due: ${matched.amountDue.toLocaleString('fr-FR')} FCFA. Instant Wave/OM link ready to release e-BAD.`,
    es: `📦 Expediente ${matched.id} (${matched.orbusRef}) — Estado: ${matched.stage}. Saldo: ${matched.amountDue.toLocaleString('fr-FR')} FCFA para liberar el BAD.`,
    it: `📦 Pratica ${matched.id} (${matched.orbusRef}) — Stato: ${matched.stage}. Saldo: ${matched.amountDue.toLocaleString('fr-FR')} FCFA per rilascio BAD immediato.`
  }
  return {
    intent: 'tracking_wave',
    replyLocalized: labels[lang],
    extractedSummary: `Notification client + lien Wave pour ${matched.id}`,
    actionLabel: 'Envoyer WhatsApp & déclencher lien Wave/OM',
    dossierRef: matched.id
  }
}

/**
 * Game Changer #5: CNSCL Local Content Compliance & Offshore Crew BOSIET/HUET readiness.
 */
export function computeCnsclAttestation(suppliers: LocalSupplier[]) {
  const totalVol = suppliers.reduce((a, b) => a + b.annualVolumeFcfa, 0)
  const localIsoVol = suppliers.filter((s) => s.isoCompliant).reduce((a, b) => a + b.annualVolumeFcfa, 0)
  const senegalPct = totalVol > 0 ? Number(((localIsoVol / totalVol) * 100).toFixed(1)) : 0
  return {
    totalVol,
    localIsoVol,
    senegalPct,
    compliantCount: suppliers.filter((s) => s.isoCompliant).length,
    attestationHash: hash(`CNSCL|${suppliers.length}|${localIsoVol}|${senegalPct}`),
    eligibleOilAndGas: senegalPct >= 65
  }
}

export function evaluateCrewReadiness(crew: OffshoreCrewMember[]) {
  const aptes = crew.filter((m) => m.status === 'apte').length
  const aRenouveler = crew.filter((m) => m.status === 'expire_bientot').length
  const bloques = crew.filter((m) => m.status === 'bloque').length
  return { aptes, aRenouveler, bloques, total: crew.length }
}

export function marpolSummary(manifests: MarpolManifest[]) {
  const collected = manifests.filter((m) => m.status === 'certifie').length
  const totalTons = Number(manifests.reduce((a, b) => a + b.qtyTonnes, 0).toFixed(1))
  return { collected, pending: manifests.length - collected, totalTons }
}
