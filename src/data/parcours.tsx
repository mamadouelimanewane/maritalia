import React from 'react'
import {
  LayoutGrid, PenLine, Bot, BarChart3, Radio, Anchor, FileCheck2,
  PackageCheck, PenTool, AlertTriangle, Ship, MessageCircle, Smartphone,
  ShieldCheck, Lock, ScrollText, Radar, Calculator, Globe, Store,
  GraduationCap, Map as MapIcon, Inbox, Compass
} from 'lucide-react'
import type { Role } from './seed'

export interface Carte {
  titre: string
  desc: string
  to: string
  icon: React.ReactNode
  roles?: Role[]
  nouveau?: boolean
}

export interface Famille {
  titre: string
  couleur: string
  palette?: string[]
  cartes: Carte[]
}

const INT: Role[] = ['dg', 'consignation', 'shipchandling', 'transit', 'qhse', 'admin']

export const PARCOURS_MARITALIA: Famille[] = [
  {
    titre: 'Piloter & Décider',
    couleur: '#0B4F6C',
    palette: ['#0B4F6C', '#1a6f8f', '#0f766e', '#7c3aed', '#e5533d'],
    cartes: [
      { titre: 'Signer mes décisions en 10 min', desc: 'Parapheur mobile DG : PDA/FDA, engagements financiers, relances critiques et empreinte QR.', to: '/pilotage/bureau', icon: <PenLine size={22} />, roles: ['dg', 'admin'], nouveau: true },
      { titre: 'Fraud Radar & Bancabilité Escrow', desc: 'Détecteur anti-fuites 4 yeux, sous-comptes séquestres par escale, escompte 24h (85 %) et SLA.', to: '/gouvernance-conseil', icon: <Lock size={22} />, roles: ['dg', 'consignation', 'qhse', 'admin'], nouveau: true },
      { titre: 'Interroger Maritalia Copilot', desc: 'Poser une question en langage naturel sur escales, stocks IMPA, ORBUS ou trésorerie.', to: '/copilot', icon: <Bot size={22} /> },
      { titre: 'Tableau de bord exécutif', desc: 'Chiffre d’affaires par pôle, marges, BFR immobilisé en débours et créances clients.', to: '/observatoire', icon: <BarChart3 size={22} />, roles: INT },
      { titre: 'War Room Môle 10 / Rade', desc: 'Poste de commandement temps réel des opérations portuaires et urgences 24/7.', to: '/war-room', icon: <Radio size={22} />, roles: INT },
      { titre: 'Carte des implantations', desc: 'Port de Dakar (Môle 10 & SSB), Sendou, AIBD, Ziguinchor et Saint-Louis sur SIG.', to: '/carte-ports', icon: <MapIcon size={22} />, roles: INT }
    ]
  },
  {
    titre: 'Consignation & E-Escale',
    couleur: '#1a6f8f',
    palette: ['#1a6f8f', '#0B4F6C', '#2563eb', '#20BF9F'],
    cartes: [
      { titre: 'Gérer les escales & Audit IA HarborLab', desc: 'PDA automatique, audit tarifaire ligne à ligne vs barèmes PAD, accostage JIT Portchain et clôture FDA.', to: '/escales', icon: <Anchor size={22} />, roles: ['dg', 'consignation', 'admin'] },
      { titre: 'Simuler un coût d’escale', desc: 'Calculatrice instantanée des droits portuaires et honoraires d’agence avant l’escale.', to: '/simulateur', icon: <Calculator size={22} /> },
      { titre: 'Radar AIS & Screening KYV Sanctions', desc: 'Détecter les navires sans agent, filtrer spoofing/sanctions USD et sceller un certificat KYV.', to: '/radar-ais', icon: <Radar size={22} />, roles: ['dg', 'consignation', 'shipchandling', 'admin'], nouveau: true },
      { titre: 'Clôturer et certifier un FDA', desc: 'Validation finale avec code SHA-256 et QR de vérification pour l’armateur.', to: '/escales', icon: <FileCheck2 size={22} />, roles: ['dg', 'consignation', 'admin'] }
    ]
  },
  {
    titre: 'Shipchandling & Môle 10',
    couleur: '#20BF9F',
    palette: ['#20BF9F', '#0f766e', '#d97706', '#e5533d'],
    cartes: [
      { titre: 'Chiffrer & optimiser la marge IMPA', desc: 'Cotation IMPA/ISSA + recommandations de substitution ISO Procureship et calcul de marge en direct.', to: '/shipsupply', icon: <PackageCheck size={22} />, roles: ['dg', 'shipchandling', 'consignation', 'admin'] },
      { titre: 'Signer e-BDN tactile & Télémétrie', desc: 'Bon de livraison ZeroNorth avec sonde froid, scellé GPS et rapprochement 4-Way Match à bord.', to: '/shipsupply', icon: <PenTool size={22} />, roles: ['dg', 'shipchandling', 'admin'], nouveau: true },
      { titre: 'Surveiller DLC & Bonded Stores', desc: 'Alertes chaîne du froid, dates limites de consommation et stocks sous douane.', to: '/shipsupply', icon: <AlertTriangle size={22} />, roles: ['dg', 'shipchandling', 'qhse', 'admin'] },
      { titre: 'Qualification fournisseurs locaux', desc: 'Annuaire fournisseurs sénégalais (viandes, lubrifiants, EPI) et score contenu local.', to: '/contenu-local', icon: <Store size={22} />, roles: INT },
      { titre: 'Passeport Offshore & CNSCL', desc: 'Habilitations BOSIET/HUET équipages, attestation mensuelle CNSCL et bordereaux MARPOL/IMDG.', to: '/offshore-cnscl', icon: <ShieldCheck size={22} />, roles: ['dg', 'consignation', 'shipchandling', 'qhse', 'admin'], nouveau: true }
    ]
  },
  {
    titre: 'Transit ORBUS & ECU Worldwide',
    couleur: '#2563eb',
    palette: ['#2563eb', '#0B4F6C', '#16a34a', '#d97706'],
    cartes: [
      { titre: 'Piloter ORBUS, Inbox IA & DCSA eBL', desc: 'Dédouanement GAINDE/ORBUS, injection mails/PDF SEDNA en 1 clic et surrender DCSA eBL sans papier.', to: '/transit', icon: <Ship size={22} />, roles: ['dg', 'transit', 'admin'], nouveau: true },
      { titre: 'WhatsApp Agentic Concierge', desc: 'Devis IMPA multilingue capitaine (FR/EN/ES/IT), note vocale SOF quai et lien Wave client.', to: '/concierge-whatsapp', icon: <MessageCircle size={22} />, roles: INT, nouveau: true },
      { titre: 'Dégroupage LCL & Avis WhatsApp', desc: 'Envoi automatique des avis d’arrivée ECU Worldwide et prévention surestaries J-2.', to: '/transit/lcl', icon: <MessageCircle size={22} />, roles: ['dg', 'transit', 'admin'], nouveau: true },
      { titre: 'Encaisser par Wave / Orange Money', desc: 'Lien de paiement mobile joint à la facture PME pour libération immédiate du BAD.', to: '/transit/lcl', icon: <Smartphone size={22} />, roles: ['dg', 'transit', 'admin'] },
      { titre: 'Traiter les Smart RFQ entrantes', desc: 'Qualifier les demandes de cotation reçues via le portail public MyMaritalia.', to: '/rfqs', icon: <Inbox size={22} />, roles: INT }
    ]
  },
  {
    titre: 'Gouvernance, Triple ISO & Audit',
    couleur: '#7c3aed',
    palette: ['#7c3aed', '#0f766e', '#0B4F6C', '#b45309'],
    cartes: [
      { titre: 'Registre QHSE Triple ISO', desc: 'ISO 9001, 14001 & 45001 Offshore-Ready : audits terrain, écarts et clôtures.', to: '/qhse', icon: <ShieldCheck size={22} />, roles: ['dg', 'qhse', 'shipchandling', 'admin'] },
      { titre: 'Contrôle interne & Visas DG', desc: 'Circuit d’approbation financière sécurisé pour chaque engagement au-delà du seuil.', to: '/qhse', icon: <Lock size={22} />, roles: ['dg', 'qhse', 'admin'] },
      { titre: 'Journal d’audit chaîné SHA-256', desc: 'Traçabilité infalsifiable de chaque validation, signature e-BDN, FDA et paiement.', to: '/admin/audit', icon: <ScrollText size={22} />, roles: ['dg', 'qhse', 'admin'] },
      { titre: 'Académie portuaire Maritalia', desc: 'Parcours de certification interne ORBUS, IMPA et sécurité portuaire ISO 45001.', to: '/academie', icon: <GraduationCap size={22} /> }
    ]
  }
]

export const PARCOURS_CLIENTS: Famille[] = [
  {
    titre: 'Espace Client, Armateur & Importateur',
    couleur: '#d97706',
    palette: ['#d97706', '#0B4F6C', '#20BF9F', '#2563eb'],
    cartes: [
      { titre: 'Control Tower & Passeport Carbone', desc: 'Tracking multimodal CARGOES Flow (ETA prédictive, IoT, eBL) et bilan CO₂ Scope 3 exportable.', to: '/client', icon: <Compass size={22} />, nouveau: true },
      { titre: 'Demander une cotation (Smart RFQ)', desc: 'Devis rapide Shipchandling IMPA, Consignation, Groupage LCL ECU ou Fret Aérien.', to: '/client', icon: <Inbox size={22} /> },
      { titre: 'Simuler un compte d’escale PDA', desc: 'Estimer en 30 secondes les coûts portuaires à Dakar, Sendou ou Ziguinchor.', to: '/simulateur', icon: <Calculator size={22} /> },
      { titre: 'Vérifier un document (QR / Hash)', desc: 'Contrôler l’authenticité d’un FDA, e-BDN ou BAD sur le portail public.', to: '/public', icon: <Globe size={22} /> }
    ]
  }
]

export const MENU_ICON_HUB = <LayoutGrid size={18} />
