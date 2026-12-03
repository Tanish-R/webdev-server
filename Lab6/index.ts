import mongoose from "mongoose";

export default function Lab6(app) {
  const getConnectionStatus = (req, res) => {
    if (!process.env.DATABASE_CONNECTION_STRING) {
      res.json({
        mongo: false,
        database: "not configured",
        note: "DATABASE_CONNECTION_STRING is not set.",
      });
      return;
    }
    const connected = mongoose.connection.readyState === 1;
    res.json({
      mongo: connected,
      database: connected ? mongoose.connection.name : "not connected",
      note: connected
        ? "Connected using DATABASE_CONNECTION_STRING."
        : "DATABASE_CONNECTION_STRING is set, but the server is not connected.",
    });
  };
  app.get("/lab6/connection", getConnectionStatus);
}
