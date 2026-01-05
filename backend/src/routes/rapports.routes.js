const router = require("express").Router();
const db = require("../db");
const { auth, isAgent } = require("../middlewares/auth");
router.use(auth);

router.get("/", async (_, res) => {
  const r = await db.query("SELECT * FROM rapports");
  res.json(r.rows);
});

router.post("/", auth, isAgent, async (req, res) => {
  const { signalement_id, agent_id, contenu } = req.body;
  const r = await db.query(
    "INSERT INTO rapports (signalement_id,agent_id,contenu) VALUES ($1,$2,$3) RETURNING *",
    [signalement_id, agent_id, contenu]
  );
  res.json(r.rows[0]);
});

router.put("/:id", async (req, res) => {
  const { contenu } = req.body;
  const r = await db.query(
    "UPDATE rapports SET contenu=$1 WHERE id=$2 RETURNING *",
    [contenu, req.params.id]
  );
  res.json(r.rows[0]);
});

router.delete("/:id", async (req, res) => {
  await db.query("DELETE FROM rapports WHERE id=$1", [req.params.id]);
  res.json({ message: "Rapport supprimé" });
});



module.exports = router;
