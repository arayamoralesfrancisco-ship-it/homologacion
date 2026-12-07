import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Homologación",
  description: "Gestión de cumplimiento, homologación y habilitación de contratistas y trabajadores",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-CL" className="h-full antialiased">
      <body className="flex min-h-full flex-col bg-slate-50 text-slate-900">{children}</body>
    </html>
  );
}
