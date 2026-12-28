"""Calcula el riesgo de una oficina. Cada número del informe sale de aquí con su explicación."""

from .geometria import distancia
from .reglas import CATEGORIAS, CONTROLES, RADIO, REGLAS, TIPOS


def _escalon(valor, limites):
    """1 si no pasa el primer límite, 2 si no pasa el segundo, y así hasta 5."""
    return 1 + sum(valor > limite for limite in limites)


def _nivel(puntaje):
    return next(nivel["nombre"] for nivel in REGLAS["niveles"] if puntaje <= nivel["hasta"])


def _factor(metros):
    return next(tramo["factor"] for tramo in REGLAS["cercania"] if metros <= tramo["hasta"])


def _factores(puntos):
    """Puntos por categoría: cuenta el más cercano, para que una zona mejor mapeada no parezca más peligrosa."""
    por_categoria = {}
    for punto in puntos:
        por_categoria.setdefault(punto["categoria"], []).append(punto)

    factores = []
    for codigo, grupo in por_categoria.items():
        categoria = CATEGORIAS[codigo]
        if not categoria["peso"]:
            continue
        cercano = min(grupo, key=lambda punto: punto["distancia"])
        varios = len(grupo) >= REGLAS["varios_desde"]
        factor = _factor(cercano["distancia"])
        factores.append({
            "categoria": codigo,
            "tipo": categoria["tipo"],
            "nombre": categoria["nombre"],
            "motivo": categoria["motivo"],
            "cantidad": len(grupo),
            "cercano": cercano["nombre"],
            "distancia": cercano["distancia"],
            "peso": categoria["peso"],
            "factor": factor,
            "extra": int(varios),
            "puntos": categoria["peso"] * factor + varios,
        })
    return sorted(factores, key=lambda f: (-f["puntos"], f["distancia"], f["categoria"]))


def _con_controles(amenazas, controles):
    """Puntos de amenaza que quedan: un control que la cubre deja la mitad, dos o más dejan un cuarto."""
    total = 0
    for amenaza in amenazas:
        cubren = sum(amenaza["categoria"] in CONTROLES[c]["reduce"] for c in controles)
        total += -(-amenaza["puntos"] // 2 ** min(cubren, 2))
    return total


def _riesgo(amenaza, apoyo, impacto):
    neto = max(0, amenaza - apoyo // 2)
    probabilidad = _escalon(neto, REGLAS["probabilidad"])
    puntaje = probabilidad * impacto
    return {
        "amenaza": amenaza, "neto": neto, "probabilidad": probabilidad,
        "impacto": impacto, "puntaje": puntaje, "nivel": _nivel(puntaje),
    }


def evaluar(oficina):
    centro = (oficina["lat"], oficina["lng"])
    puntos = [{**p, "distancia": round(distancia(centro, (p["lat"], p["lng"])))} for p in oficina["puntos"]]
    dentro = [punto for punto in puntos if punto["distancia"] <= RADIO]

    factores = _factores(dentro)
    amenazas = [f for f in factores if TIPOS[f["tipo"]]["amenaza"]]
    apoyos = [f for f in factores if f["tipo"] == "PA"]
    amenaza = sum(f["puntos"] for f in amenazas)
    apoyo = sum(f["puntos"] for f in apoyos)

    salidas = len({p["nombre"].casefold() for p in dentro if p["tipo"] in ("Va", "Ve")})
    pocas_salidas = salidas < REGLAS["salidas_minimas"]
    impacto = min(5, _escalon(oficina["aforo"], REGLAS["impacto"]) + pocas_salidas)

    def residual_con(controles):
        baja = sum(CONTROLES[c]["impacto"] for c in controles)
        return _riesgo(_con_controles(amenazas, controles), apoyo, max(1, impacto - baja))

    total = _riesgo(amenaza, apoyo, impacto)
    residual = residual_con(oficina["controles"])

    evaluacion = {
        "total": total,
        "residual": residual,
        "geografico": sorted({TIPOS[f["tipo"]]["geografico"] for f in amenazas if "geografico" in TIPOS[f["tipo"]]}),
        "apoyo": apoyo,
        "salidas": salidas,
        "pocas_salidas": pocas_salidas,
        "amenazas": amenazas,
        "apoyos": apoyos,
        "recomendados": _recomendar(oficina["controles"], amenazas, residual, residual_con),
        "conteo": {codigo: sum(p["tipo"] == codigo for p in dentro) for codigo in TIPOS},
        "fuera": len(puntos) - len(dentro),
    }
    evaluacion["resumen"] = _resumen(oficina, evaluacion)
    return evaluacion


def _recomendar(controles, amenazas, actual, residual_con):
    """Controles que faltan, del que más baja el riesgo al que menos."""
    recomendados = []
    for codigo, control in CONTROLES.items():
        if codigo in controles:
            continue
        con_el = residual_con([*controles, codigo])
        quita = actual["amenaza"] - con_el["amenaza"]
        if not quita and con_el["impacto"] == actual["impacto"]:
            continue
        recomendados.append({
            "codigo": codigo,
            "nombre": control["nombre"],
            "por": [a["nombre"] for a in amenazas if a["categoria"] in control["reduce"]],
            "quita": quita,
            "baja_impacto": con_el["impacto"] < actual["impacto"],
            "puntaje": con_el["puntaje"],
            "nivel": con_el["nivel"],
        })
    return sorted(recomendados, key=lambda r: (r["puntaje"], -r["quita"]))


def _enumerar(textos):
    return textos[0] if len(textos) == 1 else f"{', '.join(textos[:-1])} y {textos[-1]}"


def _resumen(oficina, evaluacion):
    def describir(factor):
        return f"{factor['nombre'].lower()} ({factor['cercano']}, a {factor['distancia']} m)"

    total, residual = evaluacion["total"], evaluacion["residual"]
    frases = []
    if evaluacion["amenazas"]:
        mayores = _enumerar([describir(f) for f in evaluacion["amenazas"][:3]])
        frases.append(f"Lo que más pesa alrededor de la oficina: {mayores}.")
    else:
        frases.append(f"No hay amenazas registradas a menos de {RADIO} metros.")
    if evaluacion["apoyos"]:
        frases.append(f"A favor: {_enumerar([describir(f) for f in evaluacion['apoyos'][:2]])}.")
    else:
        frases.append("No hay bomberos, colegios ni atención médica registrados cerca.")
    if evaluacion["pocas_salidas"]:
        frases.append("Se registran menos de dos calles para salir, y eso agrava una evacuación.")
    frases.append(
        f"Con {oficina['aforo']} personas, el riesgo total es {total['nivel'].lower()} ({total['puntaje']} de 25)."
    )
    cantidad = len(oficina["controles"])
    if cantidad:
        controles = "el control marcado" if cantidad == 1 else f"los {cantidad} controles marcados"
        frases.append(f"Con {controles} queda en {residual['nivel'].lower()} ({residual['puntaje']} de 25).")
    else:
        frases.append("No hay controles marcados, así que el riesgo residual es el mismo.")
    return " ".join(frases)
