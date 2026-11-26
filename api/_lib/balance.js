import { proxyToWorker } from "../_proxy.js";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "method_not_allowed" });
  }
  const userId = req.query.userId || "";
  return proxyToWorker(
    req,
    res,
    `/api/balance?userId=${encodeURIComponent(userId)}`,
  );
}
