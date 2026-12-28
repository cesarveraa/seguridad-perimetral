import { Casilla } from "@/components/casilla";
import { useEntorno } from "@/components/entorno";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { CodigoTipo, Evaluacion, Oficina } from "@/lib/tipos";
import { cn } from "@/lib/utils";

const NIVELES = [
  ["Alto", "Alto Riesgo", "bg-red-100 text-red-700"],
  ["Medio", "Riesgo Medio", "bg-yellow-100 text-yellow-800"],
  ["Bajo", "Bajo Riesgo", "bg-green-100 text-green-800"],
] as const;

function Cifra({ valor, texto, clase }: { valor: number; texto: React.ReactNode; clase: string }) {
  return (
    <div className={cn("rounded-lg p-4 text-center", clase)}>
      <div className="text-2xl font-bold">{valor}</div>
      <div className="mt-1 flex items-center justify-center gap-2 text-sm text-slate-700">{texto}</div>
    </div>
  );
}

export function Estadisticas({ oficinas }: { oficinas: Oficina[] }) {
  const { reglas } = useEntorno();
  const evaluaciones = oficinas.map((o) => o.evaluacion).filter((e): e is Evaluacion => e !== null);
  const deNivel = (cual: "total" | "residual", nivel: string) => evaluaciones.filter((e) => e[cual].nivel === nivel).length;
  const deTipo = (tipo: CodigoTipo) => evaluaciones.reduce((suma, e) => suma + e.conteo[tipo], 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-2xl"><h2>Estadísticas de Seguridad</h2></CardTitle>
        <CardDescription>Resumen de los indicadores de seguridad de todas las oficinas</CardDescription>
      </CardHeader>
      <CardContent className="space-y-8">
        {(["total", "residual"] as const).map((cual) => (
          <section key={cual}>
            <h3 className="mb-2 text-lg font-medium">
              {cual === "total" ? "Distribución de Riesgo" : "Con los controles que ya tienen"}
            </h3>
            <div className="grid grid-cols-3 gap-2 sm:gap-4">
              {NIVELES.map(([nivel, texto, clase]) => (
                <Cifra key={nivel} valor={deNivel(cual, nivel)} texto={texto} clase={clase} />
              ))}
            </div>
          </section>
        ))}
        <section>
          <h3 className="mb-2 text-lg font-medium">Oficinas por Evaluar</h3>
          <Cifra valor={oficinas.length - evaluaciones.length} texto="Pendientes de Evaluación" clase="bg-gray-100" />
        </section>
        <section>
          <h3 className="mb-2 text-lg font-medium">Total de POIs Identificados</h3>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-4">
            {reglas.tipos.map(({ codigo, nombre }) => (
              <Cifra key={codigo} valor={deTipo(codigo)} texto={<><Casilla tipo={codigo} /> {nombre}</>} clase="border" />
            ))}
          </div>
        </section>
      </CardContent>
    </Card>
  );
}
