const jwt = require("jsonwebtoken");

// middleware auth
const auth = (req, res, next) => {
  const token = req.headers.authorization?.split(" ")[1];
  if (!token) return res.status(401).json({ message: "Accès refusé" });

  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ message: "Token invalide" });
  }
};

// middleware rôle agent
const isAgent = (req, res, next) => {
  if (req.user.role !== "agent")
    return res.status(403).json({ message: "Accès réservé aux agents" });
  next();
};

module.exports = { auth, isAgent };
