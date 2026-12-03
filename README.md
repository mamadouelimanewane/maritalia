# Maritalia Digital 360

Plateforme digitale intégrée et dossier de propositions commerciales conçus pour **Maritalia Group SA** (Port Autonome de Dakar — Môle 10, Sénégal).

## Modules implémentés

1. **01 • MyMaritalia Portal** : Vitrine corporate bilingue (FR/EN), suivi temps réel (BL / LTA / ORBUS / Escale) et formulaire de cotation rapide (*Smart RFQ*).
2. **02 • Maritalia E-Escale** : Calcul automatique de PDA selon la jauge brute (GRT), suivi PDA vs Réel (FDA), gestion des débours et *Statement of Facts* (SOF) mobile.
3. **03 • Maritalia ShipSupply** : Référentiel & devis rapides **IMPA / ISSA**, gestion des stocks (chaîne du froid, DLC, *Bonded Stores*) et signature électronique à bord (*e-BDN*).
4. **04 • Cockpit Transit, ORBUS & Dégroupage LCL** : Suivi douanier ORBUS/BAD, dégroupage ECU Worldwide, alertes surestaries, avis d’arrivée WhatsApp Business et règlement mobile (Wave / Orange Money).
5. **05 • Portail QHSE « Triple ISO » & Contrôle Interne DG** : Registre ISO 9001 / 14001 / 45001, circuit d’approbation financière Direction Générale et piste d’audit (*Audit Trail*).
6. **06 • Maritalia Command Center (BI, Radar AIS & IA)** : Indicateurs Direction Générale, prospection proactive des navires en approche de Dakar (AIS) et Assistant IA connecté aux données opérationnelles.

## Dossier commercial

* [docs/Maritalia_Propositions_Digitales_2026.docx](docs/Maritalia_Propositions_Digitales_2026.docx) — Analyse stratégique du modèle économique, catalogue des 6 solutions, tarification modulaire (CAPEX/OPEX) et guide d’entretien DG.

## Démarrage rapide

Prérequis : **Node.js 22+** (utilise `node:sqlite` natif, sans compilation C++).

```bash
npm install
npm run dev
```

* Frontend Vite : `http://localhost:5180`
* API Express + SQLite : `http://localhost:3180`

En mode production :

```bash
npm run build
npm start
```
