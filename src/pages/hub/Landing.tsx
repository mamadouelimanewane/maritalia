import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Anchor, PackageCheck, Ship, MessageCircle, Map as MapIcon, BarChart3,
  Bot, PenLine, Calculator, Radio, Radar, Globe, ShieldCheck, Lock,
  Store, GraduationCap, ArrowRight, Building2, LayoutGrid, Compass
} from 'lucide-react'
import { useStore } from '../../store'
import { Parcours } from '../../components/Parcours'
import { PARCOURS_MARITALIA, PARCOURS_CLIENTS } from '../../data/parcours'
import { CopilotFlottant } from '../../components/CopilotFlottant'

interface ModItem {
  id: string
  to: string
  name: string
  tag: string
  desc: string
  icon: React.ReactNode
  color: string
}

export const MODULES: ModItem[] = [
  { id: 'M1', to: '/escales', name: 'Maritalia E-Escale', tag: 'Audit HarborLab & JIT Portchain', desc: 'Calcul PDA automatique, audit IA ligne à ligne vs barèmes PAD, accostage Just-In-Time et clôture FDA 4-Way.', icon: <Anchor size={22} />, color: '#0B4F6C' },
  { id: 'M2', to: '/shipsupply', name: 'Maritalia ShipSupply', tag: 'Procureship IMPA & e-BDN', desc: 'Devis IMPA avec arbitrage marge IA, chaîne du froid Môle 10, scellés GPS et e-BDN ZeroNorth signé à bord.', icon: <PackageCheck size={22} />, color: '#20BF9F' },
  { id: 'M3', to: '/transit', name: 'Transit ORBUS & Inbox IA', tag: 'DCSA eBL & SEDNA AI', desc: 'Extraction automatique mails/PDF vers ORBUS, connaissements sans papier DCSA eBL, fret AIBD et corridor Mali.', icon: <Ship size={22} />, color: '#1a6f8f' },
  { id: 'M4', to: '/transit/lcl', name: 'Guichet LCL ECU Worldwide', tag: 'Dégroupage, WhatsApp & Wave', desc: 'Avis d’arrivée automatisés WhatsApp, alerte surestaries chiffrée J-2 et encaissement Wave / OM libérant le BAD.', icon: <MessageCircle size={22} />, color: '#2563eb' },
  { id: 'M5', to: '/carte-ports', name: 'Bases Portuaires & Offshore', tag: 'SIG Dakar, Sendou, Ziguinchor', desc: 'Cartographie des implantations (Môle 10, Base SSB, AIBD, Saint-Louis) et logistique énergie / mines.', icon: <MapIcon size={22} />, color: '#7c3aed' },
  { id: 'M6', to: '/observatoire', name: 'Observatoire & Marges', tag: 'Pilotage & reporting DG', desc: 'KPIs par branche, trésorerie immobilisée en débours, graphiques Recharts et export CSV comptable.', icon: <BarChart3 size={22} />, color: '#0f766e' }
]

export const INNOVATION: ModItem[] = [
  { id: 'IA', to: '/copilot', name: 'Maritalia Copilot', tag: 'Assistant IA de pilotage', desc: 'Interroge les 6 pôles en langage naturel (Audit PDA, KYV sanctions, stocks IMPA, ORBUS, Carbone Scope 3).', icon: <Bot size={22} />, color: '#0f766e' },
  { id: 'BD', to: '/pilotage/bureau', name: 'Bureau du DG (10 min)', tag: 'Parapheur mobile & signature', desc: 'Décisions préparées chaque matin : engagements, clôtures FDA, alertes stock. Signature PIN + empreinte QR.', icon: <PenLine size={22} />, color: '#e5533d' },
  { id: 'DT', to: '/radar-ais', name: 'Radar AIS & KYV Dakar', tag: 'Screening Sanctions Windward', desc: 'Détection AIS des navires approchant Dakar, audit comportemental anti-sanctions USD (KYV) et offre 1-clic.', icon: <Radar size={22} />, color: '#7c3aed' },
  { id: 'SI', to: '/simulateur', name: 'Simulateur Coûts & PDA', tag: 'Estimation en 30 secondes', desc: 'Simule droits portuaires, pilotage, remorquage et marge agence selon jauge brute (GRT) et port sénégalais.', icon: <Calculator size={22} />, color: '#1a6f8f' },
  { id: 'WR', to: '/war-room', name: 'War Room Môle 10 / Rade', tag: 'Poste de commandement 24/7', desc: 'Vue sombre opérationnelle : navires à quai, alertes froid, urgences rade et rapport de situation imprimable.', icon: <Radio size={22} />, color: '#b45309' },
  { id: 'PT', to: '/public', name: 'Portail Public & Control Tower', tag: 'Sans compte : BL / Scope 3', desc: 'Suivi multimodal, Smart RFQ, Passeport Carbone Scope 3 (GLEC) et vérification SHA-256 des documents.', icon: <Globe size={22} />, color: '#16a34a' }
]

export const INNOVATION2: ModItem[] = [
  { id: 'QH', to: '/qhse', name: 'Portail QHSE Triple ISO', tag: '9001 • 14001 • 45001', desc: 'Registre audits, non-conformités chaîne du froid, habilitations dockers et conformité Offshore Oil & Gas.', icon: <ShieldCheck size={22} />, color: '#0f766e' },
  { id: 'FR', to: '/gouvernance-conseil', name: 'Fraud Radar & Escrow 24h', tag: 'Game Changer BFR & Conseil', desc: 'Sous-comptes séquestres par escale, escompte bancaire 85 %, détecteur anti-fuites 4 yeux et garanties SLA.', icon: <Lock size={22} />, color: '#be123c' },
  { id: 'WA', to: '/concierge-whatsapp', name: 'WhatsApp Agentic Concierge', tag: 'FR/EN/ES/IT & Note Vocale Quai', desc: 'Devis IMPA par message capitaine, transcription SOF depuis le quai et lien Wave / BAD instantané.', icon: <MessageCircle size={22} />, color: '#25d366' },
  { id: 'OG', to: '/offshore-cnscl', name: 'Offshore BOSIET & CNSCL', tag: 'Sangomar • GTA • Ndayane', desc: 'Passeport équipages BOSIET/HUET, attestation Contenu Local CNSCL Sénégal et bordereaux MARPOL/IMDG.', icon: <ShieldCheck size={22} />, color: '#d97706' },
  { id: 'CL', to: '/contenu-local', name: 'Fournisseurs & Contenu Local', tag: 'Écosystème sénégalais', desc: 'Base qualifiée des fournisseurs locaux (vivres, lubrifiants, EPI, transport corridor) conformes ISO.', icon: <Store size={22} />, color: '#20BF9F' },
  { id: 'AC', to: '/academie', name: 'Académie Portuaire', tag: 'Certification interne', desc: 'Parcours de formation ORBUS INFINITY, nomenclature IMPA/ISSA, sécurité portuaire et consignation.', icon: <GraduationCap size={22} />, color: '#0B4F6C' }
]

function ModCard({ item, connecte }: { item: ModItem; connecte: boolean }) {
  const isPublicRoute = item.to.startsWith('/public') || item.to.startsWith('/simulateur')
  const target = connecte || isPublicRoute ? item.to : `/interne/connexion?suite=${encodeURIComponent(item.to)}`
  return (
    <Link
      to={target}
      className="card mod-card"
      style={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '20px 22px',
        borderLeft: `4px solid ${item.color}`,
        textDecoration: 'none',
        color: 'inherit',
        background: 'var(--surface, #ffffff)',
        position: 'relative'
      }}
    >
      <div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <div style={{ width: 40, height: 40, borderRadius: 8, background: `color-mix(in srgb, ${item.color} 15%, transparent)`, color: item.color, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {item.icon}
          </div>
          <span className="badge" style={{ background: `color-mix(in srgb, ${item.color} 12%, transparent)`, color: item.color, fontWeight: 600, fontSize: 11 }}>
            {item.id}
          </span>
        </div>
        <b style={{ fontSize: 16, display: 'block', marginBottom: 4, color: 'var(--text)' }}>{item.name}</b>
        <div style={{ fontSize: 12, fontWeight: 600, color: item.color, marginBottom: 8 }}>{item.tag}</div>
        <p style={{ fontSize: 13, color: 'var(--text-2)', lineHeight: 1.45, margin: 0 }}>{item.desc}</p>
      </div>
      <div style={{ marginTop: 16, paddingTop: 12, borderTop: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12.5, fontWeight: 600, color: item.color }}>
        <span>Accéder au module</span>
        <ArrowRight size={14} />
      </div>
    </Link>
  )
}

export default function Landing() {
  const session = useStore((s) => s.session)
  const nav = useNavigate()
  const [vue, setVue] = useState<'modules' | 'parcours'>('modules')

  React.useEffect(() => {
    if (session) nav(session.role === 'client' ? '/client' : '/hub', { replace: true })
  }, [session, nav])

  return (
    <div className="panorama">
      <div className="bandeau-confidentiel">
        <ShieldCheck size={12} />
        <span>Démonstrateur confidentiel — proposition digitale pour Maritalia Group SA (Dakar). Données fictives de démonstration.</span>
      </div>

      <header className="pano-nav">
        <div className="brand">
          <div className="mark">MG</div>
          <div>
            <b>Maritalia Digital</b>
            <span>Maritalia Group SA • Port de Dakar (Môle 10)</span>
          </div>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <Link to="/public" className="btn btn-secondary btn-sm">
            <Globe size={14} /> Portail public & Tracking
          </Link>
          <Link to="/connexion" className="btn btn-sm">
            Se connecter <ArrowRight size={14} />
          </Link>
        </div>
      </header>

      <main className="pano-corps">
        <div className="page-hero">
          <div style={{ minWidth: 0, flex: 1 }}>
            <h1>Écosystème numérique maritime, portuaire & logistique</h1>
            <p>
              Tous les modules de la plateforme Maritalia Digital, classés par ce que chaque métier a à faire : Consignation E-Escale,
              ShipSupply IMPA, Transit ORBUS & ECU Worldwide, QHSE Triple ISO et Bureau du DG.
            </p>
            <div className="row" style={{ gap: 10, marginTop: 14, flexWrap: 'wrap' }}>
              <Link className="btn btn-primary" to="/connexion?suite=%2Fescale-pilote">
                Démonstration Maritalia Escale
              </Link>
              <Link className="btn btn-secondary" to="/connexion?suite=%2Foffres-escale">
                Offres d’escale et flotte
              </Link>
            </div>
          </div>
        </div>

        <div className="pano-portes">
          <Link to="/clients/connexion" className="pano-porte" style={{ ['--pp' as string]: '#d97706', ['--pp2' as string]: '#b45309' }}>
            <span className="pp-ic"><Building2 size={20} /></span>
            <div>
              <b>Espace Clients & Armateurs</b>
              <span>Suivi BL/LTA, demandes RFQ et comptes d’escale</span>
              <code>/clients</code>
            </div>
            <ArrowRight size={16} />
          </Link>

          <Link to="/interne/connexion" className="pano-porte" style={{ ['--pp' as string]: '#0b4f6c', ['--pp2' as string]: '#1a6f8f' }}>
            <span className="pp-ic"><ShieldCheck size={20} /></span>
            <div>
              <b>Espace Maritalia</b>
              <span>Accès interne : DG, Consignation, Môle 10, Transit, QHSE</span>
              <code>/interne</code>
            </div>
            <ArrowRight size={16} />
          </Link>

          <Link to="/public" className="pano-porte" style={{ ['--pp' as string]: '#047857', ['--pp2' as string]: '#0f766e' }}>
            <span className="pp-ic"><Globe size={20} /></span>
            <div>
              <b>Portail Public & Tracking</b>
              <span>Suivi expéditions, Smart RFQ et vérif SHA-256 sans compte</span>
              <code>/public</code>
            </div>
            <ArrowRight size={16} />
          </Link>

          <Link to="/interne/connexion?suite=%2Ftransit%2Flcl" className="pano-porte" style={{ ['--pp' as string]: '#6d28d9', ['--pp2' as string]: '#be123c' }}>
            <span className="pp-badge">NOUVEAU</span>
            <span className="pp-ic"><Ship size={20} /></span>
            <div>
              <b>Guichet ECU Worldwide / LCL</b>
              <span>Dégroupage, avis WhatsApp, BAD électronique & Wave/OM</span>
              <code>/transit/lcl</code>
            </div>
            <ArrowRight size={16} />
          </Link>
        </div>

        {/* Sélecteur de vue : Modules vs Parcours */}
        <div style={{ margin: '28px 0 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, borderBottom: '1px solid var(--border)', paddingBottom: 16 }}>
          <div>
            <div style={{ fontSize: 13, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--muted)', fontWeight: 600 }}>
              Mode d'exploration
            </div>
            <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--text)' }}>
              {vue === 'modules' ? 'Vue synthétique : Applications & Modules' : 'Panorama exhaustif : Parcours Métier'}
            </div>
          </div>
          <div style={{ display: 'inline-flex', background: 'var(--surface-2)', padding: 4, borderRadius: 8, border: '1px solid var(--border)' }}>
            <button
              className={`btn btn-sm ${vue === 'modules' ? '' : 'btn-secondary'}`}
              style={{ borderRadius: 6, border: 'none', background: vue === 'modules' ? 'var(--ocean)' : 'transparent', color: vue === 'modules' ? '#fff' : 'var(--text-2)' }}
              onClick={() => setVue('modules')}
            >
              <LayoutGrid size={15} /> 1. Vue Modules & Innovations
            </button>
            <button
              className={`btn btn-sm ${vue === 'parcours' ? '' : 'btn-secondary'}`}
              style={{ borderRadius: 6, border: 'none', background: vue === 'parcours' ? 'var(--ocean)' : 'transparent', color: vue === 'parcours' ? '#fff' : 'var(--text-2)' }}
              onClick={() => setVue('parcours')}
            >
              <Compass size={15} /> 2. Panorama des Parcours
            </button>
          </div>
        </div>

        {vue === 'modules' ? (
          <div>
            <div className="pano-sep" style={{ marginTop: 12, paddingTop: 0, borderTop: 'none' }}>
              <h2>Les 6 Applications Cœur de Métier</h2>
              <p>Chaque pôle opérationnel dispose d'une application dédiée, connectée au même registre unifié et au journal SHA-256.</p>
            </div>
            <div className="grid grid-3" style={{ gap: 18, marginTop: 16 }}>
              {MODULES.map((m) => <ModCard key={m.id} item={m} connecte={!!session} />)}
            </div>

            <div className="pano-sep">
              <h2>Intelligence Artificielle & Outils de Pilotage</h2>
              <p>Des outils décisionnels de pointe pour éclairer la Direction Générale, anticiper les escales AIS et gérer le Môle 10.</p>
            </div>
            <div className="grid grid-3" style={{ gap: 18, marginTop: 16 }}>
              {INNOVATION.map((m) => <ModCard key={m.id} item={m} connecte={!!session} />)}
            </div>

            <div className="pano-sep">
              <h2>Gouvernance Triple ISO, Paiement Mobile & Écosystème</h2>
              <p>Conformité Offshore Oil & Gas, traçabilité infalsifiable, recouvrement Wave/OM et contenu local sénégalais.</p>
            </div>
            <div className="grid grid-3" style={{ gap: 18, marginTop: 16 }}>
              {INNOVATION2.map((m) => <ModCard key={m.id} item={m} connecte={!!session} />)}
            </div>

            <div className="card mt" style={{ marginTop: 36, padding: '24px 28px', background: 'linear-gradient(135deg, rgba(11, 79, 108, 0.06), rgba(32, 191, 159, 0.08))', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
              <div>
                <b style={{ fontSize: 16, display: 'block', marginBottom: 4 }}>Besoin d'une vue par cas d'usage concret ?</b>
                <span style={{ fontSize: 13.5, color: 'var(--text-2)' }}>Explorez tous les parcours métiers organisés par intention d'action (équipes Maritalia & clients).</span>
              </div>
              <button className="btn btn-sm" onClick={() => { setVue('parcours'); window.scrollTo({ top: 380, behavior: 'smooth' }) }}>
                Ouvrir le panorama des parcours <ArrowRight size={14} />
              </button>
            </div>
          </div>
        ) : (
          <div>
            <div className="pano-sep" style={{ marginTop: 12, paddingTop: 0, borderTop: 'none' }}>
              <h2>Parcours des équipes Maritalia</h2>
              <p>Cinq familles de parcours métier : on entre par l'action concrète du collaborateur ou du Directeur Général.</p>
            </div>
            <Parcours familles={PARCOURS_MARITALIA} role="dg" tout connexionTo="/interne/connexion" />

            <div className="pano-sep">
              <h2>Espace Client, Armateur & Importateur</h2>
              <p>Le parcours digital complet proposé aux armateurs, affréteurs et clients ECU Worldwide.</p>
            </div>
            <Parcours familles={PARCOURS_CLIENTS} role="client" tout decalage={PARCOURS_MARITALIA.length} connexionTo="/clients/connexion" />
          </div>
        )}
      </main>

      <footer className="pano-pied">
        © 2026 Maritalia Digital — Démonstrateur conçu pour Maritalia Group SA (SN-DKR-1984-B-37 • AGR-1999-099). Données fictives de démonstration.
      </footer>
      <CopilotFlottant />
    </div>
  )
}
