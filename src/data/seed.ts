import { hash, sha256 } from '../lib/format'
import type { EscalePilote } from '../lib/escalePilote'
import type { TransitBlocker } from '../lib/transitBlockers'

export type Role = 'dg' | 'consignation' | 'shipchandling' | 'transit' | 'qhse' | 'client' | 'admin'

export const ROLE_LABELS: Record<Role, string> = {
  dg: 'Directeur Général',
  consignation: 'Chef Consignation & E-Escale',
  shipchandling: 'Resp. ShipSupply (Môle 10)',
  transit: 'Déclarant Douane ORBUS & LCL',
  qhse: 'Resp. QHSE Triple ISO',
  client: 'Armateur / Importateur (Client)',
  admin: 'Administrateur & Audit'
}

export interface User {
  id: string
  name: string
  email: string
  passwordHash: string
  role: Role
  org: string
  zone?: string
  active?: boolean
}

const DEFAULT_PWD_HASH = sha256('demo')
export const DEFAULT_DG_PIN_HASH = sha256('482913')

export const USERS: User[] = [
  { id: 'U1', name: 'Direction Générale', email: 'dg@maritaliagroup.com', passwordHash: DEFAULT_PWD_HASH, role: 'dg', org: 'Maritalia Group SA — Siège Hassan II', active: true },
  { id: 'U2', name: 'Moustapha Mbodj', email: 'consignation@maritaliagroup.com', passwordHash: DEFAULT_PWD_HASH, role: 'consignation', org: 'Maritalia — Port de Dakar (Môle 10)', zone: 'Dakar Môle 10', active: true },
  { id: 'U3', name: 'Abdoulaye Mbodj', email: 'shipsupply@maritaliagroup.com', passwordHash: DEFAULT_PWD_HASH, role: 'shipchandling', org: 'Maritalia ShipSupply — Môle 10', zone: 'Dakar Môle 10', active: true },
  { id: 'U4', name: 'Cheikh Diagne', email: 'transit@maritaliagroup.com', passwordHash: DEFAULT_PWD_HASH, role: 'transit', org: 'Maritalia Transit (AGR-1999-099) & ECU', zone: 'Dakar PAD / AIBD', active: true },
  { id: 'U5', name: 'Fatou Gueye', email: 'qhse@maritaliagroup.com', passwordHash: DEFAULT_PWD_HASH, role: 'qhse', org: 'Maritalia — Qualité & Conformité ISO', zone: 'Dakar / Sendou', active: true },
  { id: 'U6', name: 'Cap. Marco Rossi', email: 'client@pescamed.it', passwordHash: DEFAULT_PWD_HASH, role: 'client', org: 'Pesca Mediterranea Srl / Armateur', active: true },
  { id: 'U7', name: 'Ibrahima Fall', email: 'admin@maritaliagroup.com', passwordHash: DEFAULT_PWD_HASH, role: 'admin', org: 'Maritalia — DSI & Audit', active: true }
]

export interface PortSite {
  id: string
  name: string
  code: string
  lat: number
  lng: number
  type: 'Port Principal' | 'Base Offshore' | 'Port Régional' | 'Aéroport Cargo'
  services: string[]
  status: 'actif' | 'surveillance'
}

export const PORTS: PortSite[] = [
  { id: 'DKR-M10', name: 'Port Autonome de Dakar — Môle 10', code: 'SNDKR-M10', lat: 14.6825, lng: -17.4285, type: 'Port Principal', services: ['Consignation', 'Shipchandling', 'Bonded Stores', 'Chambres Froides'], status: 'actif' },
  { id: 'DKR-SSB', name: 'Dakar — Base Logistique SSB', code: 'SNDKR-SSB', lat: 14.691, lng: -17.425, type: 'Base Offshore', services: ['Offshore Supply', 'Crew Change', 'QHSE Triple ISO'], status: 'actif' },
  { id: 'SND-01', name: 'Terminal Minéralier & Port de Sendou', code: 'SNSND', lat: 14.698, lng: -17.245, type: 'Base Offshore', services: ['Consignation Vraquiers', 'Avitaillement Rade'], status: 'actif' },
  { id: 'AIBD-01', name: 'Aéroport International Blaise Diagne (Cargo)', code: 'SNAIBD', lat: 14.67, lng: -17.073, type: 'Aéroport Cargo', services: ['Fret Aérien IATA', 'Dédouanement Express', 'Relève Équipage'], status: 'actif' },
  { id: 'ZIG-01', name: 'Port de Ziguinchor', code: 'SNZIG', lat: 12.589, lng: -16.271, type: 'Port Régional', services: ['Consignation', 'Cabotage Casamance'], status: 'actif' },
  { id: 'STL-01', name: 'Port de Saint-Louis (Hub Nord / GTA)', code: 'SNSTL', lat: 16.026, lng: -16.506, type: 'Port Régional', services: ['Support Pêche', 'Logistique Nord'], status: 'surveillance' }
]

export interface PortCallItem {
  id: string
  category: 'Droits PAD' | 'Pilotage' | 'Remorquage' | 'Lamanage' | 'Crew Change' | 'Honoraires Agence'
  description: string
  pdaAmount: number
  actualAmount: number
  receiptRef?: string
  verified: boolean
}

export interface SofEvent {
  id: string
  time: string
  label: string
  by: string
}

export interface PortCall {
  id: string
  vesselName: string
  flag: string
  imo: string
  vesselType: string
  grt: number
  port: string
  berth: string
  eta: string
  etd: string
  owner: string
  clerk: string
  status: 'attendu' | 'en_cours' | 'fda_en_cours' | 'clos'
  advanceReceived: number
  items: PortCallItem[]
  sof: SofEvent[]
  hash: string
  pilote?: EscalePilote
}

export interface ImpaItem {
  id: string
  impaCode: string
  name: string
  category: 'Vivres Frais' | 'Surgelés' | 'Bonded Stores' | 'Lubrifiants' | 'Pont & Machine' | 'EPI / Sécurité'
  unit: string
  stockQty: number
  minStock: number
  unitCost: number
  unitPrice: number
  expiryDate?: string
  storageZone: string
  bonded: boolean
}

export interface ShipQuoteLine {
  impaCode: string
  description: string
  qty: number
  unitPrice: number
  total: number
}

export interface ShipQuote {
  id: string
  vesselName: string
  port: string
  createdAt: string
  totalCost: number
  totalSale: number
  marginPct: number
  status: 'devis' | 'commande' | 'livre'
  signedBy?: string
  signatureData?: string
  deliveredAt?: string
  tempDeliveredC?: string
  sealNumber?: string
  gpsCoords?: string
  coldChainOk?: boolean
  hash: string
  lines: ShipQuoteLine[]
}

export interface TransitDossier {
  id: string
  mode: 'Maritime LCL (ECU)' | 'Maritime FCL' | 'Fret Aérien (AIBD)' | 'Corridor Mali'
  containerOrLta: string
  clientName: string
  clientPhone: string
  origin: string
  destination: string
  orbusRef: string
  badStatus: 'En attente' | 'BAD Électronique Émis' | 'Enlevé'
  stage: 'Manifesté' | 'En douane ORBUS' | 'BAD Émis' | 'En livraison' | 'Livré'
  demurrageDaysLeft: number
  demurrageDailyRate?: number
  blockers?: TransitBlocker[]
  amountDue: number
  paymentStatus: 'en_attente' | 'payee'
  paymentMethod?: string
  whatsappNotified: boolean
  eblRef?: string
  eblStandard?: 'DCSA 3.0'
  eblStatus?: 'Papier en transit' | 'eBL Émis' | 'eBL Surrendu'
  predictiveEta?: string
  iotTemp?: string
  weightTons?: number
  distanceKm?: number
  carbonKg?: number
  hash: string
}

export interface RfqRequest {
  id: string
  serviceType: 'Shipchandling' | 'Consignation' | 'Transit LCL' | 'Fret Aérien'
  companyName: string
  contactName: string
  email: string
  phone: string
  port: string
  details: string
  estimatedValue: number
  status: 'nouveau' | 'en_cours' | 'devis' | 'clos'
  createdAt: string
}

export interface QhseRecord {
  id: string
  isoStandard: 'ISO 9001:2015' | 'ISO 14001:2015' | 'ISO 45001:2018'
  recordType: 'Audit Terrain' | 'Non-conformité' | 'Habilitation' | 'Incident'
  site: string
  title: string
  severity: 'conforme' | 'mineure' | 'majeure'
  status: 'ouvert' | 'en_cours' | 'clos'
  reportedBy: string
  date: string
}

export interface DgApproval {
  id: string
  department: string
  title: string
  requester: string
  amount: number
  justification: string
  status: 'en_attente' | 'approuve' | 'rejete'
  decidedBy?: string
  decisionNote?: string
  decidedAt?: string
  date: string
}

export interface ParapheurEntry {
  id: string
  cle: string
  type: 'fda' | 'dg_approval' | 'stock_alerte' | 'surestaries'
  titre: string
  date: string
  heure: string
  statut: 'signe' | 'reporte' | 'delegue'
  signataire: string
  delegueA?: string
  document?: string
  hash?: string
}

export interface AisVessel {
  id: string
  mmsi: string
  imo?: string
  vesselName: string
  flag: string
  vesselType: string
  lat: number
  lng: number
  distanceNm: number
  speedKn: number
  etaDakar: string
  assignedAgent?: string
  opportunityScore: number
  potentialFcfa: number
  outreachStatus: 'a_prospecter' | 'offre_envoyee' | 'actif'
  darkGaps?: number
  spoofingRisk?: 'faible' | 'moyen' | 'eleve'
  stsTransfers?: number
  flagChanges12m?: number
  sanctionsListMatch?: boolean
  kyvDecision?: 'en_attente' | 'approuve' | 'vigilance' | 'bloque'
  kyvCertificateHash?: string
}

export interface InboxMessage {
  id: string
  channel: 'Email Ops' | 'WhatsApp Armateur' | 'Portail ECU' | 'PDF Scanné'
  sender: string
  subject: string
  receivedAt: string
  rawBody: string
  status: 'nouveau' | 'injecte'
  injectedRef?: string
}

export interface LocalSupplier {
  id: string
  name: string
  specialty: string
  city: string
  isoCompliant: boolean
  rating: number
  annualVolumeFcfa: number
}

export interface Formation {
  id: string
  title: string
  domain: 'Douane & ORBUS' | 'Shipchandling IMPA' | 'Sécurité Quai ISO 45001' | 'Consignation PDA/FDA'
  durationHours: number
  enrolled: number
  certified: number
}

export interface OffshoreCrewMember {
  id: string
  fullName: string
  nationality: string
  roleTitle: string
  vesselOrBase: string
  bosietExpiry: string
  medicalExpiry: string
  padPass: string
  status: 'apte' | 'expire_bientot' | 'bloque'
}

export interface MarpolManifest {
  id: string
  vesselName: string
  wasteType: 'Sludge / Huiles usées (Annex I)' | 'Déchets solides (Annex V)' | 'Colis IMDG Classe 3'
  qtyTonnes: number
  facility: string
  date: string
  status: 'en_attente' | 'certifie'
  hash: string
}

export interface AuditEntry {
  id: string
  at: string
  actor: string
  role: Role
  module: string
  action: string
  target?: string
  prevHash: string
  hash: string
}

export interface NotificationItem {
  id: string
  at: string
  to: Role | 'all'
  text: string
  lu: boolean
  lien?: string
}

export const PORT_CALLS: PortCall[] = [
  {
    id: 'ESC-DKR-26-041',
    vesselName: 'MV Atlantic Tuna',
    flag: 'Italie',
    imo: '9348120',
    vesselType: 'Thonier Congélateur',
    grt: 2450,
    port: 'Dakar',
    berth: 'Môle 10 — Poste 2',
    eta: '2026-12-02 08:00',
    etd: '2026-12-04 18:00',
    owner: 'Pesca Mediterranea Srl',
    clerk: 'Moustapha Mbodj',
    status: 'en_cours',
    advanceReceived: 6000000,
    items: [
      { id: 'IT-1', category: 'Droits PAD', description: 'Droits de port & séjour quai Môle 10 (48h)', pdaAmount: 2100000, actualAmount: 2050000, receiptRef: 'PAD-2026-8812', verified: true },
      { id: 'IT-2', category: 'Pilotage', description: 'Pilotage entrée / sortie rade Dakar', pdaAmount: 1250000, actualAmount: 1250000, receiptRef: 'PIL-2026-441', verified: true },
      { id: 'IT-3', category: 'Remorquage', description: 'Assistance 1 remorqueur accostage', pdaAmount: 1400000, actualAmount: 1320000, receiptRef: 'REM-2026-119', verified: true },
      { id: 'IT-4', category: 'Crew Change', description: 'Transfert AIBD & visas marins (6 pers.)', pdaAmount: 850000, actualAmount: 650000, receiptRef: 'PAF-2026-092', verified: false },
      { id: 'IT-5', category: 'Honoraires Agence', description: 'Forfait consignation Maritalia SA', pdaAmount: 850000, actualAmount: 850000, receiptRef: 'MAR-FEE-041', verified: true }
    ],
    sof: [
      { id: 'S1', time: '2026-12-02 07:40', label: 'Pilote à bord (POB) — Bouée extérieure', by: 'Moustapha Mbodj' },
      { id: 'S2', time: '2026-12-02 08:25', label: 'Tout amarré (All Fast) au Môle 10 Poste 2', by: 'Moustapha Mbodj' },
      { id: 'S3', time: '2026-12-02 09:10', label: 'Libre pratique accordée — Douanes & Santé', by: 'Moustapha Mbodj' },
      { id: 'S4', time: '2026-12-02 14:30', label: 'Début débarquement thon & avitaillement eau douce', by: 'Moustapha Mbodj' }
    ],
    hash: hash('ESC-DKR-26-041-MV-ATLANTIC-TUNA')
  },
  {
    id: 'ESC-DKR-26-042',
    vesselName: 'AHTS Teranga Offshore',
    flag: 'Panama',
    imo: '9781234',
    vesselType: 'Supply Vessel Offshore',
    grt: 3800,
    port: 'Dakar',
    berth: 'Môle 10 — Base SSB',
    eta: '2026-12-01 14:00',
    etd: '2026-12-03 06:00',
    owner: 'Atlantic Offshore Services',
    clerk: 'Abdoulaye Mbodj',
    status: 'fda_en_cours',
    advanceReceived: 10000000,
    items: [
      { id: 'IT-21', category: 'Droits PAD', description: 'Droits de port Base Logistique SSB', pdaAmount: 3600000, actualAmount: 3780000, receiptRef: 'PAD-2026-8790', verified: true },
      { id: 'IT-22', category: 'Pilotage', description: 'Pilotage entrée / sortie nuit', pdaAmount: 1950000, actualAmount: 2050000, receiptRef: 'PIL-2026-429', verified: true },
      { id: 'IT-23', category: 'Remorquage', description: '2 remorqueurs haute puissance', pdaAmount: 3200000, actualAmount: 3200000, receiptRef: 'REM-2026-108', verified: true },
      { id: 'IT-24', category: 'Crew Change', description: 'Logistique relève équipage offshore (14 marins)', pdaAmount: 1250000, actualAmount: 1250000, receiptRef: 'OFF-2026-310', verified: true },
      { id: 'IT-25', category: 'Honoraires Agence', description: 'Honoraires Husbandry Offshore', pdaAmount: 1200000, actualAmount: 1200000, receiptRef: 'MAR-FEE-042', verified: true }
    ],
    sof: [
      { id: 'S21', time: '2026-12-01 14:15', label: 'Accostage Base SSB Dakar', by: 'Abdoulaye Mbodj' },
      { id: 'S22', time: '2026-12-03 06:05', label: 'Appareillage vers champ Sangomar', by: 'Abdoulaye Mbodj' }
    ],
    hash: hash('ESC-DKR-26-042-TERANGA-OFFSHORE')
  },
  {
    id: 'ESC-DKR-26-043',
    vesselName: 'MV Casamance Star',
    flag: 'Sénégal',
    imo: '9112450',
    vesselType: 'Cargo Polyvalent',
    grt: 4100,
    port: 'Ziguinchor',
    berth: 'Quai Principal',
    eta: '2026-12-04 07:30',
    etd: '2026-12-06 16:00',
    owner: 'Armement Teranga',
    clerk: 'Ibrahima Fall',
    status: 'attendu',
    advanceReceived: 4500000,
    items: [
      { id: 'IT-31', category: 'Droits PAD', description: 'Droits portuaires cabotage', pdaAmount: 2450000, actualAmount: 2450000, verified: false },
      { id: 'IT-32', category: 'Pilotage', description: 'Pilotage fleuve Casamance', pdaAmount: 1850000, actualAmount: 1850000, verified: false },
      { id: 'IT-33', category: 'Honoraires Agence', description: 'Forfait consignation Ziguinchor', pdaAmount: 1000000, actualAmount: 1000000, receiptRef: 'MAR-FEE-043', verified: true }
    ],
    sof: [
      { id: 'S31', time: '2026-12-03 05:30', label: 'Annonce ETA transmise à l’autorité portuaire', by: 'Ibrahima Fall' }
    ],
    hash: hash('ESC-DKR-26-043-CASAMANCE-STAR')
  }
]

export const IMPA_CATALOG: ImpaItem[] = [
  { id: 'IM-1', impaCode: '001105', name: 'Viande bovine fraîche Halal (quartier sous vide)', category: 'Vivres Frais', unit: 'Kg', stockQty: 420, minStock: 150, unitCost: 4200, unitPrice: 5800, expiryDate: '2026-12-10', storageZone: 'Chambre Froide A (+2°C)', bonded: false },
  { id: 'IM-2', impaCode: '002410', name: 'Filets de poisson surgelés IQF (carton 10 kg)', category: 'Surgelés', unit: 'Carton', stockQty: 85, minStock: 30, unitCost: 24000, unitPrice: 32500, expiryDate: '2027-03-15', storageZone: 'Tunnel Congélation (-20°C)', bonded: false },
  { id: 'IM-3', impaCode: '590210', name: 'Café arabica & assortiment épicerie sous douane', category: 'Bonded Stores', unit: 'Carton', stockQty: 140, minStock: 40, unitCost: 18500, unitPrice: 26000, expiryDate: '2027-08-01', storageZone: 'Magasin Sous Douane Môle 10', bonded: true },
  { id: 'IM-4', impaCode: '174101', name: 'Huile moteur marin SAE 40 (Fût 208L)', category: 'Lubrifiants', unit: 'Fût', stockQty: 8, minStock: 10, unitCost: 295000, unitPrice: 365000, storageZone: 'Zone Lubrifiants Hangar B', bonded: true },
  { id: 'IM-5', impaCode: '211302', name: 'Aussière Polypropylène Ø 48mm (220m)', category: 'Pont & Machine', unit: 'Rouleau', stockQty: 14, minStock: 6, unitCost: 185000, unitPrice: 245000, storageZone: 'Entrepôt Pont Môle 10', bonded: false },
  { id: 'IM-6', impaCode: '330101', name: 'Gilet de sauvetage SOLAS avec feu flash', category: 'EPI / Sécurité', unit: 'Unité', stockQty: 95, minStock: 25, unitCost: 19000, unitPrice: 27500, storageZone: 'Zone Sécurité Maritime', bonded: false },
  { id: 'IM-7', impaCode: '450120', name: 'Casque de sécurité chantier EN397 + jugulaire', category: 'EPI / Sécurité', unit: 'Unité', stockQty: 160, minStock: 40, unitCost: 6500, unitPrice: 9800, storageZone: 'Zone Sécurité Maritime', bonded: false },
  { id: 'IM-8', impaCode: '003812', name: 'Eau minérale conditionnée (pack 12 x 1.5L)', category: 'Vivres Frais', unit: 'Pack', stockQty: 600, minStock: 200, unitCost: 2400, unitPrice: 3500, expiryDate: '2027-06-30', storageZone: 'Zone Sèche Môle 10', bonded: false }
]

export const SHIP_QUOTES: ShipQuote[] = [
  {
    id: 'SHP-2026-301',
    vesselName: 'MV Atlantic Tuna',
    port: 'Dakar (Môle 10)',
    createdAt: '2026-12-02',
    totalCost: 2112000,
    totalSale: 2728000,
    marginPct: 22.6,
    status: 'commande',
    hash: hash('SHP-2026-301'),
    lines: [
      { impaCode: '001105', description: 'Viande bovine fraîche Halal', qty: 120, unitPrice: 5800, total: 696000 },
      { impaCode: '174101', description: 'Huile moteur marin SAE 40 (Fût 208L)', qty: 4, unitPrice: 365000, total: 1460000 },
      { impaCode: '590210', description: 'Café arabica & épicerie sous douane', qty: 22, unitPrice: 26000, total: 572000 }
    ]
  },
  {
    id: 'SHP-2026-302',
    vesselName: 'AHTS Teranga Offshore',
    port: 'Dakar (Base SSB)',
    createdAt: '2026-12-01',
    totalCost: 1130000,
    totalSale: 1525000,
    marginPct: 25.9,
    status: 'livre',
    signedBy: 'Capt. Henrik Olsen',
    deliveredAt: '2026-12-02 16:45',
    tempDeliveredC: '+2.1°C',
    sealNumber: 'MAR-SL-88412',
    gpsCoords: '14.6910° N, 17.4250° W',
    coldChainOk: true,
    hash: hash('SHP-2026-302-SIGNED'),
    lines: [
      { impaCode: '330101', description: 'Gilet de sauvetage SOLAS avec feu flash', qty: 30, unitPrice: 27500, total: 825000 },
      { impaCode: '003812', description: 'Eau minérale conditionnée (pack 12 x 1.5L)', qty: 200, unitPrice: 3500, total: 700000 }
    ]
  }
]

export const TRANSIT_DOSSIERS: TransitDossier[] = [
  {
    id: 'ECU-DKR-2026-8841',
    mode: 'Maritime LCL (ECU)',
    containerOrLta: 'MSCU4918273',
    clientName: 'Boutique Médina Tech',
    clientPhone: '+221 77 540 12 34',
    origin: 'Anvers (BE)',
    destination: 'Dakar (PAD)',
    orbusRef: 'ORB-2026-44109',
    badStatus: 'BAD Électronique Émis',
    stage: 'BAD Émis',
    demurrageDaysLeft: 2,
    demurrageDailyRate: 45000,
    amountDue: 485000,
    paymentStatus: 'en_attente',
    whatsappNotified: true,
    eblRef: 'DCSA-EBL-ANR-8841',
    eblStandard: 'DCSA 3.0',
    eblStatus: 'eBL Surrendu',
    predictiveEta: '2026-12-03 16:00 (À quai)',
    iotTemp: '+18.4°C · Choc 0G',
    weightTons: 3.8,
    distanceKm: 4650,
    carbonKg: 283,
    hash: hash('ECU-DKR-2026-8841')
  },
  {
    id: 'ECU-DKR-2026-8842',
    mode: 'Maritime LCL (ECU)',
    containerOrLta: 'MSCU4918273',
    clientName: 'Atelier Niayes Auto',
    clientPhone: '+221 76 310 99 11',
    origin: 'Rotterdam (NL)',
    destination: 'Dakar (PAD)',
    orbusRef: 'ORB-2026-44110',
    badStatus: 'En attente',
    stage: 'En douane ORBUS',
    demurrageDaysLeft: 1,
    demurrageDailyRate: 55000,
    amountDue: 320000,
    paymentStatus: 'en_attente',
    whatsappNotified: false,
    eblRef: 'DCSA-EBL-RTM-8842',
    eblStandard: 'DCSA 3.0',
    eblStatus: 'eBL Émis',
    predictiveEta: '2026-12-03 19:30 (Prédictif +4h)',
    iotTemp: '+21.0°C · Hum 48%',
    weightTons: 2.6,
    distanceKm: 4720,
    carbonKg: 196,
    hash: hash('ECU-DKR-2026-8842')
  },
  {
    id: 'MAR-AIR-2026-3109',
    mode: 'Fret Aérien (AIBD)',
    containerOrLta: 'LTA-057-88492011',
    clientName: 'Clinique du Plateau',
    clientPhone: '+221 77 620 45 00',
    origin: 'Paris CDG (FR)',
    destination: 'Dakar (AIBD)',
    orbusRef: 'ORB-2026-44188',
    badStatus: 'BAD Électronique Émis',
    stage: 'En livraison',
    demurrageDaysLeft: 4,
    demurrageDailyRate: 70000,
    amountDue: 790000,
    paymentStatus: 'payee',
    paymentMethod: 'Wave',
    whatsappNotified: true,
    eblRef: 'eAWB-057-88492011',
    eblStatus: 'eBL Surrendu',
    predictiveEta: '2026-12-03 11:45 (Sous douane AIBD)',
    iotTemp: '+3.2°C · Pharma OK',
    weightTons: 1.2,
    distanceKm: 4200,
    carbonKg: 3034,
    hash: hash('MAR-AIR-2026-3109')
  },
  {
    id: 'MAR-SEN-2026-1120',
    mode: 'Corridor Mali',
    containerOrLta: 'CMAU8812094',
    clientName: 'Bamako Industrie SA',
    clientPhone: '+223 76 11 22 33',
    origin: 'Dubaï Jebel Ali',
    destination: 'Bamako via Dakar',
    orbusRef: 'ORB-2026-43990',
    badStatus: 'Enlevé',
    stage: 'En livraison',
    demurrageDaysLeft: 6,
    demurrageDailyRate: 65000,
    amountDue: 1850000,
    paymentStatus: 'payee',
    paymentMethod: 'Virement',
    whatsappNotified: true,
    eblRef: 'DCSA-EBL-DXB-1120',
    eblStandard: 'DCSA 3.0',
    eblStatus: 'eBL Surrendu',
    predictiveEta: '2026-12-05 09:00 (Corridor Kidira)',
    iotTemp: '+24.5°C · GPS Actif',
    weightTons: 18.4,
    distanceKm: 9800,
    carbonKg: 7573,
    hash: hash('MAR-SEN-2026-1120')
  }
]

export const RFQS: RfqRequest[] = [
  { id: 'RFQ-2026-101', serviceType: 'Shipchandling', companyName: 'Pesca Mediterranea Srl', contactName: 'Cap. Marco Rossi', email: 'm.rossi@pescamed.it', phone: '+39 340 882 1190', port: 'Dakar (Môle 10)', details: 'Avitaillement complet 14 jours vivres frais + lubrifiants SAE 40', estimatedValue: 4850000, status: 'devis', createdAt: '2026-12-02' },
  { id: 'RFQ-2026-102', serviceType: 'Transit LCL', companyName: 'Sénégal Agro Import SARL', contactName: 'Cheikh Diop', email: 'cdiop@senagro.sn', phone: '+221 77 412 88 90', port: 'Dakar (PAD)', details: 'Groupage LCL 4.2 CBM depuis Anvers via ECU Worldwide + dédouanement ORBUS', estimatedValue: 920000, status: 'en_cours', createdAt: '2026-12-02' },
  { id: 'RFQ-2026-103', serviceType: 'Consignation', companyName: 'Atlantic Offshore Services', contactName: 'Sarah Jenkins', email: 'ops@atlanticoffshore.uk', phone: '+44 20 7946 0192', port: 'Sendou / Dakar', details: 'Escale ravitaillement AHTS 72h + relève équipage 12 marins', estimatedValue: 8400000, status: 'nouveau', createdAt: '2026-12-03' }
]

export const QHSE_RECORDS: QhseRecord[] = [
  { id: 'QHSE-2026-014', isoStandard: 'ISO 45001:2018', recordType: 'Audit Terrain', site: 'Môle 10 — Quai 2', title: 'Contrôle port EPI complets équipe avitaillement nuit', severity: 'conforme', status: 'clos', reportedBy: 'Fatou Gueye', date: '2026-12-01' },
  { id: 'QHSE-2026-015', isoStandard: 'ISO 9001:2015', recordType: 'Non-conformité', site: 'Chambre Froide A', title: 'Écart sonde température +4.5°C détecté puis corrigé (<15 min)', severity: 'mineure', status: 'en_cours', reportedBy: 'Moussa Sarr', date: '2026-12-02' },
  { id: 'QHSE-2026-016', isoStandard: 'ISO 14001:2015', recordType: 'Habilitation', site: 'Base SSB Dakar', title: 'Renouvellement certification gestion déchets huileux marins', severity: 'conforme', status: 'clos', reportedBy: 'Fatou Gueye', date: '2026-11-28' }
]

export const DG_APPROVALS: DgApproval[] = [
  { id: 'VAL-DG-2026-081', department: 'Consignation', title: 'Avance débours urgence remorquage AHTS Teranga Offshore', requester: 'Abdoulaye Mbodj', amount: 3200000, justification: 'Complément remorquage nuit avant appareillage — refacturé à 100 % sur FDA', status: 'en_attente', date: '2026-12-03' },
  { id: 'VAL-DG-2026-082', department: 'Shipchandling (Môle 10)', title: 'Réapprovisionnement Bonded Stores & Lubrifiants SAE 40', requester: 'Moustapha Mbodj', amount: 4720000, justification: 'Stock seuil critique atteint (8 fûts < seuil 10) avec 3 escales pêche confirmées', status: 'en_attente', date: '2026-12-03' },
  { id: 'VAL-DG-2026-083', department: 'Direction Technique', title: 'Maintenance groupe froid Chambre Froide A (Môle 10)', requester: 'Moussa Sarr', amount: 950000, justification: 'Prévention écart température suite alerte ISO 9001', status: 'approuve', decidedBy: 'Direction Générale', decisionNote: 'Approuvé sous réserve rapport test 48h', decidedAt: '2026-12-02 17:15', date: '2026-12-02' }
]

export const AIS_VESSELS: AisVessel[] = [
  { id: 'AIS-1', mmsi: '247119200', imo: '9402190', vesselName: 'MV Mare Nostrum', flag: 'Italie', vesselType: 'Thonier Congélateur', lat: 14.58, lng: -17.68, distanceNm: 42.5, speedKn: 11.4, etaDakar: '2026-12-03 14:30', opportunityScore: 96, potentialFcfa: 5200000, outreachStatus: 'a_prospecter', darkGaps: 0, spoofingRisk: 'faible', stsTransfers: 0, flagChanges12m: 0, sanctionsListMatch: false, kyvDecision: 'approuve', kyvCertificateHash: hash('KYV-MV-MARE-NOSTRUM') },
  { id: 'AIS-2', mmsi: '224088100', imo: '9287710', vesselName: 'FV Galerna IV', flag: 'Espagne', vesselType: 'Chalutier Haute Mer', lat: 14.42, lng: -17.85, distanceNm: 68.0, speedKn: 10.2, etaDakar: '2026-12-03 18:15', opportunityScore: 91, potentialFcfa: 4100000, outreachStatus: 'a_prospecter', darkGaps: 0, spoofingRisk: 'faible', stsTransfers: 0, flagChanges12m: 0, sanctionsListMatch: false, kyvDecision: 'en_attente' },
  { id: 'AIS-3', mmsi: '356890112', imo: '9812044', vesselName: 'OSV Sangomar Pioneer', flag: 'Panama', vesselType: 'Offshore Support', lat: 14.62, lng: -17.49, distanceNm: 19.2, speedKn: 13.0, etaDakar: '2026-12-03 08:45', assignedAgent: 'Maritalia SA', opportunityScore: 88, potentialFcfa: 9500000, outreachStatus: 'actif', darkGaps: 0, spoofingRisk: 'faible', stsTransfers: 0, flagChanges12m: 0, sanctionsListMatch: false, kyvDecision: 'approuve', kyvCertificateHash: hash('KYV-OSV-SANGOMAR') },
  { id: 'AIS-4', mmsi: '241005400', imo: '9331020', vesselName: 'MV Aegean Trader', flag: 'Grèce', vesselType: 'Vraquier / General Cargo', lat: 14.15, lng: -18.10, distanceNm: 115.0, speedKn: 12.8, etaDakar: '2026-12-04 06:00', opportunityScore: 84, potentialFcfa: 6800000, outreachStatus: 'offre_envoyee', darkGaps: 1, spoofingRisk: 'faible', stsTransfers: 0, flagChanges12m: 0, sanctionsListMatch: false, kyvDecision: 'vigilance' },
  { id: 'AIS-5', mmsi: '636019880', imo: '9210944', vesselName: 'MT Sahel Runner', flag: 'Pavillon de complaisance', vesselType: 'Tanker Soutier', lat: 14.31, lng: -18.22, distanceNm: 98.4, speedKn: 9.6, etaDakar: '2026-12-04 11:00', opportunityScore: 72, potentialFcfa: 7900000, outreachStatus: 'a_prospecter', darkGaps: 3, spoofingRisk: 'eleve', stsTransfers: 2, flagChanges12m: 2, sanctionsListMatch: true, kyvDecision: 'bloque' }
]

export const MARITIME_INBOX: InboxMessage[] = [
  {
    id: 'MSG-IN-901',
    channel: 'Email Ops',
    sender: 'master@pescamed.it',
    subject: 'URGENT RFQ ShipSupply Môle 10 — MV Mare Nostrum',
    receivedAt: '2026-12-03 07:45',
    rawBody: 'Bonjour Maritalia, merci de coter d’urgence pour MV Mare Nostrum à Dakar Môle 10 : 001105 x 140 kg viande fraîche, 174101 x 5 fûts SAE 40, 003812 x 250 packs eau.',
    status: 'nouveau'
  },
  {
    id: 'MSG-IN-902',
    channel: 'PDF Scanné',
    sender: 'docs@senegal-distrib.sn',
    subject: 'BL MSCU7788120 + Facture fournisseur Rotterdam',
    receivedAt: '2026-12-03 08:10',
    rawBody: 'Expédition BL MSCU7788120 pour Sénégal Distribution SA depuis Rotterdam vers Dakar PAD. Conteneur 20 pieds pièces industrielles à déclarer ORBUS.',
    status: 'nouveau'
  },
  {
    id: 'MSG-IN-903',
    channel: 'WhatsApp Armateur',
    sender: '+44 20 7946 0192',
    subject: 'Requête PDA — OSV Deepwater Dakar 4200 GRT',
    receivedAt: '2026-12-03 08:30',
    rawBody: 'Hi Maritalia team, please prepare urgent PDA for OSV Deepwater Dakar (4200 GRT) calling Sendou / Dakar Base SSB on 06/12.',
    status: 'nouveau'
  }
]

export const SUPPLIERS: LocalSupplier[] = [
  { id: 'SUP-1', name: 'Sénégal Viandes & Froid SARL', specialty: 'Vivres frais & surgelés Halal', city: 'Dakar (Hann)', isoCompliant: true, rating: 4.8, annualVolumeFcfa: 145000000 },
  { id: 'SUP-2', name: 'Teranga Lubrifiants & Marine', specialty: 'Lubrifiants marins & filtres', city: 'Dakar (Zone Portuaire)', isoCompliant: true, rating: 4.7, annualVolumeFcfa: 210000000 },
  { id: 'SUP-3', name: 'Atelier Sécurité Atlantique', specialty: 'EPI, extincteurs & matériel SOLAS', city: 'Dakar (Bel-Air)', isoCompliant: true, rating: 4.6, annualVolumeFcfa: 78000000 },
  { id: 'SUP-4', name: 'Trans-Corridor Logistique', specialty: 'Camionnage Dakar — Bamako', city: 'Rufisque / Dakar', isoCompliant: false, rating: 4.3, annualVolumeFcfa: 112000000 }
]

export const FORMATIONS: Formation[] = [
  { id: 'FRM-1', title: 'Maîtrise ORBUS INFINITY & BAD Électronique', domain: 'Douane & ORBUS', durationHours: 14, enrolled: 28, certified: 24 },
  { id: 'FRM-2', title: 'Nomenclature IMPA / ISSA & Chaîne du Froid Môle 10', domain: 'Shipchandling IMPA', durationHours: 12, enrolled: 22, certified: 19 },
  { id: 'FRM-3', title: 'Sécurité Portuaire & Référentiel Triple ISO (9001/14001/45001)', domain: 'Sécurité Quai ISO 45001', durationHours: 16, enrolled: 45, certified: 41 },
  { id: 'FRM-4', title: 'Consignation Maritime, SOF & Rédaction PDA/FDA', domain: 'Consignation PDA/FDA', durationHours: 18, enrolled: 19, certified: 17 }
]

export const OFFSHORE_CREW: OffshoreCrewMember[] = [
  { id: 'CRW-1', fullName: 'Capt. Henrik Olsen', nationality: 'Norvège', roleTitle: 'Offshore Master', vesselOrBase: 'AHTS Teranga Offshore (Sangomar)', bosietExpiry: '2027-09-14', medicalExpiry: '2027-06-30', padPass: 'PASS-SSB-9910', status: 'apte' },
  { id: 'CRW-2', fullName: 'Mamadou Ndiaye', nationality: 'Sénégal', roleTitle: 'Rigger / Crane Ops', vesselOrBase: 'Base SSB Môle 10', bosietExpiry: '2026-12-11', medicalExpiry: '2027-04-01', padPass: 'PASS-SSB-8841', status: 'expire_bientot' },
  { id: 'CRW-3', fullName: 'Carlos Mendez', nationality: 'Espagne', roleTitle: 'Chief Engineer', vesselOrBase: 'MV Atlantic Tuna', bosietExpiry: '2026-11-28', medicalExpiry: '2027-02-15', padPass: 'PASS-M10-4420', status: 'bloque' },
  { id: 'CRW-4', fullName: 'Awa Diop', nationality: 'Sénégal', roleTitle: 'HSE Officer Offshore', vesselOrBase: 'GTA Hub Saint-Louis', bosietExpiry: '2027-11-20', medicalExpiry: '2027-10-10', padPass: 'PASS-STL-1102', status: 'apte' }
]

export const MARPOL_MANIFESTS: MarpolManifest[] = [
  { id: 'MRP-2026-01', vesselName: 'AHTS Teranga Offshore', wasteType: 'Sludge / Huiles usées (Annex I)', qtyTonnes: 6.4, facility: 'Centre Agréé Hann / Môle 10', date: '2026-12-02', status: 'certifie', hash: hash('MRP-2026-01') },
  { id: 'MRP-2026-02', vesselName: 'MV Atlantic Tuna', wasteType: 'Déchets solides (Annex V)', qtyTonnes: 2.1, facility: 'Tri Portuaire PAD', date: '2026-12-03', status: 'en_attente', hash: hash('MRP-2026-02') }
]

const h0 = hash('GENESIS-MARITALIA-DIGITAL-2026')
const h1 = hash(`${h0}|ESC-DKR-26-041|PAD-2026-8812`)
const h2 = hash(`${h1}|VAL-DG-2026-083|APPROUVE`)

export const INITIAL_AUDIT: AuditEntry[] = [
  { id: 'AUD-1', at: '2026-12-01T08:00:00Z', actor: 'Système', role: 'admin', module: 'Initialisation', action: 'Scellement registre SHA-256', target: 'GENESIS', prevHash: '0000000000000000', hash: h0 },
  { id: 'AUD-2', at: '2026-12-02T11:20:00Z', actor: 'Moustapha Mbodj', role: 'consignation', module: 'E-Escale', action: 'Vérification pièce PAD-2026-8812', target: 'ESC-DKR-26-041', prevHash: h0, hash: h1 },
  { id: 'AUD-3', at: '2026-12-02T17:15:00Z', actor: 'Direction Générale', role: 'dg', module: 'Bureau DG', action: 'Approbation VAL-DG-2026-083 (950 000 FCFA)', target: 'VAL-DG-2026-083', prevHash: h1, hash: h2 }
]

export const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  { id: 'N1', at: '2026-12-03T06:10:00Z', to: 'dg', text: '2 décisions prêtes au Parapheur DG (7,92 M FCFA en jeu).', lu: false, lien: '/pilotage/bureau' },
  { id: 'N2', at: '2026-12-03T05:55:00Z', to: 'all', text: 'Alerte surestaries J-1 sur dossier ECU-DKR-2026-8842 (Atelier Niayes Auto).', lu: false, lien: '/transit/lcl' },
  { id: 'N3', at: '2026-12-03T05:30:00Z', to: 'shipchandling', text: 'Stock critique Lubrifiant IMPA 174101 au Môle 10 (8 fûts restants).', lu: false, lien: '/shipsupply' },
  { id: 'N4', at: '2026-12-03T04:50:00Z', to: 'consignation', text: 'Radar AIS : MV Mare Nostrum (Italie) à 42,5 NM sans agent attribué.', lu: false, lien: '/radar-ais' }
]
