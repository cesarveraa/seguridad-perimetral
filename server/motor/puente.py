"""Entrada para la demostración: el navegador manda y recibe texto JSON."""

import json

from . import lugares, oficinas

FUNCIONES = {
    "consulta": lugares.consulta,
    **{nombre: getattr(oficinas, nombre) for nombre in (
        "crear", "cambiar", "mover", "recargar", "agregar_punto", "cambiar_punto", "quitar_punto", "presentar",
    )},
}


def llamar(nombre, argumentos):
    try:
        return json.dumps({"valor": FUNCIONES[nombre](*json.loads(argumentos))}, ensure_ascii=False)
    except oficinas.DatoInvalido as error:
        return json.dumps({"error": str(error)}, ensure_ascii=False)
