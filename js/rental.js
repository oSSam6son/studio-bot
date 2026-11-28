// ===== АРЕНДА СТУДИИ =====
let rentalBalance = 0;
let rentalBookedSlots = {};
let rentalSelectedDate = "";
let rentalSelectedTime = "";
let rentalSelectedHours = 1;
let currentDate = new Date();
let selectedDate = null;
let isHourlyPayment = false; // ⭐ флаг для оплаты без часов

function getUserId() {
  try {
    return window.Telegram?.WebApp?.initDataUnsafe?.user?.id || null;
  } catch {
    return null;
  }
}
function getInitData() {
  try {
    return window.Telegram?.WebApp?.initData || "";
  } catch {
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
  } catch {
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
  } catch {}
}

// ===== ЗАГРУЗКА =====
async function loadBalance() {
  const userId = getUserId();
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
  } catch {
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
  } catch {
    const cached = localStorage.getItem("bookedSlots");
    if (cached) {
      try {
        rentalBookedSlots = JSON.parse(cached);
      } catch {}
    }
  }
  renderCalendar();
  renderTimeGrid();
}

// ===== UI =====
function renderBalanceUI() {
  const card = document.getElementById("rentalBalanceCard");
  const empty = document.getElementById("rentalEmpty");
  const form = document.getElementById("rentalForm");
  const balanceValue = document.getElementById("rentalBalanceValue");
  const hourlyBlock = document.getElementById("hourlyPaymentBlock");

  if (!card || !empty || !form) return;

  card.style.display = "none";
  empty.style.display = "none";
  form.style.display = "none";
  if (hourlyBlock) hourlyBlock.style.display = "none";

  const userId = getUserId();
  if (!userId) {
    empty.style.display = "block";
    empty.querySelector("h3").textContent = "Откройте в Telegram";
    empty.querySelector("p").textContent =
      "Аренда студии доступна только в Telegram WebApp.";
    const btns = empty.querySelectorAll("button");
    btns.forEach((b) => (b.style.display = "none"));
    return;
  }

  if (balanceValue) balanceValue.textContent = rentalBalance;

  if (rentalBalance <= 0 && !isHourlyPayment) {
    empty.style.display = "block";
    empty.querySelector("h3").textContent = "У вас нет часов";
    empty.querySelector("p").textContent =
      "Купите пакет часов (выгоднее) или оплатите аренду почасово.";
    const btns = empty.querySelectorAll("button");
    btns.forEach((b) => (b.style.display = "inline-flex"));
  } else {
    card.style.display = isHourlyPayment ? "none" : "flex";
    form.style.display = "block";
    if (hourlyBlock)
      hourlyBlock.style.display = isHourlyPayment ? "block" : "none";
    updateHoursOptions();
    updateSummary();
    renderTimeGrid();
  }
}

function enableHourlyPayment() {
  isHourlyPayment = true;
  renderBalanceUI();
}

function updateHoursOptions() {
  const select = document.getElementById("rentalHours");
  const hint = document.getElementById("rentalHoursHint");
  if (!select) return;

  let available;
  if (isHourlyPayment) {
    available = [1, 2, 3, 4, 5, 6, 7, 8];
  } else {
    const maxHours = Math.min(24, rentalBalance);
    available = [1, 2, 3, 4, 5, 6, 8, 10, 12, 24].filter((h) => h <= maxHours);
    if (available.length === 0) available = [maxHours];
  }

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

  if (hint) {
    hint.textContent = isHourlyPayment
      ? `Оплата: 1 000 ₽/час (максимум 8 ч)`
      : `Максимум ${Math.min(24, rentalBalance)} ч по балансу`;
  }
}

function updateSummary() {
  const hoursEl = document.getElementById("rentalSummaryHours");
  const deductEl = document.getElementById("rentalSummaryDeduct");
  const afterEl = document.getElementById("rentalSummaryAfter");
  const afterRow = afterEl?.parentElement;

  if (hoursEl) hoursEl.textContent = `${rentalSelectedHours} ч`;

  if (isHourlyPayment) {
    if (deductEl)
      deductEl.textContent = `${(rentalSelectedHours * 1000).toLocaleString("ru-RU")} ₽`;
    if (afterRow) afterRow.style.display = "none";
  } else {
    if (deductEl) deductEl.textContent = `−${rentalSelectedHours} ч`;
    if (afterEl)
      afterEl.textContent = `${Math.max(0, rentalBalance - rentalSelectedHours)} ч`;
    if (afterRow) afterRow.style.display = "flex";
  }
}

// ===== ДАТЫ =====
function formatDate(date) {
  const d = date.getDate().toString().padStart(2, "0");
  const m = (date.getMonth() + 1).toString().padStart(2, "0");
  return `${d}.${m}.${date.getFullYear()}`;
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
    const dateStr = formatDate(d);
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

  for (let hour = 0; hour < 24; hour++) {
    const time = `${String(hour).padStart(2, "0")}:00`;
    const free = checkAvailability(
      rentalSelectedDate,
      hour,
      rentalSelectedHours,
    );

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

// ===== КАЛЕНДАРЬ =====
function renderCalendar() {
  const calendarDays = document.getElementById("calendarDays");
  const calendarMonthYear = document.getElementById("calendarMonthYear");
  if (!calendarDays || !calendarMonthYear) return;

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const months = [
    "Январь",
    "Февраль",
    "Март",
    "Апрель",
    "Май",
    "Июнь",
    "Июль",
    "Август",
    "Сентябрь",
    "Октябрь",
    "Ноябрь",
    "Декабрь",
  ];
  calendarMonthYear.textContent = `${months[month]} ${year}`;

  const firstDay = new Date(year, month, 1);
  let startDay = firstDay.getDay();
  startDay = startDay === 0 ? 6 : startDay - 1;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  calendarDays.innerHTML = "";

  for (let i = 0; i < startDay; i++) {
    const emptyDay = document.createElement("div");
    emptyDay.className = "calendar-day empty";
    calendarDays.appendChild(emptyDay);
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  for (let day = 1; day <= daysInMonth; day++) {
    const dayElement = document.createElement("div");
    const date = new Date(year, month, day);
    dayElement.className = "calendar-day";
    dayElement.textContent = day;

    const dateStr = formatDate(date);
    const occupiedHours = rentalBookedSlots[dateStr] || [];
    const isFullyBooked = occupiedHours.length >= 24;
    const isPast = date < today;
    const isFutureLimit = year > 2026 || (year === 2026 && month > 11);

    if (isPast || isFutureLimit || isFullyBooked)
      dayElement.classList.add("disabled");
    if (isFullyBooked) dayElement.classList.add("booked");
    if (date.getTime() === today.getTime()) dayElement.classList.add("today");

    if (
      selectedDate &&
      date.getDate() === selectedDate.getDate() &&
      date.getMonth() === selectedDate.getMonth() &&
      date.getFullYear() === selectedDate.getFullYear()
    ) {
      dayElement.classList.add("selected");
    }

    if (!dayElement.classList.contains("disabled")) {
      dayElement.onclick = () => selectDate(date);
    }
    calendarDays.appendChild(dayElement);
  }
}

function selectDate(date) {
  selectedDate = date;
  rentalSelectedDate = formatDate(date);
  document.getElementById("rentalDate").value = rentalSelectedDate;

  document.getElementById("dateField")?.classList.remove("error");
  document
    .getElementById("rentalDate")
    .closest(".form-group")
    ?.classList.remove("error");

  rentalSelectedTime = "";
  renderCalendar();
  renderTimeGrid();

  const modal = document.getElementById("calendarModal");
  if (modal) {
    modal.classList.remove("active");
  }
  haptic("light");
}

function changeMonth(direction) {
  currentDate.setMonth(currentDate.getMonth() + direction);
  if (currentDate.getFullYear() > 2026) currentDate = new Date(2026, 11, 1);
  if (currentDate.getFullYear() < new Date().getFullYear())
    currentDate = new Date();
  renderCalendar();
}

function openCalendar() {
  const modal = document.getElementById("calendarModal");
  if (modal) {
    modal.classList.add("active");
    renderCalendar();
  }
  haptic("light");
}

function toggleCalendar(event) {
  if (event) event.stopPropagation();
  const modal = document.getElementById("calendarModal");
  if (!modal) return;

  modal.classList.toggle("active");
  if (modal.classList.contains("active")) {
    renderCalendar();
  }
}

// ===== ОТПРАВКА =====
async function submitRental() {
  const userId = getUserId();
  if (!userId) return showError("Аренда доступна только в Telegram");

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
  if (!isHourlyPayment && hours > rentalBalance)
    return showError(
      `Недостаточно часов. У вас ${rentalBalance} ч, нужно ${hours} ч`,
    );

  const startHour = parseInt(time.split(":")[0]);
  if (!checkAvailability(date, startHour, hours)) {
    showError("Это время уже занято. Выберите другое.");
    await loadBookedSlots();
    return;
  }

  const btn = document.getElementById("rentalSubmitBtn");
  const orig = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Отправка...';

  localStorage.setItem("user_phone", phone);

  const payload = {
    bookingType: isHourlyPayment ? "rental_paid" : "rental",
    date,
    time,
    hours: String(hours),
    phone,
    name,
    userId,
    username: getUsername(),
    serviceName: isHourlyPayment
      ? "Аренда студии (почасовая оплата)"
      : "Аренда студии",
    serviceId: isHourlyPayment ? "rental_paid" : "rental",
    totalPrice: isHourlyPayment
      ? `${(hours * 1000).toLocaleString("ru-RU")} ₽`
      : "0 ₽",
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
      if (!isHourlyPayment && data.balanceAfter !== undefined) {
        rentalBalance = data.balanceAfter;
        if (window.hoursWidget?.refreshBalance)
          window.hoursWidget.refreshBalance();
      }
      showSuccess(
        isHourlyPayment
          ? `${date} в ${time} · ${hours} ч\nК оплате: ${(hours * 1000).toLocaleString("ru-RU")} ₽`
          : `${date} в ${time} · ${hours} ч\nОстаток: ${rentalBalance} ч`,
      );
      haptic("success");

      rentalSelectedDate = "";
      rentalSelectedTime = "";
      selectedDate = null;
      isHourlyPayment = false;
      document.getElementById("rentalDate").value = "";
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
        showError("Не удалось определить пользователя.");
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

// ===== ИНИЦИАЛИЗАЦИЯ =====
document.addEventListener("DOMContentLoaded", async () => {
  const select = document.getElementById("rentalHours");
  if (select) {
    select.addEventListener("change", () => {
      rentalSelectedHours = parseInt(select.value) || 1;
      if (rentalSelectedTime) {
        const startHour = parseInt(rentalSelectedTime.split(":")[0]);
        if (
          !checkAvailability(rentalSelectedDate, startHour, rentalSelectedHours)
        ) {
          rentalSelectedTime = "";
        }
      }
      renderTimeGrid();
      updateSummary();
    });
  }

  const phoneInput = document.getElementById("rentalPhone");
  if (phoneInput) {
    const savedPhone = localStorage.getItem("user_phone");
    if (savedPhone) phoneInput.value = savedPhone;

    phoneInput.addEventListener("input", (e) => {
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

  const nameField = document.getElementById("nameField");
  const userNameInput = document.getElementById("rentalUserName");
  if (window.Telegram?.WebApp?.initDataUnsafe?.user) {
    const tgName = getUsername();
    if (tgName && nameField && userNameInput) {
      nameField.classList.add("hidden-in-tg");
      userNameInput.value = tgName;
      let badge = document.querySelector(".user-badge");
      if (!badge) {
        badge = document.createElement("div");
        badge.className = "user-badge visible";
        nameField.parentNode.insertBefore(badge, nameField);
      }
      badge.innerHTML = `<i class="fas fa-user-check"></i><span>${tgName}</span>`;
    }
  }

  try {
    await loadBalance();
    await loadBookedSlots();
  } catch (e) {
    console.error("rental.js: критическая ошибка", e);
  }
});

// Закрытие календаря по клику вне модалки
document.addEventListener("click", (e) => {
  const modal = document.getElementById("calendarModal");
  if (!modal || !modal.classList.contains("active")) return;

  const modalContent = modal.querySelector(".calendar-modal-content");
  if (!modalContent) return;

  // Если кликнули по фону (не внутри контента) и не по кнопке открытия
  const isClickOutside = !modalContent.contains(e.target);
  const isToggleBtn = e.target.closest(".calendar-toggle");
  const isDateInput = e.target.closest(".date-input-wrapper");
  const isCloseBtn = e.target.closest(".calendar-close"); // кнопка "Готово"

  if (isClickOutside && !isToggleBtn && !isDateInput && !isCloseBtn) {
    toggleCalendar(event);
  }
});
