// api/_proxy.js
const WORKER_URL =
  process.env.WORKER_URL || "https://flstudio-bot.flstudio.workers.dev";

export async function proxyToWorker(req, res, workerPath) {
  try {
    const headers = {
      "Content-Type": "text/plain",
    };

    // ⭐ пароль: ищем и в заголовке, и в query (на всякий случай)
    const adminPassword =
      req.headers["x-admin-password"] ||
      req.query?.password ||
      req.body?.password;

    if (adminPassword) {
      headers["X-Admin-Password"] = String(adminPassword);
    }

    const fetchOptions = {
      method: req.method,
      headers,
    };

    // Безопасная обработка body: если body undefined, не ломаем fetch
    if (req.method === "POST" || req.method === "PUT") {
      if (typeof req.body === "string") {
        fetchOptions.body = req.body;
      } else if (req.body && Object.keys(req.body).length > 0) {
        fetchOptions.body = JSON.stringify(req.body);
      } else {
        fetchOptions.body = ""; // Пустая строка вместо undefined
      }
    }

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
