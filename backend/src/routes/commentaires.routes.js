const router = require("express").Router();
const db = require("../db");
const { auth } = require("../middlewares/auth");

// ✅ Toutes les routes nécessitent que l'utilisateur soit connecté
router.use(auth);

// -------------------- GET Récupérer tous les avis --------------------
router.get("/", async (_, res) => {
  try {
    // On fait une jointure (JOIN) pour récupérer le nom de l'auteur en même temps que son avis
    const result = await db.query(
      `SELECT c.id, c.contenu, c.note, c.created_at, u.nom as auteur 
       FROM commentaires c 
       JOIN utilisateurs u ON c.utilisateur_id = u.id 
       ORDER BY c.created_at DESC`
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// -------------------- POST Ajouter un avis (Note + Commentaire) --------------------
router.post("/", async (req, res) => {
  const { utilisateur_id, contenu, note } = req.body;

  // Validation : La note doit être entre 1 et 5
  if (!note || note < 1 || note > 5) {
    return res.status(400).json({ message: "La note doit être comprise entre 1 et 5 étoiles." });
  }

  // Validation : Le contenu ne doit pas être vide
  if (!contenu || contenu.trim() === "") {
    return res.status(400).json({ message: "Le commentaire ne peut pas être vide." });
  }

  try {
    const result = await db.query(
      `INSERT INTO commentaires (utilisateur_id, contenu, note)
       VALUES ($1, $2, $3) 
       RETURNING *`,
      [utilisateur_id, contenu, note]
    );
    
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// -------------------- DELETE Supprimer un avis --------------------
router.delete("/:id", async (req, res) => {
  try {
    // Vérification optionnelle : seul l'auteur ou un agent devrait pouvoir supprimer (à implémenter si besoin)
    await db.query("DELETE FROM commentaires WHERE id=$1", [req.params.id]);
    res.json({ message: "Avis supprimé avec succès" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;