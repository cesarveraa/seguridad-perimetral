"""Lo que se pide afuera: los lugares a OpenStreetMap y, si está configurada, el texto a la IA."""

import logging

import httpx

from motor.lugares import consulta

from . import ajustes

registro = logging.getLogger("uvicorn.error")


class SinRespuesta(Exception):
    pass


def buscar_lugares(lat, lng):
    pedido = {"data": consulta(lat, lng)}
    with httpx.Client(timeout=25, headers={"User-Agent": "seguridad-perimetral"}) as cliente:
        for direccion in ajustes.OVERPASS:
            try:
                respuesta = cliente.post(direccion, data=pedido)
                respuesta.raise_for_status()
                lugares = respuesta.json()
            except (httpx.HTTPError, ValueError) as error:
                registro.warning("Overpass no respondió en %s: %s", direccion, error)
                continue
            # Overpass avisa con 200 y un `remark` cuando se le acaba el tiempo a mitad de la búsqueda.
            if "remark" in lugares:
                registro.warning("Overpass cortó la búsqueda en %s: %s", direccion, lugares["remark"])
                continue
            return lugares
    raise SinRespuesta("OpenStreetMap no respondió. Intente de nuevo en un momento.")


def ia_disponible():
    return bool(ajustes.IA_URL and ajustes.IA_MODELO)


def _instrucciones(oficina):
    evaluacion = oficina["evaluacion"]
    amenazas = "\n".join(
        f"- {a['nombre']}: {a['cantidad']}, el más cercano es {a['cercano']} a {a['distancia']} m"
        for a in evaluacion["amenazas"]
    )
    faltan = ", ".join(r["nombre"] for r in evaluacion["recomendados"][:4])
    return (
        "Escribe en español un párrafo de 90 a 130 palabras para el informe de seguridad perimetral de una oficina. "
        "Usa solo estos datos, no inventes lugares, cifras ni controles, y no cambies los niveles de riesgo. "
        "Si hay una foto, di qué se ve en ella que importe para la seguridad. Sin títulos ni listas.\n\n"
        f"Aforo: {oficina['aforo']} personas\n"
        f"Instalaciones: {oficina['instalaciones'] or 'sin datos'}\n"
        f"Riesgo total: {evaluacion['total']['nivel']}. Riesgo residual: {evaluacion['residual']['nivel']}.\n"
        f"Calles para salir: {evaluacion['salidas']}\n"
        f"Amenazas a menos de 200 m:\n{amenazas or '- ninguna registrada'}\n"
        f"Controles que más ayudarían: {faltan or 'ninguno'}"
    )


def redactar(oficina):
    contenido = [{"type": "text", "text": _instrucciones(oficina)}]
    if oficina["foto"]:
        contenido.append({"type": "image_url", "image_url": {"url": oficina["foto"]}})
    try:
        respuesta = httpx.post(
            f"{ajustes.IA_URL}/chat/completions",
            headers={"Authorization": f"Bearer {ajustes.IA_CLAVE}"} if ajustes.IA_CLAVE else {},
            json={
                "model": ajustes.IA_MODELO,
                "temperature": 0.2,
                "messages": [{"role": "user", "content": contenido if oficina["foto"] else contenido[0]["text"]}],
            },
            timeout=90,
        )
        respuesta.raise_for_status()
        texto = (respuesta.json()["choices"][0]["message"]["content"] or "").strip()
    except (httpx.HTTPError, ValueError, KeyError, IndexError) as error:
        registro.warning("La IA no respondió: %s", error)
        raise SinRespuesta("La IA no respondió. El informe por reglas no depende de ella.") from error
    if not texto:
        raise SinRespuesta("La IA devolvió un texto vacío.")
    return texto
