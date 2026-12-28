import { AlertCircle, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";

export function Cargando({ texto }: { texto: string }) {
  return (
    <div role="status" className="flex min-h-[60vh] items-center justify-center gap-2 text-muted-foreground">
      <Loader2 className="h-6 w-6 animate-spin" aria-hidden /> {texto}
    </div>
  );
}

export function AvisoError({ mensaje, alCerrar }: { mensaje: string; alCerrar: () => void }) {
  if (!mensaje) return null;
  return (
    <div role="alert" className="mb-4 flex items-center gap-3 rounded-md border border-alto bg-red-50 py-1 pl-4 pr-1 text-sm print:hidden">
      <AlertCircle className="h-4 w-4 shrink-0 text-alto" aria-hidden />
      <span className="grow">{mensaje}</span>
      <Button variant="ghost" size="icon" onClick={alCerrar} aria-label="Cerrar el aviso">
        <X />
      </Button>
    </div>
  );
}
