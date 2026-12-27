/**
 * Entiende un precio como lo escribe la gente: "15", "15.50", "15,5", "S/ 1,500.00".
 * Devuelve el número, o null si no se entiende.
 */
export function parsePrice(text) {
  let s = String(text).replace(/s\/\.?/i, '').replace(/soles?/i, '').replace(/\s/g, '');
  if (!/^\d[\d.,]*$/.test(s)) return null;
  const last = Math.max(s.lastIndexOf('.'), s.lastIndexOf(','));
  if (last >= 0) {
    const decimals = s.slice(last + 1);
    const whole = s.slice(0, last).replace(/[.,]/g, '');
    // Tres cifras después del último separador son miles: 1,500 → 1500
    if (decimals.length > 3) return null;
    s = decimals.length === 3 ? whole + decimals : `${whole}.${decimals || 0}`;
  }
  const n = Number(s);
  return Number.isFinite(n) && n < 100000000 ? n : null;
}
