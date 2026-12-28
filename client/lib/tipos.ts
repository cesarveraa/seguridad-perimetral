export type CodigoTipo = "PR" | "PN" | "PA" | "Va" | "Ve" | "Inund" | "Desl" | "Aglom";
export type Nivel = "Bajo" | "Medio" | "Alto";

export interface Lugar {
  lat: number;
  lng: number;
}

export interface Punto extends Lugar {
  id: string;
  tipo: CodigoTipo;
  categoria: string;
  nombre: string;
  origen: "osm" | "corregido" | "manual";
}

export interface DatosPunto {
  nombre: string;
  categoria: string;
}

export interface Riesgo {
  amenaza: number;
  neto: number;
  probabilidad: number;
  impacto: number;
  puntaje: number;
  nivel: Nivel;
}

export interface Factor {
  categoria: string;
  tipo: CodigoTipo;
  nombre: string;
  motivo: string;
  cantidad: number;
  cercano: string;
  distancia: number;
  peso: number;
  factor: number;
  extra: number;
  puntos: number;
}

export interface Recomendado {
  codigo: string;
  nombre: string;
  por: string[];
  quita: number;
  baja_impacto: boolean;
  puntaje: number;
  nivel: Nivel;
}

export interface Evaluacion {
  total: Riesgo;
  residual: Riesgo;
  geografico: ("A" | "I" | "D")[];
  apoyo: number;
  salidas: number;
  pocas_salidas: boolean;
  amenazas: Factor[];
  apoyos: Factor[];
  recomendados: Recomendado[];
  conteo: Record<CodigoTipo, number>;
  fuera: number;
  resumen: string;
}

export interface DatosOficina {
  nombre: string;
  direccion: string;
  departamento: string;
  ciudad: string;
  zona: string;
  aforo: number;
  instalaciones: string;
  procesos: string[];
  servicios: string[];
}

export interface Oficina extends DatosOficina {
  id: string;
  controles: string[];
  foto: string | null;
  lat: number | null;
  lng: number | null;
  revisada: string | null;
  puntos: Punto[];
  evaluacion: Evaluacion | null;
}

export type CambiosOficina = Partial<DatosOficina & Pick<Oficina, "controles" | "foto">>;

export interface Reglas {
  radio: number;
  cercania: { hasta: number; factor: number }[];
  varios_desde: number;
  niveles: { hasta: number; nombre: Nivel }[];
  tipos: { codigo: CodigoTipo; nombre: string; amenaza: boolean }[];
  categorias: { codigo: string; tipo: CodigoTipo; nombre: string; motivo: string; peso: number }[];
  controles: { codigo: string; nombre: string; reduce: string[]; impacto: boolean }[];
}
