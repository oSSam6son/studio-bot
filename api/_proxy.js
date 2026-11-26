// api/_proxy.js
const WORKER_URL =
  process.env.WORKER_URL || "https://flstudio-bot.flstudio.workers.dev";

export async function proxyToWorker(req, res, workerPath) {
  try {
    const headers = {
      "Content-Type": "text/plain",
    };

    // ⭐ пароль: сначала header (безопасно), потом query (fallback для старого фронта).
    // На воркер всегда уходит в header — в URL не светится.
    const adminPassword =
      req.headers["x-admin-password"] || req.query?.password;
    if (adminPassword) {
      headers["X-Admin-Password"] = String(adminPassword);
    }

    const fetchOptions = {
      method: req.method,
      headers,
    };

    if (req.method === "POST" || req.method === "PUT") {
      fetchOptions.body =
        typeof req.body === "string" ? req.body : JSON.stringify(req.body);
    }

    // ⭐ таймаут, чтобы не висеть до лимита Vercel
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    fetchOptions.signal = controller.signal;

    let response;
    try {
      response = await fetch(`${WORKER_URL}${workerPath}`, fetchOptions);
    } finally {
      clearTimeout(timer);
    }

    const text = await response.text();
    const contentType =
      response.headers.get("content-type") || "application/json";

    res.status(response.status);
    res.setHeader("Content-Type", contentType);
    res.send(text);
  } catch (e) {
    console.error("Proxy error:", e);
    res.status(500).json({ ok: false, error: "proxy_error" });
  }
}