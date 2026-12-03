import type { useStore } from '../store'
import { fcfa, hash, today } from './format'

export type DecisionType = 'dg_approval' | 'fda' | 'stock_alerte' | 'surestaries'

export interface DecisionProposee {
  cle: string
  type: DecisionType
  titre: string
  enjeu?: number
  contexte: string[]
  recommandation: string
  risque: string
  document: { titre: string; corps: string }
  executer: (s: ReturnType<typeof useStore.getState>) => void
}

export const LIBELLES_DECISION: Record<DecisionType, { label: string; couleur: string }> = {
  dg_approval: { label: 'Engagement financier', couleur: '#7c3aed' },
  fda: { label: 'Clôture FDA Escale', couleur: '#0B4F6C' },
  stock_alerte: { label: 'Réappro. Môle 10', couleur: '#d97706' },
  surestaries: { label: 'Alerte Surestaries', couleur: '#dc2626' }
}

export function decisionsDuJour(s: ReturnType<typeof useStore.getState>): DecisionProposee[] {
  const deja = new Set(s.parapheur.filter((p) => p.date === today()).map((p) => p.cle))
  const out: DecisionProposee[] = []

  // 1. Demandes financières en attente DG
  for (const app of s.dgApprovals.filter((a) => a.status === 'en_attente')) {
    const cle = `DG-${app.id}`
    if (deja.has(cle)) continue
    out.push({
      cle,
      type: 'dg_approval',
      titre: `${app.id} — ${app.title}`,
      enjeu: app.amount,
      contexte: [
        `Direction : ${app.department} · Demandeur : ${app.requester}`,
        app.justification
      ],
      recommandation: 'Approuver pour éviter tout blocage opérationnel à quai ou rupture de stock.',
      risque: 'Retard d’appareillage ou perte de commande shipchandling.',
      document: {
        titre: `Autorisation d’engagement ${app.id}`,
        corps: `MARITALIA GROUP SA — DIRECTION GÉNÉRALE\nRéférence : ${app.id}\nDate : ${today()}\nDirection : ${app.department}\nObjet : ${app.title}\nMontant autorisé : ${fcfa(app.amount)}\nMotif : ${app.justification}\n\nBon pour engagement et exécution financière.`
      },
      executer: (st) => {
        st.update('dgApprovals', app.id, {
          status: 'approuve',
          decidedBy: st.session?.name || 'Direction Générale',
          decisionNote: 'Signé depuis le Bureau du DG',
          decidedAt: today()
        }, `Approbation ${app.id}`)
      }
    })
  }

  // 2. Escales appareillées prêtes pour clôture FDA
  for (const call of s.portCalls.filter((c) => c.status === 'fda_en_cours')) {
    const cle = `FDA-${call.id}`
    if (deja.has(cle)) continue
    const totalFda = call.items.reduce((acc, i) => acc + i.actualAmount, 0)
    const solde = totalFda - call.advanceReceived
    out.push({
      cle,
      type: 'fda',
      titre: `Clôturer FDA ${call.vesselName} (${call.id})`,
      enjeu: Math.max(solde, totalFda),
      contexte: [
        `Armateur : ${call.owner} · Escales : ${call.port} (${call.berth})`,
        `Total FDA : ${fcfa(totalFda)} · Avance reçue : ${fcfa(call.advanceReceived)} · Solde : ${fcfa(solde)}`
      ],
      recommandation: 'Émettre le FDA certifié immédiatement pour récupérer le solde de trésorerie sous 48h.',
      risque: 'Immobilisation prolongée du BFR en débours portuaires.',
      document: {
        titre: `Final Disbursement Account — ${call.id}`,
        corps: `FINAL DISBURSEMENT ACCOUNT (FDA)\nEscale : ${call.id} | Navire : ${call.vesselName} (IMO ${call.imo})\nArmateur : ${call.owner}\nTotal débours & honoraires : ${fcfa(totalFda)}\nAvance reçue : ${fcfa(call.advanceReceived)}\nSolde net dû : ${fcfa(solde)}\nEmpreinte SHA-256 : ${hash(call.id + totalFda)}`
      },
      executer: (st) => {
        st.update('portCalls', call.id, { status: 'clos' }, `Clôture FDA ${call.id}`)
        st.notify('consignation', `FDA ${call.id} validé par le DG et prêt à transmission armateur.`, '/escales')
      }
    })
  }

  // 3. Alertes surestaries J-1 / J-2 non notifiées
  for (const tr of s.transitDossiers.filter((d) => d.demurrageDaysLeft <= 2 && !d.whatsappNotified)) {
    const cle = `SUR-${tr.id}`
    if (deja.has(cle)) continue
    out.push({
      cle,
      type: 'surestaries',
      titre: `Relance urgente surestaries J-${tr.demurrageDaysLeft} : ${tr.clientName}`,
      enjeu: tr.amountDue,
      contexte: [
        `Dossier ${tr.id} (${tr.orbusRef}) · Conteneur ${tr.containerOrLta}`,
        `Franchise portuaire restante : ${tr.demurrageDaysLeft} jour(s) · Montant dû : ${fcfa(tr.amountDue)}`
      ],
      recommandation: 'Déclencher l’avis WhatsApp Business + lien de paiement Wave/OM pour éviter les pénalités.',
      risque: 'Application automatique de pénalités de magasinage et détention armateur.',
      document: {
        titre: `Mise en demeure / Avis urgent — ${tr.id}`,
        corps: `MARITALIA TRANSIT (AGR-1999-099)\nClient : ${tr.clientName} (${tr.clientPhone})\nDossier : ${tr.id} / ${tr.orbusRef}\nFranchise restante : J-${tr.demurrageDaysLeft}\nMontant à régler pour libération BAD : ${fcfa(tr.amountDue)}`
      },
      executer: (st) => {
        st.update('transitDossiers', tr.id, { whatsappNotified: true }, `Relance WhatsApp ${tr.id}`)
        st.notify('transit', `Avis urgent WhatsApp déclenché pour ${tr.clientName} (${tr.id}).`, '/transit/lcl')
      }
    })
  }

  // 4. Alertes stock critique IMPA
  for (const item of s.impaCatalog.filter((i) => i.stockQty <= i.minStock)) {
    const cle = `STK-${item.impaCode}`
    if (deja.has(cle)) continue
    const orderCost = item.unitCost * 20
    out.push({
      cle,
      type: 'stock_alerte',
      titre: `Réapprovisionner IMPA ${item.impaCode} (${item.name})`,
      enjeu: orderCost,
      contexte: [
        `Zone : ${item.storageZone} · Stock actuel : ${item.stockQty} ${item.unit} (seuil ${item.minStock})`,
        `Commande suggérée : +20 ${item.unit} auprès fournisseur local agréé`
      ],
      recommandation: 'Valider le bon de réapprovisionnement pour couvrir les prochaines escales pêche.',
      risque: 'Rupture de livraison à quai et perte de marge sur les commandes shipchandling.',
      document: {
        titre: `Bon de réapprovisionnement Môle 10 — ${item.impaCode}`,
        corps: `MARITALIA SHIPSUPPLY (ISSA SN 0003)\nArticle IMPA : ${item.impaCode} — ${item.name}\nQuantité commandée : 20 ${item.unit}\nCoût estimé : ${fcfa(orderCost)}`
      },
      executer: (st) => {
        st.update('impaCatalog', item.id, (it) => ({ stockQty: it.stockQty + 20 }), `Réapprovisionnement ${item.impaCode}`)
        st.notify('shipchandling', `Stock IMPA ${item.impaCode} réapprovisionné (+20 ${item.unit}).`, '/shipsupply')
      }
    })
  }

  return out
}
