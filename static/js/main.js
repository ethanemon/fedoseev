const state = {
  selectedDate: null,
  selectedTime: null,
  selectedService: null,
  services: [],
  currentYear: new Date().getFullYear(),
  currentMonth: new Date().getMonth(),
};

const $ = id => document.getElementById(id);

function formatDate(y, m, d) {
  return `${y}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
}

function ruMonth(m) {
  const months = ['Январь','Февраль','Март','Апрель','Май','Июнь',
                  'Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
  return months[m];
}

async function loadServices() {
  const res = await fetch('/api/services');
  state.services = await res.json();
  renderServicesGrid();
  renderServiceList();
}

function renderServicesGrid() {
  const grid = $('servicesGrid');
  grid.innerHTML = state.services.map(s => `
    <div class="service-card" onclick="scrollToBooking('${s.name}')">
      <div class="service-card__name">${s.name}</div>
      <div class="service-card__meta">
        <span>⏱ ${s.duration} мин</span>
        <span class="service-card__price">от ${s.price.toLocaleString('ru')} ₽</span>
      </div>
    </div>
  `).join('');
}

function scrollToBooking(serviceName) {
  document.getElementById('booking').scrollIntoView({behavior:'smooth'});
  // Pre-select service after scroll
  setTimeout(() => {
    showStep(2);
    const items = document.querySelectorAll('.service-item');
    items.forEach(el => {
      if (el.dataset.name === serviceName) el.click();
    });
  }, 600);
}

function renderServiceList() {
  const list = $('serviceList');
  list.innerHTML = state.services.map(s => `
    <div class="service-item" data-id="${s.id}" data-name="${s.name}" onclick="selectService(this, ${s.id}, '${s.name}', ${s.duration}, ${s.price})">
      <div class="service-item__name">${s.name}</div>
      <div class="service-item__info">⏱ ${s.duration} мин</div>
      <div class="service-item__price">от ${s.price.toLocaleString('ru')} ₽</div>
    </div>
  `).join('');
}

function renderCalendar() {
  const y = state.currentYear;
  const m = state.currentMonth;
  $('calTitle').textContent = `${ruMonth(m)} ${y}`;

  const today = new Date();
  const firstDay = new Date(y, m, 1).getDay(); // 0=Sun
  const offset = firstDay === 0 ? 6 : firstDay - 1; // Mon=0
  const daysInMonth = new Date(y, m+1, 0).getDate();

  let html = '';
  for (let i = 0; i < offset; i++) html += '<div class="cal-day empty"></div>';
  for (let d = 1; d <= daysInMonth; d++) {
    const date = new Date(y, m, d);
    const isToday = date.toDateString() === today.toDateString();
    const isPast  = date < new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const dateStr = formatDate(y, m, d);
    const isSelected = dateStr === state.selectedDate;
    let cls = 'cal-day';
    if (isToday)    cls += ' today';
    if (isPast)     cls += ' disabled';
    if (isSelected) cls += ' selected';
    const click = isPast ? '' : `onclick="selectDate('${dateStr}', this)"`;
    html += `<div class="${cls}" ${click}>${d}</div>`;
  }
  $('calDays').innerHTML = html;
}

async function selectDate(dateStr, el) {
  state.selectedDate = dateStr;
  state.selectedTime = null;
  document.querySelectorAll('.cal-day.selected').forEach(e => e.classList.remove('selected'));
  el.classList.add('selected');
  updateStep1Btn();
  await loadTimeSlots(dateStr);
}

async function loadTimeSlots(date) {
  $('timeSlots').innerHTML = '<p style="color:#999;font-size:.9rem">Загрузка...</p>';
  const res = await fetch(`/api/slots?date=${date}`);
  const slots = await res.json();
  $('timeSlots').innerHTML = slots.map(s => `
    <div class="time-slot ${s.available ? '' : 'busy'}"
         onclick="${s.available ? `selectTime('${s.time}', this)` : ''}">${s.time}</div>
  `).join('');
}

function selectTime(time, el) {
  state.selectedTime = time;
  document.querySelectorAll('.time-slot.selected').forEach(e => e.classList.remove('selected'));
  el.classList.add('selected');
  updateStep1Btn();
}

function updateStep1Btn() {
  $('toStep2').disabled = !(state.selectedDate && state.selectedTime);
}

function selectService(el, id, name, duration, price) {
  state.selectedService = {id, name, duration, price};
  document.querySelectorAll('.service-item.selected').forEach(e => e.classList.remove('selected'));
  el.classList.add('selected');
  $('toStep3').disabled = false;
}

function showStep(n) {
  [1,2,3].forEach(i => {
    $(`step${i}`).classList.toggle('hidden', i !== n);
    const ind = $(`step-ind-${i}`);
    if (ind) {
      ind.classList.toggle('active', i === n);
      ind.classList.toggle('done', i < n);
    }
  });
  $('stepSuccess').classList.add('hidden');
}

function updateSummary() {
  const s = state;
  $('bookingSummary').innerHTML = `
    <h4>Сводка вашей записи</h4>
    <div class="summary-row"><span>Дата</span><strong>${s.selectedDate}</strong></div>
    <div class="summary-row"><span>Время</span><strong>${s.selectedTime}</strong></div>
    <div class="summary-row"><span>Услуга</span><strong>${s.selectedService?.name || '—'}</strong></div>
    <div class="summary-row"><span>Стоимость</span><strong>от ${(s.selectedService?.price||0).toLocaleString('ru')} ₽</strong></div>
  `;
}

async function submitBooking() {
  const name   = $('clientName').value.trim();
  const phone  = $('clientPhone').value.trim();
  const email  = $('clientEmail').value.trim();
  const brand  = $('carBrand').value.trim();
  const year   = $('carYear').value.trim();
  const number = $('carNumber').value.trim();

  if (!name || !phone || !brand || !year || !number) {
    alert('Пожалуйста, заполните все обязательные поля (*)');
    return;
  }

  const btn = $('submitBtn');
  btn.disabled = true;
  btn.textContent = 'Отправка...';

  try {
    const res = await fetch('/api/book', {
      method: 'POST',
      headers: {'Content-Type':'application/json'},
      body: JSON.stringify({
        client_name: name,
        client_phone: phone,
        client_email: email,
        date: state.selectedDate,
        time: state.selectedTime,
        procedure_type: state.selectedService?.name,
        car_brand: brand,
        car_year: parseInt(year),
        car_number: number
      })
    });
    const data = await res.json();
    if (data.ok) {
      showSuccess(name);
    } else {
      alert(data.error || 'Ошибка. Попробуйте ещё раз.');
    }
  } catch(e) {
    alert('Ошибка соединения. Проверьте интернет и попробуйте снова.');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Записаться 🚗';
  }
}

function showSuccess(name) {
  [1,2,3,'Success'].forEach(i => $(`step${i}`)?.classList.add('hidden'));
  $('stepSuccess').classList.remove('hidden');
  $('successText').textContent =
    `${name}, ваша запись на ${state.selectedDate} в ${state.selectedTime} (${state.selectedService?.name}) успешно создана!`;
}

function resetBooking() {
  state.selectedDate = null;
  state.selectedTime = null;
  state.selectedService = null;
  $('clientName').value = '';
  $('clientPhone').value = '';
  $('clientEmail').value = '';
  $('carBrand').value = '';
  $('carYear').value = '';
  $('carNumber').value = '';
  $('timeSlots').innerHTML = '<p class="time-hint">← Сначала выберите дату</p>';
  renderCalendar();
  renderServiceList();
  showStep(1);
}

document.getElementById('prevMonth').onclick = () => {
  const today = new Date();
  if (state.currentYear === today.getFullYear() && state.currentMonth === today.getMonth()) return;
  state.currentMonth--;
  if (state.currentMonth < 0) { state.currentMonth = 11; state.currentYear--; }
  renderCalendar();
};

document.getElementById('nextMonth').onclick = () => {
  state.currentMonth++;
  if (state.currentMonth > 11) { state.currentMonth = 0; state.currentYear++; }
  renderCalendar();
};

$('toStep2').onclick = () => showStep(2);
$('backStep1').onclick = () => showStep(1);

$('toStep3').onclick = () => {
  showStep(3);
  updateSummary();
};

$('backStep2').onclick = () => showStep(2);
$('submitBtn').onclick = submitBooking;
$('newBooking').onclick = resetBooking;

renderCalendar();
loadServices();
