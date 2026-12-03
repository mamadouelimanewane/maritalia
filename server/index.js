import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { db, initDb, logAudit } from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
initDb();

const app = express();
app.use(cors());
app.use(express.json({ limit: '5mb' }));

// Health check
app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'Maritalia Digital 360 API', time: new Date().toISOString() });
});

// ═══════════════════════════════════════════════════════════════════════════
// MODULE 01 : PORTAIL MYMARITALIA (Tracking BL/LTA + Smart RFQ)
// ═══════════════════════════════════════════════════════════════════════════
app.get('/api/portal/track', (req, res) => {
  const q = String(req.query.ref || '').trim().toUpperCase();
  if (!q) {
    return res.json({ items: db.prepare('SELECT * FROM transit_dossiers ORDER BY id DESC').all() });
  }
  const dossier = db.prepare(`
    SELECT * FROM transit_dossiers
    WHERE UPPER(tracking_ref) LIKE ? OR UPPER(container_or_lta) LIKE ? OR UPPER(orbus_ref) LIKE ?
  `).all(`%${q}%`, `%${q}%`, `%${q}%`);

  const portCall = db.prepare(`
    SELECT * FROM port_calls WHERE UPPER(call_ref) LIKE ? OR UPPER(vessel_name) LIKE ?
  `).all(`%${q}%`, `%${q}%`);

  res.json({ dossiers: dossier, portCalls: portCall });
});

app.get('/api/portal/rfqs', (req, res) => {
  res.json(db.prepare('SELECT * FROM rfq_requests ORDER BY id DESC').all());
});

app.post('/api/portal/rfqs', (req, res) => {
  const { service_type, company_name, contact_name, email, phone, port, details, estimated_value_fcfa } = req.body;
  if (!service_type || !company_name || !contact_name || !email || !details) {
    return res.status(400).json({ error: 'Champs obligatoires manquants.' });
  }
  const count = db.prepare('SELECT COUNT(*) as c FROM rfq_requests').get().c + 101;
  const ref_code = `RFQ-2026-${count}`;
  const info = db.prepare(`
    INSERT INTO rfq_requests (ref_code, service_type, company_name, contact_name, email, phone, port, details, estimated_value_fcfa, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Nouveau')
  `).run(ref_code, service_type, company_name, contact_name, email, phone || '', port || 'Dakar (Môle 10)', details, Number(estimated_value_fcfa) || 0);

  logAudit(contact_name, 'Portail MyMaritalia', `Nouvelle RFQ ${ref_code}`, `${service_type} — ${company_name} (${port || 'Dakar'})`);
  const created = db.prepare('SELECT * FROM rfq_requests WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json(created);
});

app.patch('/api/portal/rfqs/:id', (req, res) => {
  const { status } = req.body;
  db.prepare('UPDATE rfq_requests SET status = ? WHERE id = ?').run(status, req.params.id);
  logAudit('Service Commercial', 'Portail MyMaritalia', 'Mise à jour RFQ', `RFQ #${req.params.id} -> ${status}`);
  res.json(db.prepare('SELECT * FROM rfq_requests WHERE id = ?').get(req.params.id));
});

// ═══════════════════════════════════════════════════════════════════════════
// MODULE 02 : MARITALIA E-ESCALE (Consignation, PDA/FDA, SOF Mobile)
// ═══════════════════════════════════════════════════════════════════════════
app.get('/api/escales', (req, res) => {
  const calls = db.prepare('SELECT * FROM port_calls ORDER BY id DESC').all();
  const itemsStmt = db.prepare('SELECT * FROM port_call_items WHERE port_call_id = ? ORDER BY id ASC');
  const sofStmt = db.prepare('SELECT * FROM sof_events WHERE port_call_id = ? ORDER BY event_time DESC');
  const enriched = calls.map((c) => {
    const items = itemsStmt.all(c.id);
    const sof = sofStmt.all(c.id);
    const pdaSum = items.reduce((acc, it) => acc + it.pda_amount_fcfa, 0);
    const fdaSum = items.reduce((acc, it) => acc + it.actual_amount_fcfa, 0);
    return { ...c, pda_total_fcfa: pdaSum || c.pda_total_fcfa, fda_total_fcfa: fdaSum, items, sof };
  });
  res.json(enriched);
});

app.post('/api/escales', (req, res) => {
  const { vessel_name, flag, imo_number, vessel_type, grt, port, berth, eta, etd, owner_name, boarding_clerk } = req.body;
  if (!vessel_name || !grt || !owner_name) {
    return res.status(400).json({ error: 'Nom du navire, jauge (GRT) et armateur requis.' });
  }
  const grtNum = Number(grt);
  const count = db.prepare('SELECT COUNT(*) as c FROM port_calls').get().c + 41;
  const call_ref = `ESC-DKR-26-0${count}`;

  // Calcul automatique barème PDA selon GRT et port
  const droitsPad = Math.round(grtNum * 850);
  const pilotage = Math.round(grtNum * 480);
  const remorquage = grtNum > 3000 ? 2800000 : 1400000;
  const honoraires = grtNum > 3000 ? 1200000 : 850000;
  const pdaTotal = droitsPad + pilotage + remorquage + honoraires;

  const info = db.prepare(`
    INSERT INTO port_calls (call_ref, vessel_name, flag, imo_number, vessel_type, grt, port, berth, eta, etd, owner_name, boarding_clerk, status, pda_total_fcfa, fda_total_fcfa, advance_received_fcfa)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Attendu', ?, 0, 0)
  `).run(call_ref, vessel_name, flag || 'Sénégal', imo_number || '9000000', vessel_type || 'Cargo', grtNum, port || 'Dakar', berth || 'Môle 10', eta || '2026-12-05 08:00', etd || '2026-12-07 18:00', owner_name, boarding_clerk || 'Moustapha Mbodj', pdaTotal);

  const id = info.lastInsertRowid;
  const insItem = db.prepare(`INSERT INTO port_call_items (port_call_id, category, description, pda_amount_fcfa, actual_amount_fcfa, receipt_ref, verified) VALUES (?, ?, ?, ?, ?, ?, ?)`);
  insItem.run(id, 'Droits PAD', `Droits de port calculés (${grtNum} GRT)`, droitsPad, droitsPad, null, 0);
  insItem.run(id, 'Pilotage', 'Pilotage entrée / sortie rade', pilotage, pilotage, null, 0);
  insItem.run(id, 'Remorquage', 'Assistance remorqueur portuaire', remorquage, remorquage, null, 0);
  insItem.run(id, 'Honoraires Agence', 'Forfait consignation Maritalia SA', honoraires, honoraires, `MAR-${count}`, 1);

  db.prepare(`INSERT INTO sof_events (port_call_id, event_time, event_label, recorded_by) VALUES (?, ?, ?, ?)`)
    .run(id, new Date().toISOString().slice(0, 16).replace('T', ' '), `Dossier PDA généré (${pdaTotal.toLocaleString('fr-FR')} FCFA)`, boarding_clerk || 'Moustapha Mbodj');

  logAudit(boarding_clerk || 'Agent Escale', 'E-Escale', `Création PDA ${call_ref}`, `Navire ${vessel_name} (${grtNum} GRT) — PDA ${pdaTotal} FCFA`);
  res.status(201).json({ id, call_ref });
});

app.post('/api/escales/:id/items', (req, res) => {
  const { category, description, pda_amount_fcfa, actual_amount_fcfa, receipt_ref } = req.body;
  const callId = Number(req.params.id);
  db.prepare(`
    INSERT INTO port_call_items (port_call_id, category, description, pda_amount_fcfa, actual_amount_fcfa, receipt_ref, verified)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(callId, category, description, Number(pda_amount_fcfa) || 0, Number(actual_amount_fcfa) || 0, receipt_ref || null, receipt_ref ? 1 : 0);

  logAudit('Boarding Clerk', 'E-Escale', 'Ajout débours escale', `Escale #${callId} : ${description} (${actual_amount_fcfa} FCFA)`);
  res.status(201).json({ ok: true });
});

app.patch('/api/escales/items/:itemId', (req, res) => {
  const { actual_amount_fcfa, receipt_ref, verified } = req.body;
  db.prepare(`
    UPDATE port_call_items SET actual_amount_fcfa = ?, receipt_ref = ?, verified = ? WHERE id = ?
  `).run(Number(actual_amount_fcfa), receipt_ref || null, verified ? 1 : 0, req.params.itemId);
  logAudit('Comptabilité Escale', 'E-Escale', 'Mise à jour pièce justificative', `Ligne #${req.params.itemId} vérifiée (${receipt_ref || 'N/A'})`);
  res.json({ ok: true });
});

app.post('/api/escales/:id/sof', (req, res) => {
  const { event_time, event_label, recorded_by } = req.body;
  db.prepare(`INSERT INTO sof_events (port_call_id, event_time, event_label, recorded_by) VALUES (?, ?, ?, ?)`)
    .run(req.params.id, event_time || new Date().toISOString().slice(0, 16).replace('T', ' '), event_label, recorded_by || 'Moustapha Mbodj');
  logAudit(recorded_by || 'Boarding Clerk', 'E-Escale', 'Saisie SOF terrain', `Escale #${req.params.id} : ${event_label}`);
  res.status(201).json({ ok: true });
});

app.patch('/api/escales/:id/close-fda', (req, res) => {
  const callId = Number(req.params.id);
  const items = db.prepare('SELECT * FROM port_call_items WHERE port_call_id = ?').all(callId);
  const fdaTotal = items.reduce((s, x) => s + x.actual_amount_fcfa, 0);
  db.prepare(`UPDATE port_calls SET status = 'FDA Clôturé', fda_total_fcfa = ? WHERE id = ?`).run(fdaTotal, callId);
  logAudit('Direction Consignation', 'E-Escale', 'Clôture FDA', `Escale #${callId} clôturée pour ${fdaTotal} FCFA`);
  res.json({ ok: true, fda_total_fcfa: fdaTotal });
});

// ═══════════════════════════════════════════════════════════════════════════
// MODULE 03 : MARITALIA SHIPSUPPLY (IMPA / Stocks / Devis RFQ / e-BDN)
// ═══════════════════════════════════════════════════════════════════════════
app.get('/api/shipsupply/catalog', (req, res) => {
  res.json(db.prepare('SELECT * FROM impa_catalog ORDER BY category, impa_code').all());
});

app.post('/api/shipsupply/catalog/:id/adjust', (req, res) => {
  const { delta } = req.body;
  db.prepare('UPDATE impa_catalog SET stock_qty = MAX(0, stock_qty + ?) WHERE id = ?').run(Number(delta), req.params.id);
  const item = db.prepare('SELECT * FROM impa_catalog WHERE id = ?').get(req.params.id);
  logAudit('Magasinier Môle 10', 'ShipSupply', 'Mouvement de stock', `${item.impa_code} ${item.name} (${delta > 0 ? '+' : ''}${delta} ${item.unit})`);
  res.json(item);
});

app.get('/api/shipsupply/quotes', (req, res) => {
  const quotes = db.prepare('SELECT * FROM ship_quotes ORDER BY id DESC').all();
  const linesStmt = db.prepare('SELECT * FROM ship_quote_lines WHERE quote_id = ?');
  res.json(quotes.map((q) => ({ ...q, lines: linesStmt.all(q.id) })));
});

app.post('/api/shipsupply/quotes', (req, res) => {
  const { vessel_name, port, lines } = req.body;
  if (!vessel_name || !Array.isArray(lines) || lines.length === 0) {
    return res.status(400).json({ error: 'Navire et lignes IMPA requis.' });
  }
  let totalCost = 0;
  let totalSale = 0;
  const resolvedLines = lines.map((l) => {
    const item = db.prepare('SELECT * FROM impa_catalog WHERE impa_code = ?').get(l.impa_code);
    const qty = Number(l.qty) || 1;
    const cost = item ? item.unit_cost_fcfa : 10000;
    const price = item ? item.unit_price_fcfa : 13500;
    const desc = item ? item.name : l.description || `Article IMPA ${l.impa_code}`;
    totalCost += cost * qty;
    totalSale += price * qty;
    return { impa_code: l.impa_code, description: desc, qty, unit_price_fcfa: price, line_total_fcfa: price * qty };
  });

  const marginPct = totalSale > 0 ? Number((((totalSale - totalCost) / totalSale) * 100).toFixed(2)) : 0;
  const count = db.prepare('SELECT COUNT(*) as c FROM ship_quotes').get().c + 301;
  const quote_ref = `SHP-2026-${count}`;

  const info = db.prepare(`
    INSERT INTO ship_quotes (quote_ref, vessel_name, port, items_count, total_cost_fcfa, total_sale_fcfa, margin_pct, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'Devis envoyé')
  `).run(quote_ref, vessel_name, port || 'Dakar (Môle 10)', resolvedLines.length, totalCost, totalSale, marginPct);

  const insL = db.prepare(`INSERT INTO ship_quote_lines (quote_id, impa_code, description, qty, unit_price_fcfa, line_total_fcfa) VALUES (?, ?, ?, ?, ?, ?)`);
  for (const rl of resolvedLines) {
    insL.run(info.lastInsertRowid, rl.impa_code, rl.description, rl.qty, rl.unit_price_fcfa, rl.line_total_fcfa);
  }

  logAudit('Service Shipchandling', 'ShipSupply', `Devis IMPA ${quote_ref}`, `${vessel_name} — ${totalSale.toLocaleString('fr-FR')} FCFA (Marge ${marginPct}%)`);
  res.status(201).json({ id: info.lastInsertRowid, quote_ref, total_sale_fcfa: totalSale, margin_pct: marginPct });
});

app.post('/api/shipsupply/quotes/:id/sign-ebdn', (req, res) => {
  const { captain_signed_by, signature_data } = req.body;
  if (!captain_signed_by) {
    return res.status(400).json({ error: 'Nom du Commandant / Chef Mécanicien requis.' });
  }
  const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
  db.prepare(`
    UPDATE ship_quotes SET status = 'Livré e-BDN', captain_signed_by = ?, signature_data = ?, delivered_at = ? WHERE id = ?
  `).run(captain_signed_by, signature_data || 'SIGNED_ELECTRONICALLY', now, req.params.id);

  // Décrémenter stock automatiquement
  const lines = db.prepare('SELECT * FROM ship_quote_lines WHERE quote_id = ?').all(req.params.id);
  for (const l of lines) {
    db.prepare('UPDATE impa_catalog SET stock_qty = MAX(0, stock_qty - ?) WHERE impa_code = ?').run(l.qty, l.impa_code);
  }

  logAudit('Livreur Rade / Quai', 'ShipSupply', 'Signature e-BDN à bord', `Devis #${req.params.id} livré et signé par ${captain_signed_by}`);
  res.json({ ok: true, delivered_at: now });
});

// ═══════════════════════════════════════════════════════════════════════════
// MODULE 04 : COCKPIT TRANSIT, ORBUS & DÉGROUPAGE LCL (ECU WORLDWIDE)
// ═══════════════════════════════════════════════════════════════════════════
app.get('/api/transit', (req, res) => {
  res.json(db.prepare('SELECT * FROM transit_dossiers ORDER BY demurrage_days_left ASC, id DESC').all());
});

app.post('/api/transit', (req, res) => {
  const { mode, container_or_lta, client_name, client_phone, origin, destination, amount_due_fcfa } = req.body;
  if (!client_name || !container_or_lta) {
    return res.status(400).json({ error: 'Client et référence conteneur/LTA requis.' });
  }
  const count = db.prepare('SELECT COUNT(*) as c FROM transit_dossiers').get().c + 8845;
  const tracking_ref = mode?.includes('Aérien') ? `MAR-AIR-2026-${count}` : `ECU-DKR-2026-${count}`;
  const orbus_ref = `ORB-2026-${44200 + count}`;

  const info = db.prepare(`
    INSERT INTO transit_dossiers (tracking_ref, mode, container_or_lta, client_name, client_phone, origin, destination, orbus_ref, bad_status, current_stage, demurrage_days_left, amount_due_fcfa, payment_status, whatsapp_notified)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'En attente', 'En douane ORBUS', 5, ?, 'En attente', 0)
  `).run(tracking_ref, mode || 'Maritime LCL (ECU)', container_or_lta, client_name, client_phone || '+221 77 000 00 00', origin || 'Anvers (BE)', destination || 'Dakar (PAD)', orbus_ref, Number(amount_due_fcfa) || 450000);

  logAudit('Service Transit', 'Transit LCL/ORBUS', `Nouveau dossier ${tracking_ref}`, `${client_name} — ${orbus_ref}`);
  res.status(201).json(db.prepare('SELECT * FROM transit_dossiers WHERE id = ?').get(info.lastInsertRowid));
});

app.patch('/api/transit/:id/advance', (req, res) => {
  const d = db.prepare('SELECT * FROM transit_dossiers WHERE id = ?').get(req.params.id);
  if (!d) return res.status(404).json({ error: 'Dossier introuvable' });

  const stages = ['Manifesté', 'En douane ORBUS', 'BAD Émis', 'En livraison', 'Livré'];
  const idx = stages.indexOf(d.current_stage);
  const nextStage = stages[Math.min(idx + 1, stages.length - 1)];
  const nextBad = nextStage === 'BAD Émis' ? 'BAD Électronique Émis' : (nextStage === 'Livré' ? 'Enlevé' : d.bad_status);

  db.prepare(`UPDATE transit_dossiers SET current_stage = ?, bad_status = ?, updated_at = datetime('now') WHERE id = ?`)
    .run(nextStage, nextBad, d.id);
  logAudit('Déclarant Douane', 'Transit LCL/ORBUS', `Avancement ${d.tracking_ref}`, `${d.current_stage} -> ${nextStage}`);
  res.json(db.prepare('SELECT * FROM transit_dossiers WHERE id = ?').get(d.id));
});

app.post('/api/transit/:id/notify-whatsapp', (req, res) => {
  const d = db.prepare('SELECT * FROM transit_dossiers WHERE id = ?').get(req.params.id);
  if (!d) return res.status(404).json({ error: 'Introuvable' });
  db.prepare('UPDATE transit_dossiers SET whatsapp_notified = 1 WHERE id = ?').run(d.id);
  logAudit('Automate WhatsApp', 'Transit LCL/ORBUS', `Avis d'arrivée envoyé`, `${d.client_name} (${d.client_phone}) — ${d.tracking_ref} (${d.amount_due_fcfa} FCFA)`);
  res.json({
    ok: true,
    preview: `Bonjour ${d.client_name}, votre lot ${d.tracking_ref} (Conteneur ${d.container_or_lta}) est arrivé à Dakar. Dossier ORBUS ${d.orbus_ref} | Statut: ${d.current_stage}. Montant dégroupage/frais: ${d.amount_due_fcfa.toLocaleString('fr-FR')} FCFA. Payez par Wave/Orange Money pour libérer votre BAD.`
  });
});

app.post('/api/transit/:id/pay', (req, res) => {
  const { method } = req.body; // 'Wave' | 'Orange Money' | 'Virement'
  const label = `Payé (${method || 'Wave'})`;
  db.prepare(`UPDATE transit_dossiers SET payment_status = ?, bad_status = 'BAD Électronique Émis', current_stage = 'BAD Émis' WHERE id = ?`)
    .run(label, req.params.id);
  logAudit('Passerelle Paiement', 'Transit LCL/ORBUS', `Encaissement ${label}`, `Dossier #${req.params.id} réglé -> BAD Électronique libéré`);
  res.json(db.prepare('SELECT * FROM transit_dossiers WHERE id = ?').get(req.params.id));
});

// ═══════════════════════════════════════════════════════════════════════════
// MODULE 05 : QHSE TRIPLE ISO & WORKFLOW CONTRÔLE INTERNE DG + AUDIT TRAIL
// ═══════════════════════════════════════════════════════════════════════════
app.get('/api/qhse', (req, res) => {
  res.json({
    records: db.prepare('SELECT * FROM qhse_records ORDER BY id DESC').all(),
    approvals: db.prepare('SELECT * FROM dg_approvals ORDER BY id DESC').all(),
    auditLogs: db.prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 40').all(),
  });
});

app.post('/api/qhse/records', (req, res) => {
  const { iso_standard, record_type, site, title, severity, reported_by } = req.body;
  const count = db.prepare('SELECT COUNT(*) as c FROM qhse_records').get().c + 14;
  const record_ref = `QHSE-2026-0${count}`;
  const status = severity === 'Conforme' ? 'Clôturé' : 'Ouvert';
  const info = db.prepare(`
    INSERT INTO qhse_records (record_ref, iso_standard, record_type, site, title, severity, status, reported_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(record_ref, iso_standard || 'ISO 45001:2018', record_type || 'Audit Terrain', site || 'Môle 10', title, severity || 'Conforme', status, reported_by || 'Fatou Gueye');
  logAudit(reported_by || 'Responsable QHSE', 'QHSE Triple ISO', `Déclaration ${record_ref}`, `${iso_standard} — ${title}`);
  res.status(201).json(db.prepare('SELECT * FROM qhse_records WHERE id = ?').get(info.lastInsertRowid));
});

app.patch('/api/qhse/records/:id/close', (req, res) => {
  db.prepare(`UPDATE qhse_records SET status = 'Clôturé' WHERE id = ?`).run(req.params.id);
  logAudit('Responsable QHSE', 'QHSE Triple ISO', `Clôture fiche #${req.params.id}`, 'Action corrective vérifiée et validée');
  res.json({ ok: true });
});

app.post('/api/qhse/approvals', (req, res) => {
  const { department, title, requester, amount_fcfa, justification } = req.body;
  const count = db.prepare('SELECT COUNT(*) as c FROM dg_approvals').get().c + 81;
  const req_ref = `VAL-DG-2026-0${count}`;
  const info = db.prepare(`
    INSERT INTO dg_approvals (req_ref, department, title, requester, amount_fcfa, justification, status)
    VALUES (?, ?, ?, ?, ?, ?, 'En attente DG')
  `).run(req_ref, department, title, requester || 'Chef de Service', Number(amount_fcfa) || 0, justification || '');
  logAudit(requester || 'Chef de Service', 'Contrôle Interne DG', `Demande ${req_ref}`, `${title} — ${amount_fcfa} FCFA`);
  res.status(201).json(db.prepare('SELECT * FROM dg_approvals WHERE id = ?').get(info.lastInsertRowid));
});

app.patch('/api/qhse/approvals/:id/decide', (req, res) => {
  const { decision, note } = req.body; // 'Approuvé DG' | 'Rejeté'
  const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
  db.prepare(`UPDATE dg_approvals SET status = ?, decided_by = 'Directeur Général', decision_note = ?, decided_at = ? WHERE id = ?`)
    .run(decision, note || '', now, req.params.id);
  const item = db.prepare('SELECT * FROM dg_approvals WHERE id = ?').get(req.params.id);
  logAudit('Directeur Général', 'Contrôle Interne DG', `${decision} — ${item.req_ref}`, `${item.title} (${item.amount_fcfa} FCFA) | Note: ${note || 'Aucune'}`);
  res.json(item);
});

// ═══════════════════════════════════════════════════════════════════════════
// MODULE 06 : COMMAND CENTER BI, RADAR AIS DAKAR & ASSISTANT IA
// ═══════════════════════════════════════════════════════════════════════════
app.get('/api/command/overview', (req, res) => {
  const calls = db.prepare('SELECT * FROM port_calls').all();
  const quotes = db.prepare('SELECT * FROM ship_quotes').all();
  const transit = db.prepare('SELECT * FROM transit_dossiers').all();
  const approvals = db.prepare('SELECT * FROM dg_approvals').all();
  const ais = db.prepare('SELECT * FROM ais_vessels ORDER BY opportunity_score DESC').all();
  const stockAlerts = db.prepare('SELECT * FROM impa_catalog WHERE stock_qty <= min_stock').all();

  const consignationCa = calls.reduce((s, c) => s + (c.fda_total_fcfa || c.pda_total_fcfa), 0);
  const shipCa = quotes.reduce((s, q) => s + q.total_sale_fcfa, 0);
  const transitCa = transit.reduce((s, t) => s + t.amount_due_fcfa, 0);
  const cashBlocked = calls.filter(c => c.status !== 'FDA Clôturé').reduce((s, c) => s + Math.max(0, (c.fda_total_fcfa || c.pda_total_fcfa) - c.advance_received_fcfa), 0)
    + transit.filter(t => t.payment_status === 'En attente').reduce((s, t) => s + t.amount_due_fcfa, 0);

  res.json({
    kpis: {
      total_revenue_fcfa: consignationCa + shipCa + transitCa,
      consignation_ca: consignationCa,
      shipsupply_ca: shipCa,
      transit_ca: transitCa,
      cash_to_collect_fcfa: cashBlocked,
      pending_dg_approvals: approvals.filter(a => a.status === 'En attente DG').length,
      active_port_calls: calls.filter(c => c.status !== 'FDA Clôturé').length,
      low_stock_alerts: stockAlerts.length,
    },
    aisVessels: ais,
    stockAlerts,
    revenueByBranch: [
      { branch: 'Consignation & Offshore', amount: consignationCa, marginPct: 28 },
      { branch: 'Shipchandling Môle 10', amount: shipCa, marginPct: 24 },
      { branch: 'Transit & ECU Worldwide', amount: transitCa, marginPct: 31 },
    ]
  });
});

app.post('/api/command/ais/:id/outreach', (req, res) => {
  db.prepare(`UPDATE ais_vessels SET outreach_status = 'Offre envoyée' WHERE id = ?`).run(req.params.id);
  const v = db.prepare('SELECT * FROM ais_vessels WHERE id = ?').get(req.params.id);
  logAudit('Radar Commercial AIS', 'Command Center', `Prospection ${v.vessel_name}`, `Offre avitaillement/agence envoyée avant ETA ${v.eta_dakar} (Potentiel ${v.estimated_potential_fcfa} FCFA)`);
  res.json(v);
});

app.post('/api/command/ai-assistant', (req, res) => {
  const prompt = String(req.body.message || '').trim().toLowerCase();
  const calls = db.prepare('SELECT * FROM port_calls').all();
  const dossiers = db.prepare('SELECT * FROM transit_dossiers').all();
  const pendingDg = db.prepare(`SELECT * FROM dg_approvals WHERE status = 'En attente DG'`).all();

  let reply = '';
  const matchDossier = dossiers.find(d => prompt.includes(d.tracking_ref.toLowerCase()) || prompt.includes(d.container_or_lta.toLowerCase()));
  if (matchDossier) {
    reply = `📦 Dossier **${matchDossier.tracking_ref}** (${matchDossier.client_name}) : étape actuelle **${matchDossier.current_stage}**, ORBUS **${matchDossier.orbus_ref}**, statut BAD **${matchDossier.bad_status}**. Solde : ${matchDossier.amount_due_fcfa.toLocaleString('fr-FR')} FCFA (${matchDossier.payment_status}).`;
  } else if (prompt.includes('escale') || prompt.includes('navire') || prompt.includes('fda') || prompt.includes('pda')) {
    const summary = calls.map(c => `• ${c.vessel_name} (${c.call_ref}) : ${c.status} — PDA ${c.pda_total_fcfa.toLocaleString('fr-FR')} FCFA`).join('\n');
    reply = `⚓ **Situation des escales actives (${calls.length}) :**\n${summary}`;
  } else if (prompt.includes('dg') || prompt.includes('validation') || prompt.includes('approuv') || prompt.includes('trésorerie') || prompt.includes('cash')) {
    const totalPending = pendingDg.reduce((s, a) => s + a.amount_fcfa, 0);
    reply = `🔐 **Contrôle Interne DG :** Vous avez **${pendingDg.length} demandes en attente** pour un total de **${totalPending.toLocaleString('fr-FR')} FCFA** (onglet QHSE & Contrôle DG).`;
  } else if (prompt.includes('ais') || prompt.includes('opportunit') || prompt.includes('prospect')) {
    const prospects = db.prepare('SELECT * FROM ais_vessels WHERE assigned_agent IS NULL').all();
    reply = `📡 **Radar AIS Dakar :** ${prospects.length} navires en approche sans agent attribué, dont **${prospects[0]?.vessel_name}** (${prospects[0]?.flag}, ETA ${prospects[0]?.eta_dakar}, potentiel ${(prospects[0]?.estimated_potential_fcfa || 0).toLocaleString('fr-FR')} FCFA).`;
  } else {
    reply = `Bonjour ! Je suis l'Assistant IA Portuaire de **Maritalia Digital 360**.\nPosez-moi une question sur :\n• Un n° de suivi (ex: \`ECU-DKR-2026-8841\`)\n• L'état des **escales / FDA**\n• Les **validations DG** en attente\n• Les **opportunités navires AIS** approchant Dakar.`;
  }

  res.json({ reply });
});

// Serve built frontend in production
const distDir = path.join(__dirname, '..', 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

const PORT = process.env.PORT || 3180;
app.listen(PORT, () => {
  console.log(`Maritalia Digital 360 API running on http://localhost:${PORT}`);
});
