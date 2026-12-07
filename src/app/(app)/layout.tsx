import { requireAccess } from "@/server/auth/current";
import { logoutAction } from "../login/actions";
import { Nav } from "./nav";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const { user } = await requireAccess();
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <span className="font-semibold">Homologación</span>
          <div className="flex items-center gap-3 text-sm">
            <span className="text-slate-600">{user.name}</span>
            <form action={logoutAction}>
              <button className="rounded-lg px-3 py-1.5 text-slate-600 hover:bg-slate-100">Salir</button>
            </form>
          </div>
        </div>
        <div className="mx-auto max-w-5xl px-4 pb-3">
          <Nav />
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">{children}</main>
    </div>
  );
}
