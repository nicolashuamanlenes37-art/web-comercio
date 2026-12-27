// Mantiene activa la base gratuita de Supabase (Cloudflare Worker).
// Cron Trigger: 17 * * * *  (una vez por hora)
// Los valores son públicos: los mismos que usa la página en el navegador.
const SUPABASE_URL = 'https://iuwxbpzqcjkanlpmanwy.supabase.co';
const SUPABASE_KEY = 'sb_publishable_pz2MiFsc0XOBFHQog8ivGQ_U6hO1FWS';

async function ping() {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/categories?select=id&limit=1`, {
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` },
    signal: AbortSignal.timeout(20000),
  });
  const body = await res.text();
  if (!res.ok) throw new Error(`Supabase respondió ${res.status}: ${body.slice(0, 200)}`);
}

export default {
  // Lo ejecuta el cron. Si falla, Cloudflare marca el evento como error.
  async scheduled() {
    await ping();
    console.log('Supabase activo');
  },

  // Para comprobarlo a mano: abrir la dirección del Worker en el navegador.
  async fetch() {
    const headers = { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' };
    try {
      await ping();
      return new Response('Supabase activo', { headers });
    } catch (error) {
      return new Response(`Fallo: ${error.message}`, { status: 502, headers });
    }
  },
};
