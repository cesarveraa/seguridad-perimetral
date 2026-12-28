import { FONDO_NIVEL } from "@/components/casilla";
import { useEntorno } from "@/components/entorno";
import type { Riesgo } from "@/lib/tipos";
import { cn } from "@/lib/utils";

const ESCALA = [1, 2, 3, 4, 5];

/** Probabilidad por impacto, con la casilla del riesgo total y la del residual. */
export function MatrizRiesgo({ total, residual }: { total: Riesgo; residual: Riesgo }) {
  const { reglas } = useEntorno();
  const nivelDe = (puntaje: number) => reglas.niveles.find((n) => puntaje <= n.hasta)!.nombre;
  const es = (riesgo: Riesgo, p: number, i: number) => riesgo.probabilidad === p && riesgo.impacto === i;

  return (
    <figure className="entera self-start print:max-w-[8cm]">
      <div
        role="img"
        aria-label={`Riesgo total: probabilidad ${total.probabilidad}, impacto ${total.impacto}. Riesgo residual: probabilidad ${residual.probabilidad}, impacto ${residual.impacto}.`}
        className="grid grid-cols-[1.5rem_repeat(5,1fr)] gap-1 text-center text-xs"
      >
        {ESCALA.toReversed().map((probabilidad) => (
          <div key={probabilidad} className="contents">
            <span className="self-center">{probabilidad}</span>
            {ESCALA.map((impacto) => {
              const [esTotal, esResidual] = [es(total, probabilidad, impacto), es(residual, probabilidad, impacto)];
              return (
                <span
                  key={impacto}
                  className={cn(
                    "flex h-12 items-center justify-center rounded-sm font-bold print:h-8",
                    FONDO_NIVEL[nivelDe(probabilidad * impacto)],
                    esTotal || esResidual ? "ring-2 ring-franja ring-offset-1" : "opacity-30",
                  )}
                >
                  {[esTotal && "Total", esResidual && "Resid."].filter(Boolean).join(" ")}
                </span>
              );
            })}
          </div>
        ))}
        <span />
        {ESCALA.map((impacto) => <span key={impacto}>{impacto}</span>)}
      </div>
      <figcaption className="mt-1 text-xs text-muted-foreground">
        De abajo arriba, la probabilidad; de izquierda a derecha, el impacto.
      </figcaption>
    </figure>
  );
}
