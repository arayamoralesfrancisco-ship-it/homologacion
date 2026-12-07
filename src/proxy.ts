import { NextResponse, type NextRequest } from "next/server";

// Control rápido: sin cookie de sesión, a /login. La validación real de la sesión
// y de los permisos se hace siempre en el servidor (src/server/auth/current.ts).
export function proxy(request: NextRequest) {
  if (!request.cookies.has("hs_session")) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!login|api/cron|_next/static|_next/image|favicon.ico).*)"],
};
