import { cn } from "@/lib/utils";
import type { CodigoTipo, Nivel } from "@/lib/tipos";

/** Forma y letras además del color, para que la leyenda se entienda también sin distinguir colores. */
const DIBUJO: Record<CodigoTipo, { letras: string; clase: string }> = {
  PR: { letras: "PR", clase: "rounded-full" },
  PA: { letras: "PA", clase: "rounded-full" },
  PN: { letras: "PN", clase: "rounded-[2px] !text-slate-900" },
  Va: { letras: "Va", clase: "rounded-[2px]" },
  Ve: { letras: "Ve", clase: "rounded-[2px]" },
  Inund: { letras: "In", clase: "rounded-[2px] !text-slate-900" },
  Desl: { letras: "De", clase: "rounded-[2px]" },
  Aglom: { letras: "Ag", clase: "rounded-[2px]" },
};

export function Casilla({ tipo, className }: { tipo: CodigoTipo; className?: string }) {
  const { letras, clase } = DIBUJO[tipo];
  return (
    <span
      aria-hidden
      className={cn("casilla h-6 w-6 text-xs", clase, className)}
      style={{ "--color": `var(--${tipo})` } as React.CSSProperties}
    >
      {letras}
    </span>
  );
}

/** El mismo dibujo como texto, porque Leaflet arma sus marcas con HTML. */
export function htmlCasilla(tipo: CodigoTipo): string {
  const { letras, clase } = DIBUJO[tipo];
  const [medida, texto] = tipo === "PN" ? ["h-3 w-3", ""] : ["h-6 w-6 text-xs", letras];
  return `<span class="casilla ${medida} ${clase}" style="--color:var(--${tipo})">${texto}</span>`;
}

export const FONDO_NIVEL: Record<Nivel, string> = {
  Alto: "bg-alto text-white",
  Medio: "bg-medio text-slate-900",
  Bajo: "bg-bajo text-white",
};
