import type { Oficina } from "../tipos";
import type { Api } from "./index";
import { ErrorApi } from "./error";
import { motor } from "./motor";

const LLAVE = "seguridad-perimetral";
const BASE = process.env.NEXT_PUBLIC_BASE;
const OVERPASS = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter"];

async function leer(): Promise<Oficina[]> {
  const guardadas = localStorage.getItem(LLAVE);
  if (guardadas) return JSON.parse(guardadas);
  const respuesta = await fetch(`${BASE}/ejemplos.json`);
  if (!respuesta.ok) throw new ErrorApi("No se pudieron cargar los ejemplos.");
  return respuesta.json();
}

function guardar(oficinas: Oficina[]) {
  try {
    localStorage.setItem(LLAVE, JSON.stringify(oficinas));
  } catch {
    throw new ErrorApi("El navegador no tiene espacio para guardar. Quite una foto o una oficina.");
  }
}

async function ver(id: string): Promise<Oficina> {
  const oficina = (await leer()).find((o) => o.id === id);
  if (!oficina) throw new ErrorApi("Esa oficina no existe.", 404);
  return oficina;
}

/** Aplica una función del motor, vuelve a evaluar y guarda. */
async function modificar(id: string, funcion: string, ...argumentos: unknown[]): Promise<Oficina> {
  const cambiada = await motor<Oficina>("presentar", await motor(funcion, await ver(id), ...argumentos));
  guardar((await leer()).map((o) => (o.id === id ? cambiada : o)));
  return cambiada;
}

async function buscarLugares(oficina: Oficina): Promise<unknown> {
  if (oficina.lat === null) throw new ErrorApi("Primero hay que ubicar la oficina en el mapa.");
  const consulta = await motor<string>("consulta", oficina.lat, oficina.lng);
  for (const direccion of OVERPASS) {
    try {
      const respuesta = await fetch(direccion, {
        method: "POST",
        body: new URLSearchParams({ data: consulta }),
        signal: AbortSignal.timeout(25_000),
      });
      const lugares = respuesta.ok ? await respuesta.json() : null;
      if (lugares && !lugares.remark) return lugares;
    } catch (error) {
      console.warn("Overpass no respondió en", direccion, error);
    }
  }
  throw new ErrorApi("OpenStreetMap no respondió. Intente de nuevo en un momento.");
}

export const apiNavegador: Api = {
  estado: async () => ({ con_clave: false, con_ia: false }),
  reglas: async () => {
    const respuesta = await fetch(`${BASE}/motor/reglas.json`);
    if (!respuesta.ok) throw new ErrorApi("No se pudieron cargar las reglas.");
    return respuesta.json();
  },
  listar: leer,
  ver,
  crear: async (datos) => {
    const nueva = await motor<Oficina>("presentar", await motor("crear", crypto.randomUUID(), datos));
    guardar([...(await leer()), nueva]);
    return nueva;
  },
  cambiar: (id, cambios) => modificar(id, "cambiar", cambios),
  eliminar: async (id) => guardar((await leer()).filter((o) => o.id !== id)),
  ubicar: (id, lugar) => modificar(id, "mover", lugar.lat, lugar.lng),
  cargarLugares: async (id) => modificar(id, "recargar", await buscarLugares(await ver(id)), new Date().toISOString()),
  agregarPunto: (id, punto) => modificar(id, "agregar_punto", `manual/${crypto.randomUUID()}`, punto),
  cambiarPunto: (id, puntoId, datos) => modificar(id, "cambiar_punto", puntoId, datos),
  quitarPunto: (id, puntoId) => modificar(id, "quitar_punto", puntoId),
  redactar: async () => {
    throw new ErrorApi("La demostración no usa IA.");
  },
};
