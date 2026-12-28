"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, Loader2, Printer, Sparkles, Trash2, UploadCloud } from "lucide-react";
import { AvisoError } from "@/components/avisos";
import { Casilla, FONDO_NIVEL } from "@/components/casilla";
import type { PropsPantalla } from "@/components/con-oficina";
import { useEntorno } from "@/components/entorno";
import { Mapa } from "@/components/mapa-diferido";
import { MatrizRiesgo } from "@/components/matriz-riesgo";
import { TablaCalculo } from "@/components/tabla-calculo";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { mensajeDe } from "@/lib/api/error";
import { prepararFoto } from "@/lib/foto";
import type { Evaluacion, Oficina } from "@/lib/tipos";
import { cn } from "@/lib/utils";

const GEOGRAFICO = {
  A: "aglomeraciones",
  I: "inundaciones",
  D: "deslizamientos",
};

export function Informe({ oficina, error, setError, ocupado, hacer }: PropsPantalla) {
  const { reglas } = useEntorno();
  const { evaluacion } = oficina;

  // El navegador propone el título de la página como nombre del PDF.
  useEffect(() => {
    const anterior = document.title;
    document.title = `Seguridad perimetral - ${oficina.nombre}`;
    return () => {
      document.title = anterior;
    };
  }, [oficina.nombre]);

  if (!evaluacion || oficina.lat === null || oficina.lng === null) {
    return (
      <main className="hoja py-16 text-center">
        <p className="mb-4">Para armar el informe falta ubicar la oficina y cargar los lugares cercanos.</p>
        <Button asChild><Link href={`/mapa/?id=${oficina.id}`}>Ir al mapa</Link></Button>
      </main>
    );
  }

  return (
    <main className="hoja py-6 print:p-0">
      <div className="mb-6 flex flex-wrap justify-between gap-2 print:hidden">
        <Button asChild variant="outline">
          <Link href={`/mapa/?id=${oficina.id}`}><ArrowLeft aria-hidden /> Volver al mapa</Link>
        </Button>
        <Button variant="outline" onClick={() => window.print()}>
          <Printer aria-hidden /> Imprimir o guardar en PDF
        </Button>
      </div>
      <AvisoError mensaje={error} alCerrar={() => setError("")} />

      <div className="space-y-6 print:space-y-3">
        <h1 className="rotulo bg-franja p-4 text-center text-xl text-white md:text-2xl print:p-2">
          Reporte de evaluación seguridad perimetral
        </h1>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3 print:grid-cols-3 print:gap-3">
          <DatosOficina oficina={oficina} />
          <div className="rounded border border-gray-300 p-4 print:p-2">
            <ul className="grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
              {reglas.tipos.map(({ codigo, nombre }) => (
                <li key={codigo} className="flex items-center gap-2" title={nombre}>
                  <Casilla tipo={codigo} />
                  <strong>{codigo}</strong>
                  <span className="sr-only">{nombre}</span>
                  <span className="tabular-nums">{evaluacion.conteo[codigo]}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 border-t pt-3 text-sm">
              <strong>RGeograf = {evaluacion.geografico.join(", ") || "ninguno"}</strong>
              {evaluacion.geografico.length > 0 && `: ${evaluacion.geografico.map((codigo) => GEOGRAFICO[codigo]).join(" y ")}`}
            </p>
          </div>

          <Lista titulo="Procesos críticos" lineas={oficina.procesos} />
          <Lista titulo="Servicios & productos" lineas={oficina.servicios} />
          <div className="space-y-2 rounded border border-gray-300 p-4 print:p-2">
            {([["Riesgo ZC", evaluacion.total], ["Riesgo residual ZC", evaluacion.residual]] as const).map(([rotulo, riesgo]) => (
              <div key={rotulo} className={cn("p-2 text-center", FONDO_NIVEL[riesgo.nivel])}>
                <h2 className="rotulo">{rotulo}</h2>
                <p>{riesgo.nivel}, {riesgo.puntaje} de 25</p>
              </div>
            ))}
          </div>
        </div>

        <section className="entera">
          <h2 className="rotulo mb-2">Mapa de puntos detectados</h2>
          <Mapa
            className="h-[420px] w-full rounded border md:h-[600px]"
            oficina={{ lat: oficina.lat, lng: oficina.lng }}
            radio={reglas.radio}
            puntos={oficina.puntos}
          />
          <p className="mt-1 text-xs text-muted-foreground">
            Lugares tomados de OpenStreetMap el {new Date(oficina.revisada!).toLocaleDateString("es-BO", { dateStyle: "long" })}, con las correcciones hechas a mano.
          </p>
        </section>

        <div className={cn("grid grid-cols-1 gap-6 md:grid-cols-2 print:gap-3", oficina.foto ? "print:grid-cols-2" : "print:grid-cols-1")}>
          <AnalisisGeneral oficina={oficina} evaluacion={evaluacion} setError={setError} />
          <Foto oficina={oficina} ocupado={ocupado} hacer={hacer} setError={setError} />
        </div>

        <section>
          <h2 className="rotulo mb-2">Cómo se calculó</h2>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 print:gap-3">
            <TablaCalculo evaluacion={evaluacion} aforo={oficina.aforo} className="lg:col-span-2" />
            <MatrizRiesgo total={evaluacion.total} residual={evaluacion.residual} />
          </div>
        </section>

        <Controles oficina={oficina} evaluacion={evaluacion} ocupado={ocupado} hacer={hacer} />

        <footer className="border-t pt-3 text-xs text-muted-foreground">
          ZC: zona de control. Pasos de la evaluación perimetral según la Mgr. Ing. Lourdes Peredo Quiroga, Seguridad de Sistemas (SIS 321),
          Universidad Católica Boliviana «San Pablo». Los puntajes y los límites son propios de esta aplicación.
        </footer>
      </div>
    </main>
  );
}

function DatosOficina({ oficina }: { oficina: Oficina }) {
  const datos: [string, React.ReactNode, boolean][] = [
    ["Nombre", oficina.nombre, true],
    ["Dirección", oficina.direccion, true],
    ["Ubicación", `${oficina.lat!.toFixed(6)}, ${oficina.lng!.toFixed(6)}`, true],
    ["Depto.", oficina.departamento, false],
    ["Ciudad", oficina.ciudad, false],
    ["Zona", oficina.zona, false],
    ["Aforo personas", oficina.aforo, false],
    ["Instalaciones", oficina.instalaciones, true],
  ];
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded bg-ficha p-4 md:col-span-2 print:col-span-2 print:gap-y-1 print:p-2">
      {datos.map(([rotulo, valor, ancho]) => (
        <div key={rotulo} className={cn("min-w-0 break-words", ancho && "col-span-2")}>
          <dt className="inline font-bold">{rotulo}:</dt> <dd className="inline">{valor === "" ? "—" : valor}</dd>
        </div>
      ))}
    </dl>
  );
}

function Lista({ titulo, lineas }: { titulo: string; lineas: string[] }) {
  return (
    <section className="rounded bg-aviso p-4 print:p-2">
      <h2 className="rotulo mb-2 text-center">{titulo}</h2>
      {lineas.length ? (
        <ul className="list-inside list-disc text-sm">{lineas.map((linea, i) => <li key={i}>{linea}</li>)}</ul>
      ) : (
        <p className="text-center text-sm">Sin registrar. Se llena al editar la oficina.</p>
      )}
    </section>
  );
}

function AnalisisGeneral({ oficina, evaluacion, setError }: {
  oficina: Oficina;
  evaluacion: Evaluacion;
  setError: (mensaje: string) => void;
}) {
  const { conIa } = useEntorno();
  // Se guarda con el resumen que lo originó: si cambia la evaluación, el texto viejo deja de mostrarse.
  const [redaccion, setRedaccion] = useState({ de: "", texto: "" });
  const [escribiendo, setEscribiendo] = useState(false);

  const redactar = async () => {
    setEscribiendo(true);
    setError("");
    try {
      setRedaccion({ de: evaluacion.resumen, texto: await api.redactar(oficina.id) });
    } catch (e) {
      setError(mensajeDe(e));
    } finally {
      setEscribiendo(false);
    }
  };

  return (
    <section className="entera">
      <h2 className="rotulo mb-2">Análisis general</h2>
      <p className="max-w-prose leading-relaxed">{evaluacion.resumen}</p>
      {redaccion.de === evaluacion.resumen && (
        <div className="mt-4 border-t pt-3">
          <h3 className="mb-1 text-sm font-bold">Redactado con IA a partir de estos datos</h3>
          <p className="max-w-prose whitespace-pre-line leading-relaxed">{redaccion.texto}</p>
        </div>
      )}
      {conIa && (
        <Button variant="outline" className="mt-4 print:hidden" onClick={redactar} disabled={escribiendo}>
          {escribiendo ? <Loader2 className="animate-spin" aria-hidden /> : <Sparkles aria-hidden />}
          {escribiendo ? "Escribiendo…" : "Redactar con IA"}
        </Button>
      )}
    </section>
  );
}

function Foto({ oficina, ocupado, hacer, setError }: Pick<PropsPantalla, "oficina" | "ocupado" | "hacer" | "setError">) {
  const subir = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const archivo = e.target.files?.[0];
    e.target.value = "";
    if (!archivo) return;
    try {
      const foto = await prepararFoto(archivo);
      await hacer("foto", () => api.cambiar(oficina.id, { foto }));
    } catch {
      setError("Ese archivo no se puede abrir como imagen.");
    }
  };

  return (
    <section className={cn("entera", !oficina.foto && "print:hidden")}>
      <h2 className="rotulo mb-2">Foto de la oficina</h2>
      {oficina.foto && (
        // eslint-disable-next-line @next/next/no-img-element -- es una foto local en base64
        <img src={oficina.foto} alt={`Foto de ${oficina.nombre}`} className="mb-3 max-h-80 rounded border object-contain" />
      )}
      <div className="flex gap-2 print:hidden">
        <Button asChild variant={oficina.foto ? "outline" : "default"}>
          <label className="cursor-pointer focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2">
            {ocupado === "foto" ? <Loader2 className="animate-spin" aria-hidden /> : <UploadCloud aria-hidden />}
            {oficina.foto ? "Cambiar Imagen" : "Seleccionar Imagen"}
            <input type="file" accept="image/*" className="sr-only" onChange={subir} disabled={Boolean(ocupado)} />
          </label>
        </Button>
        {oficina.foto && (
          <Button variant="outline" size="icon" aria-label="Quitar la foto" disabled={Boolean(ocupado)}
            onClick={() => hacer("foto", () => api.cambiar(oficina.id, { foto: null }))}>
            <Trash2 className="text-alto" />
          </Button>
        )}
      </div>
    </section>
  );
}

function Controles({ oficina, evaluacion, ocupado, hacer }: Pick<PropsPantalla, "oficina" | "ocupado" | "hacer"> & { evaluacion: Evaluacion }) {
  const { reglas } = useEntorno();
  const marcar = (codigo: string, puesto: boolean) => {
    const controles = puesto ? [...oficina.controles, codigo] : oficina.controles.filter((c) => c !== codigo);
    return hacer("controles", () => api.cambiar(oficina.id, { controles }));
  };

  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2 print:grid-cols-2 print:gap-3">
      <section className="entera">
        <h2 className="rotulo mb-1">Controles existentes</h2>
        <p className="mb-2 text-sm text-muted-foreground print:hidden">Marque los que la oficina ya tiene; el riesgo residual se recalcula.</p>
        <ul className="rounded border text-sm">
          {reglas.controles.map(({ codigo, nombre }) => {
            const puesto = oficina.controles.includes(codigo);
            return (
              <li key={codigo} className={cn("border-t first:border-t-0", !puesto && "print:hidden")}>
                <label className="flex min-h-11 cursor-pointer items-center gap-3 px-4 print:min-h-0 print:py-1">
                  <input type="checkbox" className="h-4 w-4 accent-primary" checked={puesto} disabled={Boolean(ocupado)}
                    onChange={(e) => marcar(codigo, e.target.checked)} />
                  {nombre}
                </label>
              </li>
            );
          })}
        </ul>
        {!oficina.controles.length && <p className="hidden text-sm print:block">Ninguno registrado.</p>}
      </section>
      <section className="entera">
        <h2 className="rotulo mb-1">Controles recomendados</h2>
        <p className="mb-2 text-sm text-muted-foreground print:hidden">Primero los que más bajan el riesgo de esta oficina.</p>
        {evaluacion.recomendados.length ? (
          <ol className="rounded border text-sm">
            {evaluacion.recomendados.map((r) => (
              <li key={r.codigo} className="flex items-center gap-3 border-t px-4 py-2 first:border-t-0 print:py-1">
                <div className="grow">
                  <p className="font-medium">{r.nombre}</p>
                  <p className="text-muted-foreground">
                    {[r.por.length && `Por: ${r.por.join(", ").toLowerCase()}.`, r.baja_impacto && "Reduce el daño si algo ocurre."].filter(Boolean).join(" ")}
                  </p>
                </div>
                <span className={cn("shrink-0 rounded px-2 py-1 text-xs font-bold", FONDO_NIVEL[r.nivel])}>
                  {r.nivel} · {r.puntaje}
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm">Con lo registrado, ningún otro control de la lista baja el riesgo.</p>
        )}
      </section>
    </div>
  );
}
