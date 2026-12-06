/* =========================================================
   film-form.js — добавление и редактирование фильма
   (название, жанр, статус, оценка, избранное)
   ========================================================= */
'use strict';

(function () {
  const user = UI.requireAuth();
  if (!user) return;
  UI.bindHeader(user);

  const $ = id => document.getElementById(id);
  const form = $('filmForm');
  const titleEl = $('title');
  const genreEl = $('genre');
  const favEl = $('favorite');
  const starsEl = $('stars');
  const ratingField = $('ratingField');
  const ratingHint = $('ratingHint');

  let rating = 0;

  /* ---------- Жанры ---------- */
  GENRES.forEach(g => genreEl.insertAdjacentHTML('beforeend', `<option value="${UI.escapeHtml(g)}">${UI.escapeHtml(g)}</option>`));

  /* ---------- Режим: добавление или редактирование ---------- */
  const editId = new URLSearchParams(location.search).get('id');
  let editing = null;
  if (editId) {
    editing = Store.getFilm(editId);
    if (!editing) { location.replace('catalog.html'); return; }
    $('pageTitle').textContent = 'Редактирование';
    $('pageSub').textContent = 'Изменение данных о фильме';
    $('submitBtn').textContent = 'Сохранить';
    document.title = 'Редактирование — Filmly';
  }

  /* ---------- Звёзды ---------- */
  for (let i = 1; i <= 5; i++) {
    starsEl.insertAdjacentHTML('beforeend',
      `<button type="button" class="star-btn" data-v="${i}" aria-label="${i} из 5" disabled>★</button>`);
  }

  function paintStars(value) {
    starsEl.querySelectorAll('.star-btn').forEach(b => b.classList.toggle('on', +b.dataset.v <= value));
  }

  function currentStatus() {
    return form.querySelector('input[name="status"]:checked').value;
  }

  /** Включает/выключает оценку в зависимости от статуса */
  function syncRating() {
    const allowed = currentStatus() === 'watched';
    ratingField.classList.toggle('disabled', !allowed);
    starsEl.querySelectorAll('.star-btn').forEach(b => { b.disabled = !allowed; });
    ratingHint.textContent = allowed
      ? 'Нажмите на звезду. Повторный клик по той же звезде снимает оценку.'
      : 'Оценка доступна только для статуса «Посмотрел»';
    if (!allowed) rating = 0; // при смене статуса оценка сбрасывается
    paintStars(rating);
  }

  starsEl.addEventListener('click', e => {
    const b = e.target.closest('.star-btn');
    if (!b || b.disabled) return;
    const v = +b.dataset.v;
    rating = rating === v ? 0 : v;
    paintStars(rating);
  });
  starsEl.addEventListener('mouseover', e => {
    const b = e.target.closest('.star-btn');
    if (b && !b.disabled) paintStars(+b.dataset.v);
  });
  starsEl.addEventListener('mouseleave', () => paintStars(rating));

  form.querySelectorAll('input[name="status"]').forEach(r => r.addEventListener('change', syncRating));

  /* ---------- Заполнение при редактировании ---------- */
  if (editing) {
    titleEl.value = editing.title;
    genreEl.value = editing.genre;
    favEl.checked = !!editing.favorite;
    $('st-' + editing.status).checked = true;
    rating = editing.status === 'watched' ? (editing.rating || 0) : 0;
  }
  syncRating();

  /* ---------- Валидация ---------- */
  function setError(el, msg) {
    const field = el.closest('.field');
    field.classList.toggle('invalid', !!msg);
    field.querySelector('.error').textContent = msg || '';
  }

  function validate() {
    let ok = true;
    if (!titleEl.value.trim()) { setError(titleEl, 'Введите название фильма'); ok = false; }
    else setError(titleEl, '');
    if (!genreEl.value) { setError(genreEl, 'Выберите жанр'); ok = false; }
    else setError(genreEl, '');
    return ok;
  }

  titleEl.addEventListener('input', () => setError(titleEl, ''));
  genreEl.addEventListener('change', () => setError(genreEl, ''));

  /* ---------- Сохранение ---------- */
  form.addEventListener('submit', e => {
    e.preventDefault();
    if (!validate()) {
      (!titleEl.value.trim() ? titleEl : genreEl).focus();
      return;
    }
    const status = currentStatus();
    const data = {
      title: titleEl.value,
      genre: genreEl.value,
      status,
      rating: status === 'watched' ? rating : null,
      favorite: favEl.checked
    };
    if (editing) Store.updateFilm(editing.id, data);
    else Store.addFilm(data);

    location.href = 'catalog.html';
  });
})();
