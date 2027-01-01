const express = require("express");
const path = require("node:path");
const crypto = require("node:crypto");
const { DatabaseSync } = require("node:sqlite");

function normalizeUrl(value) {
  if (typeof value !== "string") {
    throw new Error("Enter a valid URL.");
  }

  const text = value.trim();

  if (
    text.length > 2048 ||
    !/^https?:\/\//i.test(text) ||
    /[\u0000-\u001f\u007f]/.test(text)
  ) {
    throw new Error("Use a valid HTTP or HTTPS URL.");
  }

  const url = new URL(text);

  if (
    !["http:", "https:"].includes(url.protocol) ||
    !url.hostname ||
    url.username ||
    url.password
  ) {
    throw new Error("Invalid destination URL.");
  }

  return url.href;
}

function createApp(database = path.join(__dirname, "links.sqlite3")) {
  const db = new DatabaseSync(database);

  db.exec(`
    PRAGMA busy_timeout = 5000;

    CREATE TABLE IF NOT EXISTS links (
      code TEXT PRIMARY KEY,
      url TEXT NOT NULL,
      clicks INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
  `);

  const app = express();
  app.disable("x-powered-by");

  app.use((req, res, next) => {
    if (!/^(localhost|127\.0\.0\.1)(:\d{1,5})?$/i.test(req.headers.host || "")) {
      return res.status(400).json({ error: "Invalid host." });
    }

    res.set({
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "Content-Security-Policy":
        "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'",
    });

    next();
  });

  app.use(express.json({ limit: "8kb" }));

  const insert = db.prepare(`
    INSERT INTO links (code, url, created_at)
    VALUES (?, ?, ?)
    ON CONFLICT(code) DO NOTHING
  `);

  const find = db.prepare("SELECT * FROM links WHERE code = ?");

  function publicLink(row) {
    return {
      code: row.code,
      url: row.url,
      clicks: row.clicks,
      createdAt: row.created_at,
      path: `/s/${row.code}`,
    };
  }

  app.post("/api/links", (req, res) => {
    if (!req.is("application/json")) {
      return res.status(415).json({ error: "JSON required." });
    }

    let url;

    try {
      url = normalizeUrl(req.body?.url);
    } catch {
      return res.status(400).json({ error: "Enter a valid HTTP or HTTPS URL." });
    }

    const alias = req.body?.alias ?? "";

    if (typeof alias !== "string") {
      return res.status(400).json({ error: "Invalid alias." });
    }

    const custom = alias.trim();

    if (custom && !/^[A-Za-z0-9_-]{3,40}$/.test(custom)) {
      return res.status(400).json({
        error: "Aliases must contain 3-40 letters, numbers, hyphens or underscores.",
      });
    }

    for (let attempt = 0; attempt < 5; attempt++) {
      const code = custom || crypto.randomBytes(5).toString("base64url");

      const result = insert.run(code, url, new Date().toISOString());

      if (Number(result.changes) === 1) {
        return res.status(201).json(publicLink(find.get(code)));
      }

      if (custom) {
        return res.status(409).json({ error: "Alias already exists." });
      }
    }

    return res.status(503).json({ error: "Could not generate a unique code." });
  });

  app.get("/api/links", (req, res) => {
    const rows = db.prepare(`
      SELECT * FROM links
      ORDER BY created_at DESC
      LIMIT 100
    `).all();

    res.json(rows.map(publicLink));
  });

  app.get("/s/:code", (req, res) => {
    const link = find.get(req.params.code);

    if (!link) {
      return res.status(404).send("Short URL not found.");
    }

    if (req.method === "GET") {
      db.prepare(`
        UPDATE links SET clicks = clicks + 1 WHERE code = ?
      `).run(link.code);
    }

    res.redirect(302, link.url);
  });

  app.use(express.static(path.join(__dirname, "public")));

  app.use((req, res) => {
    res.status(404).json({ error: "Not found." });
  });

  app.use((error, req, res, next) => {
    if (error.type === "entity.too.large") {
      return res.status(413).json({ error: "Request too large." });
    }

    if (error.type === "entity.parse.failed") {
      return res.status(400).json({ error: "Invalid JSON." });
    }

    console.error("Request processing failed.");
    res.status(500).json({ error: "Internal server error." });
  });

  return { app, db };
}

if (require.main === module) {
  const { app } = createApp();

  app.listen(8393, "127.0.0.1", () => {
    console.log("URL Shortener: http://127.0.0.1:8393");
  });
}

module.exports = { createApp, normalizeUrl };
