/** Un error con un mensaje que se le puede mostrar a la persona. */
export class ErrorApi extends Error {
  constructor(
    mensaje: string,
    readonly codigo = 0,
  ) {
    super(mensaje);
  }
}

export function mensajeDe(error: unknown): string {
  if (error instanceof ErrorApi) return error.message;
  console.error(error);
  return "Algo falló. Intente de nuevo.";
}
