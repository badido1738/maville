// src/routes/dashboard.routes.js
const router = require("express").Router();
const db = require("../db");
const { auth } = require("../middlewares/auth");

// ✅ Toutes les routes dashboard nécessitent un token JWT
router.use(auth);

// Middleware : Vérifie que l'utilisateur est agent
const isAgent = (req, res, next) => {
  if (req.user.role !== "agent") {
    return res.status(403).json({ message: "Accès réservé aux agents" });
  }
  next();
};

// -------------------- 1️⃣ Stats par type d'infraction --------------------
router.get("/stats/type", isAgent, async (req, res) => {
  try {
    const r = await db.query(
      `SELECT type_infraction, COUNT(*) AS total
       FROM signalements
       GROUP BY type_infraction
       ORDER BY total DESC`
    );
    res.json(r.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// -------------------- 2️⃣ Stats par statut --------------------
router.get("/stats/statut", isAgent, async (req, res) => {
  try {
    const r = await db.query(
      `SELECT statut, COUNT(*) AS total
       FROM signalements
       GROUP BY statut`
    );
    res.json(r.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// -------------------- 3️⃣ Tendances Mensuelles (Graphique) --------------------
// Retourne le nombre d'incidents par mois sur les 6 derniers mois
router.get("/stats/trends", isAgent, async (req, res) => {
  try {
    const r = await db.query(`
      SELECT TO_CHAR(created_at, 'YYYY-MM') as mois, COUNT(*) as total
      FROM signalements
      WHERE created_at > NOW() - INTERVAL '6 months'
      GROUP BY mois
      ORDER BY mois ASC
    `);
    res.json(r.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// -------------------- 4️⃣ Export CSV (Rapport complet) --------------------
router.get("/export", isAgent, async (req, res) => {
  try {
    const r = await db.query(`
      SELECT s.id, s.type_infraction, s.statut, s.created_at, u.nom as signaleur
      FROM signalements s
      JOIN utilisateurs u ON s.utilisateur_id = u.id
      ORDER BY s.created_at DESC
    `);

    // Génération manuelle du CSV
    const headers = "ID,Type,Statut,Date,Signaleur\n";
    const csv = r.rows.map(row => 
      `${row.id},${row.type_infraction},${row.statut},${new Date(row.created_at).toISOString()},"${row.signaleur}"`
    ).join("\n");

    // Envoi du fichier
    res.header('Content-Type', 'text/csv');
    res.attachment(`rapport_criminalite_${new Date().toISOString().split('T')[0]}.csv`);
    res.send(headers + csv);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// -------------------- 5️⃣ Liste filtrable des signalements --------------------
router.get("/signalements", isAgent, async (req, res) => {
  const { type_infraction, statut, startDate, endDate } = req.query;

  // On extrait aussi lat/lng correctement depuis PostGIS
  let query = `
    SELECT id, utilisateur_id, type_infraction, description, statut, created_at, 
           ST_X(location::geometry) AS longitude, 
           ST_Y(location::geometry) AS latitude 
    FROM signalements 
    WHERE 1=1
  `;
  const params = [];

  if (type_infraction) {
    params.push(type_infraction);
    query += ` AND type_infraction=$${params.length}`;
  }

  if (statut) {
    params.push(statut);
    query += ` AND statut=$${params.length}`;
  }

  if (startDate) {
    params.push(startDate);
    query += ` AND created_at >= $${params.length}`;
  }

  if (endDate) {
    params.push(endDate);
    query += ` AND created_at <= $${params.length}`;
  }

  query += " ORDER BY created_at DESC";

  try {
    const r = await db.query(query, params);
    res.json(r.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;