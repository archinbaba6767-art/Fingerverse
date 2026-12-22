const http = require("http");
const fs = require("fs");
const path = require("path");
const os = require("os");

const ROOT = __dirname;
const LANDING_DIR = path.join(ROOT, "landing");
const DATA_DIR = path.join(ROOT, "data", "scenes");
const WAITLIST_FILE = path.join(ROOT, "data", "waitlist.json");
const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || "0.0.0.0";
const MAX_BODY_BYTES = 5 * 1024 * 1024;
const SCENE_ID_RE = /^[a-zA-Z0-9_-]{1,64}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ALLOWED_PLANS = new Set(["Explorer", "Creator"]);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".wasm": "application/wasm",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".task": "application/octet-stream",
};

fs.mkdirSync(DATA_DIR, { recursive: true });

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "X-Content-Type-Options": "nosniff",
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    let tooLarge = false;
    const chunks = [];
    req.on("data", (chunk) => {
      if (tooLarge) return;
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        tooLarge = true;
        const err = new Error("Payload too large");
        err.status = 413;
        reject(err);
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (!tooLarge) resolve(Buffer.concat(chunks).toString("utf8"));
    });
    req.on("error", reject);
  });
}

function scenePath(id) {
  return path.join(DATA_DIR, `${id}.json`);
}

function validateScene(data) {
  if (!data || typeof data !== "object") return null;
  const shapes = Array.isArray(data.shapes) ? data.shapes : [];
  const strokes = Array.isArray(data.strokes) ? data.strokes : [];
  const strings = Array.isArray(data.strings) ? data.strings : [];
  return { shapes, strokes, strings };
}

async function handleApi(req, res, pathname) {
  if (req.method === "GET" && pathname === "/api/health") {
    return sendJson(res, 200, {
      ok: true,
      name: "fingerverse",
      time: new Date().toISOString(),
    });
  }

  if (req.method === "POST" && pathname === "/api/waitlist") {
    try {
      const raw = await readBody(req);
      const parsed = JSON.parse(raw || "{}");
      const email = typeof parsed.email === "string" ? parsed.email.trim().toLowerCase() : "";
      if (!email || email.length > 254 || !EMAIL_RE.test(email)) {
        return sendJson(res, 400, { error: "Please enter a valid email address." });
      }
      const plan = typeof parsed.plan === "string" && ALLOWED_PLANS.has(parsed.plan)
        ? parsed.plan
        : "Creator";
      let entries = [];
      if (fs.existsSync(WAITLIST_FILE)) {
        try {
          const existing = JSON.parse(fs.readFileSync(WAITLIST_FILE, "utf8"));
          if (Array.isArray(existing)) entries = existing;
        } catch {
          entries = [];
        }
      }
      const existingEntry = entries.find((entry) => entry && entry.email === email);
      if (existingEntry) {
        return sendJson(res, 200, { ok: true, alreadyJoined: true, plan: existingEntry.plan || plan });
      }
      const record = {
        email,
        plan,
        createdAt: new Date().toISOString(),
      };
      entries.push(record);
      fs.writeFileSync(WAITLIST_FILE, JSON.stringify(entries, null, 2), "utf8");
      return sendJson(res, 200, { ok: true, alreadyJoined: false, plan });
    } catch (err) {
      return sendJson(res, err.status || 400, {
        error: err.message || "Bad request",
      });
    }
  }

  if (req.method === "GET" && pathname === "/api/scenes") {
    const files = fs
      .readdirSync(DATA_DIR)
      .filter((f) => f.endsWith(".json"));
    const scenes = files
      .map((file) => {
        const stat = fs.statSync(path.join(DATA_DIR, file));
        if (!stat.isFile()) return null;
        return {
          id: file.slice(0, -5),
          updatedAt: stat.mtime.toISOString(),
          size: stat.size,
        };
      })
      .filter(Boolean);
    scenes.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    return sendJson(res, 200, { scenes });
  }

  if (req.method === "POST" && pathname === "/api/scenes") {
    try {
      const raw = await readBody(req);
      const parsed = JSON.parse(raw || "{}");
      const id =
        typeof parsed.id === "string" && SCENE_ID_RE.test(parsed.id)
          ? parsed.id
          : "latest";
      const scene = validateScene(parsed);
      if (!scene) return sendJson(res, 400, { error: "Invalid scene payload" });
      const record = {
        id,
        updatedAt: new Date().toISOString(),
        ...scene,
      };
      fs.writeFileSync(scenePath(id), JSON.stringify(record), "utf8");
      return sendJson(res, 200, { ok: true, id, updatedAt: record.updatedAt });
    } catch (err) {
      return sendJson(res, err.status || 400, {
        error: err.message || "Bad request",
      });
    }
  }

  const match = pathname.match(/^\/api\/scenes\/([^/]+)$/);
  if (match) {
    const id = decodeURIComponent(match[1]);
    if (!SCENE_ID_RE.test(id)) {
      return sendJson(res, 400, { error: "Invalid scene id" });
    }
    const fp = scenePath(id);
    if (req.method === "GET") {
      if (!fs.existsSync(fp)) {
        return sendJson(res, 404, { error: "Scene not found" });
      }
      const text = fs.readFileSync(fp, "utf8");
      res.writeHead(200, {
        "Content-Type": "application/json; charset=utf-8",
        "X-Content-Type-Options": "nosniff",
      });
      return res.end(text);
    }
    if (req.method === "DELETE") {
      if (!fs.existsSync(fp)) {
        return sendJson(res, 404, { error: "Scene not found" });
      }
      fs.unlinkSync(fp);
      return sendJson(res, 200, { ok: true, id });
    }
  }

  return sendJson(res, 404, { error: "Not found" });
}

function sendFile(req, res, filePath) {
  const ext = path.extname(filePath).toLowerCase();
  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      return res.end("Not found");
    }
    res.writeHead(200, {
      "Content-Type": MIME[ext] || "application/octet-stream",
      "Content-Length": stat.size,
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "Permissions-Policy": "camera=(self), microphone=(self)",
      "Cache-Control": "no-cache",
    });
    if (req.method === "HEAD") return res.end();
    fs.createReadStream(filePath).pipe(res);
  });
}

function serveStatic(req, res, pathname) {
  let reqPath = pathname || "/";
  try {
    reqPath = decodeURIComponent(reqPath);
  } catch {
    res.writeHead(400);
    return res.end("Bad request");
  }

  if (reqPath.includes("\0")) {
    res.writeHead(400);
    return res.end("Bad request");
  }

  // Block access to server internals / data directory (case-insensitive for Windows)
  const lower = reqPath.toLowerCase();
  if (
    lower === "/data" ||
    lower.startsWith("/data/") ||
    lower === "/server.js" ||
    lower === "/package.json" ||
    lower.startsWith("/.")
  ) {
    res.writeHead(403);
    return res.end("Forbidden");
  }

  // Route AR playground aliases directly to fingerverse.html
  if (
    lower === "/app" ||
    lower === "/app/" ||
    lower === "/playground" ||
    lower === "/playground/" ||
    lower === "/fingerverse.html"
  ) {
    return sendFile(req, res, path.join(ROOT, "fingerverse.html"));
  }

  // Keep ATLIS.html directly reachable if requested
  if (lower === "/atlis.html") {
    return sendFile(req, res, path.join(ROOT, "ATLIS.html"));
  }

  const landingIndex = path.join(LANDING_DIR, "index.html");
  const hasLandingBuild = fs.existsSync(landingIndex);

  if (hasLandingBuild) {
    const landingCandidate = path.resolve(LANDING_DIR, "." + (reqPath === "/" ? "/index.html" : reqPath));
    if (landingCandidate !== LANDING_DIR && !landingCandidate.startsWith(LANDING_DIR + path.sep)) {
      res.writeHead(403);
      return res.end("Forbidden");
    }
    if (fs.existsSync(landingCandidate) && fs.statSync(landingCandidate).isFile()) {
      return sendFile(req, res, landingCandidate);
    }
    // SPA fallback for client-side routes without a file extension
    if (!path.extname(reqPath)) {
      return sendFile(req, res, landingIndex);
    }
  } else if (reqPath === "/" || reqPath === "/index.html") {
    // Fallback to the AR app if the landing site has not been built yet
    return sendFile(req, res, path.join(ROOT, "fingerverse.html"));
  }

  const fullPath = path.resolve(ROOT, "." + reqPath);
  if (fullPath !== ROOT && !fullPath.startsWith(ROOT + path.sep)) {
    res.writeHead(403);
    return res.end("Forbidden");
  }

  return sendFile(req, res, fullPath);
}

const server = http.createServer((req, res) => {
  let url;
  try {
    url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  } catch {
    res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
    return res.end("Bad request");
  }
  if (url.pathname.startsWith("/api/")) {
    handleApi(req, res, url.pathname).catch((err) => {
      console.error(err);
      sendJson(res, 500, { error: "Internal server error" });
    });
    return;
  }
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { "Content-Type": "text/plain; charset=utf-8" });
    return res.end("Method not allowed");
  }
  serveStatic(req, res, url.pathname);
});

server.listen(PORT, HOST, () => {
  console.log(`\nFingerverse server running:`);
  console.log(`  Local:   http://localhost:${PORT}`);
  if (HOST === "0.0.0.0") {
    const nets = os.networkInterfaces();
    for (const ifaces of Object.values(nets)) {
      for (const net of ifaces || []) {
        if (net.family === "IPv4" && !net.internal) {
          console.log(`  Network: http://${net.address}:${PORT}`);
        }
      }
    }
  }
  console.log(
    `\nNote: Camera access requires http://localhost:${PORT} or HTTPS.\n`
  );
});

for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, () => {
    server.close(() => process.exit(0));
  });
}
