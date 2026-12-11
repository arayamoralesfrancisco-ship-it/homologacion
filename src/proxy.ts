import { NextResponse, type NextRequest } from "next/server";

/**
 * 1) Política de seguridad de contenido (CSP) con un «nonce» distinto en cada solicitud:
 *    el navegador solo ejecuta los scripts que trae la propia aplicación.
 * 2) Control rápido: sin cookie de sesión, a /login. La validación real de la sesión y de los
 *    permisos se hace siempre en el servidor (src/server/auth/current.ts).
 */
const PUBLIC = ["/login", "/registro", "/sw.js", "/manifest.webmanifest", "/precios", "/terminos", "/privacidad", "/invitacion", "/restablecer", "/recuperar", "/api/cron", "/api/pagos/webhook", "/.well-known", "/descargas"];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isPublic = PUBLIC.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  if (!isPublic && !request.cookies.has("hs_session")) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  const nonce = btoa(crypto.randomUUID());
  const dev = process.env.NODE_ENV !== "production";
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(dev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");

  const headers = new Headers(request.headers);
  headers.set("x-nonce", nonce);
  headers.set("Content-Security-Policy", csp);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  matcher: [{ source: "/((?!_next/static|_next/image|favicon.ico|.*\\.png$).*)", missing: [{ type: "header", key: "next-router-prefetch" }] }],
};
