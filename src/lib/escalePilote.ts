import type { PortCall, Role, ShipQuote } from '../data/seed'
import { validAmount } from './escaleCommercial'

export function devisPourEscale(quote: ShipQuote, call: PortCall) {
  return quote.vesselName.trim().toLowerCase() === call.vesselName.trim().toLowerCase() &&
    quote.port.split('(')[0].trim().toLowerCase() === call.port.split('(')[0].trim().toLowerCase()
}

export interface EscaleService {
  id: string
  label: string
  amount: number
  status: 'soumis' | 'accepte' | 'refuse' | 'livre'
  proof?: string
  supplierRef?: string
  billedAmount?: number
  quoteId?: string
  includedInPda?: boolean
  promisedAt?: string
  deliveredAt?: string
}

export interface EscaleAlternative {
  label: string
  amount: number
  eta: string
  supplier: string
}

export interface EscaleDecision {
  id: string
  kind: 'replanification' | 'urgence'
  subject: string
  reference: string
  confirmation: string
  scheduleAt?: string
  requestId?: string
  alternatives: EscaleAlternative[]
  selected?: number
  declined?: boolean
  superseded?: boolean
}

export interface UrgentPartRequest {
  id: string
  part: string
  reference: string
  deadline: string
}

export const decisionActive = (decision: EscaleDecision, schedule?: EscaleSchedule) =>
  decision.selected === undefined && !decision.declined && !decision.superseded &&
  (decision.kind === 'urgence' || decision.scheduleAt === schedule?.at)

export interface EscaleSchedule {
  at: string
  source: string
  services: { id: string; label: string; confirmedAt?: string }[]
}

export interface EscaleTask {
  id: string
  source: string
  label: string
  assignee: string
  due: string
  done?: boolean
}

export interface EscaleClaim {
  id: string
  subject: string
  facts: { time: string; label: string }[]
  references: string[]
  attachments?: ClaimAttachment[]
  at: string
}

export interface ClaimAttachment {
  name: string
  url: string
}

export interface EscalePilote {
  clientId?: string
  services: EscaleService[]
  history: { action: string; actor: string; at: string }[]
  schedule?: EscaleSchedule
  tasks?: EscaleTask[]
  claims?: EscaleClaim[]
  decisions?: EscaleDecision[]
  urgentRequests?: UrgentPartRequest[]
  departedAt?: string
  closing?: { at: string; budget: number; actual: number; advance: number; sentAt?: string }
}

export const PILOTE_ROLES: Role[] = ['consignation', 'dg', 'admin', 'client']

export function dossierEscale(call: PortCall): EscalePilote {
  return call.pilote ?? {
    clientId: call.id === 'ESC-DKR-26-041' ? 'U6' : undefined,
    services: [],
    history: []
  }
}

export function resumeEscale(call: PortCall) {
  const dossier = dossierEscale(call)
  const pending = dossier.services.filter((service) => service.status === 'soumis' || service.status === 'accepte')
  const delivered = dossier.services.filter((service) => service.status === 'livre')
  const unbilled = delivered.filter((service) => service.billedAmount !== service.amount || !service.supplierRef?.trim())
  const missing = call.items.filter((item) => item.actualAmount > 0 && (!item.receiptRef?.trim() || !item.verified))
  const budget = call.items.reduce((total, item) => total + item.pdaAmount, 0) +
    dossier.services.filter((service) => service.includedInPda).reduce((total, service) => total + service.amount, 0)
  const actual = call.items.reduce((total, item) => total + item.actualAmount, 0) +
    delivered.reduce((total, item) => total + item.amount, 0)
  const requestedOptions = (dossier.decisions ?? []).filter((item) => decisionActive(item, dossier.schedule) &&
    item.alternatives.some((option) => Date.parse(option.eta) >= Date.now()))
  return { pending, delivered, unbilled, missing, requestedOptions, budget, actual, advance: call.advanceReceived }
}

export type EscaleAction =
  | { type: 'soumettre'; id: string; label: string; amount: number; quoteId?: string }
  | { type: 'accepter' | 'refuser'; id: string }
  | { type: 'livrer'; id: string; proof: string }
  | { type: 'rapprocher'; id: string; amount: number; supplierRef: string }
  | { type: 'horaire'; time: string; source: string }
  | { type: 'confirmerHoraire'; id: string }
  | { type: 'creerTache'; task: EscaleTask }
  | { type: 'terminerTache'; id: string }
  | { type: 'contestation'; id: string; subject: string; eventIds: string[]; references: string[]; attachments?: ClaimAttachment[] }
  | { type: 'depart'; time: string }
  | { type: 'remiseCompte'; time: string }
  | { type: 'proposerOptions'; decision: EscaleDecision }
  | { type: 'deciderOption'; id: string; index?: number }
  | { type: 'demanderPiece'; request: UrgentPartRequest }
  | { type: 'cloturer' }

export function appliquerActionEscale(
  call: PortCall, action: EscaleAction,
  actor: { userId: string; name: string; role: Role }, at: string
): EscalePilote | null {
  const dossier = dossierEscale(call)
  if (dossier.closing && !['contestation', 'depart', 'remiseCompte'].includes(action.type)) return null
  const operations = actor.role === 'consignation' || actor.role === 'admin'
  const trace = (patch: Partial<EscalePilote>, description: string): EscalePilote => ({
    ...dossier, ...patch, history: [{ action: description, actor: actor.name, at }, ...dossier.history]
  })
  if (action.type === 'demanderPiece') {
    const { id, part, reference, deadline } = action.request
    if (actor.role !== 'client' || actor.userId !== dossier.clientId || !part.trim() || !reference.trim() ||
      !Number.isFinite(Date.parse(deadline)) || Date.parse(deadline) <= Date.parse(at) ||
      dossier.urgentRequests?.some((item) => item.id === id)) return null
    return trace({ urgentRequests: [...(dossier.urgentRequests ?? []), { id, part: part.trim(), reference: reference.trim(), deadline }] },
      `Pièce urgente demandée · ${part}`)
  }
  if (action.type === 'proposerOptions') {
    const { id, kind, subject, reference, confirmation, alternatives, requestId } = action.decision
    const decisions = dossier.decisions ?? []
    if (!operations || !dossier.clientId || !subject.trim() || !reference.trim() || !confirmation.trim() ||
      (kind !== 'urgence' && (kind !== 'replanification' || !dossier.schedule)) ||
      (requestId && (kind !== 'urgence' || !dossier.urgentRequests?.some((item) => item.id === requestId))) ||
      dossier.services.some((service) => service.id === id) ||
      decisions.some((decision) => decision.id === id || (!!requestId && decision.requestId === requestId &&
        (decision.selected !== undefined || (decisionActive(decision, dossier.schedule) &&
          decision.alternatives.some((option) => Date.parse(option.eta) >= Date.parse(at)))))) || alternatives.length !== 2 ||
      alternatives.some((option) => !option.label.trim() || !option.supplier.trim() ||
        !validAmount(option.amount) || !Number.isFinite(Date.parse(option.eta)) || Date.parse(option.eta) < Date.parse(at))) return null
    return trace({ decisions: [...decisions, { id, kind, subject: subject.trim(), reference: reference.trim(),
      confirmation: confirmation.trim(), alternatives, requestId, scheduleAt: dossier.schedule?.at }] }, `Options soumises · ${subject}`)
  }
  if (action.type === 'deciderOption') {
    const decisions = dossier.decisions ?? []
    const decision = decisions.find((item) => item.id === action.id)
    if (actor.role !== 'client' || actor.userId !== dossier.clientId || !decision || !decisionActive(decision, dossier.schedule)) return null
    if (action.index === undefined) return trace({ decisions: decisions.map((item) =>
      item.id === decision.id ? { ...item, declined: true } : item) }, `Options refusées · ${decision.subject}`)
    const option = decision.alternatives[action.index]
    if (!option || Date.parse(option.eta) < Date.parse(at)) return null
    return trace({
      decisions: decisions.map((item) => item.id === decision.id ? { ...item, selected: action.index } : item),
      services: [...dossier.services, { id: decision.id, label: `${decision.subject} · ${option.label}`, amount: option.amount, status: 'accepte', promisedAt: option.eta }]
    }, `Option approuvée · ${option.label}`)
  }
  if (action.type === 'depart') {
    const time = Date.parse(action.time)
    if (!operations || !Number.isFinite(time) || time > Date.parse(at) ||
      (dossier.closing?.sentAt && time > Date.parse(dossier.closing.sentAt))) return null
    return trace({ departedAt: action.time }, 'Départ réel enregistré')
  }
  if (action.type === 'remiseCompte') {
    const time = Date.parse(action.time)
    const closing = dossier.closing
    if ((actor.role !== 'dg' && actor.role !== 'admin') || !closing || closing.sentAt ||
      !Number.isFinite(time) || time < Date.parse(closing.at) || time > Date.parse(at) ||
      (dossier.departedAt && time < Date.parse(dossier.departedAt))) return null
    return trace({ closing: { ...closing, sentAt: action.time } }, 'Remise du compte à l’armateur enregistrée')
  }
  if (action.type === 'soumettre') {
    const label = action.label.trim()
    if (!operations || !dossier.clientId || !label || !Number.isSafeInteger(action.amount) || action.amount <= 0 ||
      dossier.services.some((service) => service.id === action.id || (!!action.quoteId && service.quoteId === action.quoteId))) return null
    return trace({ services: [...dossier.services, { id: action.id, label, amount: action.amount, quoteId: action.quoteId, status: 'soumis' }] }, `Devis soumis · ${label}`)
  }
  if (action.type === 'horaire') {
    const source = action.source.trim()
    if (!operations || !source || !Number.isFinite(Date.parse(action.time)) || dossier.schedule?.at === action.time) return null
    const services = [
      { id: 'quai', label: 'Créneau à quai' },
      { id: 'equipage', label: 'Transfert d’équipage' },
      { id: 'avitaillement', label: 'Avitaillement' },
      ...dossier.services.filter((service) => service.status === 'accepte').map(({ id, label }) => ({ id, label }))
    ]
    return trace({
      schedule: { at: action.time, source, services },
      decisions: dossier.decisions?.map((item) => item.kind === 'replanification' && item.selected === undefined && !item.declined
        ? { ...item, superseded: true } : item)
    }, `Horaire révisé · ${source}`)
  }
  if (action.type === 'confirmerHoraire') {
    const schedule = dossier.schedule
    if (!operations || !schedule?.services.some((item) => item.id === action.id && !item.confirmedAt)) return null
    return trace({ schedule: { ...schedule, services: schedule.services.map((item) =>
      item.id === action.id ? { ...item, confirmedAt: at } : item) } }, 'Service reconfirmé')
  }
  if (action.type === 'creerTache') {
    const task = action.task
    const tasks = dossier.tasks ?? []
    if (!operations || !task.label.trim() || !task.source.trim() || !task.assignee.trim() ||
      !Number.isFinite(Date.parse(task.due)) || tasks.some((item) => item.id === task.id || item.source === task.source)) return null
    return trace({ tasks: [...tasks, task] }, `Action attribuée · ${task.label}`)
  }
  if (action.type === 'terminerTache') {
    const tasks = dossier.tasks ?? []
    if (!operations || !tasks.some((item) => item.id === action.id && !item.done)) return null
    return trace({ tasks: tasks.map((item) => item.id === action.id ? { ...item, done: true } : item) }, 'Action terminée')
  }
  if (action.type === 'contestation') {
    const facts = call.sof.filter((item) => action.eventIds.includes(item.id)).map(({ time, label }) => ({ time, label }))
    const claims = dossier.claims ?? []
    const attachments = action.attachments ?? []
    if ((!operations && actor.role !== 'dg') || !facts.length || !action.subject.trim() ||
      attachments.length > 3 || attachments.reduce((size, file) => size + file.url.length, 0) > 700000 ||
      attachments.some((file) => !/^data:(application\/pdf|image\/(png|jpeg));base64,[a-z0-9+/=]+$/i.test(file.url)) ||
      claims.some((item) => item.id === action.id)) return null
    return trace({ claims: [...claims, { id: action.id, subject: action.subject.trim(), facts,
      references: action.references.map((item) => item.trim()).filter(Boolean), attachments, at }] }, 'Dossier de contestation préparé')
  }
  if (action.type === 'cloturer') {
    const { pending, unbilled, missing, budget, actual, advance } = resumeEscale(call)
    if ((actor.role !== 'dg' && actor.role !== 'admin') || pending.length || unbilled.length || missing.length || call.status !== 'clos' ||
      dossier.decisions?.some((decision) => decisionActive(decision, dossier.schedule) &&
        decision.alternatives.some((option) => Date.parse(option.eta) >= Date.parse(at)))) return null
    return trace({ closing: { at, budget, actual, advance } }, 'Compte final validé')
  }
  const service = dossier.services.find((item) => item.id === action.id)
  if (!service) return null
  const replace = (updated: EscaleService, label: string) =>
    trace({ services: dossier.services.map((item) => item.id === service.id ? updated : item) }, `${label} · ${service.label}`)
  if (action.type === 'livrer') {
    const proof = action.proof.trim()
    if (!operations || service.status !== 'accepte' || !proof) return null
    return replace({ ...service, status: 'livre', proof, deliveredAt: at }, 'Livraison enregistrée')
  }
  if (action.type === 'rapprocher') {
    if ((actor.role !== 'dg' && actor.role !== 'admin') || service.status !== 'livre' ||
      !service.proof || !action.supplierRef.trim() || !Number.isSafeInteger(action.amount) || action.amount < 0) return null
    return replace({ ...service, supplierRef: action.supplierRef.trim(), billedAmount: action.amount },
      action.amount === service.amount ? 'Ligne rapprochée' : 'Écart de facturation enregistré')
  }
  if (actor.role !== 'client' || actor.userId !== dossier.clientId || service.status !== 'soumis') return null
  return action.type === 'accepter'
    ? replace({ ...service, status: 'accepte' }, 'Devis approuvé')
    : replace({ ...service, status: 'refuse' }, 'Devis refusé')
}
