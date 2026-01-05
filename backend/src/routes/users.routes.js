const router = require("express").Router();
const db = require("../db");
const bcrypt = require("bcryptjs");
const { auth, isAgent } = require("../middlewares/auth");

// toutes les routes protégées
router.use(auth);
router.use(isAgent);


// GET tous les utilisateurs (agents seulement)
router.get("/", async (_, res) => {
  const r = await db.query(
    "SELECT id, nom, email, role, created_at FROM utilisateurs"
  );

  res.json(r.rows);

});

// POST créer un utilisateur (agent crée un compte)
router.post("/", async (req, res) => {
  const { nom, email, mot_de_passe, role } = req.body;

  const hash = await bcrypt.hash(mot_de_passe, 10);

  const r = await db.query(
    `INSERT INTO utilisateurs (nom,email,mot_de_passe,role)
     VALUES ($1,$2,$3,$4) RETURNING id, nom, email, role`,
    [nom, email, hash, role]
  );

  res.json(r.rows[0]);
});

// PUT modifier utilisateur
router.put("/:id", async (req, res) => {
  const { nom, role } = req.body;

  const r = await db.query(
    "UPDATE utilisateurs SET nom=$1, role=$2 WHERE id=$3 RETURNING id, nom, role",
    [nom, role, req.params.id]
  );

  res.json(r.rows[0]);
});

// DELETE supprimer utilisateur
router.delete("/:id", async (req, res) => {
  await db.query("DELETE FROM utilisateurs WHERE id=$1", [req.params.id]);
  res.json({ message: "Utilisateur supprimé" });
});

module.exports = router;
