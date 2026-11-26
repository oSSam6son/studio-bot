const WORKER_URL = "";

const ALL_HOURS = [];
for (let h = 0; h < 24; h++) {
  ALL_HOURS.push(`${h.toString().padStart(2, "0")}:00`);
}

// ===== АВТОРИЗАЦИЯ =====
function getAdminPassword() {
  return localStorage.getItem("adminPassword") || "";
}

// ⭐ пароль теперь в заголовке
async function adminPost(path, payload) {
  const response = await fetch(`${WORKER_URL}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "text/plain",
      "X-Admin-Password": getAdminPassword(),
    },
    body: JSON.stringify(payload || {}),
  });
  return response;
}

async function adminGet(path) {
  return fetch(`${WORKER_URL}${path}`, {
    headers: { "X-Admin-Password": getAdminPassword() },
  });
}

// ⭐ helper для 401
function handleAuthError(response) {
  if (response.status === 401) {
    localStorage.removeItem("adminAuth");
    localStorage.removeItem("adminPassword");
    window.location.href = "admin.html";
    return true;
  }
  return false;
}

// ⭐ безопасный парсер JSON
async function safeJson(response) {
  try {
    return await response.json();
  } catch {
    return { ok: false, error: "bad_response" };
  }
}

async function checkPassword() {
  const input = document.getElementById("adminPassword");
  const password = input.value.trim();

  if (!password) return;

  try {
    // ⭐ пароль в заголовке, не в URL
    const response = await fetch(`${WORKER_URL}/api/admin/check`, {
      method: "POST",
      headers: { "X-Admin-Password": password },
    });

    if (response.ok) {
      localStorage.setItem("adminPassword", password);
      localStorage.setItem("adminAuth", "true");
      showPanel();
    } else {
      input.value = "";
      input.placeholder = "Неверный пароль!";
      input.style.borderColor = "#ff4444";
      setTimeout(() => {
        input.placeholder = "Введите пароль";
        input.style.borderColor = "";
      }, 2000);
    }
  } catch (e) {
    input.value = "";
    input.placeholder = "Ошибка сети";
    input.style.borderColor = "#ff4444";
    setTimeout(() => {
      input.placeholder = "Введите пароль";
      input.style.borderColor = "";
    }, 2000);
  }
}

function logout() {
  localStorage.removeItem("adminAuth");
  localStorage.removeItem("adminPassword");
  document.getElementById("adminPanel").style.display = "none";
  document.getElementById("adminLogin").style.display = "block";
  document.getElementById("adminPassword").value = "";
}

function showPanel() {
  document.getElementById("adminLogin").style.display = "none";
  document.getElementById("adminPanel").style.display = "block";
  loadDates();
}

document.addEventListener("DOMContentLoaded", () => {
  if (localStorage.getItem("adminAuth") === "true") {
    showPanel();
  }

  const pwInput = document.getElementById("adminPassword");
  if (pwInput) {
    pwInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") checkPassword();
    });
  }
});

// ===== СПИСОК ЗАНЯТЫХ ДАТ =====
async function loadDates() {
  const list = document.getElementById("adminDatesList");
  list.innerHTML = '<p class="admin-empty">Загрузка...</p>';

  try {
    const response = await fetch(`${WORKER_URL}/api/booked-dates`);
    const data = await safeJson(response);
    const bookings = data.bookings || {};
    const dates = Object.keys(bookings);

    if (dates.length === 0) {
      list.innerHTML = '<p class="admin-empty">Нет занятых дат</p>';
      return;
    }

    dates.sort((a, b) => {
      const [d1, m1, y1] = a.split(".").map(Number);
      const [d2, m2, y2] = b.split(".").map(Number);
      return new Date(y1, m1 - 1, d1) - new Date(y2, m2 - 1, d2);
    });

    list.innerHTML = "";

    dates.forEach((date) => {
      const busyHours = bookings[date] || [];
      const freeHours = ALL_HOURS.filter((h) => !busyHours.includes(h));
      const isFullDay = freeHours.length === 0;

      const item = document.createElement("div");
      item.className = "admin-date-item";

      const header = document.createElement("div");
      header.className = "admin-date-header";
      header.innerHTML = `
        <div class="admin-date-info">
          <i class="fas fa-calendar-check"></i>
          <span>${date}</span>
          <span class="admin-date-status ${isFullDay ? "full" : "partial"}">
            ${isFullDay ? "Полностью закрыта" : `Занято ${busyHours.length} ч.`}
          </span>
        </div>
        <div class="admin-date-actions">
          <button class="admin-toggle-hours" onclick="toggleHours('${date}')">
            <i class="fas fa-clock"></i> Часы
          </button>
          <button class="admin-remove" onclick="removeDate('${date}')">
            <i class="fas fa-trash"></i>
          </button>
        </div>
      `;
      item.appendChild(header);

      const hoursPanel = document.createElement("div");
      hoursPanel.className = "admin-hours-panel";
      hoursPanel.id = `hours-${date}`;

      const hoursGrid = document.createElement("div");
      hoursGrid.className = "admin-hours-grid";

      ALL_HOURS.forEach((hour) => {
        const isBusy = busyHours.includes(hour);
        const btn = document.createElement("button");
        btn.className = `admin-hour-btn ${isBusy ? "busy" : "free"}`;
        btn.textContent = hour;
        btn.onclick = () => toggleHour(date, hour, isBusy);
        hoursGrid.appendChild(btn);
      });

      hoursPanel.appendChild(hoursGrid);
      item.appendChild(hoursPanel);

      list.appendChild(item);
    });
  } catch (error) {
    list.innerHTML = '<p class="admin-empty">Ошибка загрузки</p>';
    console.error(error);
  }
}

function toggleHours(date) {
  const panel = document.getElementById(`hours-${date}`);
  if (panel) panel.classList.toggle("active");
}

async function toggleHour(date, hour, isBusy) {
  const endpoint = isBusy ? "open-hours" : "close-hours";

  try {
    const response = await adminPost(`/api/admin/${endpoint}`, {
      date,
      hours: [hour],
    });

    if (handleAuthError(response)) return;

    const data = await safeJson(response);

    if (data.ok) {
      loadDates();
    } else {
      alert("Ошибка: " + (data.error || "неизвестно"));
    }
  } catch (error) {
    alert("Ошибка сети");
    console.error(error);
  }
}

async function closeDay() {
  const input = document.getElementById("adminDate");
  const date = input.value.trim();

  if (!/^\d{2}\.\d{2}\.\d{4}$/.test(date)) {
    alert("Введите дату в формате ДД.ММ.ГГГГ");
    return;
  }

  try {
    const response = await adminPost("/api/admin/close-day", { date });

    if (handleAuthError(response)) return;

    const data = await safeJson(response);

    if (data.ok) {
      input.value = "";
      await loadDates();
    } else {
      alert("Ошибка: " + (data.error || "неизвестно"));
    }
  } catch (error) {
    alert("Ошибка сети");
    console.error(error);
  }
}

async function removeDate(date) {
  if (!confirm(`Удалить ВСЕ брони на ${date}?`)) return;

  try {
    const response = await adminPost("/api/admin/remove-date", { date });

    if (handleAuthError(response)) return;

    const data = await safeJson(response);

    if (data.ok) {
      loadDates();
    } else {
      alert("Ошибка: " + (data.error || "неизвестно"));
    }
  } catch (error) {
    alert("Ошибка сети");
    console.error(error);
  }
}

function formatAdminDate(input) {
  let value = input.value.replace(/\D/g, "");
  if (value.length > 8) value = value.slice(0, 8);
  if (value.length > 4) value = value.slice(0, 4) + "." + value.slice(4);
  if (value.length > 2) value = value.slice(0, 2) + "." + value.slice(2);
  input.value = value;
}
// ===== НАЧИСЛЕНИЕ ЧАСОВ =====

async function grantHours() {
  const userId = document.getElementById("grantUserId")?.value.trim();
  const hours = parseInt(document.getElementById("grantHoursCount")?.value);
  const note = document.getElementById("grantNote")?.value.trim() || "";

  if (!userId) return alert("Введите Telegram ID");
  if (!hours || hours < 1) return alert("Введите количество часов (≥ 1)");

  try {
    const response = await adminPost("/api/admin/grant-hours", {
      userId,
      hours,
      note,
    });
    if (handleAuthError(response)) return;

    const data = await safeJson(response);
    if (data.ok) {
      alert(`✅ Начислено ${hours} ч. Баланс: ${data.balance} ч`);
      document.getElementById("grantUserId").value = "";
      document.getElementById("grantHoursCount").value = "";
      document.getElementById("grantNote").value = "";
    } else {
      alert("Ошибка: " + (data.error || "неизвестно"));
    }
  } catch (e) {
    alert("Ошибка сети");
    console.error(e);
  }
}

// ===== ЗАЯВКИ НА ПОКУПКУ =====

async function loadPendingPurchases() {
  const card = document.getElementById("pendingPurchasesCard");
  const list = document.getElementById("pendingPurchasesList");
  if (!card || !list) return;

  try {
    const response = await adminGet("/api/admin/purchases");
    if (handleAuthError(response)) return;

    const data = await safeJson(response);
    const purchases = data.purchases || [];

    if (purchases.length === 0) {
      card.style.display = "none";
      return;
    }

    card.style.display = "block";
    list.innerHTML = "";

    purchases.forEach((p) => {
      const item = document.createElement("div");
      item.className = "admin-purchase-item";
      item.innerHTML = `
        <div class="admin-purchase-info">
          <div class="admin-purchase-title">
            <i class="fas fa-coins"></i> ${p.hours} ч — ${(p.price || 0).toLocaleString("ru-RU")} ₽
          </div>
          <div class="admin-purchase-user">
            <i class="fas fa-user"></i> ${p.name || "Клиент"} · ID: <code>${p.userId}</code>
          </div>
          <div class="admin-purchase-date">
            ${new Date(p.createdAt).toLocaleString("ru-RU")}
          </div>
        </div>
        <div class="admin-purchase-actions">
          <button class="admin-purchase-grant" onclick="purchaseAction('${p.id}','grant')">
            <i class="fas fa-check"></i> Начислить
          </button>
          <button class="admin-purchase-deny" onclick="purchaseAction('${p.id}','deny')">
            <i class="fas fa-times"></i>
          </button>
        </div>
      `;
      list.appendChild(item);
    });
  } catch (e) {
    console.error("Load purchases failed:", e);
  }
}

async function purchaseAction(purchaseId, action) {
  if (action === "deny" && !confirm("Отклонить заявку?")) return;

  try {
    const response = await adminPost("/api/admin/purchase-action", {
      purchaseId,
      action,
    });
    if (handleAuthError(response)) return;

    const data = await safeJson(response);
    if (data.ok) {
      await loadPendingPurchases();
    } else {
      alert("Ошибка: " + (data.error || "неизвестно"));
    }
  } catch (e) {
    alert("Ошибка сети");
    console.error(e);
  }
}

// Загружаем заявки при открытии панели
const _origShowPanel = window.showPanel;
window.showPanel = function () {
  if (typeof _origShowPanel === "function") _origShowPanel();
  loadPendingPurchases();
};
