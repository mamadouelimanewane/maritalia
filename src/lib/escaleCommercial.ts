import type { PortCall, Role } from '../data/seed'

export const SERVICES_ESCALE = ['Consignation', 'Avitaillement', 'Relève d’équipage', 'Pièces de rechange'] as const
export type ServiceKind = typeof SERVICES_ESCALE[number]

export interface FleetVessel {
  name: string
  imo: string
  grt: number
}

export interface FleetContract {
  id: string
  clientId: string
  name: string
  from: string
  until: string
  vessels: FleetVessel[]
  rates: Partial<Record<ServiceKind, number>>
}

export interface CallRequest {
  id: string
  clientId: string
  owner: string
  vessel: FleetVessel
  eta: string
  etd: string
  needs: ServiceKind[]
  notes: string
  contractId?: string
  quotedRates?: FleetContract['rates']
  offer?: {
    lines: { service: ServiceKind; amount: number; availability: string }[]
    validUntil: string
    issuedAt: string
    decision?: 'accepted' | 'declined'
    decidedAt?: string
    callId?: string
  }
  createdAt: string
}

export type CommercialAction =
  | { type: 'request'; vessel: FleetVessel; eta: string; etd: string; needs: ServiceKind[]; notes: string; contractId?: string }
  | { type: 'offer'; requestId: string; lines: NonNullable<CallRequest['offer']>['lines']; validUntil: string }
  | { type: 'accept' | 'decline'; requestId: string }
  | { type: 'contract'; contract: Omit<FleetContract, 'id'> }

export const COMMERCIAL_ROLES: Role[] = ['consignation', 'admin', 'dg', 'client']
export const FLEET_CONTRACTS: FleetContract[] = [{
  id: 'CADRE-PESCA', clientId: 'U6', name: 'Pesca Mediterranea · Dakar',
  from: '2026-01-01', until: '2027-12-31', vessels: [{ name: 'MV Atlantic Tuna', imo: '9348120', grt: 2450 }],
  rates: { Consignation: 850000, Avitaillement: 680000, 'Relève d’équipage': 240000 }
}]

export const validVessel = (vessel: FleetVessel) => !!vessel.name.trim() && /^\d{7}$/.test(vessel.imo) &&
  Number.isSafeInteger(vessel.grt) && vessel.grt > 0
export const activeContract = (contract: FleetContract, time: string) => {
  const date = time.slice(0, 10)
  return date >= contract.from && date <= contract.until
}
export const validService = (value: ServiceKind) => SERVICES_ESCALE.includes(value)
export const validAmount = (amount: number) => Number.isSafeInteger(amount) && amount >= 0 && amount <= 1_000_000_000

export function callFromOffer(request: CallRequest, callId: string, at: string, actor: string): PortCall {
  return {
    id: callId, vesselName: request.vessel.name, imo: request.vessel.imo, grt: request.vessel.grt,
    flag: 'À renseigner', vesselType: 'À renseigner', port: 'Dakar', berth: 'À confirmer', eta: request.eta,
    etd: request.etd, owner: request.owner, clerk: 'Consignation', status: 'attendu', advanceReceived: 0,
    items: [], sof: [], hash: '',
    pilote: {
      clientId: request.clientId,
      services: (request.offer?.lines ?? []).map((line, index) => ({
        id: `${callId}-P${index + 1}`, label: `${line.service} · ${line.availability}`,
        amount: line.amount, status: 'accepte', includedInPda: true
      })),
      history: [{ action: `Offre groupée ${request.id} acceptée`, actor, at }]
    }
  }
}
