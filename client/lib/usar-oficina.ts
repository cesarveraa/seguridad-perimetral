"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "./api";
import { mensajeDe } from "./api/error";
import type { Oficina } from "./tipos";

/** La oficina de la pantalla y una sola forma de cambiarla, con el aviso de espera y de error. */
export function useOficina(id: string) {
  const [oficina, setOficina] = useState<Oficina | null>(null);
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState("");

  useEffect(() => {
    let vigente = true;
    api.ver(id).then(
      (encontrada) => vigente && setOficina(encontrada),
      (e) => vigente && setError(mensajeDe(e)),
    );
    return () => {
      vigente = false;
    };
  }, [id]);

  /** Devuelve si salió bien, para que la pantalla sepa si puede limpiar un formulario. */
  const hacer = useCallback(async (tarea: string, cambio: () => Promise<Oficina>) => {
    setOcupado(tarea);
    setError("");
    try {
      setOficina(await cambio());
      return true;
    } catch (e) {
      setError(mensajeDe(e));
      return false;
    } finally {
      setOcupado("");
    }
  }, []);

  return { oficina, error, setError, ocupado, hacer };
}
