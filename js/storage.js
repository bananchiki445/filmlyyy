/* =========================================================
   storage.js — работа с localStorage: пользователи, сессия, фильмы
   ========================================================= */
'use strict';

const STATUSES = {
  want:     'Хочу посмотреть',
  watching: 'Смотрю',
  watched:  'Посмотрел'
};

const GENRES = [
  'Драма', 'Комедия', 'Боевик', 'Триллер', 'Фантастика', 'Фэнтези',
  'Ужасы', 'Детектив', 'Мелодрама', 'Приключения', 'Мультфильм', 'Документальный'
];

const Store = (() => {
  const KEY_USERS = 'filmly_users';
  const KEY_SESSION = 'filmly_session';
  const filmsKey = (uid) => 'filmly_films_' + uid;

  function read(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  }
  function write(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }
  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  /* ---------- Пользователи ---------- */
  async function hashPassword(str) {
    try {
      if (window.crypto && crypto.subtle) {
        const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('filmly:' + str));
        return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
      }
    } catch (e) { /* падаем на запасной вариант */ }
    let h = 5381;
    for (const ch of 'filmly:' + str) h = ((h << 5) + h + ch.charCodeAt(0)) >>> 0;
    return 'f' + h.toString(16);
  }

  async function register(name, email, password) {
    const users = read(KEY_USERS, []);
    const mail = email.trim().toLowerCase();
    if (users.some(u => u.email === mail)) {
      return { ok: false, error: 'Пользователь с такой почтой уже существует' };
    }
    const user = { id: uid(), name: name.trim(), email: mail, hash: await hashPassword(password) };
    users.push(user);
    write(KEY_USERS, users);
    write(KEY_SESSION, user.id);
    return { ok: true, user };
  }

  async function login(email, password) {
    const users = read(KEY_USERS, []);
    const mail = email.trim().toLowerCase();
    const user = users.find(u => u.email === mail);
    if (!user || user.hash !== await hashPassword(password)) {
      return { ok: false, error: 'Неверная почта или пароль' };
    }
    write(KEY_SESSION, user.id);
    return { ok: true, user };
  }

  function currentUser() {
    const id = read(KEY_SESSION, null);
    if (!id) return null;
    return read(KEY_USERS, []).find(u => u.id === id) || null;
  }

  function logout() {
    localStorage.removeItem(KEY_SESSION);
  }

  /* ---------- Фильмы (у каждого пользователя свой каталог) ---------- */
  function normalize(film) {
    // Правило ТЗ: оценка существует только у статуса «посмотрел»
    if (film.status !== 'watched') film.rating = null;
    return film;
  }

  function films() {
    const u = currentUser();
    return u ? read(filmsKey(u.id), []) : [];
  }
  function saveFilms(list) {
    const u = currentUser();
    if (u) write(filmsKey(u.id), list);
  }
  function getFilm(id) {
    return films().find(f => f.id === id) || null;
  }
  function addFilm(data) {
    const list = films();
    const film = normalize({
      id: uid(),
      title: data.title.trim(),
      genre: data.genre,
      status: data.status,
      rating: data.rating || null,
      favorite: !!data.favorite,
      createdAt: new Date().toISOString()
    });
    list.push(film);
    saveFilms(list);
    return film;
  }
  function updateFilm(id, data) {
    const list = films();
    const i = list.findIndex(f => f.id === id);
    if (i === -1) return null;
    list[i] = normalize(Object.assign({}, list[i], {
      title: data.title.trim(),
      genre: data.genre,
      status: data.status,
      rating: data.rating || null,
      favorite: !!data.favorite
    }));
    saveFilms(list);
    return list[i];
  }
  function removeFilm(id) {
    saveFilms(films().filter(f => f.id !== id));
  }
  function toggleFavorite(id) {
    const list = films();
    const f = list.find(x => x.id === id);
    if (!f) return;
    f.favorite = !f.favorite;
    saveFilms(list);
    return f.favorite;
  }

  return {
    register, login, logout, currentUser,
    films, getFilm, addFilm, updateFilm, removeFilm, toggleFavorite
  };
})();
