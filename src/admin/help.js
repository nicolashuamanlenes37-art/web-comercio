import { $ } from '../lib/dom.js';
import { openSheet } from './ui.js';

/** Guía rápida del panel (botón "Ayuda"). */
const GUIDES = [
  ['Subir un producto', [
    'Toca el botón grande <b>Subir un producto</b>.',
    'Sigue los pasos 1, 2, 3 y 4. Cada uno se pone verde cuando está completo.',
    'Toca <b>Guardar producto</b>. Si falta algo, la página te lleva a ese paso.',
  ]],
  ['Cambiar un precio o una foto', [
    'Busca el producto y tócalo.',
    'Cambia lo que quieras.',
    'Toca <b>Guardar cambios</b>.',
  ]],
  ['Se acabó un producto', [
    'Búscalo en la lista.',
    'Apaga su botón verde. Dirá <b>Oculto</b> y los clientes ya no lo verán.',
    'Cuando vuelva a llegar, préndelo otra vez.',
  ]],
  ['Mi foto no sube en la laptop', [
    'Si viene de un iPhone, puede ser HEIC, un tipo de foto que la laptop no abre.',
    'Súbela desde el celular. O envíatela por WhatsApp, descárgala en la laptop y usa esa.',
  ]],
];

export function initHelp() {
  $('#helpBtn').addEventListener('click', () =>
    openSheet(
      '¿Cómo se hace?',
      GUIDES.map(
        ([title, steps], i) => `
      <details class="extras" ${i ? '' : 'open'}>
        <summary>${title}</summary>
        <ol class="how">${steps.map((s) => `<li>${s}</li>`).join('')}</ol>
      </details>`,
      ).join(''),
    ),
  );
}
