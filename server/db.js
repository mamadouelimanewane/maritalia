import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, '..', 'data');
fs.mkdirSync(dataDir, { recursive: true });

export const dbPath = path.join(dataDir, 'maritalia.sqlite');
export const db = new DatabaseSync(dbPath);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export function initDb() {
  db.exec(`
    -- 1. Portail : Demandes de cotation (Smart RFQ) & Suivi Client
    CREATE TABLE IF NOT EXISTS rfq_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ref_code TEXT UNIQUE NOT NULL,
      service_type TEXT NOT NULL, -- 'Consignation', 'Shipchandling', 'Transit LCL', 'Fret Aérien'
      company_name TEXT NOT NULL,
      contact_name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT,
      port TEXT NOT NULL,
      details TEXT NOT NULL,
      estimated_value_fcfa INTEGER DEFAULT 0,
      status TEXT DEFAULT 'Nouveau',
      created_at TEXT DEFAULT (datetime('now'))
    );

    -- 2. Consignation & E-Escale (PDA / FDA / SOF)
    CREATE TABLE IF NOT EXISTS port_calls (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      call_ref TEXT UNIQUE NOT NULL,
      vessel_name TEXT NOT NULL,
      flag TEXT NOT NULL,
      imo_number TEXT NOT NULL,
      vessel_type TEXT NOT NULL,
      grt INTEGER NOT NULL,
      port TEXT NOT NULL,
      berth TEXT NOT NULL,
      eta TEXT NOT NULL,
      etd TEXT NOT NULL,
      owner_name TEXT NOT NULL,
      boarding_clerk TEXT NOT NULL,
      status TEXT DEFAULT 'En escale', -- 'Attendu', 'En escale', 'Appareillé - FDA en cours', 'FDA Clôturé'
      pda_total_fcfa INTEGER NOT NULL,
      fda_total_fcfa INTEGER DEFAULT 0,
      advance_received_fcfa INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS port_call_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      port_call_id INTEGER NOT NULL REFERENCES port_calls(id) ON DELETE CASCADE,
      category TEXT NOT NULL, -- 'Droits PAD', 'Pilotage', 'Remorquage', 'Lamanage', 'Crew Change', 'Honoraires Agence'
      description TEXT NOT NULL,
      pda_amount_fcfa INTEGER NOT NULL,
      actual_amount_fcfa INTEGER NOT NULL,
      receipt_ref TEXT,
      verified INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS sof_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      port_call_id INTEGER NOT NULL REFERENCES port_calls(id) ON DELETE CASCADE,
      event_time TEXT NOT NULL,
      event_label TEXT NOT NULL,
      recorded_by TEXT NOT NULL
    );

    -- 3. ShipSupply : Catalogue IMPA / Stocks / Devis / e-BDN
    CREATE TABLE IF NOT EXISTS impa_catalog (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      impa_code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      category TEXT NOT NULL, -- 'Vivres Frais', 'Surgelés', 'Bonded Stores', 'Pont & Machine', 'Lubrifiants', 'EPI / Sécurité'
      unit TEXT NOT NULL,
      stock_qty REAL NOT NULL,
      min_stock REAL NOT NULL,
      unit_cost_fcfa INTEGER NOT NULL,
      unit_price_fcfa INTEGER NOT NULL,
      expiry_date TEXT,
      storage_zone TEXT NOT NULL,
      is_bonded INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS ship_quotes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      quote_ref TEXT UNIQUE NOT NULL,
      vessel_name TEXT NOT NULL,
      port TEXT NOT NULL,
      items_count INTEGER NOT NULL,
      total_cost_fcfa INTEGER NOT NULL,
      total_sale_fcfa INTEGER NOT NULL,
      margin_pct REAL NOT NULL,
      status TEXT DEFAULT 'Devis envoyé', -- 'Brouillon', 'Devis envoyé', 'Commandé', 'Livré e-BDN'
      captain_signed_by TEXT,
      signature_data TEXT,
      delivered_at TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ship_quote_lines (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      quote_id INTEGER NOT NULL REFERENCES ship_quotes(id) ON DELETE CASCADE,
      impa_code TEXT NOT NULL,
      description TEXT NOT NULL,
      qty REAL NOT NULL,
      unit_price_fcfa INTEGER NOT NULL,
      line_total_fcfa INTEGER NOT NULL
    );

    -- 4. Transit, ORBUS & Dégroupage LCL (ECU Worldwide)
    CREATE TABLE IF NOT EXISTS transit_dossiers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tracking_ref TEXT UNIQUE NOT NULL, -- BL / LTA / Dossier
      mode TEXT NOT NULL, -- 'Maritime LCL (ECU)', 'Maritime FCL', 'Fret Aérien (AIBD)', 'Corridor Mali'
      container_or_lta TEXT NOT NULL,
      client_name TEXT NOT NULL,
      client_phone TEXT NOT NULL,
      origin TEXT NOT NULL,
      destination TEXT NOT NULL,
      orbus_ref TEXT NOT NULL,
      bad_status TEXT NOT NULL, -- 'En attente', 'BAD Électronique Émis', 'Enlevé'
      current_stage TEXT NOT NULL, -- 'Manifesté', 'En douane ORBUS', 'BAD Émis', 'En livraison', 'Livré'
      demurrage_days_left INTEGER DEFAULT 5,
      amount_due_fcfa INTEGER NOT NULL,
      payment_status TEXT DEFAULT 'En attente', -- 'En attente', 'Payé (Wave)', 'Payé (Orange Money)', 'Payé (Virement)'
      whatsapp_notified INTEGER DEFAULT 0,
      updated_at TEXT DEFAULT (datetime('now'))
    );

    -- 5. QHSE Triple ISO & Workflow Validation Financière DG + Audit Trail
    CREATE TABLE IF NOT EXISTS qhse_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      record_ref TEXT UNIQUE NOT NULL,
      iso_standard TEXT NOT NULL, -- 'ISO 9001:2015', 'ISO 14001:2015', 'ISO 45001:2018'
      record_type TEXT NOT NULL, -- 'Audit Terrain', 'Incident / Presqu\'accident', 'Habilitation', 'Non-conformité'
      site TEXT NOT NULL,
      title TEXT NOT NULL,
      severity TEXT NOT NULL, -- 'Mineure', 'Majeure', 'Critique', 'Conforme'
      status TEXT NOT NULL, -- 'Ouvert', 'Action corrective', 'Clôturé'
      reported_by TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS dg_approvals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      req_ref TEXT UNIQUE NOT NULL,
      department TEXT NOT NULL,
      title TEXT NOT NULL,
      requester TEXT NOT NULL,
      amount_fcfa INTEGER NOT NULL,
      justification TEXT NOT NULL,
      status TEXT DEFAULT 'En attente DG', -- 'En attente DG', 'Approuvé DG', 'Rejeté'
      decided_by TEXT,
      decision_note TEXT,
      decided_at TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor TEXT NOT NULL,
      module TEXT NOT NULL,
      action TEXT NOT NULL,
      details TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );

    -- 6. Veille AIS Navires approche Dakar
    CREATE TABLE IF NOT EXISTS ais_vessels (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      mmsi TEXT UNIQUE NOT NULL,
      vessel_name TEXT NOT NULL,
      flag TEXT NOT NULL,
      vessel_type TEXT NOT NULL,
      distance_nm REAL NOT NULL,
      speed_kn REAL NOT NULL,
      eta_dakar TEXT NOT NULL,
      assigned_agent TEXT, -- NULL si opportunité commerciale
      opportunity_score INTEGER NOT NULL,
      estimated_potential_fcfa INTEGER NOT NULL,
      outreach_status TEXT DEFAULT 'À prospecter'
    );
  `);

  const existingCalls = db.prepare('SELECT COUNT(*) as c FROM port_calls').get().c;
  const existingAis = db.prepare('SELECT COUNT(*) as c FROM ais_vessels').get().c;
  if (existingCalls === 0 || existingAis === 0) {
    db.exec('BEGIN;');
    try {
      if (existingCalls > 0) {
        db.exec(`
          DELETE FROM rfq_requests;
          DELETE FROM port_calls;
          DELETE FROM impa_catalog;
          DELETE FROM ship_quotes;
          DELETE FROM transit_dossiers;
          DELETE FROM qhse_records;
          DELETE FROM dg_approvals;
          DELETE FROM audit_logs;
          DELETE FROM ais_vessels;
        `);
      }
      seedData();
      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }
  }
}

function seedData() {
  // RFQs
  const insRfq = db.prepare(`
    INSERT INTO rfq_requests (ref_code, service_type, company_name, contact_name, email, phone, port, details, estimated_value_fcfa, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insRfq.run('RFQ-2026-101', 'Shipchandling', 'Pesca Mediterranea Srl', 'Cap. Marco Rossi', 'm.rossi@pescamed.it', '+39 340 882 1190', 'Dakar (Môle 10)', 'Avitaillement complet 14 jours vivres frais + lubrifiants SAE 40', 4850000, 'Devis envoyé');
  insRfq.run('RFQ-2026-102', 'Transit LCL', 'Sénégal Agro Import SARL', 'Cheikh Diop', 'cdiop@senagro.sn', '+221 77 412 88 90', 'Dakar (PAD)', 'Groupage LCL 4.2 CBM depuis Anvers via ECU Worldwide + dédouanement ORBUS', 920000, 'En cours');
  insRfq.run('RFQ-2026-103', 'Consignation', 'Atlantic Offshore Services', 'Sarah Jenkins', 'ops@atlanticoffshore.uk', '+44 20 7946 0192', 'Sendou / Dakar', 'Escale ravitaillement AHTS 72h + relève équipage 12 marins', 8400000, 'Nouveau');

  // Port Calls
  const insCall = db.prepare(`
    INSERT INTO port_calls (call_ref, vessel_name, flag, imo_number, vessel_type, grt, port, berth, eta, etd, owner_name, boarding_clerk, status, pda_total_fcfa, fda_total_fcfa, advance_received_fcfa)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const c1 = insCall.run('ESC-DKR-26-041', 'MV Atlantic Tuna', 'Italie', '9348120', 'Thonier Congélateur', 2450, 'Dakar', 'Môle 10 - Poste 2', '2026-12-02 08:00', '2026-12-04 18:00', 'Pesca Mediterranea Srl', 'Moustapha Mbodj', 'En escale', 6450000, 6120000, 6000000).lastInsertRowid;
  const c2 = insCall.run('ESC-DKR-26-042', 'AHTS Teranga Offshore', 'Panama', '9781234', 'Supply Vessel Offshore', 3800, 'Dakar', 'Môle 10 - Base SSB', '2026-12-01 14:00', '2026-12-03 06:00', 'Atlantic Offshore Services', 'Abdoulaye Mbodj', 'Appareillé - FDA en cours', 11200000, 11480000, 10000000).lastInsertRowid;
  const c3 = insCall.run('ESC-DKR-26-043', 'MV Casamance Star', 'Sénégal', '9112450', 'Cargo Polyvalent', 4100, 'Ziguinchor', 'Quai Principal', '2026-12-04 07:30', '2026-12-06 16:00', 'Armement Teranga', 'Ibrahima Fall', 'Attendu', 5300000, 0, 4500000).lastInsertRowid;

  const insItem = db.prepare(`
    INSERT INTO port_call_items (port_call_id, category, description, pda_amount_fcfa, actual_amount_fcfa, receipt_ref, verified)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insItem.run(c1, 'Droits PAD', 'Droits de port & séjour quai Môle 10 (48h)', 2100000, 2050000, 'PAD-2026-8812', 1);
  insItem.run(c1, 'Pilotage', 'Pilotage entrée / sortie rade Dakar', 1250000, 1250000, 'PIL-2026-441', 1);
  insItem.run(c1, 'Remorquage', 'Assistance 1 remorqueur accostage', 1400000, 1320000, 'REM-2026-119', 1);
  insItem.run(c1, 'Crew Change', 'Transfert aéroport AIBD & visas marins (6 pers.)', 850000, 650000, 'PAF-2026-092', 0);
  insItem.run(c1, 'Honoraires Agence', 'Forfait consignation Maritalia SA', 850000, 850000, 'MAR-FEE-041', 1);

  insItem.run(c2, 'Droits PAD', 'Droits de port Base Logistique SSB', 3600000, 3780000, 'PAD-2026-8790', 1);
  insItem.run(c2, 'Pilotage', 'Pilotage entrée / sortie nuit', 1950000, 2050000, 'PIL-2026-429', 1);
  insItem.run(c2, 'Remorquage', '2 remorqueurs haute puissance', 3200000, 3200000, 'REM-2026-108', 1);
  insItem.run(c2, 'Crew Change', 'Logistique relève équipage offshore (14 marins)', 1250000, 1250000, 'OFF-2026-310', 1);
  insItem.run(c2, 'Honoraires Agence', 'Honoraires Husbandry Offshore', 1200000, 1200000, 'MAR-FEE-042', 1);

  const insSof = db.prepare(`INSERT INTO sof_events (port_call_id, event_time, event_label, recorded_by) VALUES (?, ?, ?, ?)`);
  insSof.run(c1, '2026-12-02 07:40', 'Pilote à bord (POB) — Bouée extérieure', 'Moustapha Mbodj');
  insSof.run(c1, '2026-12-02 08:25', 'Tout amarré (All Fast) au Môle 10 Poste 2', 'Moustapha Mbodj');
  insSof.run(c1, '2026-12-02 09:10', 'Libre pratique accordée — Douanes & Santé', 'Moustapha Mbodj');
  insSof.run(c1, '2026-12-02 14:30', 'Début débarquement thon & avitaillement eau douce', 'Moustapha Mbodj');

  // IMPA Catalog
  const insImpa = db.prepare(`
    INSERT INTO impa_catalog (impa_code, name, category, unit, stock_qty, min_stock, unit_cost_fcfa, unit_price_fcfa, expiry_date, storage_zone, is_bonded)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insImpa.run('001105', 'Viande bovine fraîche Halal (quartier sous vide)', 'Vivres Frais', 'Kg', 420, 150, 4200, 5800, '2026-12-10', 'Chambre Froide A (+2°C)', 0);
  insImpa.run('002410', 'Filets de poisson surgelés IQF (carton 10 kg)', 'Surgelés', 'Carton', 85, 30, 24000, 32500, '2027-03-15', 'Tunnel Congélation (-20°C)', 0);
  insImpa.run('590210', 'Café arabica & assortiment épicerie sous douane', 'Bonded Stores', 'Carton', 140, 40, 18500, 26000, '2027-08-01', 'Magasin Sous Douane Môle 10', 1);
  insImpa.run('174101', 'Huile moteur marin SAE 40 (Fût 208L)', 'Lubrifiants', 'Fût', 24, 10, 295000, 365000, null, 'Zone Lubrifiants Hangar B', 1);
  insImpa.run('211302', 'Aussière Polypropylène Ø 48mm (220m)', 'Pont & Machine', 'Rouleau', 14, 6, 185000, 245000, null, 'Entrepôt Pont Môle 10', 0);
  insImpa.run('330101', 'Gilet de sauvetage SOLAS avec feu flash', 'EPI / Sécurité', 'Unité', 95, 25, 19000, 27500, null, 'Zone Sécurité Maritime', 0);
  insImpa.run('450120', 'Casque de sécurité chantier EN397 + jugulaire', 'EPI / Sécurité', 'Unité', 160, 40, 6500, 9800, null, 'Zone Sécurité Maritime', 0);
  insImpa.run('003812', 'Eau minérale conditionnée (pack 12 x 1.5L)', 'Vivres Frais', 'Pack', 600, 200, 2400, 3500, '2027-06-30', 'Zone Sèche Môle 10', 0);

  // Ship Quotes
  const insQ = db.prepare(`
    INSERT INTO ship_quotes (quote_ref, vessel_name, port, items_count, total_cost_fcfa, total_sale_fcfa, margin_pct, status, captain_signed_by, delivered_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const q1 = insQ.run('SHP-2026-301', 'MV Atlantic Tuna', 'Dakar (Môle 10)', 3, 2112000, 2742000, 22.98, 'Commandé', null, null).lastInsertRowid;
  const q2 = insQ.run('SHP-2026-302', 'AHTS Teranga Offshore', 'Dakar (Base SSB)', 2, 1130000, 1525000, 25.90, 'Livré e-BDN', 'Capt. Henrik Olsen', '2026-12-02 16:45').lastInsertRowid;

  const insQL = db.prepare(`INSERT INTO ship_quote_lines (quote_id, impa_code, description, qty, unit_price_fcfa, line_total_fcfa) VALUES (?, ?, ?, ?, ?, ?)`);
  insQL.run(q1, '001105', 'Viande bovine fraîche Halal (quartier sous vide)', 120, 5800, 696000);
  insQL.run(q1, '174101', 'Huile moteur marin SAE 40 (Fût 208L)', 4, 365000, 1460000);
  insQL.run(q1, '590210', 'Café arabica & assortiment épicerie sous douane', 22, 26000, 572000);
  insQL.run(q2, '330101', 'Gilet de sauvetage SOLAS avec feu flash', 30, 27500, 825000);
  insQL.run(q2, '003812', 'Eau minérale conditionnée (pack 12 x 1.5L)', 200, 3500, 700000);

  // Transit Dossiers (ECU Worldwide / ORBUS / BAD)
  const insTr = db.prepare(`
    INSERT INTO transit_dossiers (tracking_ref, mode, container_or_lta, client_name, client_phone, origin, destination, orbus_ref, bad_status, current_stage, demurrage_days_left, amount_due_fcfa, payment_status, whatsapp_notified)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insTr.run('ECU-DKR-2026-8841', 'Maritime LCL (ECU)', 'MSCU4918273', 'Boutique Médina Tech', '+221 77 540 12 34', 'Anvers (BE)', 'Dakar (PAD)', 'ORB-2026-44109', 'BAD Électronique Émis', 'BAD Émis', 2, 485000, 'En attente', 1);
  insTr.run('ECU-DKR-2026-8842', 'Maritime LCL (ECU)', 'MSCU4918273', 'Atelier Niayes Auto', '+221 76 310 99 11', 'Rotterdam (NL)', 'Dakar (PAD)', 'ORB-2026-44110', 'En attente', 'En douane ORBUS', 4, 320000, 'En attente', 0);
  insTr.run('MAR-AIR-2026-3109', 'Fret Aérien (AIBD)', 'LTA-057-88492011', 'Clinique du Plateau', '+221 77 620 45 00', 'Paris CDG (FR)', 'Dakar (AIBD)', 'ORB-2026-44188', 'BAD Électronique Émis', 'En livraison', 1, 790000, 'Payé (Wave)', 1);
  insTr.run('MAR-SEN-2026-1120', 'Corridor Mali', 'CMAU8812094', 'Bamako Industrie SA', '+223 76 11 22 33', 'Dubaï Jebel Ali', 'Bamako via Dakar', 'ORB-2026-43990', 'Enlevé', 'En livraison', 6, 1850000, 'Payé (Virement)', 1);

  // QHSE Triple ISO
  const insQhse = db.prepare(`
    INSERT INTO qhse_records (record_ref, iso_standard, record_type, site, title, severity, status, reported_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insQhse.run('QHSE-2026-014', 'ISO 45001:2018', 'Audit Terrain', 'Môle 10 - Quai 2', 'Contrôle port EPI complets équipe avitaillement nuit', 'Conforme', 'Clôturé', 'Fatou Gueye');
  insQhse.run('QHSE-2026-015', 'ISO 9001:2015', 'Non-conformité', 'Chambre Froide A', 'Écart sonde température +4.5°C détecté puis corrigé (<15 min)', 'Mineure', 'Action corrective', 'Moussa Sarr');
  insQhse.run('QHSE-2026-016', 'ISO 14001:2015', 'Habilitation', 'Base SSB Dakar', 'Renouvellement certification gestion déchets huileux marins', 'Conforme', 'Clôturé', 'Fatou Gueye');

  // DG Approvals
  const insDg = db.prepare(`
    INSERT INTO dg_approvals (req_ref, department, title, requester, amount_fcfa, justification, status, decided_by, decision_note, decided_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insDg.run('VAL-DG-2026-081', 'Consignation', 'Avance débours urgence remorquage AHTS Teranga Offshore', 'Abdoulaye Mbodj', 3200000, 'Complément remorquage nuit avant appareillage — refacturé à 100 % sur FDA', 'En attente DG', null, null, null);
  insDg.run('VAL-DG-2026-082', 'Shipchandling (Môle 10)', 'Réapprovisionnement Bonded Stores & Lubrifiants SAE 40', 'Moustapha Mbodj', 4720000, 'Stock seuil critique atteint (< 10 fûts) avec 3 escales pêche confirmées', 'En attente DG', null, null, null);
  insDg.run('VAL-DG-2026-083', 'Direction Technique', 'Maintenance groupe froid Chambre Froide A (Môle 10)', 'Moussa Sarr', 950000, 'Prévention écart température suite alerte ISO 9001', 'Approuvé DG', 'Direction Générale', 'Approuvé sous réserve rapport test 48h', '2026-12-02 17:15');

  // Audit Logs
  const insLog = db.prepare(`INSERT INTO audit_logs (actor, module, action, details) VALUES (?, ?, ?, ?)`);
  insLog.run('Système', 'Initialisation', 'Démarrage plateforme', 'Initialisation sécurisée du coffre-fort d\'audit Maritalia Digital 360');
  insLog.run('Moustapha Mbodj', 'E-Escale', 'Vérification reçu PAD', 'Pièce PAD-2026-8812 attachée à l\'escale ESC-DKR-26-041 (2 050 000 FCFA)');
  insLog.run('Direction Générale', 'Contrôle Interne', 'Approbation VAL-DG-2026-083', 'Validation électronique de 950 000 FCFA pour maintenance froid Môle 10');

  // AIS Vessels Approaching Dakar
  const insAis = db.prepare(`
    INSERT INTO ais_vessels (mmsi, vessel_name, flag, vessel_type, distance_nm, speed_kn, eta_dakar, assigned_agent, opportunity_score, estimated_potential_fcfa, outreach_status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insAis.run('247119200', 'MV Mare Nostrum', 'Italie', 'Thonier Congélateur', 42.5, 11.4, '2026-12-03 14:30', null, 96, 5200000, 'À prospecter');
  insAis.run('224088100', 'FV Galerna IV', 'Espagne', 'Chalutier Haute Mer', 68.0, 10.2, '2026-12-03 18:15', null, 91, 4100000, 'À prospecter');
  insAis.run('356890112', 'OSV Sangomar Pioneer', 'Panama', 'Offshore Support', 19.2, 13.0, '2026-12-03 08:45', 'Maritalia SA', 88, 9500000, 'Client Actif');
  insAis.run('241005400', 'MV Aegean Trader', 'Grèce', 'Vraquier / General Cargo', 115.0, 12.8, '2026-12-04 06:00', null, 84, 6800000, 'Offre envoyée');
}

export function logAudit(actor, module, action, details) {
  db.prepare(`INSERT INTO audit_logs (actor, module, action, details) VALUES (?, ?, ?, ?)`)
    .run(actor, module, action, details);
}
