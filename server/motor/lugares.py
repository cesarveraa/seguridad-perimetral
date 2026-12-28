"""Pide los lugares a OpenStreetMap (Overpass) y los clasifica con las reglas."""

from .geometria import distancia, punto_mas_cercano
from .reglas import RADIO, REGLAS


def consulta(lat, lng):
    valores_por_clave = {}
    for categoria in REGLAS["categorias"]:
        for clave, valores in categoria["etiquetas"].items():
            valores_por_clave.setdefault(clave, set()).update(valores)

    filtros = []
    for clave, valores in sorted(valores_por_clave.items()):
        filtro = f'["{clave}"]' if "*" in valores else f'["{clave}"~"^({"|".join(sorted(valores))})$"]'
        filtros.append(f"nwr(around:{RADIO},{lat:.6f},{lng:.6f}){filtro};")
    return f"[out:json][timeout:20];({''.join(filtros)});out tags geom;"


def clasificar(etiquetas):
    """Categoría y valor que la decidió. Gana la primera de la lista, por eso `neutro` va al final."""
    for categoria in REGLAS["categorias"]:
        for clave, valores in categoria["etiquetas"].items():
            valor = etiquetas.get(clave)
            if valor and (valor in valores or "*" in valores):
                return categoria, valor
    return None, None


def _lineas(elemento):
    if elemento["type"] == "node":
        return [[(elemento["lat"], elemento["lon"])]]
    partes = [elemento] if elemento["type"] == "way" else elemento.get("members", [])
    lineas = []
    for parte in partes:
        if "geometry" in parte:
            lineas.append([(p["lat"], p["lon"]) for p in parte["geometry"] if p])
        elif "lat" in parte:
            lineas.append([(parte["lat"], parte["lon"])])
    return lineas


def leer(respuesta, lat, lng):
    """Convierte la respuesta de Overpass en puntos, del más cercano al más lejano."""
    centro = (lat, lng)
    puntos = {}
    for elemento in respuesta.get("elements", []):
        etiquetas = elemento.get("tags", {})
        categoria, valor = clasificar(etiquetas)
        if not categoria:
            continue
        nombre = etiquetas.get("name") or etiquetas.get("operator")
        # Sin nombre, una calle o un local neutro no dicen nada en el informe.
        if not nombre and categoria["codigo"] in ("neutro", "via_acceso", "via_salida"):
            continue
        lugar = punto_mas_cercano(centro, _lineas(elemento))
        if not lugar or distancia(centro, lugar) > RADIO:
            continue
        identificador = f"{elemento['type']}/{elemento['id']}"
        punto = {
            "id": identificador,
            "tipo": categoria["tipo"],
            "categoria": categoria["codigo"],
            "nombre": nombre or REGLAS["nombres"].get(valor) or categoria["nombre"],
            "lat": round(lugar[0], 6),
            "lng": round(lugar[1], 6),
            "origen": "osm",
        }
        # Una calle viene en varios tramos y un local puede estar como punto y como edificio.
        clave = (categoria["codigo"], nombre.casefold()) if nombre else identificador
        if clave not in puntos or distancia(centro, lugar) < distancia(centro, _lugar(puntos[clave])):
            puntos[clave] = punto
    return sorted(puntos.values(), key=lambda punto: distancia(centro, _lugar(punto)))


def _lugar(punto):
    return punto["lat"], punto["lng"]


