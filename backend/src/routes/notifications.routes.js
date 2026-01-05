const router = require("express").Router();
const db = require("../db");
const { auth } = require("../middlewares/auth");
router.use(auth);

router.get("/:userId", async (req, res) => {
  const r = await db.query(
    "SELECT * FROM notifications WHERE utilisateur_id=$1",
    [req.params.userId]
  );
  res.json(r.rows);
});

router.post("/", async (req, res) => {
  const { utilisateur_id, message, type } = req.body;
  const r = await db.query(
    "INSERT INTO notifications (utilisateur_id,message,type) VALUES ($1,$2,$3) RETURNING *",
    [utilisateur_id, message, type]
  );
  res.json(r.rows[0]);
});

router.put("/:id", async (req, res) => {
  const r = await db.query(
    "UPDATE notifications SET lue=true WHERE id=$1 RETURNING *",
    [req.params.id]
  );
  res.json(r.rows[0]);
});

router.delete("/:id", async (req, res) => {
  await db.query("DELETE FROM notifications WHERE id=$1", [req.params.id]);
  res.json({ message: "Notification supprimée" });
});

module.exports = router;
