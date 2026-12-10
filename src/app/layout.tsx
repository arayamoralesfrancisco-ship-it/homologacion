import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

// next/font descarga Inter al compilar y la sirve desde el propio sitio: el navegador no llama a Google.
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

export const metadata: Metadata = {
  title: "Homologa Prevención",
  description: "Tu cumplimiento, nuestro compromiso. Documentación laboral y de prevención de riesgos en Chile, con revisión profesional.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-CL" className={`${inter.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-fondo text-slate-900">{children}</body>
    </html>
  );
}
