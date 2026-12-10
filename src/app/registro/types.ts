import { Building2, HardHat, Wrench, type LucideIcon } from "lucide-react";
import type { ClientType } from "@/server/registration";
import type { TilePalette } from "@/components/ui/big-tile";

/** Las tres opciones de registro, en el orden pedido: mandante, contratista, subcontratista. */
export const CLIENT_OPTIONS: { type: ClientType; title: string; description: string; icon: LucideIcon; palette: TilePalette }[] = [
  { type: "mandante", title: "Mandante", description: "Contrato a otras empresas para que trabajen para mí.", icon: Building2, palette: "marino" },
  { type: "contratista", title: "Contratista", description: "Presto servicios a una empresa mandante.", icon: HardHat, palette: "esmeralda" },
  { type: "subcontratista", title: "Subcontratista", description: "Trabajo para un contratista dentro de una obra o faena.", icon: Wrench, palette: "ambar" },
];
