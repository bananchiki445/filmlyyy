/* =========================================================
   catalog.js — каталог: счётчики, поиск, фильтры, сортировка,
   избранное, удаление с подтверждением
   ========================================================= */
'use strict';

(function () {
  const user = UI.requireAuth();
  if (!user) return;
  UI.bindHeader(user);

  const $ = id => document.getElementById(id);
  const els = {
    list: $('filmList'), empty: $('empty'),
    search: $('search'), status: $('fStatus'), genre: $('fGenre'), sort: $('sort'),
    favOnly: $('favOnly'), reset: $('resetBtn'), count: $('resultCount'),
    cWant: $('cntWant'), cWatching: $('cntWatching'), cWatched: $('cntWatched')
  };

  /* Состояние фильтров */
  const state = { query: '', status: '', genre: '', sort: 'date-desc', favOnly: false };

  /* Иконки */
  const ICON = {
    heart: '<svg viewBox="0 0 24 24"><path d="M12 21s-7.5-4.6-9.5-9.2C1.3 8.6 3 5 6.5 5c2 0 3.6 1.1 5.5 3.2C13.9 6.1 15.5 5 17.5 5 21 5 22.7 8.6 21.5 11.8 19.5 16.4 12 21 12 21z"/></svg>',
    edit:  '<svg viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
    trash: '<svg viewBox="0 0 24 24"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/></svg>'
  };

  /* ---------- Заполнение списка жанров ---------- */
  GENRES.forEach(g => els.genre.insertAdjacentHTML('beforeend', `<option value="${UI.escapeHtml(g)}">${UI.escapeHtml(g)}</option>`));

  /* ---------- Вспомогательные функции ---------- */
  const norm = s => s.toLocaleLowerCase('ru-RU').trim(); // поиск без учёта регистра

  function formatDate(iso) {
    return new Date(iso).toLocaleDateString('ru-RU', { day: '2-digit', month: 'short', year: 'numeric' }).replace(' г.', '');
  }

  function starsHtml(film) {
    // Звёзды показываются только у «посмотрел»
    if (film.status !== 'watched') return '<div class="stars-view" aria-hidden="true"></div>';
    if (!film.rating) return '<div class="stars-view"><span class="none">без оценки</span></div>';
    let s = '';
    for (let i = 1; i <= 5; i++) s += `<span class="${i <= film.rating ? 'on' : ''}">★</span>`;
    return `<div class="stars-view" aria-label="Оценка ${film.rating} из 5">${s}</div>`;
  }

  /* ---------- Фильтрация и сортировка ---------- */
  function getVisible(all) {
    const q = norm(state.query);
    let res = all.filter(f =>
      (!state.status || f.status === state.status) &&
      (!state.genre || f.genre === state.genre) &&
      (!state.favOnly || f.favorite) &&
      (!q || norm(f.title).includes(q))
    );

    const [key, dir] = state.sort.split('-');
    const k = dir === 'asc' ? 1 : -1;

    res.sort((a, b) => {
      if (key === 'title') return k * a.title.localeCompare(b.title, 'ru', { sensitivity: 'base' });
      if (key === 'date') return k * (new Date(a.createdAt) - new Date(b.createdAt));
      if (key === 'rating') {
        // Фильмы без оценки не участвуют в сортировке — всегда внизу
        const ra = a.status === 'watched' ? a.rating : null;
        const rb = b.status === 'watched' ? b.rating : null;
        if (ra == null && rb == null) return new Date(b.createdAt) - new Date(a.createdAt);
        if (ra == null) return 1;
        if (rb == null) return -1;
        return k * (ra - rb) || a.title.localeCompare(b.title, 'ru');
      }
      return 0;
    });
    return res;
  }

  /* ---------- Отрисовка ---------- */
  function renderStats(all) {
    const c = { want: 0, watching: 0, watched: 0 };
    all.forEach(f => { if (c[f.status] !== undefined) c[f.status]++; });
    els.cWant.textContent = c.want;
    els.cWatching.textContent = c.watching;
    els.cWatched.textContent = c.watched;
    document.querySelectorAll('.stat').forEach(el =>
      el.classList.toggle('active', el.dataset.status === state.status));
  }

  function filmRow(f, i) {
    const t = UI.escapeHtml(f.title);
    return `
      <li class="film" data-id="${f.id}">
        <span class="film-n">${i + 1}</span>
        <div class="film-main">
          <h3 class="film-title">${t}</h3>
          <div class="film-meta">
            <span class="tag">${UI.escapeHtml(f.genre)}</span>
            <span>${formatDate(f.createdAt)}</span>
          </div>
        </div>
        <span class="badge ${f.status}">${STATUSES[f.status]}</span>
        ${starsHtml(f)}
        <div class="film-actions">
          <button class="icon-btn fav ${f.favorite ? 'on' : ''}" data-act="fav" type="button"
                  aria-pressed="${f.favorite}" title="${f.favorite ? 'Убрать из избранного' : 'В избранное'}"
                  aria-label="${f.favorite ? 'Убрать из избранного' : 'В избранное'}: ${t}">${ICON.heart}</button>
          <a class="icon-btn" href="film-form.html?id=${f.id}" title="Редактировать" aria-label="Редактировать: ${t}">${ICON.edit}</a>
          <button class="icon-btn del" data-act="del" type="button" title="Удалить" aria-label="Удалить: ${t}">${ICON.trash}</button>
        </div>
      </li>`;
  }

  function render() {
    const all = Store.films();
    const visible = getVisible(all);
    renderStats(all);

    els.list.innerHTML = visible.map(filmRow).join('');
    els.count.textContent = all.length ? `Показано: ${visible.length} из ${all.length}` : '';

    const filtered = state.query || state.status || state.genre || state.favOnly;
    els.reset.hidden = !filtered;

    if (visible.length === 0) {
      els.empty.hidden = false;
      els.empty.innerHTML = all.length === 0
        ? `<h3>Каталог пуст</h3><p>Добавьте первый фильм, чтобы начать вести учёт.</p><a class="btn btn-primary" href="film-form.html">+ Добавить фильм</a>`
        : `<h3>Ничего не найдено</h3><p>Попробуйте изменить поиск или фильтры.</p>`;
    } else {
      els.empty.hidden = true;
    }
  }

  /* ---------- События ---------- */
  els.search.addEventListener('input', () => { state.query = els.search.value; render(); });
  els.status.addEventListener('change', () => { state.status = els.status.value; render(); });
  els.genre.addEventListener('change', () => { state.genre = els.genre.value; render(); });
  els.sort.addEventListener('change', () => { state.sort = els.sort.value; render(); });

  els.favOnly.addEventListener('click', () => {
    state.favOnly = !state.favOnly;
    els.favOnly.setAttribute('aria-pressed', state.favOnly);
    render();
  });

  els.reset.addEventListener('click', () => {
    Object.assign(state, { query: '', status: '', genre: '', favOnly: false });
    els.search.value = ''; els.status.value = ''; els.genre.value = '';
    els.favOnly.setAttribute('aria-pressed', 'false');
    render();
  });

  // Клик по плитке счётчика = фильтр по статусу
  $('stats').addEventListener('click', e => {
    const tile = e.target.closest('.stat');
    if (!tile) return;
    state.status = state.status === tile.dataset.status ? '' : tile.dataset.status;
    els.status.value = state.status;
    render();
  });

  // Избранное и удаление (делегирование)
  els.list.addEventListener('click', async e => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const row = btn.closest('.film');
    const id = row.dataset.id;

    if (btn.dataset.act === 'fav') {
      const on = Store.toggleFavorite(id);
      UI.toast(on ? 'Добавлено в избранное' : 'Убрано из избранного');
      render();
    }

    if (btn.dataset.act === 'del') {
      const film = Store.getFilm(id);
      const ok = await UI.confirmDialog({
        title: 'Удалить фильм?',
        text: `«${film.title}» будет удалён из каталога без возможности восстановления.`,
        okText: 'Удалить'
      });
      if (ok) {
        Store.removeFilm(id);
        UI.toast('Фильм удалён');
        render();
      }
    }
  });

  render();
})();
