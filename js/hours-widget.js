// ===== ВИДЖЕТ ЧАСОВ (валюта) =====
// Показывает баланс в правом верхнем углу + модалку покупки пакетов.
// Работает независимо от telegram.js — использует window.Telegram.WebApp напрямую.

(function () {
  const BASE_PRICE_PER_HOUR = 1000;

  const PACKAGES = {
    p10: { hours: 10, price: 10000 },
    p20: { hours: 20, price: 19000, badge: "ХИТ", badgeClass: "hit" },
    p50: { hours: 50, price: 45000 },
    p100: { hours: 100, price: 80000, badge: "ВЫГОДНО", badgeClass: "best" },
  };

  let currentBalance = 0;
  let widgetEl = null;
  let modalEl = null;

  function getUserId() {
    return window.Telegram?.WebApp?.initDataUnsafe?.user?.id || null;
  }

  function getInitData() {
    return window.Telegram?.WebApp?.initData || "";
  }

  function getUsername() {
    const user = window.Telegram?.WebApp?.initDataUnsafe?.user;
    if (!user) return null;
    if (user.username) return "@" + user.username;
    return (
      `${user.first_name || ""} ${user.last_name || ""}`.trim() || "Клиент"
    );
  }

  function haptic() {
    try {
      window.Telegram?.WebApp?.HapticFeedback?.impactOccurred("light");
    } catch (e) {}
  }

  function buildWidget() {
    widgetEl = document.createElement("div");
    widgetEl.className = "hours-widget";
    widgetEl.id = "hoursWidget";
    widgetEl.style.display = "none";
    widgetEl.innerHTML = `
      <div class="hours-widget-pill">
        <i class="fas fa-clock"></i>
        <span id="hoursValue">0</span>
        <span class="hours-widget-label">ч</span>
        <button class="hours-widget-plus" type="button" aria-label="Купить часы">+</button>
      </div>
    `;
    widgetEl
      .querySelector(".hours-widget-plus")
      .addEventListener("click", openModal);
    document.body.appendChild(widgetEl);
  }

  function buildModal() {
    modalEl = document.createElement("div");
    modalEl.className = "hours-modal-overlay";
    modalEl.id = "hoursModalOverlay";
    modalEl.innerHTML = `
      <div class="hours-modal">
        <button class="hours-modal-close" type="button" aria-label="Закрыть">
          <i class="fas fa-times"></i>
        </button>
        <div class="hours-modal-header">
          <div class="hours-modal-icon-wrap">
            <i class="fas fa-coins"></i>
          </div>
          <h3>Пополнить часы</h3>
          <p>Часы используются для аренды студии</p>
        </div>
        <div class="hours-packages" id="hoursPackages"></div>
      </div>
    `;
    modalEl
      .querySelector(".hours-modal-close")
      .addEventListener("click", closeModal);
    modalEl.addEventListener("click", (e) => {
      if (e.target === modalEl) closeModal();
    });
    document.body.appendChild(modalEl);
    renderPackages();
  }

  function renderPackages() {
    const container = document.getElementById("hoursPackages");
    if (!container) return;
    container.innerHTML = "";

    Object.entries(PACKAGES).forEach(([id, pkg]) => {
      const fullPrice = pkg.hours * BASE_PRICE_PER_HOUR;
      const hasDiscount = pkg.price < fullPrice;
      const save = fullPrice - pkg.price;

      const card = document.createElement("div");
      card.className =
        "hours-package" + (pkg.badgeClass ? ` ${pkg.badgeClass}` : "");

      card.innerHTML = `
        ${pkg.badge ? `<div class="hours-package-badge">${pkg.badge}</div>` : ""}
        <div class="hours-package-top">
          <div class="hours-package-hours">${pkg.hours} <span>ч</span></div>
          <div class="hours-package-perhour">${Math.round(pkg.price / pkg.hours).toLocaleString("ru-RU")} ₽/ч</div>
        </div>
        <div class="hours-package-price">
          ${hasDiscount ? `<span class="hours-package-old">${fullPrice.toLocaleString("ru-RU")} ₽</span>` : ""}
          <span class="hours-package-new">${pkg.price.toLocaleString("ru-RU")} ₽</span>
        </div>
        ${hasDiscount ? `<div class="hours-package-save">Выгода ${save.toLocaleString("ru-RU")} ₽</div>` : ""}
        <button class="hours-package-btn" type="button" data-package="${id}">Купить</button>
      `;

      card
        .querySelector(".hours-package-btn")
        .addEventListener("click", () => buyPackage(id));

      container.appendChild(card);
    });
  }

  async function buyPackage(packageId) {
    const userId = getUserId();
    if (!userId) {
      alert("Покупка доступна только в Telegram");
      return;
    }

    const btn = document.querySelector(`[data-package="${packageId}"]`);
    if (!btn) return;
    const original = btn.textContent;
    btn.disabled = true;
    btn.textContent = "Отправка...";

    try {
      const response = await fetch("/api/purchase-request", {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: JSON.stringify({
          packageId,
          userId,
          username: getUsername(),
          name: getUsername() || "Клиент",
          initData: getInitData(),
        }),
      });

      const data = await response.json();

      if (data.ok) {
        closeModal();
        showToast("Заявка отправлена! Ожидайте подтверждения администратора.");
        haptic();
      } else {
        btn.disabled = false;
        btn.textContent = original;
        alert("Ошибка: " + (data.error || "неизвестно"));
      }
    } catch (e) {
      btn.disabled = false;
      btn.textContent = original;
      alert("Ошибка сети");
      console.error(e);
    }
  }

  async function refreshBalance() {
    const userId = getUserId();
    if (!userId) {
      if (widgetEl) widgetEl.style.display = "none";
      return;
    }

    try {
      const response = await fetch(
        `/api/balance?userId=${encodeURIComponent(userId)}`,
      );
      const data = await response.json();
      currentBalance = Number(data.hours) || 0;
      updateDisplay();
    } catch (e) {
      console.error("Balance fetch failed:", e);
      updateDisplay();
    }
  }

  function updateDisplay() {
    if (!widgetEl) return;
    if (!getUserId()) {
      widgetEl.style.display = "none";
      return;
    }
    widgetEl.style.display = "flex";
    const val = document.getElementById("hoursValue");
    if (val) val.textContent = currentBalance;
  }

  function openModal() {
    if (!modalEl) return;
    modalEl.classList.add("active");
    document.body.style.overflow = "hidden";
    haptic();
  }

  function closeModal() {
    if (!modalEl) return;
    modalEl.classList.remove("active");
    document.body.style.overflow = "";
  }

  function showToast(message) {
    const toast = document.createElement("div");
    toast.className = "hours-toast";
    toast.textContent = message;
    document.body.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add("active"));
    setTimeout(() => {
      toast.classList.remove("active");
      setTimeout(() => toast.remove(), 300);
    }, 3500);
  }

  function init() {
    if (document.body.classList.contains("telegram-app")) {
      // ждём если telegram.js ещё не успел добавить класс
    }
    buildWidget();
    buildModal();
    // Небольшая задержка чтобы telegram.js успел инициализировать initDataUnsafe
    setTimeout(refreshBalance, 150);
  }

  window.hoursWidget = { refreshBalance, open: openModal, close: closeModal };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
