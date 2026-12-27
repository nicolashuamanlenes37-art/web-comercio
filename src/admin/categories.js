import { $, esc, normalize } from '../lib/dom.js';
import { supabase } from '../lib/supabase.js';
import { imgSrc } from '../lib/product-image.js';
import { plural } from '../lib/format.js';
import { openSheet, closeSheet, guardSheet, askDelete, toast, showError, errorText, busy } from './ui.js';
import { stepHTML, saveBarHTML, bindGuide } from './guide.js';
import { imageFieldHTML, bindImageField } from './imageField.js';
import { uploadImage, deleteImage } from './images.js';
import { renderProducts, renderCategoryFilter } from './products.js';
import { state } from './state.js';

export async function fetchCategories() {
  const { data, error } = await supabase.from('categories').select('*').order('sort').order('name');
  if (error) throw error;
  state.categories = data;
}

/** "Limpieza y hogar" → "limpieza-y-hogar" (único). */
function slugify(name, ignoreId) {
  const base = normalize(name).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'categoria';
  let slug = base;
  for (let i = 2; state.categories.some((c) => c.slug === slug && c.id !== ignoreId); i++) slug = `${base}-${i}`;
  return slug;
}

const countOf = (id) => state.products.filter((p) => p.category_id === id).length;

export function renderCategories() {
  $('#categoryRows').removeAttribute('aria-busy');
  $('#categoryRows').innerHTML = state.categories.length
    ? state.categories
        .map(
          (c) => `
      <li class="row ${c.active ? '' : 'row--off'}" data-id="${c.id}">
        <button class="row__main" type="button" data-edit aria-label="Cambiar ${esc(c.name)}">
          <img class="row__img" src="${imgSrc(c.cover_url)}" alt="" width="56" height="56" loading="lazy" />
          <span class="row__text">
            <strong>${esc(c.name)}</strong>
            <span>${plural(countOf(c.id), 'producto', 'productos')} · Lugar ${c.sort}</span>
            ${c.active ? '' : '<span class="row__warn">Oculta: ni ella ni sus productos se ven en la tienda</span>'}
          </span>
          <span class="row__edit" aria-hidden="true">Cambiar</span>
        </button>
      </li>`,
        )
        .join('')
    : '<li class="rows__empty">Todavía no hay categorías. Toca <b>Crear una categoría</b>.</li>';
}

function formHTML(c = {}) {
  return `
  <form class="guide" id="categoryForm" novalidate>
    <div class="guide__steps">
      ${stepHTML({
        key: 'name',
        n: 1,
        title: '¿Cómo se llama?',
        body: `<input class="input" name="name" maxlength="60" autocomplete="off" aria-labelledby="step-name" value="${esc(c.name || '')}" placeholder="Ejemplo: Accesorios para celular" />`,
      })}
      ${stepHTML({ key: 'photo', n: 2, title: 'Pon una foto de portada', optional: true, body: imageFieldHTML(c.cover_url) })}
      ${stepHTML({
        key: 'tagline',
        n: 3,
        title: 'Escribe una frase corta',
        optional: true,
        body: `<input class="input" name="tagline" maxlength="80" autocomplete="off" aria-labelledby="step-tagline" value="${esc(c.tagline || '')}" placeholder="Ejemplo: Cables, cargadores y más" />`,
      })}
      ${stepHTML({
        key: 'sort',
        n: 4,
        title: '¿En qué lugar sale?',
        hint: '1 sale primero, 2 sale después, y así.',
        body: `<input class="input input--short" name="sort" type="text" inputmode="numeric" autocomplete="off" aria-labelledby="step-sort" value="${c.sort ?? state.categories.length + 1}" />`,
      })}
      <fieldset class="visible-box">
        <legend>¿Quieres que se vea en la tienda?</legend>
        <div class="choices">
          <label class="choice"><input type="radio" name="active" value="yes" ${c.active !== false ? 'checked' : ''} /><span><b>Sí, mostrarla</b><small>Con todos sus productos</small></span></label>
          <label class="choice"><input type="radio" name="active" value="no" ${c.active === false ? 'checked' : ''} /><span><b>No, ocultarla</b><small>Sus productos tampoco se ven</small></span></label>
        </div>
      </fieldset>
      ${c.id ? '<button class="btn btn--ghost btn--danger-text btn--block" type="button" data-delete>Eliminar esta categoría</button>' : ''}
    </div>
    ${saveBarHTML(c.id ? 'Guardar cambios' : 'Guardar categoría')}
  </form>`;
}

function refreshAll() {
  renderCategories();
  renderCategoryFilter();
  renderProducts();
}

function openForm(cat) {
  const body = openSheet(cat ? 'Cambiar categoría' : 'Crear una categoría', formHTML(cat || {}));
  const form = body.querySelector('#categoryForm');
  const photo = bindImageField(form);
  const error = form.querySelector('[data-error]');
  const f = form.elements;
  let dirty = false;

  const guide = bindGuide(
    form,
    [
      { key: 'name', name: 'el nombre', check: () => (f.name.value.trim() ? null : 'Escribe el nombre de la categoría.') },
      { key: 'photo', name: 'la foto', optional: true, check: () => (photo.hasPhoto() ? null : 'Opcional') },
      { key: 'tagline', name: 'la frase', optional: true, check: () => (f.tagline.value.trim() ? null : 'Opcional') },
      { key: 'sort', name: 'el lugar', check: () => (/^\d{1,6}$/.test(f.sort.value.trim()) ? null : 'Escribe un número, por ejemplo 1.') },
    ],
    { ready: cat ? 'Todo está completo.' : '¡Todo listo! Ya puedes guardar.' },
  );
  const changed = () => {
    dirty = true;
    error.hidden = true;
  };
  form.addEventListener('input', changed);
  form.addEventListener('change', changed);
  guardSheet(() => dirty);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const submit = form.querySelector('[type="submit"]');
    if (submit.disabled || !guide.validate()) return;
    error.hidden = true;
    busy(submit, true);
    try {
      if (photo.file) {
        busy(submit, true, 'Subiendo la foto…');
        photo.uploaded(await uploadImage(photo.file, 'categorias'));
        busy(submit, true);
      }
      const fd = new FormData(form);
      const name = String(fd.get('name')).trim();
      const cover_url = String(fd.get('image_url')) || null;
      const row = {
        name,
        tagline: String(fd.get('tagline')).trim() || null,
        sort: Number(fd.get('sort')) || 0,
        active: fd.get('active') !== 'no',
        cover_url,
      };
      if (!cat) row.slug = slugify(name);

      const query = cat
        ? supabase.from('categories').update(row).eq('id', cat.id)
        : supabase.from('categories').insert(row);
      const { error: dbError } = await query;
      if (dbError) throw dbError;

      dirty = false;
      if (cat && cat.cover_url !== cover_url) await deleteImage(cat.cover_url);
      await fetchCategories().catch((err) => console.warn('No se pudo refrescar la lista', err));
      refreshAll();
      closeSheet();
      toast(cat ? 'Cambios guardados' : 'Categoría creada');
    } catch (err) {
      console.error(err);
      error.textContent = errorText(err);
      error.hidden = false;
    } finally {
      busy(submit, false);
    }
  });

  form.querySelector('[data-delete]')?.addEventListener('click', async () => {
    const n = countOf(cat.id);
    const ok = await askDelete(
      '¿Eliminar esta categoría?',
      `<b>${esc(cat.name)}</b> se borrará para siempre.${n ? ` Sus productos (${n}) no se borran: pasan a “Otros”.` : ''}`,
    );
    if (!ok) return;
    const { error: dbError } = await supabase.from('categories').delete().eq('id', cat.id);
    if (dbError) return showError(dbError, 'No se pudo eliminar. Intenta otra vez.');
    closeSheet();
    await deleteImage(cat.cover_url);
    state.products.forEach((p) => p.category_id === cat.id && (p.category_id = null));
    state.categories = state.categories.filter((c) => c.id !== cat.id);
    refreshAll();
    toast('Categoría eliminada');
  });
}

export function initCategories() {
  $('#newCategory').addEventListener('click', () => openForm(null));
  $('#categoryRows').addEventListener('click', (e) => {
    const row = e.target.closest('.row');
    if (row && e.target.closest('[data-edit]')) openForm(state.categories.find((c) => c.id === row.dataset.id));
  });
}
