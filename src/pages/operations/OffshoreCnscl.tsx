import React, { useState } from 'react'
import { Flame, Users, FileCheck2, ShieldAlert, Download, Plus, RefreshCw, Trash2 } from 'lucide-react'
import { useStore } from '../../store'
import { Page, Card, Kpi, Badge, Tabs, Field, useForm } from '../../components/ui'
import { Qr, verifUrl } from '../../components/Qr'
import { downloadCsv, fcfa, hash, today } from '../../lib/format'
import { computeCnsclAttestation, evaluateCrewReadiness, marpolSummary } from '../../lib/gameChangers'

export default function OffshoreCnscl() {
  const s = useStore()
  const [tab, setTab] = useState('crew')
  const { v: crewForm, bind: bCrew, reset: rCrew } = useForm({
    fullName: '',
    nationality: 'Sénégal',
    roleTitle: 'Technicien Offshore',
    vesselOrBase: 'Base SSB Môle 10',
    bosietExpiry: '2027-10-01',
    medicalExpiry: '2027-08-01',
    padPass: 'PASS-SSB-2026'
  })
  const { v: marForm, bind: bMar, reset: rMar } = useForm({
    vesselName: 'OSV Sangomar Pioneer',
    wasteType: 'Sludge / Huiles usées (Annex I)',
    qtyTonnes: 3.5,
    facility: 'Centre Agréé Hann / Môle 10'
  })

  const crewStats = evaluateCrewReadiness(s.offshoreCrew)
  const cnscl = computeCnsclAttestation(s.suppliers)
  const marpolStats = marpolSummary(s.marpolManifests)

  const renewBosiet = (id: string, name: string) => {
    s.update('offshoreCrew', id, { bosietExpiry: '2028-06-30', status: 'apte' }, `Renouvellement BOSIET ${name}`)
    s.setToast(`Passeport BOSIET / HUET de ${name} renouvelé (Apte Offshore) !`)
  }

  const addCrew = (e: React.FormEvent) => {
    e.preventDefault()
    const id = `CRW-${s.offshoreCrew.length + 1}`
    s.add('offshoreCrew', {
      id,
      fullName: crewForm.fullName,
      nationality: crewForm.nationality,
      roleTitle: crewForm.roleTitle,
      vesselOrBase: crewForm.vesselOrBase,
      bosietExpiry: crewForm.bosietExpiry,
      medicalExpiry: crewForm.medicalExpiry,
      padPass: crewForm.padPass,
      status: 'apte'
    }, `Habilitation Offshore ${crewForm.fullName}`)
    rCrew()
    s.setToast(`Intervenant ${crewForm.fullName} enregistré au Passeport Offshore !`)
  }

  const addMarpol = (e: React.FormEvent) => {
    e.preventDefault()
    const id = `MRP-2026-0${s.marpolManifests.length + 1}`
    s.add('marpolManifests', {
      id,
      vesselName: marForm.vesselName,
      wasteType: marForm.wasteType as any,
      qtyTonnes: Number(marForm.qtyTonnes) || 2.0,
      facility: marForm.facility,
      date: today(),
      status: 'en_attente',
      hash: hash(`${id}|${marForm.vesselName}`)
    }, `Bordereau MARPOL ${id}`)
    rMar()
    s.setToast(`Bordereau MARPOL ${id} enregistré pour traçabilité quai → centre agréé !`)
  }

  const exportCnscl = () => {
    downloadCsv(
      'maritalia_attestation_contenu_local_cnscl.csv',
      s.suppliers.map((sup) => ({
        Fournisseur: sup.name,
        Ville: sup.city,
        Specialite: sup.specialty,
        Conforme_ISO: sup.isoCompliant ? 'OUI' : 'EN_AUDIT',
        Volume_Annuel_FCFA: sup.annualVolumeFcfa,
        Taux_Global_CNSCL_Pct: cnscl.senegalPct,
        Empreinte_SHA256: cnscl.attestationHash
      }))
    )
    s.log('Offshore CNSCL', 'Export attestation mensuelle Contenu Local CNSCL', cnscl.attestationHash)
    s.setToast(`Attestation CNSCL (${cnscl.senegalPct} % Contenu Local) exportée en CSV !`)
  }

  return (
    <Page
      title="Passeport Offshore Oil & Gas, BOSIET & Contenu Local CNSCL"
      subtitle="Préparation appels d'offres Sangomar, GTA Saint-Louis & Ndayane : habilitations BOSIET/HUET équipages, attestation mensuelle CNSCL et bordereaux MARPOL/IMDG."
      actions={
        <button className="btn btn-sm btn-lagoon" onClick={exportCnscl}>
          <Download size={14} /> Attestation CNSCL (CSV)
        </button>
      }
    >
      <div className="grid grid-4 mb">
        <Kpi label="Part Contenu Local CNSCL" value={`${cnscl.senegalPct} %`} hint={cnscl.eligibleOilAndGas ? 'Éligible Majors OGP (≥ 65 %)' : 'Objectif ≥ 65 %'} color="#20BF9F" icon={<Flame size={18} />} />
        <Kpi label="Équipages aptes Offshore" value={`${crewStats.aptes} / ${crewStats.total}`} hint={`${crewStats.bloques} bloqué(s) · ${crewStats.aRenouveler} J-7`} color="#0B4F6C" icon={<Users size={18} />} />
        <Kpi label="Volume local ISO audité" value={fcfa(cnscl.localIsoVol, true)} color="#16a34a" />
        <Kpi label="Déchets MARPOL suivis" value={`${marpolStats.totalTons} t`} hint={`${marpolStats.collected} / ${s.marpolManifests.length} certifiés`} color="#7c3aed" icon={<Trash2 size={18} />} />
      </div>

      <Tabs
        tabs={[
          { id: 'crew', label: 'Passeport Crew BOSIET / HUET', count: crewStats.bloques + crewStats.aRenouveler },
          { id: 'cnscl', label: 'Attestation Contenu Local CNSCL', count: s.suppliers.length },
          { id: 'marpol', label: 'Bordereaux MARPOL & IMDG', count: s.marpolManifests.length }
        ]}
        active={tab}
        onChange={setTab}
      />

      {tab === 'crew' && (
        <div className="grid grid-2" style={{ gridTemplateColumns: '1.6fr 1fr', alignItems: 'start' }}>
          <Card title="Habilitations Offshore & Blocage Automatique Embarquement" sub="Tout collaborateur ou marin dont le BOSIET/HUET ou la visite médicale expire est bloqué avant embarquement Base SSB.">
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Nom / Fonction</th><th>Affectation</th><th>BOSIET / Médical</th><th>Pass PAD</th><th>Statut</th><th>Action</th></tr></thead>
                <tbody>
                  {s.offshoreCrew.map((m) => (
                    <tr key={m.id}>
                      <td><b>{m.fullName}</b><div className="small muted">{m.roleTitle} · {m.nationality}</div></td>
                      <td className="small">{m.vesselOrBase}</td>
                      <td className="small"><div>BOSIET : {m.bosietExpiry}</div><div className="muted">Médical : {m.medicalExpiry}</div></td>
                      <td className="mono">{m.padPass}</td>
                      <td><Badge s={m.status} /></td>
                      <td>
                        {m.status !== 'apte' ? (
                          <button className="btn btn-xs btn-lagoon" onClick={() => renewBosiet(m.id, m.fullName)}>
                            <RefreshCw size={12} /> Renouveler
                          </button>
                        ) : (
                          <span className="small muted">À jour</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <Card title="Enregistrer un intervenant Offshore">
            <form onSubmit={addCrew} style={{ display: 'grid', gap: 10 }}>
              <Field label="Nom complet *"><input required {...bCrew('fullName')} placeholder="Ex: Moussa Diouf" /></Field>
              <Field label="Fonction *"><input required {...bCrew('roleTitle')} /></Field>
              <Field label="Base / Navire"><input {...bCrew('vesselOrBase')} /></Field>
              <Field label="Expiration BOSIET"><input type="date" {...bCrew('bosietExpiry')} /></Field>
              <Field label="N° Pass Sûreté PAD"><input {...bCrew('padPass')} /></Field>
              <button type="submit" className="btn btn-sm"><Plus size={14} /> Ajouter au Passeport Offshore</button>
            </form>
          </Card>
        </div>
      )}

      {tab === 'cnscl' && (
        <Card title={<><FileCheck2 size={16} /> Attestation Mensuelle Contenu Local — Format CNSCL Sénégal</>} sub="Justificatif auditable exigé par les opérateurs pétroliers, gaziers et miniers (Woodside, BP, Kosmos, Petrosen).">
          <div className="grid grid-3 mb">
            <Kpi label="Achats locaux totaux" value={fcfa(cnscl.totalVol, true)} color="#0B4F6C" />
            <Kpi label="Part certifiée ISO Sénégal" value={fcfa(cnscl.localIsoVol, true)} color="#20BF9F" />
            <Kpi label="Score CNSCL certifié" value={`${cnscl.senegalPct} %`} color="#16a34a" />
          </div>
          <div className="row between" style={{ paddingTop: 12, borderTop: '1px solid var(--border)' }}>
            <div>
              <div className="small bold">Sceau d'authenticité CNSCL Maritalia Group SA</div>
              <div className="mono">{cnscl.attestationHash}</div>
              <div className="small muted mt">Inclut {cnscl.compliantCount} fournisseur(s) sénégalais audités conformes ISO 9001/14001/45001.</div>
            </div>
            <Qr value={verifUrl(cnscl.attestationHash)} size={74} label="Attestation CNSCL" />
          </div>
        </Card>
      )}

      {tab === 'marpol' && (
        <div className="grid grid-2" style={{ gridTemplateColumns: '1.5fr 1fr', alignItems: 'start' }}>
          <Card title={<><ShieldAlert size={16} /> Manifestes Déchets MARPOL &amp; Colis Dangereux IMDG</>}>
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Réf.</th><th>Navire</th><th>Flux MARPOL / IMDG</th><th className="num">Quantité</th><th>Statut</th><th>Action</th></tr></thead>
                <tbody>
                  {s.marpolManifests.map((m) => (
                    <tr key={m.id}>
                      <td className="mono bold">{m.id}</td>
                      <td><b>{m.vesselName}</b><div className="small muted">{m.date}</div></td>
                      <td className="small">{m.wasteType}<div className="muted">{m.facility}</div></td>
                      <td className="num bold">{m.qtyTonnes} t</td>
                      <td><Badge s={m.status} /></td>
                      <td>
                        {m.status !== 'certifie' && (
                          <button className="btn btn-xs btn-lagoon" onClick={() => { s.update('marpolManifests', m.id, { status: 'certifie' }, `Certification MARPOL ${m.id}`); s.setToast(`Bordereau ${m.id} certifié !`) }}>
                            Certifier enlèvement
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <Card title="Nouveau Bordereau MARPOL / IMDG">
            <form onSubmit={addMarpol} style={{ display: 'grid', gap: 10 }}>
              <Field label="Navire *"><input required {...bMar('vesselName')} /></Field>
              <Field label="Type de flux">
                <select {...bMar('wasteType')}>
                  <option>Sludge / Huiles usées (Annex I)</option>
                  <option>Déchets solides (Annex V)</option>
                  <option>Colis IMDG Classe 3</option>
                </select>
              </Field>
              <Field label="Quantité (tonnes)"><input type="number" step="0.1" {...bMar('qtyTonnes')} /></Field>
              <Field label="Centre agréé de traitement"><input {...bMar('facility')} /></Field>
              <button type="submit" className="btn btn-sm"><Plus size={14} /> Enregistrer bordereau</button>
            </form>
          </Card>
        </div>
      )}
    </Page>
  )
}
