const services = [
  {
    id: "recording",
    name: "🎙️ Запись вокала и дикторского голоса",
    description: "Профессиональная запись с звукорежиссёром",
    price: 2500,
    icon: "fa-microphone",
  },
  {
    id: "audiobooks",
    name: "🗣️ Аудиокниги, реклама, озвучка",
    description: "Запись и обработка голоса для любых задач",
    price: 0,
    icon: "fa-book-open",
  },
  {
    id: "arrangement",
    name: "🎹 Аранжировка и создание музыки",
    description: "Создание битов и аранжировок под ваш трек",
    price: 0,
    icon: "fa-music",
  },
  {
    id: "lyrics",
    name: "👾 Тексты для песен (на русском и др.)",
    description: "Написание текстов любой сложности",
    price: 0,
    icon: "fa-pen-nib",
  },
  {
    id: "mixing_mastering",
    name: "🎶 Сведение и мастеринг",
    description: "Готовим релизный звук вашего трека",
    price: 5000,
    icon: "fa-sliders",
  },
  {
    id: "full",
    name: "💽 Трек 'под ключ'",
    description: "Полный цикл: от идеи до готового релиза",
    price: 15000,
    icon: "fa-compact-disc",
  },
  {
    id: "cover",
    name: "🪩 Обложка для релиза",
    description: "Дизайн и подготовка обложки",
    price: 0,
    icon: "fa-image",
  },
  {
    id: "distribution",
    name: "🌍 Цифровая дистрибуция",
    description: "Загрузка вашей музыки на площадки",
    price: 0,
    icon: "fa-globe",
  },
  {
    id: "video",
    name: "🎬 Съёмка клипов и сниппетов",
    description: "Видеосопровождение вашего творчества",
    price: 0,
    icon: "fa-video",
  },
];

function loadServices() {
  const servicesGrid = document.getElementById("servicesGrid");
  servicesGrid.innerHTML = "";

  services.forEach((service) => {
    const serviceCard = document.createElement("div");
    serviceCard.className = "service-card";

    serviceCard.innerHTML = `
            <i class="fas ${service.icon}"></i>
            <h3>${service.name}</h3>
            <p>${service.description}</p>
            <div class="price">от ${service.price.toLocaleString()} ₽</div>
            <a href="booking.html?service=${service.id}" class="btn-book-service">
                Записаться
            </a>
        `;

    servicesGrid.appendChild(serviceCard);
  });
}

document.addEventListener("DOMContentLoaded", loadServices);
