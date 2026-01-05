const express = require("express");
require("dotenv").config();
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

app.use("/api/users", require("./routes/users.routes"));
app.use("/api/signalements", require("./routes/signalements.routes"));
app.use("/api/rapports", require("./routes/rapports.routes"));
app.use("/api/commentaires", require("./routes/commentaires.routes"));
app.use("/api/notifications", require("./routes/notifications.routes"));
app.use("/api/auth", require("./routes/auth.routes"));
app.use("/api/dashboard", require("./routes/dashboard.routes"));



app.listen(process.env.PORT || 3000, () => console.log("Serveur lancé 🚀"));
