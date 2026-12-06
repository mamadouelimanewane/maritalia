import React, { useState } from 'react'
import {
  ScrollText, ShieldCheck, Download, Search, CheckCircle2,
  AlertTriangle, Users, KeyRound, HardDriveUpload, Plus, RotateCcw
} from 'lucide-react'
import { useStore } from '../../store'
import { Page, Card, Kpi, Tabs, Field, useForm } from '../../components/ui'
import { ROLE_LABELS, type Role } from '../../data/seed'
import { confirmer } from '../../lib/dialog'
import { dateTimeFr, downloadCsv, today } from '../../lib/format'

export default function Audit() {
  const s = useStore()
  const [tab, setTab] = useState('journal')
  const [q, setQ] = useState('')
  const [modFilter, setModFilter] = useState('Tous')
  const [pinCur, setPinCur] = useState('')
  const [pinNew, setPinNew] = useState('')
  const [pinMsg, setPinMsg] = useState('')
  const [pwdMap, setPwdMap] = useState<Record<string, string>>({})
  const { v: uForm, bind: bUser, reset: rUser } = useForm({
    name: '',
    email: '',
    password: '',
    role: 'consignation',
    org: 'Maritalia Group SA — Dakar',
    zone: 'Dakar Môle 10'
  })

  const canAdmin = s.session?.role === 'admin' || s.session?.role === 'dg'
  const headHash = s.audit[0]?.hash || '—'

  let brokenLinks = 0
  for (let i = 0; i < s.audit.length - 1; i++) {
    if (s.audit[i].prevHash !== s.audit[i + 1].hash) brokenLinks++
  }
  const chainValid = brokenLinks === 0 && s.audit.length > 0

  const modules = ['Tous', ...Array.from(new Set(s.audit.map((a) => a.module)))]
  const filtered = s.audit.filter((a) => {
    const okQ = !q.trim() || `${a.actor} ${a.action} ${a.target || ''} ${a.hash}`.toLowerCase().includes(q.toLowerCase())
    const okM = modFilter === 'Tous' || a.module === modFilter
    return okQ && okM
  })

  const submitUser = (e: React.FormEvent) => {
    e.preventDefault()
    const res = s.createUser({
      name: uForm.name,
      email: uForm.email,
      password: uForm.password,
      role: uForm.role as Role,
      org: uForm.org,
      zone: uForm.zone
    })
    if (!res.ok) {
      s.setToast(res.error || 'Erreur création compte')
      return
    }
    rUser()
    s.setToast(`Compte nominatif ${uForm.email} créé (mot de passe chiffré SHA-256) !`)
  }

  const submitPin = (e: React.FormEvent) => {
    e.preventDefault()
    const res = s.updateDgPin(pinCur, pinNew)
    if (!res.ok) {
      setPinMsg(res.error || 'Erreur PIN')
      return
    }
    setPinCur('')
    setPinNew('')
    setPinMsg('')
    s.setToast('Code PIN Direction Générale mis à jour avec succès !')
  }

  const downloadJsonBackup = () => {
    const json = s.exportBackupJson()
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `maritalia_production_backup_${today()}.json`
    a.click()
    URL.revokeObjectURL(a.href)
    s.setToast('Sauvegarde complète JSON téléchargée !')
  }

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const text = await file.text()
    const res = s.importBackupJson(text)
    e.target.value = ''
    if (!res.ok) {
      s.setToast(res.error || 'Échec restauration JSON')
      return
    }
    s.setToast('Base de production restaurée depuis le fichier JSON !')
  }

  return (
    <Page
      title="Administration, Sécurité & Journal d’Audit SHA-256"
      subtitle="Traçabilité cryptographique immuable, gestion des comptes nominatifs Maritalia, Code PIN Direction Générale et sauvegardes de production JSON."
      actions={
        <button className="btn btn-sm btn-secondary" onClick={() => downloadCsv('maritalia_audit_sha256.csv', s.audit)}>
          <Download size={14} /> Exporter Audit CSV
        </button>
      }
    >
      <div className="grid grid-4 mb">
        <Kpi label="Entrées chaînées" value={s.audit.length} color="#0B4F6C" icon={<ScrollText size={18} />} />
        <Kpi
          label="Intégrité de la chaîne"
          value={chainValid ? '100 % Valide' : `${brokenLinks} rupture(s)`}
          hint="Contrôle prevHash ↔ hash"
          color={chainValid ? '#16a34a' : '#dc2626'}
          icon={chainValid ? <ShieldCheck size={18} /> : <AlertTriangle size={18} />}
        />
        <Kpi label="Comptes actifs" value={`${s.users.filter((u) => u.active !== false).length} / ${s.users.length}`} color="#20BF9F" icon={<Users size={18} />} />
        <Kpi label="Empreinte de tête" value={<span className="mono" style={{ fontSize: 15 }}>{headHash}</span>} color="#7c3aed" />
      </div>

      <Tabs
        tabs={[
          { id: 'journal', label: 'Journal SHA-256', count: s.audit.length },
          ...(canAdmin ? [{ id: 'users', label: 'Utilisateurs & PIN DG', count: s.users.length }] : []),
          ...(canAdmin ? [{ id: 'backup', label: 'Sauvegarde & Restauration' }] : [])
        ]}
        active={tab}
        onChange={setTab}
      />

      {tab === 'journal' && (
        <Card
          title="Registre chronologique immuable"
          right={
            <span className="badge badge-green">
              <CheckCircle2 size={12} /> {filtered.length} entrée(s) affichée(s)
            </span>
          }
        >
          <div className="row mb" style={{ gap: 8, flexWrap: 'wrap' }}>
            <div className="search" style={{ flex: 1, minWidth: 220 }}>
              <Search size={14} color="#8a9bab" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filtrer par acteur, cible ou empreinte SHA-256…" />
            </div>
            <select value={modFilter} onChange={(e) => setModFilter(e.target.value)} style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid var(--border)' }}>
              {modules.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>

          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Date / Heure</th>
                  <th>Acteur</th>
                  <th>Module</th>
                  <th>Action</th>
                  <th>Cible</th>
                  <th>Empreinte SHA-256</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((a) => (
                  <tr key={a.id}>
                    <td className="small muted">{dateTimeFr(a.at)}</td>
                    <td className="bold">{a.actor}</td>
                    <td><span className="chip">{a.module}</span></td>
                    <td>{a.action}</td>
                    <td className="mono">{a.target || '—'}</td>
                    <td className="mono" style={{ color: 'var(--ocean)' }}>{a.hash}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === 'users' && canAdmin && (
        <div style={{ display: 'grid', gap: 16 }}>
          <div className="grid grid-2" style={{ gridTemplateColumns: '1.5fr 1fr', alignItems: 'start' }}>
            <Card title={<><Users size={16} /> Comptes Utilisateurs &amp; Habilitations RBAC</>} sub="Mots de passe stockés exclusivement sous forme d'empreinte SHA-256.">
              <div className="table-wrap">
                <table className="table">
                  <thead><tr><th>Collaborateur / Client</th><th>Rôle</th><th>Statut</th><th>Nouveau mot de passe</th></tr></thead>
                  <tbody>
                    {s.users.map((u) => (
                      <tr key={u.id}>
                        <td><b>{u.name}</b><div className="mono small muted">{u.email}</div></td>
                        <td><span className="chip">{ROLE_LABELS[u.role]}</span></td>
                        <td>
                          <button
                            className={`btn btn-xs ${u.active !== false ? 'btn-lagoon' : 'btn-danger'}`}
                            disabled={u.id === s.session?.userId}
                            onClick={() => s.toggleUserActive(u.id)}
                          >
                            {u.active !== false ? 'Actif' : 'Désactivé'}
                          </button>
                        </td>
                        <td>
                          <div className="row" style={{ gap: 6 }}>
                            <input
                              type="password"
                              placeholder="Min. 4 car."
                              value={pwdMap[u.id] || ''}
                              onChange={(e) => setPwdMap((p) => ({ ...p, [u.id]: e.target.value }))}
                              style={{ width: 110, padding: '5px 8px', borderRadius: 6, border: '1px solid var(--border)', fontSize: 12 }}
                            />
                            <button
                              className="btn btn-xs btn-secondary"
                              onClick={() => {
                                const res = s.updateUserPassword(u.id, pwdMap[u.id] || '')
                                if (!res.ok) {
                                  s.setToast(res.error || 'Erreur')
                                  return
                                }
                                setPwdMap((p) => ({ ...p, [u.id]: '' }))
                                s.setToast(`Mot de passe mis à jour pour ${u.email}`)
                              }}
                            >
                              Définir
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            <div style={{ display: 'grid', gap: 16 }}>
              <Card title={<><Plus size={16} /> Créer un compte nominatif</>}>
                <form onSubmit={submitUser} style={{ display: 'grid', gap: 10 }}>
                  <Field label="Nom complet *"><input required {...bUser('name')} placeholder="Ex: Aminata Diallo" /></Field>
                  <Field label="E-mail professionnel *"><input required type="email" {...bUser('email')} placeholder="a.diallo@maritaliagroup.com" /></Field>
                  <Field label="Mot de passe initial *"><input required type="password" {...bUser('password')} placeholder="••••••" /></Field>
                  <Field label="Profil / Rôle">
                    <select {...bUser('role')}>
                      {(Object.keys(ROLE_LABELS) as Role[]).map((r) => (
                        <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                      ))}
                    </select>
                  </Field>
                  <button type="submit" className="btn btn-sm">Créer le compte</button>
                </form>
              </Card>

              <Card title={<><KeyRound size={16} /> Sécurité Code PIN Signature DG</>}>
                <form onSubmit={submitPin} style={{ display: 'grid', gap: 10 }}>
                  <Field label="PIN actuel (6 chiffres) *">
                    <input required type="password" inputMode="numeric" maxLength={6} value={pinCur} onChange={(e) => setPinCur(e.target.value)} placeholder="••••••" />
                  </Field>
                  <Field label="Nouveau PIN DG (6 chiffres) *">
                    <input required type="password" inputMode="numeric" maxLength={6} value={pinNew} onChange={(e) => setPinNew(e.target.value)} placeholder="••••••" />
                  </Field>
                  {pinMsg && <div className="small" style={{ color: '#dc2626' }}>{pinMsg}</div>}
                  <button type="submit" className="btn btn-sm btn-lagoon">Mettre à jour le PIN DG</button>
                </form>
              </Card>
            </div>
          </div>
        </div>
      )}

      {tab === 'backup' && canAdmin && (
        <div className="grid grid-2" style={{ alignItems: 'start' }}>
          <Card title={<><Download size={16} /> Sauvegarde Complète Production (JSON)</>} sub="Exporte l'ensemble des escales, devis IMPA, dossiers ORBUS, équipages, comptes et journal SHA-256.">
            <p className="small muted mb">
              Recommandé avant toute migration serveur ou en archivage hebdomadaire pour la Direction Générale.
            </p>
            <button className="btn btn-sm" onClick={downloadJsonBackup}>
              <Download size={14} /> Télécharger Sauvegarde JSON
            </button>
          </Card>

          <Card title={<><HardDriveUpload size={16} /> Restauration &amp; Maintenance Système</>} sub="Importe une sauvegarde JSON certifiée ou restaure l'état d'origine.">
            <div style={{ display: 'grid', gap: 12 }}>
              <label className="small bold">
                Importer un fichier de sauvegarde (.json) :
                <input type="file" accept=".json,application/json" onChange={handleRestoreFile} style={{ marginTop: 6 }} />
              </label>
              <div style={{ paddingTop: 10, borderTop: '1px solid var(--border)' }}>
                <button
                  className="btn btn-xs btn-danger"
                  onClick={async () => {
                    if (
                      await confirmer(
                        'Réinitialiser le référentiel système',
                        'Toutes les opérations saisies localement seront remplacées par le référentiel initial.',
                        { ok: 'Confirmer la réinitialisation', danger: true }
                      )
                    ) {
                      s.reset()
                    }
                  }}
                >
                  <RotateCcw size={13} /> Réinitialiser le référentiel initial
                </button>
              </div>
            </div>
          </Card>
        </div>
      )}
    </Page>
  )
}
