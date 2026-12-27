import { $, esc, normalize } from '../lib/dom.js';
import { priceLabel, plural } from '../lib/format.js';
import { supabase } from '../lib/supabase.js';
import { imgSrc } from '../lib/product-image.js';
import { parsePrice } from '../lib/parse-price.js';
import { openSheet, closeSheet, guardSheet, ask, askDelete, toast, showError, errorText, busy } from './ui.js';
import { stepHTML, saveBarHTML, bindGuide } from './guide.js';
import { imageFieldHTML, bindImageField } from './imageField.js';
import { uploadImage, deleteImage } from './images.js';
import { state } from './state.js';

/* ---------- Datos ---------- */

export async function fetchProducts() {
  const { data, error } = await supabase
    .from('products')
    .select('*')
    .order('sort')
    .order('name');
  if (error) throw error;
  state.products = data;
}

/* ---------- Lista ---------- */

const categoryName = (id) => state.categories.find((c) => c.id === id)?.name || 'Otros';
const inHiddenCategory = (p) => state.categories.some((c) => c.id === p.category_id && !c.active);

const FILTERS = {
  none: (p) => !p.category_id,
  'no-photo': (p) => !p.image_url,
  'no-price': (p) => p.price === null,
  hidden: (p) => !p.active,
};

const matches = (p, value) => !value || (FILTERS[value] ? FILTERS[value](p) : p.category_id === value);

const switchText = (p) => (!p.active ? 'Oculto' : inHiddenCategory(p) ? 'No se ve' : 'Se ve');

export function renderProducts() {
  const q = normalize($('#productSearch').value.trim());
  const cat = $('#productFilter').value;
  const list = state.products.filter((p) => matches(p, cat) && (!q || normalize(p.name).includes(q)));

  const noPhoto = state.products.filter(FILTERS['no-photo']).length;
  const notice = $('#productNotice');
  notice.hidden = !noPhoto || cat === 'no-photo';
  notice.innerHTML = `<span>${plural(noPhoto, 'producto no tiene', 'productos no tienen')} foto</span><b>Ver cuáles</b>`;

  $('#productCount').textContent =
    q || cat ? `${plural(list.length, 'producto encontrado', 'productos encontrados')}` : plural(list.length, 'producto', 'productos');

  $('#productRows').removeAttribute('aria-busy');
  $('#productRows').innerHTML = list.length
    ? list
        .map(
          (p) => `
      <li class="row ${p.active ? '' : 'row--off'}" data-id="${p.id}">
        <button class="row__main" type="button" data-edit aria-label="Cambiar ${esc(p.name)}">
          <img class="row__img" src="${imgSrc(p.image_url)}" alt="" width="56" height="56" loading="lazy" />
          <span class="row__text">
            <strong>${esc(p.name)}</strong>
            <span>${priceLabel(p.price === null ? null : Number(p.price))} · ${esc(categoryName(p.category_id))}</span>
            ${p.image_url ? '' : '<span class="row__warn">Falta la foto</span>'}
            ${p.active && inHiddenCategory(p) ? '<span class="row__warn">No se ve: su categoría está oculta</span>' : ''}
          </span>
          <span class="row__edit" aria-hidden="true">Cambiar</span>
        </button>
        <label class="switch-box">
          <span class="switch">
            <input type="checkbox" data-toggle ${p.active ? 'checked' : ''} aria-label="Mostrar ${esc(p.name)} en la tienda" />
            <span></span>
          </span>
          <span class="switch-box__text" data-toggle-text>${switchText(p)}</span>
        </label>
      </li>`,
        )
        .join('')
    : q || cat
      ? '<li class="rows__empty">No encontramos productos así. <button class="link-btn" type="button" data-clear-filter>Ver todos los productos</button></li>'
      : '<li class="rows__empty">Todavía no hay productos. Toca <b>Subir un producto</b> para poner el primero.</li>';
}

export function renderCategoryFilter() {
  const sel = $('#productFilter');
  const value = sel.value;
  sel.innerHTML = `
    <option value="">Todas las categorías</option>
    ${state.categories.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}
    <option value="none">Otros (sin categoría)</option>
    <optgroup label="Para revisar">
      <option value="no-photo">Les falta la foto</option>
      <option value="no-price">Sin precio</option>
      <option value="hidden">Ocultos</option>
    </optgroup>`;
  sel.value = value;
  if (sel.selectedIndex < 0) sel.value = '';
}

/* ---------- Formulario ---------- */

const BADGES = ['Nuevo', 'Oferta', 'Más vendido'];

function formHTML(p = {}) {
  const isNew = !p.id;
  const noPrice = !isNew && p.price === null;
  const options = state.categories
    .map((c) => `<option value="${c.id}" ${c.id === p.category_id ? 'selected' : ''}>${esc(c.name)}${c.active ? '' : ' (oculta)'}</option>`)
    .join('');
  const hasExtras = Boolean(p.badge || p.featured || p.sort);

  return `
  <form class="guide" id="productForm" novalidate>
    <div class="guide__steps">
      ${stepHTML({ key: 'photo', n: 1, title: 'Pon la foto', body: imageFieldHTML(p.image_url) })}

      ${stepHTML({
        key: 'name',
        n: 2,
        title: '¿Cómo se llama?',
        body: `<input class="input" name="name" maxlength="80" autocomplete="off" aria-labelledby="step-name" value="${esc(p.name || '')}" placeholder="Ejemplo: Cable USB tipo C de 1 metro" />`,
      })}

      ${stepHTML({
        key: 'price',
        n: 3,
        title: '¿Cuánto cuesta?',
        body: `
        <div class="choices">
          <label class="choice"><input type="radio" name="price_mode" value="set" ${noPrice ? '' : 'checked'} /><span><b>Tiene precio</b></span></label>
          <label class="choice"><input type="radio" name="price_mode" value="ask" ${noPrice ? 'checked' : ''} /><span><b>Sin precio</b><small>Dirá “Consultar precio”</small></span></label>
        </div>
        <div class="money" data-money>
          <span aria-hidden="true">S/</span>
          <input class="input" name="price" type="text" inputmode="decimal" autocomplete="off" aria-label="Precio en soles" value="${p.price ?? ''}" placeholder="15.50" />
        </div>`,
      })}

      ${stepHTML({
        key: 'category',
        n: 4,
        title: '¿En qué categoría va?',
        hint: 'Es la sección de la tienda donde lo encontrará el cliente.',
        body: `<select class="input" name="category_id" aria-labelledby="step-category">
          ${isNew ? '<option value="" selected disabled>Toca para elegir…</option>' : ''}
          ${options}
          <option value="none" ${!isNew && !p.category_id ? 'selected' : ''}>Otros (ninguna de estas)</option>
        </select>`,
      })}

      ${stepHTML({
        key: 'description',
        n: 5,
        title: 'Cuenta un poco más',
        optional: true,
        body: `<textarea class="input" name="description" rows="3" maxlength="300" aria-labelledby="step-description" placeholder="Para qué sirve, medidas, colores…">${esc(p.description || '')}</textarea>
        <p class="counter" data-counter></p>`,
      })}

      <fieldset class="visible-box">
        <legend>¿Quieres que ya se vea en la tienda?</legend>
        <div class="choices">
          <label class="choice"><input type="radio" name="active" value="yes" ${p.active !== false ? 'checked' : ''} /><span><b>Sí, mostrarlo</b><small>Los clientes lo ven</small></span></label>
          <label class="choice"><input type="radio" name="active" value="no" ${p.active === false ? 'checked' : ''} /><span><b>No, ocultarlo</b><small>Solo lo ves tú</small></span></label>
        </div>
      </fieldset>

      <details class="extras" ${hasExtras ? 'open' : ''}>
        <summary>Más opciones <small>No hace falta tocarlas</small></summary>
        <div class="extras__body">
          <label class="field">
            <span>Cartelito sobre la foto</span>
            <input name="badge" maxlength="20" autocomplete="off" value="${esc(p.badge || '')}" placeholder="Ejemplo: Nuevo" />
          </label>
          <div class="chips">${BADGES.map((b) => `<button class="chip" type="button" data-badge="${b}">${b}</button>`).join('')}<button class="chip" type="button" data-badge="">Ninguno</button></div>
          <label class="check"><input type="checkbox" name="featured" ${p.featured ? 'checked' : ''} /> Mostrarlo también en la portada de la tienda</label>
          <label class="field">
            <span>Lugar en la lista <em>El número más chico sale primero. Si todos tienen 0, salen por orden alfabético.</em></span>
            <input name="sort" type="text" inputmode="numeric" autocomplete="off" value="${p.sort ?? 0}" />
          </label>
        </div>
      </details>

      ${isNew ? '' : '<button class="btn btn--ghost btn--danger-text btn--block" type="button" data-delete>Eliminar este producto</button>'}
    </div>

    <aside class="guide__preview" aria-hidden="true">
      <p>Así lo verá el cliente</p>
      <div data-card></div>
    </aside>

    ${saveBarHTML(isNew ? 'Guardar producto' : 'Guardar cambios')}
  </form>`;
}

/** Lo que hay escrito en el formulario, listo para guardar (salvo la foto). */
function readForm(form) {
  const fd = new FormData(form);
  const text = (k) => String(fd.get(k) ?? '').trim();
  return {
    name: text('name'),
    category_id: ['', 'none'].includes(text('category_id')) ? null : text('category_id'),
    price: text('price_mode') === 'ask' ? null : parsePrice(text('price')),
    description: text('description') || null,
    badge: text('badge') || null,
    sort: Number.parseInt(text('sort'), 10) || 0,
    active: text('active') !== 'no',
    featured: fd.get('featured') === 'on',
  };
}

function cardHTML(row, src) {
  return `
  <article class="product">
    <div class="product__media">
      <img src="${imgSrc(src)}" alt="" />
      ${row.badge ? `<span class="product__badge">${esc(row.badge)}</span>` : ''}
    </div>
    <div class="product__body">
      <h3 class="product__name">${row.name ? esc(row.name) : 'Nombre del producto'}</h3>
      ${row.description ? `<p class="product__desc">${esc(row.description)}</p>` : ''}
      <div class="product__foot"><span class="product__price ${row.price === null ? 'product__price--ask' : ''}">${priceLabel(row.price)}</span></div>
    </div>
  </article>`;
}

function openForm(product) {
  const body = openSheet(product ? 'Cambiar producto' : 'Subir un producto', formHTML(product || {}), { wide: true });
  const form = body.querySelector('#productForm');
  const photo = bindImageField(form);
  const error = form.querySelector('[data-error]');
  const priceInput = form.elements.price;
  let dirty = false;

  const guide = bindGuide(
    form,
    [
      { key: 'photo', name: 'la foto', soft: true, check: () => (photo.hasPhoto() ? null : 'Falta la foto.') },
      { key: 'name', name: 'el nombre', check: () => (form.elements.name.value.trim() ? null : 'Escribe el nombre del producto.') },
      {
        key: 'price',
        name: 'el precio',
        check: () => {
          if (form.elements.price_mode.value === 'ask') return null;
          if (!priceInput.value.trim()) return 'Escribe el precio. Si no quieres mostrarlo, toca “Sin precio”.';
          return parsePrice(priceInput.value) === null ? 'Escribe solo números, por ejemplo 15.50' : null;
        },
      },
      { key: 'category', name: 'la categoría', check: () => (form.elements.category_id.value ? null : 'Elige una categoría de la lista.') },
      { key: 'description', name: 'la descripción', optional: true, check: () => (form.elements.description.value.trim() ? null : 'Opcional') },
    ],
    { ready: product ? 'Todo está completo.' : '¡Todo listo! Ya puedes guardar.' },
  );

  function paint() {
    const row = readForm(form);
    form.querySelector('[data-money]').hidden = form.elements.price_mode.value === 'ask';
    form.querySelector('[data-card]').innerHTML = cardHTML(row, photo.src());
    form.querySelector('[data-counter]').textContent = `${form.elements.description.value.length} de 300 letras`;
  }
  paint();

  const changed = () => {
    dirty = true;
    error.hidden = true;
    paint();
  };
  form.addEventListener('input', changed);
  form.addEventListener('change', changed);
  guardSheet(() => dirty);

  form.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-badge]');
    if (!chip) return;
    form.elements.badge.value = chip.dataset.badge;
    form.elements.badge.dispatchEvent(new Event('input', { bubbles: true }));
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const submit = form.querySelector('[type="submit"]');
    if (submit.disabled || !guide.validate()) return;

    if (!photo.hasPhoto()) {
      const answer = await ask({
        title: 'Este producto no tiene foto',
        message: 'Los clientes compran más cuando ven la foto.',
        options: [
          { value: 'photo', label: 'Poner la foto', kind: 'accent' },
          { value: 'save', label: 'Guardar sin foto', kind: 'ghost' },
        ],
      });
      if (answer !== 'save') return guide.goTo('photo');
    }

    error.hidden = true;
    busy(submit, true);
    try {
      if (photo.file) {
        busy(submit, true, 'Subiendo la foto…');
        photo.uploaded(await uploadImage(photo.file));
        busy(submit, true);
      }
      const image_url = form.elements.image_url.value || null;
      const row = { ...readForm(form), image_url };

      const query = product
        ? supabase.from('products').update(row).eq('id', product.id)
        : supabase.from('products').insert(row);
      const { error: dbError } = await query;
      if (dbError) throw dbError;

      dirty = false;
      if (product && product.image_url !== image_url) await deleteImage(product.image_url);
      // Ya quedó guardado: si solo falla refrescar la lista, no se muestra como error al guardar
      await fetchProducts().catch((err) => console.warn('No se pudo refrescar la lista', err));
      renderProducts();
      if (product) {
        closeSheet();
        toast('Cambios guardados');
      } else {
        showDone(row);
      }
    } catch (err) {
      console.error(err);
      error.textContent = errorText(err);
      error.hidden = false;
    } finally {
      busy(submit, false);
    }
  });

  form.querySelector('[data-delete]')?.addEventListener('click', async () => {
    const ok = await askDelete(
      '¿Eliminar este producto?',
      `<b>${esc(product.name)}</b> se borrará para siempre. Si solo quieres que no se vea, mejor ocúltalo.`,
    );
    if (!ok) return;
    const { error: dbError } = await supabase.from('products').delete().eq('id', product.id);
    if (dbError) return showError(dbError, 'No se pudo eliminar. Intenta otra vez.');
    closeSheet();
    await deleteImage(product.image_url);
    state.products = state.products.filter((p) => p.id !== product.id);
    renderProducts();
    toast('Producto eliminado');
  });
}

/** Pantalla final al subir un producto: confirma y ofrece qué hacer después. */
function showDone(row) {
  const visible = row.active && !inHiddenCategory(row);
  const why = !row.active
    ? 'Está guardado pero oculto. Cuando quieras mostrarlo, prende su botón verde en la lista.'
    : visible
      ? 'Tus clientes ya pueden verlo en la tienda.'
      : 'Está guardado, pero no se ve porque su categoría está oculta.';
  const body = openSheet(
    'Producto guardado',
    `<div class="done">
      <span class="done__icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></span>
      <h3>¡Listo!</h3>
      <p><b>${esc(row.name)}</b></p>
      <p class="muted">${why}</p>
      <button class="btn btn--accent btn--block" type="button" data-again data-autofocus>Subir otro producto</button>
      ${visible ? '<a class="btn btn--ghost btn--block" href="/" target="_blank" rel="noopener">Ver la tienda</a>' : ''}
      <button class="btn btn--ghost btn--block" type="button" data-close>Terminar</button>
    </div>`,
  );
  body.querySelector('[data-again]').addEventListener('click', () => openForm(null));
}

/* ---------- Eventos ---------- */

export function initProducts() {
  $('#newProduct').addEventListener('click', () => openForm(null));
  $('#productSearch').addEventListener('input', renderProducts);
  $('#productFilter').addEventListener('change', renderProducts);

  const setFilter = (value) => {
    $('#productSearch').value = '';
    $('#productFilter').value = value;
    renderProducts();
  };
  $('#productNotice').addEventListener('click', () => setFilter('no-photo'));

  $('#productRows').addEventListener('click', (e) => {
    if (e.target.closest('[data-clear-filter]')) return setFilter('');
    const row = e.target.closest('.row');
    if (row && e.target.closest('[data-edit]')) openForm(state.products.find((p) => p.id === row.dataset.id));
  });

  $('#productRows').addEventListener('change', async (e) => {
    const toggle = e.target.closest('[data-toggle]');
    if (!toggle) return;
    const id = toggle.closest('.row').dataset.id;
    const { error } = await supabase.from('products').update({ active: toggle.checked }).eq('id', id);
    if (error) {
      toggle.checked = !toggle.checked;
      return showError(error, 'No se pudo cambiar. Intenta otra vez.');
    }
    const p = state.products.find((x) => x.id === id);
    p.active = toggle.checked;
    const row = toggle.closest('.row');
    row.classList.toggle('row--off', !p.active);
    row.querySelector('[data-toggle-text]').textContent = switchText(p);
    toast(
      !p.active
        ? 'Listo: los clientes ya no lo ven'
        : inHiddenCategory(p)
          ? 'Está prendido, pero su categoría está oculta'
          : 'Listo: los clientes ya lo ven',
    );
  });
}
