"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { Cargando } from "@/components/avisos";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api";
import { ErrorApi, mensajeDe } from "@/lib/api/error";
import { recordarClave } from "@/lib/api/servidor";
import type { Reglas } from "@/lib/tipos";

interface DatosEntorno {
  reglas: Reglas;
  conIa: boolean;
}

const Contexto = createContext<DatosEntorno | null>(null);

export function useEntorno(): DatosEntorno {
  const datos = useContext(Contexto);
  if (!datos) throw new Error("Falta <Entorno>");
  return datos;
}

/** Trae las reglas una sola vez y, si el servidor pide clave, la solicita antes de mostrar nada. */
export function Entorno({ children }: { children: React.ReactNode }) {
  const [datos, setDatos] = useState<DatosEntorno | null>(null);
  const [pideClave, setPideClave] = useState(false);
  const [error, setError] = useState("");

  const entrar = useCallback(async (claveEscrita: boolean) => {
    try {
      const [estado, reglas] = await Promise.all([api.estado(), api.reglas()]);
      setDatos({ reglas, conIa: estado.con_ia });
    } catch (e) {
      const sinClave = e instanceof ErrorApi && e.codigo === 401;
      setPideClave(sinClave);
      setError(sinClave && !claveEscrita ? "" : mensajeDe(e));
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- solo cambia el estado cuando responde la API
    void entrar(false);
  }, [entrar]);

  if (datos) return <Contexto value={datos}>{children}</Contexto>;

  if (pideClave) {
    return (
      <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-4">
        <h1 className="mb-6 text-2xl font-bold">Sistema de Seguridad Perimetral</h1>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            recordarClave(String(new FormData(e.currentTarget).get("clave")));
            void entrar(true);
          }}
        >
          <Label htmlFor="clave">Clave de acceso</Label>
          <Input id="clave" name="clave" type="password" required autoComplete="current-password" className="mt-1" />
          {error && <p role="alert" className="mt-2 text-sm text-alto">{error}</p>}
          <Button className="mt-4 w-full">Entrar</Button>
        </form>
      </main>
    );
  }

  if (!error) return <Cargando texto="Cargando…" />;
  return (
    <main className="hoja py-16 text-center">
      <p role="alert" className="mb-4">{error}</p>
      <Button variant="outline" onClick={() => { setError(""); void entrar(false); }}>Reintentar</Button>
    </main>
  );
}
