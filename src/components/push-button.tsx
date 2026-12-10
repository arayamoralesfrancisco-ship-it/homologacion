"use client";

import { useEffect, useState } from "react";
import { BellRing } from "lucide-react";
import { savePushAction } from "@/app/(app)/push-actions";
import { buttonClass } from "@/components/ui/button";

function keyBytes(b64: string) {
  const s = atob((b64 + "=".repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}

/** Botón para recibir avisos emergentes en este celular o computador. */
export function PushButton({ publicKey }: { publicKey: string | null }) {
  const [state, setState] = useState<"idle" | "on" | "busy" | "blocked" | "unsupported" | "error">("idle");

  useEffect(() => {
    (async () => {
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) return "unsupported" as const;
      if (Notification.permission === "denied") return "blocked" as const;
      const r = await navigator.serviceWorker.getRegistration("/sw.js");
      return r && (await r.pushManager.getSubscription()) ? ("on" as const) : null;
    })().then((s) => s && setState(s));
  }, []);

  if (!publicKey || state === "unsupported") return null;

  async function activate() {
    setState("busy");
    try {
      if ((await Notification.requestPermission()) !== "granted") return setState("blocked");
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey!) });
      const res = await savePushAction(sub.toJSON());
      setState(res.ok ? "on" : "error");
    } catch {
      setState("error");
    }
  }

  return (
    <div className="rounded-3xl border-2 border-cielo/40 bg-sky-50 p-5">
      <p className="flex items-center gap-2 text-xl font-extrabold text-marino">
        <BellRing className="size-7" aria-hidden /> Avisos en tu celular o computador
      </p>
      {state === "on" ? (
        <p className="mt-2 text-lg font-semibold text-emerald-800">Activados en este equipo. Te avisaremos cuando pase algo.</p>
      ) : state === "blocked" ? (
        <p className="mt-2 text-base text-slate-700">Tu navegador tiene los avisos bloqueados. Actívalos en la configuración del navegador para este sitio.</p>
      ) : (
        <>
          <p className="mt-1 mb-3 text-base text-slate-700">Recibe un aviso emergente aunque tengas la app cerrada.</p>
          <button type="button" onClick={activate} disabled={state === "busy"} className={buttonClass.big}>
            {state === "busy" ? "Activando…" : "Activar avisos"}
          </button>
          {state === "error" && <p role="alert" className="mt-2 text-base text-red-700">No se pudo activar. Intenta de nuevo.</p>}
        </>
      )}
    </div>
  );
}
