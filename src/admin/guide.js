import { $$ } from '../lib/dom.js';

/**
 * Formularios guiados: pasos numerados que se marcan solos al completarlos.
 * Arriba y abajo se ve siempre qué falta, y al guardar lleva a lo primero que falta.
 */

const CHECK =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/** Un paso. `optional`: no hace falta llenarlo. */
export const stepHTML = ({ key, n, title, hint = '', optional = false, body }) => `
  <section class="step" data-step="${key}" aria-labelledby="step-${key}">
    <header class="step__head">
      <span class="step__num" aria-hidden="true"><b>${n}</b>${CHECK}</span>
      <h3 id="step-${key}">${title}</h3>
      <span class="step__tag" data-tag>${optional ? 'Opcional' : 'Falta'}</span>
    </header>
    ${hint ? `<p class="step__hint">${hint}</p>` : ''}
    ${body}
    <p class="step__error" data-step-error role="alert" hidden></p>
  </section>`;

/** Barra fija de abajo: qué falta + botón de guardar. */
export const saveBarHTML = (label) => `
  <div class="savebar">
    <p class="savebar__status" data-status aria-live="polite"></p>
    <p class="form-error" data-error role="alert" hidden></p>
    <button class="btn btn--accent btn--block savebar__btn" type="submit">${label}</button>
  </div>`;

const listText = (items) => new Intl.ListFormat('es', { type: 'conjunction' }).format(items);

/**
 * @param {HTMLFormElement} form
 * @param {Array<{key: string, name: string, optional?: boolean, soft?: boolean, check: () => (string|null)}>} steps
 *   soft: se avisa que falta, pero deja guardar.
 *   check devuelve null si está completo, o el mensaje de qué hacer si falta.
 */
export function bindGuide(form, steps, { ready }) {
  const status = form.querySelector('[data-status]');
  const el = (key) => form.querySelector(`[data-step="${key}"]`);
  const missing = () => steps.filter((s) => !s.optional && s.check());

  function refresh() {
    for (const s of steps) {
      const problem = s.check();
      const box = el(s.key);
      box.classList.toggle('is-done', !problem);
      box.querySelector('[data-tag]').textContent = problem ? (s.optional ? 'Opcional' : 'Falta') : 'Listo';
      if (!problem) setError(s.key, null);
    }
    const left = missing();
    status.classList.toggle('is-ready', !left.length);
    status.textContent = left.length ? `Te falta: ${listText(left.map((s) => s.name))}` : ready;
  }

  function setError(key, message) {
    const box = el(key);
    const p = box.querySelector('[data-step-error]');
    p.textContent = message || '';
    p.hidden = !message;
    box.classList.toggle('has-error', Boolean(message));
  }

  /** Lleva a un paso y pone el cursor en su primer campo. */
  function goTo(key) {
    const box = el(key);
    box.scrollIntoView({ block: 'center', behavior: 'smooth' });
    $$('input:not([type="hidden"]), select, textarea, button', box)
      .find((c) => c.offsetParent !== null)
      ?.focus({ preventScroll: true });
  }

  /** true si está todo; si no, marca lo que falta y lleva a lo primero. */
  function validate() {
    const left = missing().filter((s) => !s.soft);
    left.forEach((s) => setError(s.key, s.check()));
    if (left.length) goTo(left[0].key);
    return !left.length;
  }

  form.addEventListener('input', refresh);
  form.addEventListener('change', refresh);
  refresh();
  return { refresh, validate, goTo };
}
