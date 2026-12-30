// Cumplimiento de paradas: de las que el GPS pudo evaluar, en cuántas se detuvo el bus.
//
// Quedan fuera las que no dicen nada del conductor: sin datos, donde ese día no subía nadie y las
// que nunca se evaluaron. Entre estas últimas suelen estar la salida y la llegada: el servidor decide
// una parada cuando ve al bus antes y después de ella, y en las puntas falta uno de los dos lados.

// Sirve igual para un viaje y para un grupo de viajes, que traen los nombres distintos.
const detuvo = (x) => x.seDetuvo ?? x.se_detuvo;
const paso = (x) => x.sinDetenerse ?? x.paso_sin_detenerse;

export const evaluadas = (x) => detuvo(x) + paso(x);

/** De 0 a 1; null si no hubo ninguna parada que evaluar. */
export const cumplimiento = (x) => (evaluadas(x) ? detuvo(x) / evaluadas(x) : null);

export const textoCumplimiento = (x) =>
  cumplimiento(x) === null ? '—' : `${Math.round(cumplimiento(x) * 1000) / 10} %`;

export const NOTA_CUMPLIMIENTO =
  'Cumplimiento: de las paradas que el GPS pudo evaluar, en cuántas se detuvo el bus. No cuentan las paradas sin datos, las que no se evaluaron (suelen ser la salida y la llegada) ni aquellas donde ese día no subía nadie.';
