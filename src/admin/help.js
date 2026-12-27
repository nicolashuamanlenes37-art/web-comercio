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
  ['Olvidé mi contraseña', [
    'En la pantalla para entrar, escribe tu correo.',
    'Toca <b>Olvidé mi contraseña</b>.',
    'Abre el correo que te llega (mira también en Spam) y toca el enlace.',
    'Escribe tu contraseña nueva y guárdala en un lugar seguro.',
  ]],
  ['La tienda no muestra los productos', [
    'Revisa que tengas internet y recarga la página.',
    'Si sigue igual, entra a <a href="https://supabase.com/dashboard" target="_blank" rel="noopener">supabase.com/dashboard</a> con la cuenta de la tienda y abre <b>accesorios-nyd</b>.',
    'Si dice que está en pausa (<b>Paused</b>), toca el botón <b>Resume</b> o <b>Restore</b> y espera unos minutos. Tus productos no se borran.',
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
