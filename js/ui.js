/* =========================================================
   ui.js — общие элементы интерфейса: защита страниц, шапка,
   уведомления, окно подтверждения
   ========================================================= */
'use strict';

const UI = (() => {
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  /** Страница только для авторизованных. Иначе — на вход. */
  function requireAuth() {
    const user = Store.currentUser();
    if (!user) { location.replace('login.html'); return null; }
    return user;
  }

  /** Страница только для гостей. Авторизованных — в каталог. */
  function guestOnly() {
    if (Store.currentUser()) { location.replace('catalog.html'); return false; }
    return true;
  }

  /** Кнопка «Выйти» + приветствие в шапке */
  function bindHeader(user) {
    const name = document.getElementById('userName');
    if (name) name.textContent = user.name;
    const btn = document.getElementById('logoutBtn');
    if (btn) btn.addEventListener('click', () => {
      Store.logout();
      location.replace('login.html');
    });
  }

  function toast(text) {
    const old = document.querySelector('.toast');
    if (old) old.remove();
    const el = document.createElement('div');
    el.className = 'toast';
    el.setAttribute('role', 'status');
    el.textContent = text;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 2400);
  }

  /** Окно подтверждения. Возвращает Promise<boolean>. */
  function confirmDialog({ title, text, okText = 'Удалить', cancelText = 'Отмена' }) {
    return new Promise(resolve => {
      const back = document.createElement('div');
      back.className = 'modal-back';
      back.innerHTML = `
        <div class="modal" role="dialog" aria-modal="true" aria-labelledby="mTitle">
          <h3 id="mTitle">${escapeHtml(title)}</h3>
          <p>${escapeHtml(text)}</p>
          <div class="modal-actions">
            <button type="button" class="btn" data-act="cancel">${escapeHtml(cancelText)}</button>
            <button type="button" class="btn btn-danger" data-act="ok">${escapeHtml(okText)}</button>
          </div>
        </div>`;
      document.body.appendChild(back);

      const close = (result) => {
        document.removeEventListener('keydown', onKey);
        back.remove();
        resolve(result);
      };
      const onKey = (e) => { if (e.key === 'Escape') close(false); };
      document.addEventListener('keydown', onKey);
      back.addEventListener('click', e => {
        if (e.target === back) return close(false);
        const act = e.target.closest('[data-act]');
        if (act) close(act.dataset.act === 'ok');
      });
      back.querySelector('[data-act="cancel"]').focus();
    });
  }

  return { escapeHtml, requireAuth, guestOnly, bindHeader, toast, confirmDialog };
})();
