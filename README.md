# Maritalia Digital — Écosystème Numérique Maritime, Portuaire & Logistique

Plateforme digitale intégrée conçue pour **Maritalia Group SA** (Port Autonome de Dakar — Môle 10, Sénégal), structurée selon l’ergonomie et l’architecture modulaire **Panorama / Portails Multi-Rôles / Bureau du DG / Chaînage SHA-256 & QR**.

## Architecture & Parcours

* **Panorama d’accueil (`/`)** :
  * **4 Portes d’entrée** : Espace Clients & Armateurs (`/clients/connexion`), Espace Maritalia Interne (`/interne/connexion`), Portail Public sans compte (`/public`) et Guichet ECU Worldwide / LCL (`/transit/lcl`).
  * **Double mode d’exploration** : Vue synthétique par **Applications & Modules** (Cœur de métier, IA & Pilotage, Gouvernance Triple ISO) et **Panorama exhaustif des Parcours Métier** par intention d’action.
* **Espace Interne (`Layout` avec sidebar repliable par groupes, recherche globale & notifications)** :
  1. **Maritalia E-Escale** : Consignation maritime, calcul automatique de PDA par GRT, rapprochement PDA/FDA, *Statement of Facts* (SOF) mobile et scellement SHA-256 + QR.
  2. **Maritalia ShipSupply** : Référentiel & devis rapides **IMPA / ISSA**, surveillance chaîne du froid / DLC / *Bonded Stores* au Môle 10 et signature tactile à bord (*e-BDN*).
  3. **Transit ORBUS & Guichet LCL (ECU Worldwide)** : Suivi douanier ORBUS / BAD électroniques, fret aérien AIBD, corridor Mali, avis d’arrivée WhatsApp Business, alertes surestaries J-1/J-2 et encaissement Wave / Orange Money.
  4. **Portail QHSE Triple ISO & Contrôle Interne** : Registre ISO 9001 / 14001 / 45001 Offshore-Ready et circuit d’approbation financière DG.
  5. **Bureau du DG (10 minutes)** : Parapheur mobile préparant chaque matin les décisions critiques (engagements financiers, clôtures FDA, alertes stock/surestaries) avec signature PIN (`482913`) et empreinte QR vérifiable.
  6. **Radar AIS Dakar, War Room Môle 10, Observatoire Recharts, Simulateur PDA & Maritalia Copilot (IA)** : Cartes Leaflet interactives, graphiques Recharts, journal d’audit chaîné SHA-256, fournisseurs locaux et académie portuaire.

## Dossier commercial

* [docs/Maritalia_Propositions_Digitales_2026.docx](docs/Maritalia_Propositions_Digitales_2026.docx) — Analyse stratégique, catalogue des solutions, tarification modulaire (CAPEX/OPEX) et guide d’entretien DG.

## Stack & Déploiement (Vercel Ready)

* **React 19 + TypeScript + Vite 6 + React Router v7 + Zustand (persistance locale)**
* **Recharts**, **Leaflet / React-Leaflet**, **QRCode**, **SHA-256 natif** et configuration **`vercel.json`** incluse.

## Déploiement & Mode Production

* Par défaut (`vite build` et Vercel), l'application démarre en **Mode Production** (`VITE_DEMO_MODE=false`, `.env.production`) :
  * Formulaires d'accès vierges sans sélecteur de profils de démonstration ni mot de passe pré-rempli ;
  * Mots de passe utilisateurs et Code PIN Direction Générale chiffrés en **SHA-256** dans l'état applicatif ;
  * Console **Administration, Sécurité & Journal SHA-256** (`/admin/audit`) permettant la création de comptes nominatifs, le changement du Code PIN DG et l'export/restauration complète **JSON** ;
  * Configuration **Vercel (`vercel.json`)** avec réécritures SPA, `robots.txt` et Content Security Policy stricte.

```bash
npm install
npm run typecheck
npm run test
npm run build
npm run preview
```

> Pour lancer localement avec les profils d'accès rapides activés : `npm run dev:demo`.
