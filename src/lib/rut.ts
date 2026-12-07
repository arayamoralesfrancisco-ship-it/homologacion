/** RUT chileno: normaliza a «12345678-K» y valida el dígito verificador (módulo 11). */
export function normalizeRut(input: string): string | null {
  const clean = input.replace(/[.\s-]/g, "").toUpperCase();
  if (!/^\d{1,8}[0-9K]$/.test(clean)) return null;
  const body = clean.slice(0, -1);
  const dv = clean.slice(-1);
  return computeDv(body) === dv ? `${body}-${dv}` : null;
}

export function computeDv(body: string): string {
  let sum = 0;
  let factor = 2;
  for (let i = body.length - 1; i >= 0; i--) {
    sum += Number(body[i]) * factor;
    factor = factor === 7 ? 2 : factor + 1;
  }
  const r = 11 - (sum % 11);
  return r === 11 ? "0" : r === 10 ? "K" : String(r);
}

export function formatRut(rut: string): string {
  const [body, dv] = rut.split("-");
  return `${body.replace(/\B(?=(\d{3})+(?!\d))/g, ".")}-${dv}`;
}
