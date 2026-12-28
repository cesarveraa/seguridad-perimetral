import { ErrorApi } from "./error";

const BASE = process.env.NEXT_PUBLIC_BASE;
const ARCHIVOS = ["__init__.py", "reglas.py", "reglas.json", "geometria.py", "lugares.py", "evaluacion.py", "oficinas.py", "puente.py"];

type Llamar = (nombre: string, argumentos: string) => string;

let cargando: Promise<Llamar> | null = null;

async function cargar(): Promise<Llamar> {
  const { loadPyodide } = (await import(
    /* webpackIgnore: true */ /* turbopackIgnore: true */ `${BASE}/pyodide/pyodide.mjs`
  )) as typeof import("pyodide");
  const [python, textos] = await Promise.all([
    loadPyodide({ indexURL: `${BASE}/pyodide/` }),
    Promise.all(
      ARCHIVOS.map(async (archivo) => {
        const respuesta = await fetch(`${BASE}/motor/${archivo}`);
        if (!respuesta.ok) throw new Error(`Falta ${archivo}`);
        return respuesta.text();
      }),
    ),
  ]);
  python.FS.mkdir("motor");
  ARCHIVOS.forEach((archivo, i) => python.FS.writeFile(`motor/${archivo}`, textos[i]));
  return python.runPython("from motor.puente import llamar; llamar");
}

/** Llama a una función del motor de Python. La primera vez lo descarga (unos 10 MB). */
export async function motor<T>(nombre: string, ...argumentos: unknown[]): Promise<T> {
  cargando ??= cargar();
  let llamar: Llamar;
  try {
    llamar = await cargando;
  } catch (error) {
    cargando = null;
    console.error(error);
    throw new ErrorApi("No se pudo cargar el motor de reglas. Revise la conexión e intente de nuevo.");
  }
  const respuesta = JSON.parse(llamar(nombre, JSON.stringify(argumentos)));
  if (respuesta.error) throw new ErrorApi(respuesta.error);
  return respuesta.valor;
}
