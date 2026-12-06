import React, { Suspense, lazy } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useStore } from './store'
import Layout, { RequireRole } from './components/Layout'
import { Toast } from './components/ui'
import Landing from './pages/hub/Landing'
import type { Role } from './data/seed'
import { DialogHost } from './lib/dialog'
import { PILOTE_ROLES } from './lib/escalePilote'
import { COMMERCIAL_ROLES } from './lib/escaleCommercial'

const Hub = lazy(() => import('./pages/hub/Hub'))
const Connexion = lazy(() => import('./pages/hub/Connexion').then((m) => ({ default: m.Connexion })))
const EntreeInterne = lazy(() => import('./pages/hub/Connexion').then((m) => ({ default: m.EntreeInterne })))
const EntreeClients = lazy(() => import('./pages/hub/Connexion').then((m) => ({ default: m.EntreeClients })))
const Public = lazy(() => import('./pages/hub/Public'))
const BureauDG = lazy(() => import('./pages/gouvernance/Bureau'))
const Copilot = lazy(() => import('./pages/innovation/Copilot'))
const Escales = lazy(() => import('./pages/operations/Escales'))
const EscalePilote = lazy(() => import('./pages/operations/EscalePilote'))
const EscaleCommercial = lazy(() => import('./pages/operations/EscaleCommercial'))
const EscaleContestation = lazy(() => import('./pages/operations/EscaleContestation'))
const ShipSupply = lazy(() => import('./pages/operations/ShipSupply'))
const Transit = lazy(() => import('./pages/operations/Transit'))
const Qhse = lazy(() => import('./pages/gouvernance/Qhse'))
const Audit = lazy(() => import('./pages/gouvernance/Audit'))
const RadarAis = lazy(() => import('./pages/innovation/RadarAis'))
const WarRoom = lazy(() => import('./pages/innovation/WarRoom'))
const Observatoire = lazy(() => import('./pages/innovation/Observatoire'))
const Simulateur = lazy(() => import('./pages/innovation/Simulateur'))
const ConseilBancabilite = lazy(() => import('./pages/gouvernance/ConseilBancabilite'))
const OffshoreCnscl = lazy(() => import('./pages/operations/OffshoreCnscl'))
const WhatsappConcierge = lazy(() => import('./pages/innovation/WhatsappConcierge'))
const CartePorts = lazy(() => import('./pages/operations/ExtraPages').then((m) => ({ default: m.CartePorts })))
const ContenuLocal = lazy(() => import('./pages/operations/ExtraPages').then((m) => ({ default: m.ContenuLocal })))
const Academie = lazy(() => import('./pages/operations/ExtraPages').then((m) => ({ default: m.Academie })))
const ClientPortal = lazy(() => import('./pages/operations/ExtraPages').then((m) => ({ default: m.ClientPortal })))

const Private = () => {
  const s = useStore((st) => st.session)
  return s ? <Layout /> : <Navigate to="/" replace />
}
const R = (roles: Role[], el: React.ReactNode) => <RequireRole roles={roles}>{el}</RequireRole>
const INT: Role[] = ['dg', 'consignation', 'shipchandling', 'transit', 'qhse', 'admin']

export default function App() {
  return (
    <BrowserRouter>
      <Suspense
        fallback={
          <div className="skeleton" aria-busy="true">
            <div className="sk" style={{ height: 72 }} />
            <div className="grid grid-4">
              <div className="sk" style={{ height: 96 }} />
              <div className="sk" style={{ height: 96 }} />
              <div className="sk" style={{ height: 96 }} />
              <div className="sk" style={{ height: 96 }} />
            </div>
            <div className="sk" style={{ height: 320 }} />
          </div>
        }
      >
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/connexion" element={<Connexion />} />
          <Route path="/interne/connexion" element={<EntreeInterne />} />
          <Route path="/clients/connexion" element={<EntreeClients />} />
          <Route
            path="/public"
            element={
              <>
                <Public />
                <DialogHost />
              </>
            }
          />
          <Route element={<Private />}>
            <Route path="/hub" element={<Hub />} />
            <Route path="/client" element={R(['client', 'dg', 'admin'], <ClientPortal />)} />
            <Route path="/pilotage/bureau" element={R(['dg', 'admin'], <BureauDG />)} />
            <Route path="/copilot" element={<Copilot />} />
            <Route path="/escales" element={R(['dg', 'consignation', 'admin'], <Escales />)} />
            <Route path="/escale-pilote" element={R(PILOTE_ROLES, <EscalePilote />)} />
            <Route path="/offres-escale" element={R(COMMERCIAL_ROLES, <EscaleCommercial />)} />
            <Route path="/escale-pilote/:escale/contestation/:claim" element={R(['consignation', 'dg', 'admin'], <EscaleContestation />)} />
            <Route path="/shipsupply" element={R(['dg', 'shipchandling', 'consignation', 'admin'], <ShipSupply />)} />
            <Route path="/transit" element={R(['dg', 'transit', 'admin'], <Transit initialTab="dossiers" />)} />
            <Route path="/transit/lcl" element={R(['dg', 'transit', 'admin'], <Transit initialTab="dossiers" />)} />
            <Route path="/rfqs" element={R(INT, <Transit initialTab="rfqs" />)} />
            <Route path="/qhse" element={R(['dg', 'qhse', 'shipchandling', 'admin'], <Qhse />)} />
            <Route path="/gouvernance-conseil" element={R(['dg', 'consignation', 'qhse', 'admin'], <ConseilBancabilite />)} />
            <Route path="/admin/audit" element={R(['dg', 'qhse', 'admin'], <Audit />)} />
            <Route path="/radar-ais" element={R(['dg', 'consignation', 'shipchandling', 'admin'], <RadarAis />)} />
            <Route path="/war-room" element={R(INT, <WarRoom />)} />
            <Route path="/observatoire" element={R(INT, <Observatoire />)} />
            <Route path="/simulateur" element={<Simulateur />} />
            <Route path="/concierge-whatsapp" element={R(INT, <WhatsappConcierge />)} />
            <Route path="/carte-ports" element={R(INT, <CartePorts />)} />
            <Route path="/contenu-local" element={R(INT, <ContenuLocal />)} />
            <Route path="/offshore-cnscl" element={R(['dg', 'consignation', 'shipchandling', 'qhse', 'admin'], <OffshoreCnscl />)} />
            <Route path="/academie" element={<Academie />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      <Toast />
    </BrowserRouter>
  )
}
