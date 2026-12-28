from itertools import pairwise
from math import cos, hypot, radians

METROS_POR_GRADO = 111_320


def a_metros(centro, punto):
    """Posición de `punto` en metros respecto de `centro`; en 200 m la curvatura no se nota."""
    x = (punto[1] - centro[1]) * METROS_POR_GRADO * cos(radians(centro[0]))
    return x, (punto[0] - centro[0]) * METROS_POR_GRADO


def distancia(centro, punto):
    return hypot(*a_metros(centro, punto))


def _mas_cercano_del_tramo(centro, inicio, fin):
    (x1, y1), (x2, y2) = a_metros(centro, inicio), a_metros(centro, fin)
    dx, dy = x2 - x1, y2 - y1
    largo = dx * dx + dy * dy
    avance = 0 if largo == 0 else max(0, min(1, -(x1 * dx + y1 * dy) / largo))
    return inicio[0] + (fin[0] - inicio[0]) * avance, inicio[1] + (fin[1] - inicio[1]) * avance


def punto_mas_cercano(centro, lineas):
    """El punto de unas líneas que queda más cerca del centro: de una calle importa por dónde pasa, no su mitad."""
    candidatos = []
    for linea in lineas:
        if len(linea) == 1:
            candidatos.append(linea[0])
        candidatos += [_mas_cercano_del_tramo(centro, a, b) for a, b in pairwise(linea)]
    return min(candidatos, key=lambda punto: distancia(centro, punto), default=None)
