import { useEffect, useRef, useState } from 'react'
import { PenLine, Clock, Forward, FileText, CheckCircle2, Smartphone, Download } from 'lucide-react'
import { useStore } from '../../store'
import { Page, Card, Kpi, Modal } from '../../components/ui'
import { Qr, verifUrl } from '../../components/Qr'
import { decisionsDuJour, LIBELLES_DECISION, type DecisionProposee } from '../../lib/bureau'
import { APP_CONFIG } from '../../lib/config'
import { downloadCsv, fcfa, today, uid, hash } from '../../lib/format'

const DIRECTIONS = ['Direction Consignation', 'Direction ShipSupply (Môle 10)', 'Direction Transit & ORBUS', 'Direction QHSE']
const heure = () => new Date().toTimeString().slice(0, 5)

export default function Bureau() {
  const s = useStore()
  const debut = useRef(Date.now())
  const [lu, setLu] = useState<string | null>(null)
  const [aSigner, setASigner] = useState<DecisionProposee | null>(null)
  const [code, setCode] = useState('')
  const [dgNote, setDgNote] = useState('')
  const [deleguer, setDeleguer] = useState<DecisionProposee | null>(null)
  const [imprimer, setImprimer] = useState<string | null>(null)
  const [, setTic] = useState(0)

  useEffect(() => {
    const t = setInterval(() => setTic((x) => x + 1), 1000)
    return () => clearInterval(t)
  }, [])

  const decisions = decisionsDuJour(s)
  const signesAujourdhui = s.parapheur.filter((e) => e.date === today())
  const enjeux = decisions.reduce((a, d) => a + (d.enjeu || 0), 0)
  const secondes = Math.round((Date.now() - debut.current) / 1000)
  const duree = `${Math.floor(secondes / 60)} min ${String(secondes % 60).padStart(2, '0')} s`

  const inscrire = (d: DecisionProposee, statut: 'signe' | 'reporte' | 'delegue', delegueA?: string) => {
    const corps = d.document.corps
    s.add(
      'parapheur',
      {
        id: uid('PAR'),
        cle: d.cle,
        type: d.type,
        titre: d.titre,
        date: today(),
        heure: heure(),
        statut,
        signataire: s.session!.name,
        delegueA,
        document: statut === 'signe' ? `${d.document.titre}\n\n${corps}` : undefined,
        hash: statut === 'signe' ? hash(d.cle + corps + today()) : undefined
      },
      statut === 'signe' ? `Signé au parapheur DG : ${d.titre}` : statut === 'reporte' ? `Reporté : ${d.titre}` : `Délégué à ${delegueA} : ${d.titre}`
    )
  }

  const signer = () => {
    if (!aSigner || !s.verifyDgPin(code)) return
    aSigner.executer(useStore.getState())
    inscrire({
      ...aSigner,
      document: {
        ...aSigner.document,
        corps: dgNote.trim() ? `${aSigner.document.corps}\n\nDirective DG : ${dgNote.trim()}` : aSigner.document.corps
      }
    }, 'signe')
    s.setToast(`Signé & scellé SHA-256 : ${aSigner.document.titre}`)
    setASigner(null)
    setCode('')
    setDgNote('')
    setLu(null)
  }

  return (
    <Page
      title="Bureau du Directeur général"
      subtitle="Chaque matin, les décisions critiques (engagements > 500 000 FCFA, clôtures FDA, relances surestaries, réappros Môle 10) sont préparées. Une signature PIN scelle l'acte au parapheur QR."
      actions={
        <button
          className="btn btn-sm btn-secondary"
          onClick={() => {
            downloadCsv('maritalia_parapheur_dg.csv', s.parapheur)
            s.setToast('Parapheur DG exporté en CSV !')
          }}
        >
          <Download size={14} /> Exporter Parapheur CSV
        </button>
      }
    >
      <div className="grid grid-4 mb">
        <Kpi label="Décisions à prendre" value={decisions.length} hint={`≈ ${Math.max(1, Math.round(decisions.length * 0.5))} min`} color="#0B4F6C" icon={<Smartphone size={18} />} />
        <Kpi label="Enjeux financiers" value={fcfa(enjeux, true)} hint="Montants concernés" color="#7c3aed" />
        <Kpi label="Signées aujourd'hui" value={signesAujourdhui.filter((e) => e.statut === 'signe').length} hint={`${signesAujourdhui.filter((e) => e.statut !== 'signe').length} reportée(s) / déléguée(s)`} color="#16a34a" />
        <Kpi label="Temps passé" value={duree} hint="Depuis l'ouverture du bureau" color="#d97706" icon={<Clock size={18} />} />
      </div>

      <div className="grid grid-2" style={{ alignItems: 'start' }}>
        {/* Smartphone DG View */}
        <div style={{ maxWidth: 440, width: '100%', margin: '0 auto', border: '10px solid #0f172a', borderRadius: 28, padding: 12, background: 'var(--bg)', boxShadow: '0 12px 30px rgba(15,23,42,.18)' }}>
          <div className="small muted" style={{ textAlign: 'center', marginBottom: 8 }}>
            {heure()} · Maritalia Digital · {s.session!.name}
          </div>
          {decisions.length ? (
            decisions.map((d) => {
              const lib = LIBELLES_DECISION[d.type]
              return (
                <div key={d.cle} className="card" style={{ marginBottom: 10, borderLeft: `4px solid ${lib.couleur}` }}>
                  <div className="row between small" style={{ gap: 6 }}>
                    <span style={{ color: lib.couleur, fontWeight: 700 }}>{lib.label}</span>
                    {d.enjeu ? <b>{fcfa(d.enjeu, true)}</b> : null}
                  </div>
                  <div style={{ fontWeight: 700, margin: '4px 0 6px' }}>{d.titre}</div>
                  <ul className="small" style={{ margin: '0 0 6px', paddingLeft: 16 }}>
                    {d.contexte.map((c) => <li key={c}>{c}</li>)}
                  </ul>
                  <div className="small" style={{ background: 'rgba(22,163,74,.08)', borderRadius: 6, padding: '6px 8px', marginBottom: 4 }}>
                    <b>Recommandation :</b> {d.recommandation}
                  </div>
                  <div className="small muted" style={{ marginBottom: 6 }}><b>Risque :</b> {d.risque}</div>
                  {lu === d.cle && (
                    <pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'Georgia, serif', fontSize: 12, background: '#fff', border: '1px solid var(--border)', borderRadius: 6, padding: 10, maxHeight: 220, overflow: 'auto', marginBottom: 8 }}>
                      {d.document.corps}
                    </pre>
                  )}
                  <div className="row wrap" style={{ gap: 6 }}>
                    <button className="btn btn-sm" onClick={() => setASigner(d)}><PenLine size={14} /> Signer</button>
                    <button className="btn btn-sm btn-secondary" onClick={() => setLu(lu === d.cle ? null : d.cle)}>
                      <FileText size={14} /> {lu === d.cle ? 'Masquer' : 'Lire'}
                    </button>
                    <button className="btn btn-sm btn-secondary" onClick={() => setDeleguer(d)}><Forward size={14} /> Déléguer</button>
                    <button className="btn btn-sm btn-secondary" onClick={() => inscrire(d, 'reporte')} title="Reporter"><Clock size={14} /></button>
                  </div>
                </div>
              )
            })
          ) : (
            <div className="card" style={{ textAlign: 'center' }}>
              <CheckCircle2 size={36} color="#16a34a" style={{ margin: '0 auto' }} />
              <div style={{ fontWeight: 700, marginTop: 6 }}>Parapheur à jour</div>
              <div className="small muted">Toutes les décisions préparées ont été traitées.</div>
            </div>
          )}
        </div>

        {/* Parapheur & QR */}
        <Card title="Parapheur du jour (SHA-256 & QR)" sub="Actes signés, reportés ou délégués">
          {signesAujourdhui.length === 0 ? (
            <div className="small muted">
              Aucun acte signé aujourd'hui pour le moment. Cliquez sur « Signer » dans le parapheur mobile{APP_CONFIG.isDemo ? <> (code démo : <code>482913</code>)</> : ' avec votre code PIN Direction Générale'}.
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 10 }}>
              {signesAujourdhui.map((p) => (
                <div key={p.id} className="card" style={{ padding: 12 }}>
                  <div className="row between">
                    <b>{p.titre}</b>
                    <span className="badge badge-green">{p.statut}</span>
                  </div>
                  <div className="small muted mt" style={{ marginTop: 4 }}>
                    {p.date} à {p.heure} · {p.signataire} {p.delegueA ? `→ ${p.delegueA}` : ''}
                  </div>
                  {p.hash && (
                    <div className="row between mt" style={{ marginTop: 8 }}>
                      <div className="mono small">{p.hash}</div>
                      <Qr value={verifUrl(p.hash)} size={64} label="Vérifier" />
                    </div>
                  )}
                  {p.document && (
                    <button className="btn btn-xs btn-secondary mt" onClick={() => setImprimer(p.document!)}>
                      Voir l'acte signé
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Modal Signature PIN */}
      <Modal
        open={!!aSigner}
        onClose={() => { setASigner(null); setCode('') }}
        title="Signature électronique Direction Générale"
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => { setASigner(null); setCode('') }}>Annuler</button>
            <button className="btn" disabled={!s.verifyDgPin(code)} onClick={signer}>Confirmer &amp; Sceller SHA-256</button>
          </>
        }
      >
        <p className="small muted mb">Document : <b>{aSigner?.document.titre}</b></p>
        <div style={{ display: 'grid', gap: 10 }}>
          <div className="field">
            <label>Code PIN de signature DG {APP_CONFIG.isDemo ? '(Démo : 482913)' : '(6 chiffres)'}</label>
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="••••••"
            />
          </div>
          <div className="field">
            <label>Directive / Annotation DG (optionnel)</label>
            <input value={dgNote} onChange={(e) => setDgNote(e.target.value)} placeholder="Ex: Bon pour exécution sous réserve contrôle 4-Way" />
          </div>
        </div>
      </Modal>

      {/* Modal Délégation */}
      <Modal open={!!deleguer} onClose={() => setDeleguer(null)} title="Déléguer à une direction">
        <div style={{ display: 'grid', gap: 8 }}>
          {DIRECTIONS.map((dir) => (
            <button
              key={dir}
              className="btn btn-secondary"
              style={{ justifyContent: 'space-between' }}
              onClick={() => {
                if (deleguer) inscrire(deleguer, 'delegue', dir)
                setDeleguer(null)
              }}
            >
              <span>{dir}</span>
              <Forward size={14} />
            </button>
          ))}
        </div>
      </Modal>

      {/* Modal Acte */}
      <Modal open={!!imprimer} onClose={() => setImprimer(null)} title="Acte signé">
        <pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'Georgia, serif', fontSize: 13 }}>{imprimer}</pre>
      </Modal>
    </Page>
  )
}
