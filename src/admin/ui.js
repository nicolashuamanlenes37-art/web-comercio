import { $ } from '../lib/dom.js';
import { createDrawer } from '../lib/drawer.js';

/* ---------- Hoja (formulario deslizable) ---------- */

let sheet = null;
let isDirty = null; // () => true si el formulario abierto tiene cambios sin guardar
let pendingAsk = null; // pregunta abierta encima de la hoja

export function initSheet() {
  sheet = createDrawer($('#sheet'), {
    beforeClose: () => {
      if (pendingAsk) {
        pendingAsk(null); // Escape o la X responden "no" a la pregunta
        return false;
      }
      if ($('#sheetBody [type="submit"]:disabled')) return false; // está guardando
      if (!isDirty?.()) return true;
      ask({
        title: '¿Salir sin guardar?',
        message: 'Lo que escribiste se va a perder.',
        options: [
          { value: 'stay', label: 'Seguir aquí', kind: 'accent' },
          { value: 'leave', label: 'Salir sin guardar', kind: 'ghost' },
        ],
      }).then((answer) => answer === 'leave' && closeSheet());
      return false;
    },
  });
  // Cerrar la pestaña del navegador con algo a medio llenar también avisa
  addEventListener('beforeunload', (e) => sheet.isOpen() && isDirty?.() && e.preventDefault());
}

/** Abre la hoja con un contenido nuevo (reemplaza al anterior si ya estaba abierta). */
export function openSheet(title, html, { wide = false } = {}) {
  isDirty = null;
  $('#sheetTitle').textContent = title;
  $('#sheetBody').innerHTML = html;
  $('#sheet').classList.toggle('drawer--wide', wide);
  sheet.open();
  $('#sheetBody').scrollTop = 0; // después de abrir: oculta no se puede mover
  return $('#sheetBody');
}

/** Avisa antes de cerrar si hay cambios sin guardar. */
export const guardSheet = (fn) => (isDirty = fn);

export const closeSheet = () => {
  isDirty = null;
  sheet.close();
};

/**
 * Pregunta con botones grandes, encima del formulario (no borra lo escrito).
 * Devuelve el `value` elegido, o null si se cierra sin responder.
 */
export function ask({ title, message, options }) {
  pendingAsk?.(null);
  return new Promise((resolve) => {
    const panel = $('#sheet .drawer__panel');
    const before = document.activeElement;
    const behind = [...panel.children];
    const el = document.createElement('div');
    el.className = 'ask';
    el.innerHTML = `
      <div class="ask__card" role="alertdialog" aria-modal="true" aria-labelledby="askTitle" aria-describedby="askText">
        <h3 id="askTitle">${title}</h3>
        <p id="askText">${message}</p>
        ${options.map((o) => `<button class="btn btn--${o.kind} btn--block" type="button" data-answer="${o.value}">${o.label}</button>`).join('')}
      </div>`;
    behind.forEach((c) => (c.inert = true));
    pendingAsk = (value) => {
      pendingAsk = null;
      behind.forEach((c) => (c.inert = false));
      el.remove();
      before?.focus?.();
      resolve(value);
    };
    el.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-answer]');
      if (btn) pendingAsk(btn.dataset.answer);
    });
    panel.append(el);
    el.querySelector('button').focus();
  });
}

/** Pregunta antes de borrar. Devuelve true solo si confirma. */
export const askDelete = async (title, message) =>
  (await ask({
    title,
    message,
    options: [
      { value: 'no', label: 'No, dejarlo como está', kind: 'ghost' },
      { value: 'yes', label: 'Sí, eliminar', kind: 'danger' },
    ],
  })) === 'yes';

/* ---------- Avisos ---------- */

let toastTimers = [];
export function toast(message, { error = false } = {}) {
  const el = $('#toast');
  toastTimers.forEach(clearTimeout);
  el.textContent = message;
  el.classList.toggle('toast--error', error);
  el.hidden = false;
  requestAnimationFrame(() => el.classList.add('is-visible'));
  toastTimers = [
    setTimeout(() => el.classList.remove('is-visible'), error ? 7000 : 3200),
    setTimeout(() => (el.hidden = true), error ? 7300 : 3500),
  ];
}

/** Explica un error en palabras simples: qué pasó y qué hacer. */
export function errorText(err, fallback = 'No se pudo guardar. Espera un momento y toca Guardar otra vez.') {
  const msg = String(err?.message || '');
  if (/jwt|token.*expired|refresh token|not authenticated/i.test(msg))
    return 'Pasó mucho tiempo y tu sesión se cerró. Recarga la página y vuelve a entrar.';
  if (/row-level security|permission/i.test(msg)) return 'Tu cuenta no tiene permiso para hacer esto.';
  if (/failed to fetch|networkerror|load failed/i.test(msg))
    return 'No hay internet. Revisa tu conexión y toca Guardar otra vez. Lo que escribiste sigue aquí.';
  return fallback;
}

export function showError(err, fallback) {
  console.error(err);
  toast(errorText(err, fallback), { error: true });
}

/** Estado de carga en un botón. Se puede llamar varias veces (cambia el texto). */
export function busy(button, isBusy, label = 'Guardando…') {
  if (isBusy) {
    button.dataset.label ??= button.textContent;
    button.textContent = label;
    button.disabled = true;
  } else {
    if (button.dataset.label !== undefined) button.textContent = button.dataset.label;
    delete button.dataset.label;
    button.disabled = false;
  }
}
