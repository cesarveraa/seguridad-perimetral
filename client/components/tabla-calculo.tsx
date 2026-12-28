import { Casilla } from "@/components/casilla";
import { useEntorno } from "@/components/entorno";
import type { Evaluacion, Factor } from "@/lib/tipos";
import { cn } from "@/lib/utils";

function Fila({ factor }: { factor: Factor }) {
  return (
    <tr className="border-t align-top">
      <td className="py-2 pl-3 pr-2"><Casilla tipo={factor.tipo} /></td>
      <td className="py-2 pr-3">
        <span className="font-medium">{factor.nombre}</span>
        <span className="block text-muted-foreground">
          {factor.cercano}, a {factor.distancia} m{factor.cantidad > 1 && ` (hay ${factor.cantidad})`}
        </span>
        <span className="block text-muted-foreground">{factor.motivo}</span>
      </td>
      <td className="whitespace-nowrap py-2 pr-3 text-right tabular-nums text-muted-foreground">
        {factor.peso} × {factor.factor}{factor.extra > 0 && ` + ${factor.extra}`}
      </td>
      <td className="py-2 pr-3 text-right font-bold tabular-nums">{factor.puntos}</td>
    </tr>
  );
}

export function TablaCalculo({ evaluacion, aforo, className }: { evaluacion: Evaluacion; aforo: number; className?: string }) {
  const { reglas } = useEntorno();
  const { total, residual } = evaluacion;
  const grupos = [
    ["Amenazas", evaluacion.amenazas, total.amenaza],
    ["Apoyos", evaluacion.apoyos, evaluacion.apoyo],
  ] as const;

  return (
    <div className={cn("text-sm", className)}>
      <table className="w-full border">
        <thead className="rotulo bg-muted text-left text-xs">
          <tr>
            <th className="py-2 pl-3" colSpan={2}>Qué hay cerca</th>
            <th className="py-2 pr-3 text-right">Peso × cercanía</th>
            <th className="py-2 pr-3 text-right">Puntos</th>
          </tr>
        </thead>
        {grupos.map(([titulo, factores, suma]) => (
          <tbody key={titulo}>
            {factores.map((factor) => <Fila key={factor.categoria} factor={factor} />)}
            <tr className="border-t bg-muted/60 font-bold">
              <td className="py-2 pl-3" colSpan={3}>{titulo}{!factores.length && ": no hay registradas a esta distancia"}</td>
              <td className="py-2 pr-3 text-right tabular-nums">{suma}</td>
            </tr>
          </tbody>
        ))}
      </table>
      <ul className="mt-3 list-inside list-disc space-y-1">
        <li>
          Cada clase cuenta una vez, por su punto más cercano: ×{reglas.cercania.map((t) => `${t.factor} hasta ${t.hasta} m`).join(", ×")}. Con {reglas.varios_desde} o más se suma 1.
        </li>
        <li>
          <strong>Probabilidad {total.probabilidad} de 5:</strong> {total.amenaza} de amenaza menos la mitad de {evaluacion.apoyo} de apoyo da {total.neto}.
        </li>
        <li>
          <strong>Impacto {total.impacto} de 5:</strong> por un aforo de {aforo}{evaluacion.pocas_salidas ? `, más 1 porque hay ${evaluacion.salidas} calles registradas para salir` : ` y ${evaluacion.salidas} calles para salir`}.
        </li>
        <li>
          <strong>Residual:</strong>{" "}
          {residual.amenaza === total.amenaza && residual.impacto === total.impacto
            ? "sin controles que cubran estas amenazas, es igual al total."
            : `con los controles marcados la amenaza pasa de ${total.amenaza} a ${residual.amenaza}${residual.impacto < total.impacto ? ` y el impacto, de ${total.impacto} a ${residual.impacto}` : ""}.`}
        </li>
        {evaluacion.fuera > 0 && <li>{evaluacion.fuera} puntos quedan a más de {reglas.radio} m y no cuentan.</li>}
      </ul>
    </div>
  );
}
