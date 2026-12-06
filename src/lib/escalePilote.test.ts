import { expect, it } from 'vitest'
import { PORT_CALLS, SHIP_QUOTES, TRANSIT_DOSSIERS, USERS } from '../data/seed'
import { appliquerActionEscale, devisPourEscale, resumeEscale, type EscaleAction } from './escalePilote'
import { demurrageExposure, updateTransitBlockers } from './transitBlockers'

it('relie le devis, la décision armateur, la livraison et le compte final', () => {
  const [original] = PORT_CALLS
  const actor = (role: 'client' | 'consignation' | 'dg') => {
    const user = USERS.find((entry) => entry.role === role)!
    return { ...user, userId: user.id }
  }
  const agent = actor('consignation')
  const client = actor('client')
  const direction = actor('dg')
  const at = '2026-12-04T12:00:00Z'
  const quote = { type: 'soumettre', id: 'SVC-01', label: 'Pièce urgente', amount: 125000 } as const
  const livre = { type: 'livrer', id: quote.id, proof: 'BDN-41' } as const
  const approuve = { type: 'accepter', id: quote.id } as const
  const close = { type: 'cloturer' } as const
  let call = { ...original, pilote: appliquerActionEscale(original, quote, agent, at)! }
  expect(call.pilote.services[0].status).toBe('soumis')
  expect(appliquerActionEscale(call, quote, agent, at)).toBeNull()
  expect(appliquerActionEscale(call, livre, agent, at)).toBeNull()
  expect(appliquerActionEscale(call, approuve, { ...client, userId: 'autre-client' }, at)).toBeNull()
  expect(appliquerActionEscale(call, approuve, direction, at)).toBeNull()
  const refusal = appliquerActionEscale(call, { type: 'refuser', id: quote.id }, client, at)!
  expect(resumeEscale({ ...call, pilote: refusal }).pending).toHaveLength(0)
  expect(appliquerActionEscale({ ...call, pilote: refusal }, livre, agent, at)).toBeNull()
  call = { ...call, pilote: appliquerActionEscale(call, approuve, client, at)! }
  expect(appliquerActionEscale(call, { ...livre, proof: ' ' }, agent, at)).toBeNull()
  call = { ...call, pilote: appliquerActionEscale(call, livre, agent, at)! }
  expect(appliquerActionEscale(call, livre, agent, at)).toBeNull()
  expect(resumeEscale(call).actual).toBe(resumeEscale(original).actual + quote.amount)
  expect(appliquerActionEscale(call, close, direction, at)).toBeNull()
  call = { ...call, status: 'clos' }
  expect(appliquerActionEscale(call, close, direction, at)).toBeNull()
  call = { ...call, items: call.items.map((item) => ({ ...item, verified: true })) }
  expect(appliquerActionEscale(call, close, direction, at)).toBeNull()
  const reconcile = { type: 'rapprocher', id: quote.id, amount: quote.amount, supplierRef: 'FAC-FRN-41' } as const
  expect(appliquerActionEscale(call, reconcile, client, at)).toBeNull()
  const mismatch = appliquerActionEscale(call, { ...reconcile, amount: 100000 }, direction, at)!
  expect(resumeEscale({ ...call, pilote: mismatch }).unbilled).toHaveLength(1)
  expect(appliquerActionEscale({ ...call, pilote: mismatch }, close, direction, at)).toBeNull()
  call = { ...call, pilote: appliquerActionEscale(call, reconcile, direction, at)! }
  expect(appliquerActionEscale(call, close, agent, at)).toBeNull()
  call = { ...call, pilote: appliquerActionEscale(call, close, direction, at)! }
  expect(call.pilote.closing?.actual).toBe(resumeEscale(call).actual)
  expect(call.pilote.history.map((event) => event.actor)).toEqual([direction.name, direction.name, agent.name, client.name, agent.name])
  expect(appliquerActionEscale(call, close, direction, at)).toBeNull()
})

it('invalide les confirmations à chaque changement et conserve les preuves sélectionnées', () => {
  const at = '2026-12-04T12:00:00Z'
  const original = PORT_CALLS[0]
  const agent = { role: 'consignation', userId: 'U2', name: 'Agent' } as const
  expect(devisPourEscale(SHIP_QUOTES[0], original)).toBe(true)
  let call = { ...original }
  const apply = (action: EscaleAction) => {
    const result = appliquerActionEscale(call, action, agent, at)!
    call = { ...call, pilote: result }
    return result
  }
  apply({ type: 'horaire', time: '2026-12-05T16:00:00Z', source: 'Terminal' })
  expect(apply({ type: 'confirmerHoraire', id: 'quai' }).schedule?.services[0].confirmedAt).toBe(at)
  expect(apply({ type: 'horaire', time: '2026-12-05T17:00:00Z', source: 'Terminal' }).schedule?.services[0].confirmedAt).toBeUndefined()
  const task = { id: 'A-1', source: 'EMAIL-1', label: 'Réserver véhicule', assignee: 'Agent', due: at }
  apply({ type: 'creerTache', task })
  expect(appliquerActionEscale(call, { type: 'creerTache', task }, agent, at)).toBeNull()
  expect(apply({ type: 'terminerTache', id: task.id }).tasks?.[0].done).toBe(true)
  const dossier = apply({ type: 'contestation', id: 'C-1', subject: 'Retard', eventIds: [original.sof[0].id], references: ['REF-1'] })
  expect(dossier.claims?.[0]).toMatchObject({ facts: [{ time: original.sof[0].time, label: original.sof[0].label }], references: ['REF-1'] })
})

it('ouvre puis clôt un blocage sans changer le statut portuaire et estime les surestaries', () => {
  const dossier = { ...TRANSIT_DOSSIERS[0], stage: 'Manifesté' as const, demurrageDailyRate: 25000, demurrageDaysLeft: 0 }
  const at = '2026-12-04T12:00:00Z'
  const open = updateTransitBlockers(dossier, { type: 'ouvrir', blocker: {
    id: 'B-1', reason: 'BAD manquant', owner: 'Transit', due: at, source: 'ORBUS'
  } }, at)!
  expect(open[0].resolvedAt).toBeUndefined()
  const resolved = updateTransitBlockers({ ...dossier, blockers: open }, { type: 'resoudre', id: 'B-1', resolution: 'BAD reçu' }, at)!
  expect(resolved[0]).toMatchObject({ resolvedAt: at, resolution: 'BAD reçu' })
  expect(dossier.stage).toBe('Manifesté')
  expect(demurrageExposure(dossier).projectedTomorrow).toBe(25000)
})
