import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";

const db = new Database("prd_versions.db");

// Initialize database
db.exec(`
  CREATE TABLE IF NOT EXISTS prd_versions (
    id TEXT PRIMARY KEY,
    hypothesis_id TEXT,
    title TEXT,
    content TEXT,
    version_id TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API routes
  app.post("/api/versions", (req, res) => {
    const { hypothesis_id, title, content, version_id } = req.body;
    const id = `${hypothesis_id}-${Date.now()}`;
    
    try {
      const stmt = db.prepare(`
        INSERT INTO prd_versions (id, hypothesis_id, title, content, version_id)
        VALUES (?, ?, ?, ?, ?)
      `);
      stmt.run(id, hypothesis_id, title, content, version_id);
      res.json({ success: true, id });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Failed to save version" });
    }
  });

  app.get("/api/versions/:hypothesis_id", (req, res) => {
    try {
      const stmt = db.prepare("SELECT * FROM prd_versions WHERE hypothesis_id = ? ORDER BY created_at DESC");
      const versions = stmt.all(req.params.hypothesis_id);
      res.json(versions);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch versions" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(process.cwd(), "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(process.cwd(), "dist", "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
