/* =========================================================
   auth.js — логика страниц регистрации и входа
   ========================================================= */
'use strict';

(function () {
  if (!UI.guestOnly()) return;

  const form = document.getElementById('authForm');
  const mode = form.dataset.mode; // 'register' | 'login'
  const formError = document.getElementById('formError');

  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  function setError(inputId, message) {
    const input = document.getElementById(inputId);
    const field = input.closest('.field');
    const err = field.querySelector('.error');
    field.classList.toggle('invalid', !!message);
    err.textContent = message || '';
  }

  function validate() {
    let ok = true;
    const v = id => document.getElementById(id).value;

    if (mode === 'register') {
      const name = v('name').trim();
      if (name.length < 2) { setError('name', 'Введите имя (минимум 2 символа)'); ok = false; }
      else setError('name', '');
    }

    if (!EMAIL_RE.test(v('email').trim())) { setError('email', 'Введите корректную почту'); ok = false; }
    else setError('email', '');

    if (mode === 'register') {
      if (v('password').length < 6) { setError('password', 'Пароль — минимум 6 символов'); ok = false; }
      else setError('password', '');
      if (v('password2') !== v('password')) { setError('password2', 'Пароли не совпадают'); ok = false; }
      else setError('password2', '');
    } else {
      if (!v('password')) { setError('password', 'Введите пароль'); ok = false; }
      else setError('password', '');
    }
    return ok;
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    formError.hidden = true;
    if (!validate()) return;

    const v = id => document.getElementById(id).value;
    const result = mode === 'register'
      ? await Store.register(v('name'), v('email'), v('password'))
      : await Store.login(v('email'), v('password'));

    if (!result.ok) {
      formError.textContent = result.error;
      formError.hidden = false;
      return;
    }
    location.replace('catalog.html');
  });

  // Снимаем ошибку поля при вводе
  form.addEventListener('input', e => {
    const field = e.target.closest('.field');
    if (field) { field.classList.remove('invalid'); field.querySelector('.error').textContent = ''; }
  });
})();
