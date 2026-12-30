// Junta los vehículos que quedan encimados, con las mismas reglas que el mapa principal (el `cluster`
// de MapMarkers, que MapLibre resuelve con supercluster): se parte del nivel de barrio y se va
// alejando de a un nivel; lo que queda a menos de RADIO px de otro se une en el promedio de todos.
//
// Acá los vehículos son botones y no una capa del mapa, por eso no lo puede hacer MapLibre.
import { MercatorCoordinate } from 'maplibre-gl';
import { toMapCoordinates } from '../map/core/mapUtil';

const RADIO = 50;
const TESELA = 512;
/// De este nivel en adelante cada vehículo se ve solo.
export const NIVEL_SUELTOS = 15;

const unir = (grupos, nivel) => {
  const radio = RADIO / (TESELA * 2 ** nivel);
  const usados = new Set();
  return grupos.flatMap((g) => {
    if (usados.has(g)) return [];
    usados.add(g);
    const cerca = grupos.filter(
      (o) => !usados.has(o) && (o.x - g.x) ** 2 + (o.y - g.y) ** 2 <= radio ** 2,
    );
    if (!cerca.length) return [g];
    cerca.forEach((o) => usados.add(o));
    const todos = [g, ...cerca];
    const vehiculos = todos.flatMap((o) => o.vehiculos);
    const promedio = (eje) =>
      todos.reduce((suma, o) => suma + o[eje] * o.vehiculos.length, 0) / vehiculos.length;
    // Se separa al acercar un nivel más que este, que es el último en que siguen juntos.
    return [{ x: promedio('x'), y: promedio('y'), vehiculos, separa: nivel + 1 }];
  });
};

/// Los grupos que se ven en ese nivel de acercamiento: [{ x, y, vehiculos, separa }], uno por
/// vehículo que está solo. `x`, `y` van en coordenadas Mercator.
export const agrupar = (vehiculos, nivel) => {
  let grupos = vehiculos.map((v) => {
    const { x, y } = MercatorCoordinate.fromLngLat(toMapCoordinates(v.lon, v.lat));
    return { x, y, vehiculos: [v] };
  });
  for (let n = NIVEL_SUELTOS - 1; n >= Math.max(0, nivel); n -= 1) grupos = unir(grupos, n);
  return grupos;
};
