const router = require("express").Router();
const db = require("../db");
const { auth, isAgent } = require("../middlewares/auth");
const { sendEmail } = require("../services/email.service");

// ✅ Toutes les routes nécessitent que l'utilisateur soit connecté
router.use(auth);

// -------------------- GET tous les signalements --------------------
// Les agents voient tous les signalements avec les infos de l'auteur
// Les signaleurs ne voient que les leurs
router.get("/", async (req, res) => {
  try {
    // ⚠️ CORRECTIF ICI : On extrait lat/lng depuis la colonne 'location'
    // On ajoute la jointure avec la table utilisateurs pour récupérer nom et email de l'auteur
    const baseQuery = `
      SELECT s.id, s.utilisateur_id, s.type_infraction, s.description, s.statut, s.created_at,
             ST_X(s.location::geometry) AS longitude,
             ST_Y(s.location::geometry) AS latitude,
             u.nom as auteur_nom, u.email as auteur_email
      FROM signalements s
      LEFT JOIN utilisateurs u ON s.utilisateur_id = u.id
      WHERE 1=1
    `;

    let r;
    if (req.user.role === "agent") {
      // Les agents voient tout, du plus récent au plus ancien
      r = await db.query(baseQuery + " ORDER BY s.created_at DESC");
    } else {
      // Les signaleurs voient uniquement les leurs
      r = await db.query(
        baseQuery + " AND s.utilisateur_id=$1 ORDER BY s.created_at DESC",
        [req.user.id]
      );
    }
    res.json(r.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// -------------------- GET recherche par zone --------------------
router.get("/search", async (req, res) => {
  const { latitude, longitude, radius } = req.query; // radius en mètres

  try {
    const r = await db.query(
      `SELECT s.id, s.utilisateur_id, s.type_infraction, s.description, s.statut,
              ST_X(s.location::geometry) AS longitude,
              ST_Y(s.location::geometry) AS latitude,
              u.nom as auteur_nom, u.email as auteur_email
       FROM signalements s
       LEFT JOIN utilisateurs u ON s.utilisateur_id = u.id
       WHERE ST_DWithin(s.location, ST_SetSRID(ST_MakePoint($1,$2),4326)::geography, $3)`,
      [longitude, latitude, radius]
    );
    res.json(r.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// -------------------- POST nouveau signalement --------------------
router.post("/", async (req, res) => {
  const { type_infraction, description, latitude, longitude } = req.body;

  try {
    // 1️⃣ Créer le signalement
    const result = await db.query(
      `INSERT INTO signalements (utilisateur_id,type_infraction,description,location)
       VALUES ($1,$2,$3,ST_SetSRID(ST_MakePoint($4,$5),4326))
       RETURNING id`,
      [req.user.id, type_infraction, description, longitude, latitude]
    );

    const signalementId = result.rows[0].id;

    // 2️⃣ Email au signaleur
    const user = await db.query(
      "SELECT email FROM utilisateurs WHERE id=$1",
      [req.user.id]
    );

    if (user.rows.length > 0) {
        await sendEmail(
        user.rows[0].email,
        "Signalement reçu",
        `Votre signalement #${signalementId} a bien été enregistré. Statut : en_attente.`
        );
    }

    // 3️⃣ Email aux agents
    const agents = await db.query(
      "SELECT email FROM utilisateurs WHERE role = 'agent'"
    );

    for (const agent of agents.rows) {
      await sendEmail(
        agent.email,
        "Nouveau signalement reçu",
        "Un nouveau signalement vient d’être enregistré."
      );
    }

    // 4️⃣ Réponse API
    res.json({
      message: "Signalement créé avec succès",
      id: signalementId
    });

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// -------------------- PUT modifier statut (AVEC NOTIFICATION) --------------------
router.put("/:id", auth, isAgent, async (req, res) => {
  const { statut } = req.body;

  try {
    // 1️⃣ Update statut et récupération infos (pour le mail et la notif)
    const update = await db.query(
      `UPDATE signalements 
       SET statut=$1 
       WHERE id=$2 
       RETURNING utilisateur_id, type_infraction`,
      [statut, req.params.id]
    );

    if (update.rows.length === 0) {
      return res.status(404).json({ message: "Signalement introuvable" });
    }

    const signalement = update.rows[0];

    // 2️⃣ Récupérer email du signaleur
    const user = await db.query(
      "SELECT email FROM utilisateurs WHERE id=$1",
      [signalement.utilisateur_id]
    );

    if (user.rows.length > 0) {
      // 3️⃣ Envoyer email (SendGrid)
      await sendEmail(
        user.rows[0].email,
        "Mise à jour de votre signalement",
        `Le statut de votre signalement est maintenant : ${statut}`
      );

      // 4️⃣ Créer la notification interne (Visible via la cloche sur le site)
      const messageNotif = `Votre signalement "${signalement.type_infraction}" est passé en statut : ${statut}. Consultez votre boîte mail pour plus de détails.`;
      
      await db.query(
        "INSERT INTO notifications (utilisateur_id, message, type, signalement_id) VALUES ($1, $2, 'info', $3)",
        [signalement.utilisateur_id, messageNotif, req.params.id] // Ajout de signalement_id pour lien direct si besoin
      );
    }

    res.json({ message: "Statut mis à jour, email envoyé et notification créée." });

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// -------------------- DELETE signalement --------------------
router.delete("/:id", async (req, res) => {
  try {
    const s = await db.query(
      "SELECT utilisateur_id FROM signalements WHERE id=$1",
      [req.params.id]
    );

    if (!s.rows[0]) return res.status(404).json({ message: "Signalement introuvable" });

    // Seul le propriétaire ou un agent peut supprimer
    if (s.rows[0].utilisateur_id !== req.user.id && req.user.role !== "agent") {
      return res.status(403).json({ message: "Accès refusé" });
    }

    await db.query("DELETE FROM signalements WHERE id=$1", [req.params.id]);
    res.json({ message: "Signalement supprimé" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;