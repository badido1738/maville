const router = require("express").Router();
const db = require("../db");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { auth } = require("../middlewares/auth");

router.post("/register", async (req, res) => {
  const { nom, email, mot_de_passe, role } = req.body;

  const hash = await bcrypt.hash(mot_de_passe, 10);

  const result = await db.query(
    `INSERT INTO utilisateurs (nom,email,mot_de_passe,role)
     VALUES ($1,$2,$3,$4) RETURNING id, nom, role`,
    [nom, email, hash, role]
  );

  res.json(result.rows[0]);
});

//login 

router.post("/login", async (req, res) => {
  const { email, mot_de_passe } = req.body;

  const result = await db.query(
    "SELECT * FROM utilisateurs WHERE email=$1",
    [email]
  );

  if (result.rows.length === 0)
    return res.status(401).json({ message: "Utilisateur non trouvé" });

  const user = result.rows[0];

  const isValid = await bcrypt.compare(mot_de_passe, user.mot_de_passe);
  if (!isValid)
    return res.status(401).json({ message: "Mot de passe incorrect" });

  const token = jwt.sign(
    { id: user.id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: "1d" }
  );

  res.json({ token });
});

// Get current user info
router.get("/me", auth, async (req, res) => {
  try {
    const result = await db.query(
      "SELECT id, nom, email, role FROM utilisateurs WHERE id=$1",
      [req.user.id]
    );

    if (result.rows.length === 0)
      return res.status(404).json({ message: "Utilisateur non trouvé" });

    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ message: "Erreur serveur" });
  }
});

module.exports = router;
