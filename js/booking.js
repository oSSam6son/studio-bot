const services = [
  {
    id: "recording",
    name: "Запись вокала и дикторского голоса",
    price: 2500,
    icon: "fa-microphone",
    bookingType: "hourly",
  },
  {
    id: "audiobooks",
    name: "Аудиокниги, реклама, озвучка",
    price: 0,
    icon: "fa-book-open",
    bookingType: "none",
  },
  {
    id: "arrangement",
    name: "Аранжировка и создание музыки",
    price: 0,
    icon: "fa-music",
    bookingType: "none",
  },
  {
    id: "lyrics",
    name: "Тексты для песен (на русском и др.)",
    price: 0,
    icon: "fa-pen-nib",
    bookingType: "none",
  },
  {
    id: "mixing_mastering",
    name: "Сведение и мастеринг - готовим релизный звук",
    price: 5000,
    icon: "fa-sliders",
    bookingType: "none",
  },
  {
    id: "full",
    name: "Трек 'под ключ'",
    price: 15000,
    icon: "fa-compact-disc",
    bookingType: "hourly",
    defaultHours: 2,
  },
  {
    id: "cover",
    name: "Обложка для релиза - дизайн и подготовка",
    price: 0,
    icon: "fa-image",
    bookingType: "none",
  },
  {
    id: "distribution",
    name: "Цифровая дистрибуция - загрузка на площадки",
    price: 0,
    icon: "fa-globe",
    bookingType: "none",
  },
  {
    id: "video",
    name: "Съёмка клипов и сниппетов",
    price: 0,
    icon: "fa-video",
    bookingType: "none",
  },
];

// ===== НАСТРОЙКИ =====
const WORKER_URL = "";
const DISCOUNT_PERCENT = 30;
const TOTAL_HOURS = 24;

let currentDate = new Date();
let selectedDate = null;
let selectedTime = "";
let bookedSlots = {};

const urlParams = new URLSearchParams(window.location.search);
const selectedServiceId = urlParams.get("service");

// ===== УТИЛИТЫ ДАТ =====
function parseDate(dateStr) {
  const [day, month, year] = dateStr.split(".").map(Number);
  return new Date(year, month - 1, day);
}

function formatDate(date) {
  const d = date.getDate().toString().padStart(2, "0");
  const m = (date.getMonth() + 1).toString().padStart(2, "0");
  return `${d}.${m}.${date.getFullYear()}`;
}

function addDays(date, days) {
  const r = new Date(date);
  r.setDate(r.getDate() + days);
  return r;
}

function calculateOccupiedSlots(startDateStr, startHour, hoursCount) {
  const result = {};
  const startDate = parseDate(startDateStr);

  for (let i = 0; i < hoursCount; i++) {
    const totalHour = startHour + i;
    const dayOffset = Math.floor(totalHour / 24);
    const hourInDay = totalHour % 24;

    const targetDate = addDays(startDate, dayOffset);
    const targetDateStr = formatDate(targetDate);
    const hourStr = `${hourInDay.toString().padStart(2, "0")}:00`;

    if (!result[targetDateStr]) result[targetDateStr] = [];
    result[targetDateStr].push(hourStr);
  }
  return result;
}

function checkSlotsAvailability(startDateStr, startHour, hoursCount) {
  const slots = calculateOccupiedSlots(startDateStr, startHour, hoursCount);

  for (const date in slots) {
    const occupiedHours = bookedSlots[date] || [];
    for (const hour of slots[date]) {
      if (occupiedHours.includes(hour)) {
        return { ok: false, conflict: { date, hour } };
      }
    }
  }
  return { ok: true, conflict: null };
}

// ===== ВАЛИДАЦИЯ =====
function validateField(fieldId, condition) {
  const field = document.getElementById(fieldId);
  if (!field) return true;
  const formGroup = field.closest(".form-group");
  if (!condition) {
    formGroup.classList.add("error");
    return false;
  }
  formGroup.classList.remove("error");
  return true;
}

function clearErrorOnInput(fieldId) {
  const field = document.getElementById(fieldId);
  if (!field) return;
  const clear = () => field.closest(".form-group")?.classList.remove("error");
  field.addEventListener("input", clear);
  field.addEventListener("change", clear);
}

// ===== ОШИБКИ / УСПЕХ =====
function showError(message, showContacts = false) {
  const overlay = document.getElementById("errorOverlay");
  const textEl = document.getElementById("errorText");
  const contacts = document.querySelector(".error-contacts");

  if (overlay && textEl) {
    textEl.textContent = message;
    overlay.classList.add("active");
    document.body.style.overflow = "hidden";

    if (contacts) {
      contacts.style.display = showContacts ? "block" : "none";
    }
  }
  if (telegramApp && telegramApp.isTelegram)
    telegramApp.hapticFeedback("error");
}

function closeError() {
  const overlay = document.getElementById("errorOverlay");
  if (!overlay) return;
  overlay.classList.remove("active");
  document.body.style.overflow = "";
}

function showSuccess() {
  const overlay = document.getElementById("successOverlay");
  if (!overlay) return;
  overlay.classList.add("active");
  document.body.style.overflow = "hidden";
}

function closeSuccess() {
  const overlay = document.getElementById("successOverlay");
  if (!overlay) return;
  overlay.classList.remove("active");
  document.body.style.overflow = "";
}

document.addEventListener("click", (e) => {
  const overlay = document.getElementById("errorOverlay");
  if (!overlay || !overlay.classList.contains("active")) return;
  const modal = overlay.querySelector(".error-modal");
  if (modal && !modal.contains(e.target)) closeError();
});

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

    const dateStr = `${day.toString().padStart(2, "0")}.${(month + 1).toString().padStart(2, "0")}.${year}`;
    const occupiedHours = bookedSlots[dateStr] || [];
    const isFullyBooked = occupiedHours.length >= TOTAL_HOURS;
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
  const dateStr = formatDate(date);

  const dateInput = document.getElementById("bookingDate");
  dateInput.value = dateStr;

  const dateField = document.getElementById("dateField");
  if (dateField) dateField.classList.remove("error");
  dateInput.closest(".form-group")?.classList.remove("error");

  // Сбрасываем время при смене даты и обновляем сетку
  selectedTime = "";
  document.getElementById("timeSelect").value = "";
  updateTimeGrid();

  renderCalendar();

  const modal = document.getElementById("calendarModal");
  if (modal) {
    modal.classList.remove("active");
  }
  if (telegramApp) telegramApp.hapticFeedback("light");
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
  if (telegramApp) telegramApp.hapticFeedback("light");
}

function toggleCalendar(event) {
  if (event) event.stopPropagation();
  const modal = document.getElementById("calendarModal");
  if (!modal) return;

  modal.classList.toggle("active");
  if (modal.classList.contains("active")) renderCalendar();
}

document.addEventListener("click", (e) => {
  if (window.innerWidth > 768) return;
  const modal = document.getElementById("calendarModal");
  if (!modal || !modal.classList.contains("active")) return;

  const modalContent = modal.querySelector(".calendar-modal-content");
  if (!modalContent) return;

  const isClickOutside = !modalContent.contains(e.target);
  const isToggleBtn = e.target.closest(".calendar-toggle");
  const isDateInput = e.target.closest(".date-input-wrapper");

  if (isClickOutside && !isToggleBtn && !isDateInput) {
    modal.classList.remove("active");
  }
});

// ===== СЕТКА ВРЕМЕНИ =====
function updateTimeGrid() {
  const grid = document.getElementById("bookingTimeGrid");
  if (!grid) return;

  grid.innerHTML = "";
  const dateStr = document.getElementById("bookingDate").value;

  if (!dateStr) {
    grid.innerHTML = '<p class="rental-time-empty">Сначала выберите дату</p>';
    return;
  }

  const requestedHours =
    parseInt(document.getElementById("hoursSelect").value) || 1;
  const timeInput = document.getElementById("timeSelect");

  // Если выбранное время стало недоступным из-за смены часов, сбрасываем его
  if (selectedTime) {
    const startHour = parseInt(selectedTime.split(":")[0]);
    if (!checkSlotsAvailability(dateStr, startHour, requestedHours).ok) {
      selectedTime = "";
      if (timeInput) timeInput.value = "";
    }
  }

  for (let hour = 0; hour < 24; hour++) {
    const time = `${hour.toString().padStart(2, "0")}:00`;
    const canBook = checkSlotsAvailability(dateStr, hour, requestedHours).ok;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "time-slot " + (canBook ? "free" : "busy");
    btn.textContent = time;
    btn.disabled = !canBook;

    if (canBook) {
      if (time === selectedTime) btn.classList.add("selected");
      btn.addEventListener("click", () => {
        selectedTime = time;
        if (timeInput) timeInput.value = time;
        document.getElementById("timeField")?.classList.remove("error");

        // Подсветка выбранной кнопки
        document
          .querySelectorAll("#bookingTimeGrid .time-slot")
          .forEach((b) => b.classList.remove("selected"));
        btn.classList.add("selected");

        if (telegramApp) telegramApp.hapticFeedback("light");
      });
    }
    grid.appendChild(btn);
  }
}

// ===== ЦЕНА =====
function updatePrice() {
  const serviceSelect = document.getElementById("serviceSelect");
  const hoursSelect = document.getElementById("hoursSelect");
  const selectedId = serviceSelect.value;
  const service = services.find((s) => s.id === selectedId);
  const totalPriceElement = document.getElementById("totalPrice");
  const priceSummary = document.getElementById("priceSummary");
  const priceDiscount = document.getElementById("priceDiscount");
  const priceOld = document.getElementById("priceOld");

  if (!service) {
    if (priceOld) priceOld.style.display = "none";
    if (totalPriceElement) totalPriceElement.textContent = "0 ₽";
    if (priceSummary) priceSummary.style.display = "none";
    if (priceDiscount) priceDiscount.style.display = "none";
    return;
  }

  let originalPrice;

  if (service.defaultHours) {
    originalPrice = service.price;
  } else if (service.bookingType === "none") {
    originalPrice = service.price;
  } else {
    const hours = parseInt(hoursSelect.value) || 1;
    originalPrice = service.price * hours;
  }

  const discountActive = isDiscountActive();

  if (discountActive) {
    if (priceOld) {
      priceOld.textContent = `${originalPrice.toLocaleString()} ₽`;
      priceOld.style.display = "inline";
    }
    const discountedPrice = Math.round(
      originalPrice * (1 - DISCOUNT_PERCENT / 100),
    );
    totalPriceElement.textContent = `${discountedPrice.toLocaleString()} ₽`;
    if (priceDiscount) priceDiscount.style.display = "inline-flex";
  } else {
    if (priceOld) priceOld.style.display = "none";
    totalPriceElement.textContent = `${originalPrice.toLocaleString()} ₽`;
    if (priceDiscount) priceDiscount.style.display = "none";
  }

  priceSummary.style.display = "flex";
}

function isDiscountActive() {
  const userId = telegramApp?.getUserId();
  if (!userId) return false;
  return localStorage.getItem(`user_confirmed_${userId}`) !== "true";
}

// ===== ОТПРАВКА =====
async function sendToTelegram(bookingData) {
  try {
    const response = await fetch(`${WORKER_URL}/api/booking`, {
      method: "POST",
      headers: { "Content-Type": "text/plain" },
      body: JSON.stringify(bookingData),
    });

    if (!response.ok) {
      console.error("Booking failed:", response.status);
      return false;
    }

    const data = await response.json();
    return data.ok === true;
  } catch (error) {
    console.error("Booking fetch failed:", error);
    return false;
  }
}

async function loadBookedDatesInBackground() {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    const response = await fetch(`${WORKER_URL}/api/booked-dates`, {
      signal: controller.signal,
    });
    clearTimeout(timeout);

    const data = await response.json();
    bookedSlots = data.bookings || {};
    localStorage.setItem("bookedSlots", JSON.stringify(bookedSlots));
    renderCalendar();
    updateTimeGrid();
  } catch (error) {
    const cached = localStorage.getItem("bookedSlots");
    if (cached) {
      try {
        bookedSlots = JSON.parse(cached);
        renderCalendar();
        updateTimeGrid();
      } catch (e) {}
    }
  }
}

async function submitBooking() {
  const serviceId = document.getElementById("serviceSelect").value;
  const phone = document.getElementById("userPhone").value;
  const name =
    document.getElementById("userName").value ||
    (telegramApp?.isTelegram ? telegramApp.getUserName() : "") ||
    "";

  const service = services.find((s) => s.id === serviceId);
  let isValid = true;

  if (!validateField("serviceSelect", serviceId)) isValid = false;

  if (service && service.bookingType !== "none") {
    const date = document.getElementById("bookingDate").value;
    if (!validateField("bookingDate", date && date.length === 10))
      isValid = false;
  }

  if (service && service.bookingType === "hourly") {
    const time = document.getElementById("timeSelect").value;
    if (!validateField("timeField", time && time.length > 0)) isValid = false;
  }

  const nameField = document.getElementById("nameField");
  const isNameFieldVisible =
    nameField && !nameField.classList.contains("hidden-in-tg");
  if (
    isNameFieldVisible &&
    !validateField("userName", name && name.length >= 2)
  ) {
    isValid = false;
  }

  if (!validateField("userPhone", phone && phone.length >= 10)) isValid = false;

  if (!isValid) {
    const firstError = document.querySelector(".form-group.error");
    if (firstError)
      firstError.scrollIntoView({ behavior: "smooth", block: "center" });
    if (telegramApp) telegramApp.hapticFeedback("error");
    return;
  }

  const date = document.getElementById("bookingDate").value || "";
  const time = document.getElementById("timeSelect").value || "";

  let hours = "1";
  if (service.bookingType === "none") hours = "0";
  else if (service.defaultHours) hours = String(service.defaultHours);
  else hours = document.getElementById("hoursSelect").value;

  if (service.bookingType === "hourly" && date && time) {
    const startHour = parseInt(time.split(":")[0]);
    const availability = checkSlotsAvailability(
      date,
      startHour,
      parseInt(hours),
    );

    if (!availability.ok) {
      const c = availability.conflict;
      showError(
        `Конфликт: ${c.date} в ${c.hour} уже занято. Выберите другое время.`,
      );
      loadBookedDatesInBackground();
      return;
    }
  }

  let originalPrice;

  if (service.defaultHours) {
    originalPrice = service.price;
  } else if (service.bookingType === "none") {
    originalPrice = service.price;
  } else {
    const hoursNum = parseInt(hours) || 1;
    originalPrice = service.price * hoursNum;
  }

  const discountActive = isDiscountActive();
  const finalPrice = discountActive
    ? Math.round(originalPrice * (1 - DISCOUNT_PERCENT / 100))
    : originalPrice;

  const bookingData = {
    userId: telegramApp?.getUserId() || null,
    username: telegramApp?.getUserName() || null,
    name: name || "Клиент",
    phone,
    serviceName: service.name,
    serviceId: service.id,
    bookingType: service.bookingType,
    date,
    time,
    hours,
    totalPrice: `${finalPrice.toLocaleString()} ₽`,
    originalPrice: `${originalPrice.toLocaleString()} ₽`,
    discountApplied: discountActive ? `-${DISCOUNT_PERCENT}%` : "Нет",
    timestamp: new Date().toISOString(),
    initData: telegramApp?.getInitData?.() || "",
  };

  const btnBook = document.querySelector(".btn-book");
  const originalText = btnBook.innerHTML;
  btnBook.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Отправка...';
  btnBook.disabled = true;

  const sent = await sendToTelegram(bookingData);

  btnBook.innerHTML = originalText;
  btnBook.disabled = false;

  if (sent) {
    showSuccess();
    clearForm();
    if (telegramApp) telegramApp.hapticFeedback("success");
    loadBookedDatesInBackground();
  } else {
    showError(
      "Не удалось отправить заявку. Попробуйте ещё раз или свяжитесь с нами напрямую.",
      true,
    );
  }
}

function clearForm() {
  document.getElementById("serviceSelect").value = "";
  document.getElementById("bookingDate").value = "";
  document.getElementById("timeSelect").value = "";
  document.getElementById("hoursSelect").value = "1";
  document.getElementById("userPhone").value = "";

  selectedTime = "";
  updateTimeGrid();

  const nameField = document.getElementById("nameField");
  if (nameField && !nameField.classList.contains("hidden-in-tg")) {
    document.getElementById("userName").value = "";
  }

  selectedDate = null;
  updatePrice();

  document.getElementById("dateField").style.display = "none";
  document.getElementById("hoursField").style.display = "none";
  document.getElementById("timeField").style.display = "none";

  const wrapper = document.getElementById("bookingWrapper");
  if (wrapper) {
    wrapper.classList.remove("has-calendar", "no-calendar");
  }

  document.getElementById("dateField")?.classList.remove("error");
  document.getElementById("timeField")?.classList.remove("error");
  document.getElementById("hoursField")?.classList.remove("error");
}

function onServiceSelect() {
  const serviceId = document.getElementById("serviceSelect").value;
  const bookingWrapper = document.getElementById("bookingWrapper");
  const dateField = document.getElementById("dateField");
  const hoursField = document.getElementById("hoursField");
  const timeField = document.getElementById("timeField");
  const hoursSelect = document.getElementById("hoursSelect");

  if (!bookingWrapper) return;

  if (!serviceId) {
    bookingWrapper.classList.remove("has-calendar", "no-calendar");
    dateField.style.display = "none";
    hoursField.style.display = "none";
    timeField.style.display = "none";
    updatePrice();
    return;
  }

  const service = services.find((s) => s.id === serviceId);
  if (!service) return;

  document.getElementById("bookingDate").value = "";
  document.getElementById("timeSelect").value = "";
  selectedTime = "";
  selectedDate = null;

  dateField.classList.remove("error");
  hoursField.classList.remove("error");
  timeField.classList.remove("error");

  // ⭐ Услуги, для которых календарь остается сбоку
  const WITH_SIDEBAR_CALENDAR = ["recording", "audiobooks", "arrangement"];
  const showSidebar = WITH_SIDEBAR_CALENDAR.includes(serviceId);

  if (showSidebar) {
    // Сбоку: форма + календарь
    bookingWrapper.classList.add("has-calendar");
    bookingWrapper.classList.remove("no-calendar");
    dateField.style.display = "block";

    // Часы и время показываем только для почасовых
    if (service.bookingType === "hourly") {
      timeField.style.display = "block";
      if (service.defaultHours) {
        hoursField.style.display = "none";
        hoursSelect.value = service.defaultHours;
      } else {
        hoursField.style.display = "block";
        hoursSelect.value = "1";
      }
      updateTimeGrid();
    } else {
      timeField.style.display = "none";
      hoursField.style.display = "none";
    }
  } else {
    // Остальные: растягиваем форму, календарь будет модалкой
    bookingWrapper.classList.add("no-calendar");
    bookingWrapper.classList.remove("has-calendar");
    dateField.style.display = "block";
    timeField.style.display = "none";
    hoursField.style.display = "none";
  }

  renderCalendar();
  updatePrice();

  if (telegramApp) telegramApp.hapticFeedback("light");
}

// ===== ИНИЦИАЛИЗАЦИЯ =====
document.addEventListener("DOMContentLoaded", () => {
  renderCalendar();

  // Подтягиваем имя из Telegram
  const nameField = document.getElementById("nameField");
  const userNameInput = document.getElementById("userName");

  if (telegramApp && telegramApp.isTelegram) {
    const tgName = telegramApp.getUserName();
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

  // Если в URL передан ID услуги (переход со страницы услуг)
  if (selectedServiceId) {
    document.getElementById("serviceSelect").value = selectedServiceId;
    onServiceSelect();
  }

  // Обработчики сброса ошибок
  [
    "serviceSelect",
    "bookingDate",
    "userName",
    "userPhone",
    "hoursSelect",
  ].forEach(clearErrorOnInput);

  // Обработчик смены количества часов
  const hoursSelect = document.getElementById("hoursSelect");
  if (hoursSelect) {
    hoursSelect.addEventListener("change", () => {
      updateTimeGrid();
      updatePrice();
    });
  }

  // Маска для телефона
  const phoneInput = document.getElementById("userPhone");
  if (phoneInput) {
    phoneInput.addEventListener("input", (e) => {
      const input = e.target;
      const inputType = e.inputType || "";

      if (inputType.startsWith("delete")) return;

      let digits = input.value.replace(/\D/g, "").slice(0, 15);

      if (digits.length === 0) {
        input.value = "";
        input.closest(".form-group")?.classList.remove("error");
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
      input.closest(".form-group")?.classList.remove("error");
    });
  }

  // Загрузка занятых дат
  loadBookedDatesInBackground();
});

// Закрытие календаря по клику вне модалки (обновленный)
document.addEventListener("click", (e) => {
  const modal = document.getElementById("calendarModal");
  if (!modal || !modal.classList.contains("active")) return;

  const modalContent = modal.querySelector(".calendar-modal-content");
  if (!modalContent) return;

  const isClickOutside = !modalContent.contains(e.target);
  const isToggleBtn = e.target.closest(".calendar-toggle");
  const isDateInput = e.target.closest(".date-input-wrapper");
  const isCloseBtn = e.target.closest(".calendar-close"); // кнопка "Готово"

  if (isClickOutside && !isToggleBtn && !isDateInput && !isCloseBtn) {
    toggleCalendar(event);
  }
});
