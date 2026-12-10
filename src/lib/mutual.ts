/** Organismos administradores del seguro de la Ley 16.744 (lo que en Chile se conoce como «la mutual»). */
export const MUTUALS = {
  ACHS: "ACHS",
  IST: "IST",
  MUTUAL_CCHC: "Mutual de Seguridad CChC",
  ISL: "ISL (Instituto de Seguridad Laboral)",
} as const;

export type Mutual = keyof typeof MUTUALS;

export const parseMutual = (v: unknown): Mutual | null => (typeof v === "string" && v in MUTUALS ? (v as Mutual) : null);
