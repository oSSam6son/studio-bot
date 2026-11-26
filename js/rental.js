// ===== АРЕНДА СТУДИИ (за часы) =====
console.log("rental.js: скрипт загружен");

const RENTAL_HOURS_LIMIT = 24;

let rentalBalance = 0;
let rentalBookedSlots = {};
let rentalSelectedDate = "";
let rentalSelectedTime = "";
let rentalSelectedHours = 1;

function getUserId() {
  try {
    return window.Telegram?.WebApp?.initDataUnsafe?.user?.id || null;
  } catch (e) {
    return null;
  }
}

function getInitData() {
  try {
    return window.Telegram?.WebApp?.initData || "";
  } catch (e) {
    return "";
  }
}

function getUsername() {
  try {
    const user = window.Telegram?.WebApp?.initDataUnsafe?.user;
    if (!user) return null;
    if (user.username) return "@" + user.username;
    return (
      `${user.first_name || ""} ${user.last_name || ""}`.trim() || "Клиент"
    );
  } catch (e) {
    return null;
  }
}

function haptic(type = "light") {
  try {
    const hf = window.Telegram?.WebApp?.HapticFeedback;
    if (!hf) return;
    if (type === "error") hf.notificationOccurred("error");
    else if (type === "success") hf.notificationOccurred("success");
    else hf.impactOccurred("light");
  } catch (e) {}
}

// ===== ЗАГРУЗКА ДАННЫХ =====

async function loadBalance() {
  const userId = getUserId();
  console.log("rental.js: загрузка баланса для", userId);

  if (!userId) {
    rentalBalance = 0;
    renderBalanceUI();
    return;
  }

  try {
    const res = await fetch(
      `/api/balance?userId=${encodeURIComponent(userId)}`,
    );
    const data = await res.json();
    rentalBalance = Number(data.hours) || 0;
    console.log("rental.js: баланс загружен:", rentalBalance);
  } catch (e) {
    console.error("rental.js: ошибка загрузки баланса", e);
    rentalBalance = 0;
  }
  renderBalanceUI();
}

async function loadBookedSlots() {
  try {
    const res = await fetch("/api/booked-dates");
    const data = await res.json();
    rentalBookedSlots = data.bookings || {};
    localStorage.setItem("bookedSlots", JSON.stringify(rentalBookedSlots));
  } catch (e) {
    console.error("rental.js: ошибка загрузки дат", e);
    const cached = localStorage.getItem("bookedSlots");
    if (cached) {
      try {
        rentalBookedSlots = JSON.parse(cached);
      } catch {}
    }
  }
  renderTimeGrid();
}

// ===== UI =====

function renderBalanceUI() {
  console.log("rental.js: отрисовка UI, баланс:", rentalBalance);

  const card = document.getElementById("rentalBalanceCard");
  const empty = document.getElementById("rentalEmpty");
  const form = document.getElementById("rentalForm");
  const balanceValue = document.getElementById("rentalBalanceValue");

  if (!card || !empty || !form) {
    console.error("rental.js: не найдены элементы формы");
    return;
  }

  // Скрываем все по умолчанию
  card.style.display = "none";
  empty.style.display = "none";
  form.style.display = "none";

  const userId = getUserId();

  if (!userId) {
    empty.style.display = "block";
    const h3 = empty.querySelector("h3");
    const p = empty.querySelector("p");
    const btn = empty.querySelector("button");
    if (h3) h3.textContent = "Откройте в Telegram";
    if (p) p.textContent = "Аренда студии доступна только в Telegram WebApp.";
    if (btn) btn.style.display = "none";
    return;
  }

  if (balanceValue) balanceValue.textContent = rentalBalance;

  if (rentalBalance <= 0) {
    empty.style.display = "block";
    const h3 = empty.querySelector("h3");
    const p = empty.querySelector("p");
    const btn = empty.querySelector("button");
    if (h3) h3.textContent = "У вас нет часов";
    if (p)
      p.textContent =
        "Для аренды студии нужно приобрести пакет часов. Это выгоднее, чем платить почасово.";
    if (btn) btn.style.display = "inline-flex";
  } else {
    card.style.display = "flex";
    form.style.display = "block";
    try {
      updateHoursOptions();
      updateSummary();
    } catch (e) {
      console.error("rental.js: ошибка в updateHoursOptions/updateSummary", e);
    }
  }
}

function updateHoursOptions() {
  const select = document.getElementById("rentalHours");
  const hint = document.getElementById("rentalHoursHint");
  if (!select) return;

  const maxHours = Math.min(RENTAL_HOURS_LIMIT, rentalBalance);
  let available = [1, 2, 3, 4, 5, 6, 8, 10, 12, 24].filter(
    (h) => h <= maxHours,
  );
  if (available.length === 0) available = [maxHours];

  select.innerHTML = available
    .map(
      (h) =>
        `<option value="${h}">${h === 24 ? "Сутки" : `${h} ${h === 1 ? "час" : h < 5 ? "часа" : "часов"}`}</option>`,
    )
    .join("");

  if (!available.includes(rentalSelectedHours)) {
    rentalSelectedHours = available[available.length - 1];
  }
  select.value = String(rentalSelectedHours);

  if (hint) hint.textContent = `Максимум ${maxHours} ч по балансу`;
}

function updateSummary() {
  const hoursEl = document.getElementById("rentalSummaryHours");
  const deductEl = document.getElementById("rentalSummaryDeduct");
  const afterEl = document.getElementById("rentalSummaryAfter");

  if (hoursEl) hoursEl.textContent = `${rentalSelectedHours} ч`;
  if (deductEl) deductEl.textContent = `−${rentalSelectedHours} ч`;
  if (afterEl)
    afterEl.textContent = `${Math.max(0, rentalBalance - rentalSelectedHours)} ч`;
}

// ===== КАЛЕНДАРЬ =====

function initDateInput() {
  const input = document.getElementById("rentalDate");
  if (!input) return;

  const today = new Date();
  const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  input.min = iso;

  input.addEventListener("change", () => {
    rentalSelectedDate = input.value;
    rentalSelectedTime = "";
    renderTimeGrid();
  });
}

function formatDateRu(iso) {
  if (!iso) return "";
  const [y, m, d] = iso.split("-");
  return `${d}.${m}.${y}`;
}

function calculateOccupied(startDateRu, startHour, hoursCount) {
  const [day, month, year] = startDateRu.split(".").map(Number);
  const result = {};
  for (let i = 0; i < hoursCount; i++) {
    const totalHour = startHour + i;
    const dayOffset = Math.floor(totalHour / 24);
    const hourInDay = totalHour % 24;

    const d = new Date(year, month - 1, day);
    d.setDate(d.getDate() + dayOffset);
    const dateStr = `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}.${d.getFullYear()}`;
    const hourStr = `${String(hourInDay).padStart(2, "0")}:00`;

    if (!result[dateStr]) result[dateStr] = [];
    result[dateStr].push(hourStr);
  }
  return result;
}

function checkAvailability(dateRu, startHour, hoursCount) {
  const slots = calculateOccupied(dateRu, startHour, hoursCount);
  for (const d in slots) {
    const busy = rentalBookedSlots[d] || [];
    for (const h of slots[d]) {
      if (busy.includes(h)) return false;
    }
  }
  return true;
}

function renderTimeGrid() {
  const grid = document.getElementById("rentalTimeGrid");
  if (!grid) return;

  grid.innerHTML = "";

  if (!rentalSelectedDate) {
    grid.innerHTML = '<p class="rental-time-empty">Сначала выберите дату</p>';
    return;
  }

  const dateRu = formatDateRu(rentalSelectedDate);

  for (let hour = 0; hour < 24; hour++) {
    const time = `${String(hour).padStart(2, "0")}:00`;
    const free = checkAvailability(dateRu, hour, rentalSelectedHours);

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "time-slot " + (free ? "free" : "busy");
    if (time === rentalSelectedTime && free) btn.classList.add("selected");
    btn.textContent = time;
    btn.disabled = !free;

    if (free) {
      btn.addEventListener("click", () => {
        rentalSelectedTime = time;
        renderTimeGrid();
        haptic();
      });
    }
    grid.appendChild(btn);
  }
}

// ===== ПОДПИСКИ НА ИЗМЕНЕНИЯ =====

function bindInputs() {
  const select = document.getElementById("rentalHours");
  if (select) {
    select.addEventListener("change", () => {
      rentalSelectedHours = parseInt(select.value) || 1;
      if (rentalSelectedTime) {
        const startHour = parseInt(rentalSelectedTime.split(":")[0]);
        if (
          !checkAvailability(
            formatDateRu(rentalSelectedDate),
            startHour,
            rentalSelectedHours,
          )
        ) {
          rentalSelectedTime = "";
        }
      }
      renderTimeGrid();
      updateSummary();
    });
  }

  const phone = document.getElementById("rentalPhone");
  if (phone) {
    phone.addEventListener("input", (e) => {
      const input = e.target;
      if ((e.inputType || "").startsWith("delete")) return;
      let digits = input.value.replace(/\D/g, "").slice(0, 15);
      if (!digits.length) {
        input.value = "";
        return;
      }
      let formatted = "+" + digits[0];
      if (digits.length > 1) formatted += " (" + digits.slice(1, 4);
      if (digits.length >= 4) formatted += ")";
      if (digits.length > 4) formatted += " " + digits.slice(4, 7);
      if (digits.length > 7) formatted += "-" + digits.slice(7, 9);
      if (digits.length > 9) formatted += "-" + digits.slice(9, 11);
      input.value = formatted;
      input.setSelectionRange(formatted.length, formatted.length);
    });
  }
}

// ===== ОШИБКИ / УСПЕХ =====

function showError(msg, contacts = false) {
  const overlay = document.getElementById("errorOverlay");
  const textEl = document.getElementById("errorText");
  if (!overlay || !textEl) return;
  textEl.textContent = msg;
  overlay.classList.add("active");
  document.body.style.overflow = "hidden";
  const cont = overlay.querySelector(".error-contacts");
  if (cont) cont.style.display = contacts ? "block" : "none";
  haptic("error");
}

function closeError() {
  const o = document.getElementById("errorOverlay");
  if (!o) return;
  o.classList.remove("active");
  document.body.style.overflow = "";
}

function showSuccess(text) {
  const o = document.getElementById("successOverlay");
  const t = document.getElementById("successText");
  if (!o) return;
  if (t && text) t.textContent = text;
  o.classList.add("active");
  document.body.style.overflow = "hidden";
}

function closeSuccess() {
  const o = document.getElementById("successOverlay");
  if (!o) return;
  o.classList.remove("active");
  document.body.style.overflow = "";
}

document.addEventListener("click", (e) => {
  const o = document.getElementById("errorOverlay");
  if (!o || !o.classList.contains("active")) return;
  const m = o.querySelector(".error-modal");
  if (m && !m.contains(e.target)) closeError();
});

// ===== ОТПРАВКА =====

async function submitRental() {
  const userId = getUserId();
  if (!userId) {
    showError("Аренда доступна только в Telegram");
    return;
  }

  const date = rentalSelectedDate;
  const time = rentalSelectedTime;
  const hours = rentalSelectedHours;
  const phone = document.getElementById("rentalPhone")?.value.trim() || "";
  const name =
    document.getElementById("rentalUserName")?.value.trim() ||
    getUsername() ||
    "Клиент";

  if (!date) return showError("Выберите дату");
  if (!time) return showError("Выберите время");
  if (!hours || hours < 1) return showError("Выберите количество часов");
  if (phone.replace(/\D/g, "").length < 10)
    return showError("Введите корректный телефон");

  if (hours > rentalBalance) {
    return showError(
      `Недостаточно часов. У вас ${rentalBalance} ч, нужно ${hours} ч`,
    );
  }

  const dateRu = formatDateRu(date);
  const startHour = parseInt(time.split(":")[0]);

  if (!checkAvailability(dateRu, startHour, hours)) {
    showError("Это время уже занято. Выберите другое.");
    await loadBookedSlots();
    return;
  }

  const btn = document.getElementById("rentalSubmitBtn");
  const orig = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Отправка...';

  const payload = {
    bookingType: "rental",
    date: dateRu,
    time,
    hours: String(hours),
    phone,
    name,
    userId,
    username: getUsername(),
    serviceName: "Аренда студии",
    serviceId: "rental",
    initData: getInitData(),
  };

  try {
    const res = await fetch("/api/booking", {
      method: "POST",
      headers: { "Content-Type": "text/plain" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();

    btn.disabled = false;
    btn.innerHTML = orig;

    if (data.ok) {
      rentalBalance = data.balanceAfter ?? Math.max(0, rentalBalance - hours);
      if (window.hoursWidget?.refreshBalance)
        window.hoursWidget.refreshBalance();
      showSuccess(
        `${dateRu} в ${time} · ${hours} ч\nОстаток: ${rentalBalance} ч`,
      );
      haptic("success");

      rentalSelectedDate = "";
      rentalSelectedTime = "";
      const dateInput = document.getElementById("rentalDate");
      if (dateInput) dateInput.value = "";
      document.getElementById("rentalPhone").value = "";
      renderTimeGrid();
      renderBalanceUI();
      await loadBookedSlots();
    } else {
      const err = data.error || "unknown";
      if (err === "insufficient_hours") {
        showError(
          `Недостаточно часов. У вас ${data.balance} ч, нужно ${data.required} ч`,
        );
        await loadBalance();
      } else if (err === "conflict") {
        showError("Это время уже занято. Выберите другое.");
        await loadBookedSlots();
      } else if (err === "no_user") {
        showError("Не удалось определить пользователя. Откройте в Telegram.");
      } else {
        showError("Не удалось отправить заявку. Попробуйте ещё раз.", true);
      }
      haptic("error");
    }
  } catch (e) {
    console.error(e);
    btn.disabled = false;
    btn.innerHTML = orig;
    showError("Ошибка сети. Попробуйте ещё раз.", true);
    haptic("error");
  }
}

function openHoursPurchase() {
  if (window.hoursWidget?.open) window.hoursWidget.open();
  else alert("Откройте приложение в Telegram");
}

// ===== ИНИЦИАЛИЗАЦИЯ =====

document.addEventListener("DOMContentLoaded", async () => {
  console.log("rental.js: DOMContentLoaded");
  try {
    initDateInput();
    bindInputs();
    await loadBalance();
    await loadBookedSlots();
  } catch (e) {
    console.error("rental.js: критическая ошибка при инициализации", e);
  }
});
