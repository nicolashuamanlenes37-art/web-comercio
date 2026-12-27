import { esc } from '../lib/dom.js';
import { PLACEHOLDER, imgSrc } from '../lib/product-image.js';

/**
 * Campo de foto: elegir (galería, cámara o archivo), arrastrar, pegar con Ctrl+V o usar un enlace.
 * La foto se prueba apenas se elige: si no sirve, se explica el motivo en el momento.
 * El archivo elegido queda en `field.file` hasta que se guarda el formulario.
 */
export function imageFieldHTML(current) {
  return `
  <div class="photo ${current ? 'has-photo' : ''}" data-image-field>
    <label class="photo__drop">
      <input class="sr-only" type="file" accept="image/*" data-file aria-label="Elegir foto" />
      <img src="${imgSrc(current)}" alt="" data-preview />
      <span class="photo__text">
        <span class="photo__btn" data-pick>${current ? 'Cambiar foto' : 'Elegir foto'}</span>
        <span class="photo__tip photo__tip--pc">También puedes <b>arrastrar la foto</b> hasta aquí, o copiarla y pegarla con <b>Ctrl + V</b>.</span>
        <span class="photo__tip photo__tip--phone">Toca para tomar una foto o elegirla de tu galería.</span>
      </span>
    </label>
    <p class="photo__error" data-photo-error role="alert" hidden></p>
    <div class="photo__more">
      <button class="link-btn" type="button" data-clear ${current ? '' : 'hidden'}>Quitar foto</button>
      <button class="link-btn" type="button" data-use-url aria-expanded="false">Tengo un enlace de internet</button>
    </div>
    <input class="input" type="url" placeholder="https://…" aria-label="Enlace de la foto" data-url hidden />
    <input type="hidden" name="image_url" value="${esc(current || '')}" />
  </div>`;
}

const isHeic = (file) => /hei[cf]/i.test(file.type) || /\.hei[cf]$/i.test(file.name);

/** Prueba que el navegador pueda abrir la foto. Devuelve el problema o null. */
async function photoProblem(file) {
  try {
    (await createImageBitmap(file)).close();
    return null;
  } catch {
    if (isHeic(file))
      return 'Esta foto es de iPhone (HEIC) y este equipo no puede abrirla. Súbela desde el celular, o envíatela por WhatsApp y descarga esa copia.';
    if (file.type.startsWith('image/')) return 'Esta foto está dañada o no se puede abrir. Prueba con otra.';
    return 'Ese archivo no es una foto. Elige una que termine en JPG o PNG.';
  }
}

export function bindImageField(root) {
  const field = root.querySelector('[data-image-field]');
  const preview = field.querySelector('[data-preview]');
  const hidden = field.querySelector('input[name="image_url"]');
  const urlInput = field.querySelector('[data-url]');
  const urlBtn = field.querySelector('[data-use-url]');
  const fileInput = field.querySelector('[data-file]');
  const clearBtn = field.querySelector('[data-clear]');
  const error = field.querySelector('[data-photo-error]');
  let turn = 0; // solo cuenta la última foto elegida
  field.file = null;

  const setError = (message) => {
    error.textContent = message || '';
    error.hidden = !message;
  };

  function paint(src) {
    preview.src = src || PLACEHOLDER;
    field.classList.toggle('has-photo', Boolean(src));
    field.querySelector('[data-pick]').textContent = src ? 'Cambiar foto' : 'Elegir foto';
    clearBtn.hidden = !src;
    // Avisa al formulario para que actualice los pasos y la vista previa
    field.dispatchEvent(new Event('change', { bubbles: true }));
  }

  async function useFile(file) {
    if (!file) return;
    const mine = ++turn;
    const problem = await photoProblem(file);
    if (mine !== turn) return;
    setError(problem);
    if (problem) return;
    field.file = file;
    urlInput.value = '';
    paint(URL.createObjectURL(file));
  }

  fileInput.addEventListener('change', (e) => {
    e.stopPropagation();
    useFile(fileInput.files[0]);
    fileInput.value = ''; // permite volver a elegir la misma foto
  });

  // Arrastrar: vale soltarla en cualquier parte del formulario
  let depth = 0;
  const dragging = (on) => field.classList.toggle('is-dragging', on);
  const hasFiles = (e) => e.dataTransfer?.types.includes('Files');
  root.addEventListener('dragenter', (e) => hasFiles(e) && (depth++, dragging(true)));
  root.addEventListener('dragleave', (e) => hasFiles(e) && --depth <= 0 && ((depth = 0), dragging(false)));
  root.addEventListener('dragover', (e) => hasFiles(e) && e.preventDefault());
  root.addEventListener('drop', (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    depth = 0;
    dragging(false);
    useFile(e.dataTransfer.files[0]);
  });

  // Pegar una foto copiada (se desconecta solo al cerrar el formulario)
  document.addEventListener('paste', function onPaste(e) {
    if (!field.isConnected) return document.removeEventListener('paste', onPaste);
    const file = [...(e.clipboardData?.files || [])][0];
    if (!file) return;
    e.preventDefault();
    useFile(file);
  });

  urlBtn.addEventListener('click', () => {
    urlInput.hidden = !urlInput.hidden;
    urlBtn.setAttribute('aria-expanded', !urlInput.hidden);
    if (!urlInput.hidden) urlInput.focus();
  });

  urlInput.addEventListener('change', (e) => {
    e.stopPropagation();
    const url = urlInput.value.trim();
    if (!url) return setError(null);
    const mine = ++turn;
    const bad = 'Ese enlace no muestra una foto. Debe empezar con https:// y abrir solo la imagen.';
    if (!/^https:\/\//i.test(url)) return setError(bad);
    const probe = new Image();
    probe.onload = () => {
      if (mine !== turn) return;
      setError(null);
      field.file = null;
      hidden.value = url;
      paint(url);
    };
    probe.onerror = () => mine === turn && setError(bad);
    probe.src = url;
  });

  clearBtn.addEventListener('click', () => {
    turn++;
    field.file = null;
    hidden.value = '';
    urlInput.value = '';
    setError(null);
    paint('');
  });

  field.hasPhoto = () => Boolean(field.file || hidden.value);
  field.src = () => (field.hasPhoto() ? preview.src : '');
  /** La foto ya se subió: si algo falla después, no se vuelve a subir. */
  field.uploaded = (url) => {
    field.file = null;
    hidden.value = url;
  };
  return field;
}
