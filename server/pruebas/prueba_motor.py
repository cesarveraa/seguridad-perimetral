import json
from pathlib import Path

import pytest

from motor import lugares, oficinas, puente
from motor.evaluacion import evaluar
from motor.geometria import METROS_POR_GRADO, distancia, punto_mas_cercano
from motor.reglas import CATEGORIAS, CONTROLES, REGLAS, TIPOS

CENTRO = (-16.5, -68.13)


def al_norte(metros):
    return round(CENTRO[0] + metros / METROS_POR_GRADO, 7)


def punto(categoria, metros, nombre="Lugar"):
    return {
        "id": f"{categoria}-{metros}-{nombre}", "tipo": CATEGORIAS[categoria]["tipo"], "categoria": categoria,
        "nombre": nombre, "lat": al_norte(metros), "lng": CENTRO[1], "origen": "manual",
    }


CALLES = [punto("via_acceso", 20, "Avenida"), punto("via_salida", 30, "Pasaje")]


def oficina(*puntos, aforo=40, controles=()):
    creada = oficinas.crear("1", {"nombre": "Prueba", "aforo": aforo, "controles": list(controles)})
    return {**oficinas.mover(creada, *CENTRO), "puntos": [*CALLES, *puntos], "revisada": "hoy"}


def prueba_las_reglas_son_coherentes():
    assert set(TIPOS) == {categoria["tipo"] for categoria in REGLAS["categorias"]}
    amenazas = {c["codigo"] for c in REGLAS["categorias"] if TIPOS[c["tipo"]]["amenaza"]}
    cubiertas = {codigo for control in REGLAS["controles"] for codigo in control["reduce"]}
    assert cubiertas == amenazas
    assert REGLAS["cercania"][-1]["hasta"] == REGLAS["radio"]
    assert REGLAS["niveles"][-1]["hasta"] == 25
    assert REGLAS["categorias"][-1]["codigo"] == "neutro"
    valores = {v for c in REGLAS["categorias"] for vs in c["etiquetas"].values() for v in vs} - {"*", "yes"}
    calles = {v for c in REGLAS["categorias"] if c["tipo"] in ("Va", "Ve") for v in c["etiquetas"]["highway"]}
    assert valores - calles == set(REGLAS["nombres"])


@pytest.mark.parametrize("etiquetas, esperada", [
    ({"amenity": "bank"}, "financiera"),
    ({"amenity": "fuel", "shop": "convenience"}, "combustible"),
    ({"amenity": "police"}, "autoridad"),
    ({"amenity": "school"}, "educacion"),
    ({"highway": "primary"}, "via_acceso"),
    ({"highway": "pedestrian"}, "via_salida"),
    ({"shop": "bakery"}, "neutro"),
    ({"natural": "tree"}, None),
])
def prueba_clasifica_por_etiquetas(etiquetas, esperada):
    categoria, _ = lugares.clasificar(etiquetas)
    assert (categoria and categoria["codigo"]) == esperada


def prueba_de_una_calle_cuenta_el_tramo_mas_cercano():
    calle = [(al_norte(100), CENTRO[1] - 0.01), (al_norte(100), CENTRO[1] + 0.01)]
    assert distancia(CENTRO, punto_mas_cercano(CENTRO, [calle])) == pytest.approx(100, abs=0.1)


def prueba_lee_la_respuesta_de_openstreetmap():
    def nodo(numero, metros, **etiquetas):
        return {"type": "node", "id": numero, "lat": al_norte(metros), "lon": CENTRO[1], "tags": etiquetas}

    def calle(numero, metros):
        extremos = [{"lat": al_norte(metros), "lon": CENTRO[1] - 0.001}, {"lat": al_norte(metros), "lon": CENTRO[1]}]
        return {"type": "way", "id": numero, "geometry": extremos, "tags": {"highway": "primary", "name": "Av. Uno"}}

    respuesta = {"elements": [
        nodo(1, 150, amenity="police"), nodo(2, 40, amenity="bank", name="Banco"),
        nodo(3, 60, amenity="bank", name="BANCO"),
        nodo(4, 250, amenity="bar", name="Lejos"), nodo(5, 10, shop="bakery"), calle(6, 120), calle(7, 80),
        {"type": "relation", "id": 8, "tags": {"waterway": "river", "name": "Río"},
         "members": [{"type": "way", "geometry": [None, {"lat": al_norte(180), "lon": CENTRO[1]}]}]},
    ]}
    leidos = lugares.leer(respuesta, *CENTRO)
    assert [(p["id"], p["nombre"], p["tipo"]) for p in leidos] == [
        ("node/2", "Banco", "PN"), ("way/7", "Av. Uno", "Va"),
        ("node/1", "Policía", "PN"), ("relation/8", "Río", "Inund"),
    ]


def prueba_la_consulta_cubre_todas_las_reglas():
    texto = lugares.consulta(*CENTRO)
    assert "around:200,-16.500000,-68.130000" in texto
    for categoria in REGLAS["categorias"]:
        assert all(f'["{clave}"' in texto for clave in categoria["etiquetas"])


@pytest.mark.parametrize("metros, puntos", [(50, 6), (51, 4), (100, 4), (101, 2), (200, 2)])
def prueba_la_cercania_multiplica_el_peso(metros, puntos):
    assert evaluar(oficina(punto("alcohol", metros)))["total"]["amenaza"] == puntos


def prueba_fuera_del_radio_no_cuenta():
    evaluacion = evaluar(oficina(punto("combustible", 230)))
    assert (evaluacion["total"]["amenaza"], evaluacion["fuera"]) == (0, 1)


def prueba_repetir_la_categoria_suma_uno_y_no_mas():
    def amenaza(cantidad):
        return evaluar(oficina(*[punto("alcohol", 40, f"Cajero {n}") for n in range(cantidad)]))["total"]["amenaza"]

    assert [amenaza(n) for n in (1, 2, 3, 30)] == [6, 6, 7, 7]


def prueba_cuenta_completa_a_mano():
    # Amenaza: gas a 40 m (3×3=9) y bar a 90 m (2×2=4) = 13. Apoyo: bomberos a 150 m (3×1=3), que resta 1.
    # Neto 12 → probabilidad 4. Aforo 80 → impacto 3. 4×3 = 12, Medio.
    puntos = [punto("combustible", 40), punto("alcohol", 90), punto("bomberos", 150)]
    evaluacion = evaluar(oficina(*puntos, aforo=80))
    assert evaluacion["total"] == {
        "amenaza": 13, "neto": 12, "probabilidad": 4, "impacto": 3, "puntaje": 12, "nivel": "Medio",
    }
    assert evaluacion["residual"] == evaluacion["total"]
    # CCTV y guardias cubren el bar: 4 → 1. Incendios cubre el gas: 9 → 5, y baja el impacto a 2.
    con_controles = evaluar(oficina(*puntos, aforo=80, controles=["cctv", "guardias", "incendios"]))
    assert con_controles["total"] == evaluacion["total"]
    assert con_controles["residual"] == {
        "amenaza": 6, "neto": 5, "probabilidad": 2, "impacto": 2, "puntaje": 4, "nivel": "Bajo",
    }


def prueba_pocas_salidas_suben_el_impacto():
    con_dos = oficina()
    con_una = {**con_dos, "puntos": con_dos["puntos"][:1]}
    assert (evaluar(con_dos)["total"]["impacto"], evaluar(con_una)["total"]["impacto"]) == (2, 3)


def prueba_riesgo_geografico():
    # A: aglomeraciones, I: inundaciones, D: deslizamientos.
    assert evaluar(oficina(punto("alcohol", 40)))["geografico"] == []
    puntos = [punto("inundacion", 90), punto("aglomeracion", 40), punto("deslizamiento", 230)]
    assert evaluar(oficina(*puntos))["geografico"] == ["A", "I"]
    assert evaluar(oficina(punto("deslizamiento", 190)))["geografico"] == ["D"]


def prueba_un_control_nunca_sube_el_riesgo():
    for categoria in REGLAS["categorias"]:
        base = oficina(punto(categoria["codigo"], 40), punto("alcohol", 90), aforo=200)
        sin_nada = evaluar(base)["residual"]["puntaje"]
        for control in CONTROLES:
            assert evaluar({**base, "controles": [control]})["residual"]["puntaje"] <= sin_nada


def prueba_recomienda_solo_lo_que_falta_y_sirve():
    recomendados = evaluar(oficina(punto("inundacion", 40), aforo=5, controles=["evacuacion"]))["recomendados"]
    assert [r["codigo"] for r in recomendados] == ["drenaje"]
    puntajes = [r["puntaje"] for r in evaluar(oficina(punto("combustible", 40), punto("alcohol", 40)))["recomendados"]]
    assert puntajes == sorted(puntajes)


def prueba_mover_conserva_solo_lo_agregado_a_mano():
    base = oficina()
    origenes = ("osm", "corregido", "manual")
    base["puntos"] = [{**punto("alcohol", 40), "origen": origen, "id": origen} for origen in origenes]
    movida = oficinas.mover(base, -17.0, -66.0)
    assert ([p["id"] for p in movida["puntos"]], movida["revisada"]) == (["manual"], None)
    assert oficinas.mover(base, *CENTRO) is base


def prueba_recargar_no_pisa_las_correcciones():
    respuesta = {"elements": [
        {"type": "node", "id": 1, "lat": al_norte(40), "lon": CENTRO[1], "tags": {"amenity": "bar", "name": "Café"}},
        {"type": "node", "id": 2, "lat": al_norte(50), "lon": CENTRO[1], "tags": {"amenity": "bank", "name": "Banco"}},
    ]}
    base = oficinas.recargar({**oficina(), "puntos": []}, respuesta, "ayer")
    corregida = oficinas.cambiar_punto(base, "node/1", {"nombre": "Café", "categoria": "neutro"})
    otra_vez = oficinas.recargar(corregida, respuesta, "hoy")
    assert {p["id"]: (p["tipo"], p["origen"]) for p in otra_vez["puntos"]} == {
        "node/1": ("PN", "corregido"), "node/2": ("PN", "osm"),
    }


def prueba_el_puente_responde_json_y_explica_los_errores():
    assert json.loads(puente.llamar("crear", '["1", {"nombre": "Ñuñoa"}]'))["valor"]["nombre"] == "Ñuñoa"
    assert "nombre" in json.loads(puente.llamar("crear", '["1", {"nombre": " "}]'))["error"]


def prueba_los_ejemplos_de_la_demostracion_estan_al_dia():
    ruta = Path(__file__).parents[2] / "client/public/ejemplos.json"
    for ejemplo in json.loads(ruta.read_text(encoding="utf-8")):
        assert oficinas.presentar(ejemplo) == ejemplo, "Correr: python -m herramientas.hacer_ejemplos"
