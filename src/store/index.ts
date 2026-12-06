import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import * as S from '../data/seed'
import { hash, nowIso, uid } from '../lib/format'
import { appliquerActionEscale, devisPourEscale, type EscaleAction } from '../lib/escalePilote'
import { updateTransitBlockers, type TransitBlockerAction } from '../lib/transitBlockers'
import { activeContract, callFromOffer, FLEET_CONTRACTS, validAmount, validService, validVessel,
  type CallRequest, type CommercialAction, type FleetContract } from '../lib/escaleCommercial'

export interface Session {
  userId: string
  name: string
  email: string
  role: S.Role
  org: string
  zone?: string
}

interface Collections {
  users: S.User[]
  ports: S.PortSite[]
  portCalls: S.PortCall[]
  impaCatalog: S.ImpaItem[]
  shipQuotes: S.ShipQuote[]
  transitDossiers: S.TransitDossier[]
  rfqs: S.RfqRequest[]
  qhseRecords: S.QhseRecord[]
  dgApprovals: S.DgApproval[]
  parapheur: S.ParapheurEntry[]
  aisVessels: S.AisVessel[]
  inboxMessages: S.InboxMessage[]
  suppliers: S.LocalSupplier[]
  formations: S.Formation[]
  offshoreCrew: S.OffshoreCrewMember[]
  marpolManifests: S.MarpolManifest[]
  audit: S.AuditEntry[]
  notifications: S.NotificationItem[]
  callRequests: CallRequest[]
  fleetContracts: FleetContract[]
}

type CollKey = keyof Collections

interface State extends Collections {
  session: Session | null
  toast: string | null
  version: number
  login: (email: string, password: string) => { ok: boolean; error?: string }
  logout: () => void
  setToast: (t: string | null) => void
  agirEscale: (id: string, action: EscaleAction) => boolean
  agirBlocageTransit: (id: string, action: TransitBlockerAction) => boolean
  agirCommercial: (action: CommercialAction) => boolean
  add: <K extends CollKey>(coll: K, item: Collections[K][number], label?: string) => void
  update: <K extends CollKey>(
    coll: K,
    id: string,
    patch: Partial<Collections[K][number]> | ((it: Collections[K][number]) => Partial<Collections[K][number]>),
    label?: string
  ) => void
  remove: (coll: CollKey, id: string, label?: string) => void
  log: (module: string, action: string, cible?: string) => void
  notify: (to: S.Role | 'all', text: string, lien?: string) => void
  markRead: (id: string) => void
  reset: () => void
}

const SEED_VERSION = 4

export const seed = (): Collections => ({
  users: S.USERS,
  ports: S.PORTS,
  portCalls: S.PORT_CALLS,
  impaCatalog: S.IMPA_CATALOG,
  shipQuotes: S.SHIP_QUOTES,
  transitDossiers: S.TRANSIT_DOSSIERS,
  rfqs: S.RFQS,
  qhseRecords: S.QHSE_RECORDS,
  dgApprovals: S.DG_APPROVALS,
  parapheur: [],
  aisVessels: S.AIS_VESSELS,
  inboxMessages: S.MARITIME_INBOX,
  suppliers: S.SUPPLIERS,
  formations: S.FORMATIONS,
  offshoreCrew: S.OFFSHORE_CREW,
  marpolManifests: S.MARPOL_MANIFESTS,
  audit: [...S.INITIAL_AUDIT].reverse(),
  notifications: S.INITIAL_NOTIFICATIONS,
  callRequests: [],
  fleetContracts: FLEET_CONTRACTS
})

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      ...seed(),
      session: null,
      toast: null,
      version: SEED_VERSION,

      login: (email, password) => {
        const u = get().users.find((x) => x.email.toLowerCase() === email.trim().toLowerCase() && x.password === password)
        if (!u) return { ok: false, error: 'Identifiants invalides. Utilisez un profil de démonstration.' }
        set({ session: { userId: u.id, name: u.name, email: u.email, role: u.role, org: u.org, zone: u.zone } })
        get().log('Auth', 'Connexion portail', u.role)
        return { ok: true }
      },

      logout: () => set({ session: null }),
      setToast: (toast) => set({ toast }),

      agirCommercial: (action) => {
        const { session, callRequests, fleetContracts, users, portCalls, log, setToast } = get()
        const at = nowIso()
        const fail = (message: string) => {
          setToast(message)
          return false
        }
        const complete = (label: string, id: string) => {
          log('Offres d’escale', label, id)
          setToast(label)
          return true
        }
        if (!session) return fail('Connectez-vous pour traiter une offre.')
        const operations = session.role === 'consignation' || session.role === 'admin'
        if (action.type === 'contract') {
          const { clientId, name, from, until, vessels, rates } = action.contract
          if (!operations || !users.some((user) => user.id === clientId && user.role === 'client') || !name.trim() ||
            !Number.isFinite(Date.parse(from)) || !Number.isFinite(Date.parse(until)) || from > until ||
            !vessels.length || !vessels.every(validVessel) || new Set(vessels.map((vessel) => vessel.imo)).size !== vessels.length ||
            !Object.keys(rates).length || Object.values(rates).some((amount) => !validAmount(amount))) {
            return fail('Vérifiez le client, les dates, les navires et les tarifs du contrat.')
          }
          const id = uid('CADRE')
          set({ fleetContracts: [...fleetContracts, { ...action.contract, name: name.trim(), id }] })
          return complete('Contrat-cadre enregistré', id)
        }
        if (action.type === 'request') {
          const contract = fleetContracts.find((item) => item.id === action.contractId && item.clientId === session.userId &&
            activeContract(item, action.eta))
          const savedVessel = contract?.vessels.find((item) => item.imo === action.vessel.imo)
          const vessel = savedVessel ?? action.vessel
          const eta = Date.parse(action.eta)
          const etd = Date.parse(action.etd)
          if (session.role !== 'client' || !validVessel(vessel) || !Number.isFinite(eta) || !Number.isFinite(etd) ||
            eta < Date.parse(at) || etd <= eta || (action.contractId && !savedVessel) ||
            !action.needs.length || !action.needs.every(validService) || new Set(action.needs).size !== action.needs.length) {
            return fail('Vérifiez le navire, la fenêtre d’escale et les services demandés.')
          }
          const id = uid('DEM')
          set({ callRequests: [{
            id, clientId: session.userId, owner: session.org.split(' / ')[0], vessel: { ...vessel, name: vessel.name.trim() },
            eta: action.eta, etd: action.etd, needs: action.needs, notes: action.notes.trim(),
            contractId: contract?.id, quotedRates: contract && { ...contract.rates }, createdAt: at
          }, ...callRequests] })
          return complete('Demande d’escale enregistrée', id)
        }
        const request = callRequests.find((item) => item.id === action.requestId)
        if (!request) return fail('Demande introuvable.')
        const offer = request.offer
        const replaceRequest = (updated: CallRequest) => callRequests.map((item) => item.id === request.id ? updated : item)
        if (action.type === 'offer') {
          const expiry = Date.parse(action.validUntil)
          if (!operations || offer?.decision === 'accepted' || !Number.isFinite(expiry) ||
            expiry <= Date.parse(at) || expiry > Date.parse(request.eta) ||
            action.lines.length !== request.needs.length || !request.needs.every((service) =>
              action.lines.filter((line) => line.service === service && validAmount(line.amount) && !!line.availability.trim()).length === 1)) {
            return fail('Confirmez un prix et une disponibilité par service. La validité doit précéder l’arrivée.')
          }
          set({ callRequests: replaceRequest({ ...request, offer: {
            lines: action.lines, issuedAt: at, validUntil: action.validUntil
          } }) })
          return complete('Offre groupée soumise à l’armateur', request.id)
        }
        if (session.role !== 'client' || request.clientId !== session.userId || !offer || offer.decision ||
          Date.parse(offer.validUntil) <= Date.parse(at)) return fail('Cette offre est arrivée à échéance ou a déjà été traitée.')
        if (action.type === 'decline') {
          set({ callRequests: replaceRequest({ ...request, offer: { ...offer, decision: 'declined', decidedAt: at } }) })
          return complete('Offre refusée', request.id)
        }
        const callId = uid('ESC-DKR')
        const call = callFromOffer(request, callId, at, session.name)
        set({
          portCalls: [{ ...call, hash: hash(callId) }, ...portCalls],
          callRequests: replaceRequest({ ...request, offer: { ...offer, decision: 'accepted', decidedAt: at, callId } })
        })
        return complete('Offre acceptée et dossier d’escale créé', callId)
      },

      agirBlocageTransit: (id, action) => {
        const { session, transitDossiers, update, setToast } = get()
        const dossier = transitDossiers.find((item) => item.id === id)
        const blockers = dossier && (session?.role === 'transit' || session?.role === 'admin')
          ? updateTransitBlockers(dossier, action, nowIso()) : null
        if (!blockers) {
          setToast('Impossible de modifier ce blocage avec les informations fournies.')
          return false
        }
        const label = action.type === 'ouvrir' ? 'Blocage d’enlèvement enregistré' : 'Blocage d’enlèvement levé'
        update('transitDossiers', id, { blockers }, label)
        setToast(label)
        return true
      },

      agirEscale: (id, action) => {
        const { session, portCalls, shipQuotes, update, log, setToast } = get()
        const call = portCalls.find((item) => item.id === id)
        if (action.type === 'soumettre' && action.quoteId) {
          const { quoteId } = action
          const quote = call && shipQuotes.find((item) => item.id === quoteId && devisPourEscale(item, call))
          if (!quote || portCalls.some((item) => item.pilote?.services.some((service) => service.quoteId === quote.id))) {
            setToast('Ce devis ShipSupply est indisponible pour cette escale.')
            return false
          }
          action = { ...action, amount: quote.totalSale, label: `Avitaillement ${quote.id}` }
        }
        if (action.type === 'livrer') {
          const { id: serviceId } = action
          const linkedQuote = call?.pilote?.services.find((service) => service.id === serviceId)?.quoteId
          if (linkedQuote) {
            const quote = shipQuotes.find((item) => item.id === linkedQuote && item.status === 'livre')
            if (!quote) {
              setToast('Enregistrez d’abord la livraison dans ShipSupply.')
              return false
            }
            action = { ...action, proof: quote.hash || quote.id }
          }
        }
        const pilote = call && session ? appliquerActionEscale(call, action, session, nowIso()) : null
        if (!pilote) {
          setToast('Cette action est indisponible pour ce dossier ou ce profil.')
          return false
        }
        update('portCalls', id, { pilote })
        log('Maritalia Escale', pilote.history[0].action, id)
        setToast(pilote.history[0].action)
        return true
      },

      add: (coll, item, label) => {
        set((s) => ({ [coll]: [item, ...(s[coll] as any[])] } as any))
        if (label) get().log(String(coll), label, (item as any).id)
      },

      update: (coll, id, patch, label) => {
        set((s) => ({
          [coll]: (s[coll] as any[]).map((x) => (x.id === id ? { ...x, ...(typeof patch === 'function' ? patch(x) : patch) } : x))
        }) as any)
        if (label) get().log(String(coll), label, id)
      },

      remove: (coll, id, label) => {
        set((s) => ({ [coll]: (s[coll] as any[]).filter((x) => x.id !== id) }) as any)
        if (label) get().log(String(coll), label, id)
      },

      log: (module, action, cible) => {
        const s = get()
        const prev = s.audit[0]?.hash || '0000000000000000'
        const at = nowIso()
        const actor = s.session?.name || 'Visiteur'
        const role = s.session?.role || 'client'
        const entry: S.AuditEntry = {
          id: uid('AUD'),
          at,
          actor,
          role,
          module,
          action,
          target: cible,
          prevHash: prev,
          hash: hash(`${prev}|${at}|${actor}|${module}|${action}|${cible || ''}`)
        }
        set((st) => ({ audit: [entry, ...st.audit].slice(0, 120) }))
      },

      notify: (to, text, lien) => {
        const n: S.NotificationItem = { id: uid('N'), at: nowIso(), to, text, lu: false, lien }
        set((s) => ({ notifications: [n, ...s.notifications].slice(0, 50) }))
      },

      markRead: (id) =>
        set((s) => ({ notifications: s.notifications.map((n) => (n.id === id ? { ...n, lu: true } : n)) })),

      reset: () => {
        const sess = get().session
        set({ ...seed(), session: sess, toast: 'Données de démonstration réinitialisées', version: SEED_VERSION })
      }
    }),
    {
      name: 'maritalia-digital-v1',
      version: SEED_VERSION,
      migrate: (persisted: any, v) => {
        const base = seed()
        if (v !== SEED_VERSION || !persisted || typeof persisted !== 'object') {
          return { ...base, session: persisted?.session || null, version: SEED_VERSION }
        }
        return {
          ...base,
          ...persisted,
          callRequests: Array.isArray(persisted.callRequests) ? persisted.callRequests : base.callRequests,
          fleetContracts: Array.isArray(persisted.fleetContracts) ? persisted.fleetContracts : base.fleetContracts,
          inboxMessages: Array.isArray(persisted.inboxMessages) ? persisted.inboxMessages : base.inboxMessages,
          offshoreCrew: Array.isArray(persisted.offshoreCrew) ? persisted.offshoreCrew : base.offshoreCrew,
          marpolManifests: Array.isArray(persisted.marpolManifests) ? persisted.marpolManifests : base.marpolManifests,
          version: SEED_VERSION
        }
      }
    }
  )
)
