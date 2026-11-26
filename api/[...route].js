// api/[...route].js — единственная serverless-функция
// Роутит все запросы по пути вручную.

import booking from "./_lib/booking.js";
import bookedDates from "./_lib/booked-dates.js";
import checkPromo from "./_lib/check-promo.js";
import balance from "./_lib/balance.js";
import purchaseRequest from "./_lib/purchase-request.js";

import adminCheck from "./_lib/admin/check.js";
import adminBookingsHistory from "./_lib/admin/bookings-history.js";
import adminCloseDay from "./_lib/admin/close-day.js";
import adminCloseHours from "./_lib/admin/close-hours.js";
import adminOpenHours from "./_lib/admin/open-hours.js";
import adminRemoveDate from "./_lib/admin/remove-date.js";
import adminConfirmUser from "./_lib/admin/confirm-user.js";
import adminGrantHours from "./_lib/admin/grant-hours.js";
import adminPurchases from "./_lib/admin/purchases.js";
import adminPurchaseAction from "./_lib/admin/purchase-action.js";

const ROUTES = {
  "/api/booking": booking,
  "/api/booked-dates": bookedDates,
  "/api/check-promo": checkPromo,
  "/api/balance": balance,
  "/api/purchase-request": purchaseRequest,

  "/api/admin/check": adminCheck,
  "/api/admin/bookings-history": adminBookingsHistory,
  "/api/admin/close-day": adminCloseDay,
  "/api/admin/close-hours": adminCloseHours,
  "/api/admin/open-hours": adminOpenHours,
  "/api/admin/remove-date": adminRemoveDate,
  "/api/admin/confirm-user": adminConfirmUser,
  "/api/admin/grant-hours": adminGrantHours,
  "/api/admin/purchases": adminPurchases,
  "/api/admin/purchase-action": adminPurchaseAction,
};

export default async function handler(req, res) {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const path = url.pathname;
  const routeHandler = ROUTES[path];

  if (!routeHandler) {
    return res.status(404).json({ ok: false, error: "not_found", path });
  }

  try {
    return await routeHandler(req, res);
  } catch (e) {
    console.error("Route handler error:", path, e);
    if (!res.headersSent) {
      return res.status(500).json({ ok: false, error: "internal_error" });
    }
  }
}
