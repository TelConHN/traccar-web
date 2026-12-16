// Fondo de la etiqueta de velocidad del mapa: píldora con un velocímetro a la izquierda. Es una sola
// imagen para todas las unidades: el mapa estira su parte lisa al ancho del texto (icon-text-fit).
export const SPEED_IMAGE = 'speed-label';
// La misma en rojo: va por encima del límite de velocidad del vehículo.
export const SPEED_OVER_IMAGE = 'speed-label-over';

const COLORS = { [SPEED_IMAGE]: '#12324a', [SPEED_OVER_IMAGE]: '#c4161c' };

export const isSpeedImage = (id) => Object.hasOwn(COLORS, id);

const WIDTH = 42;
const HEIGHT = 20;
// «speed» de Material Icons (caja de 24).
const GAUGE =
  'M20.38 8.57l-1.23 1.85a8 8 0 0 1-.22 7.58H5.07A8 8 0 0 1 15.58 6.85l1.85-1.23A10 10 0 0 0 3.35 19a2 2 0 0 0 1.72 1h13.85a2 2 0 0 0 1.74-1 10 10 0 0 0-.27-10.44zM10.59 15.41a2 2 0 0 0 2.83 0l5.66-8.49-8.49 5.66a2 2 0 0 0 0 2.83z';

export const addSpeedImage = (map, id) => {
  const ratio = window.devicePixelRatio;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(WIDTH * ratio);
  canvas.height = Math.round(HEIGHT * ratio);
  const context = canvas.getContext('2d');
  context.scale(ratio, ratio);
  // Extremos redondos a mano: roundRect no existe en los teléfonos más viejos.
  const radius = HEIGHT / 2 - 1;
  context.beginPath();
  context.arc(HEIGHT / 2, HEIGHT / 2, radius, Math.PI / 2, Math.PI * 1.5);
  context.arc(WIDTH - HEIGHT / 2, HEIGHT / 2, radius, Math.PI * 1.5, Math.PI / 2);
  context.closePath();
  context.fillStyle = COLORS[id];
  context.fill();
  context.lineWidth = 1.5;
  context.strokeStyle = '#ffffff';
  context.stroke();
  context.translate(6, 3);
  context.scale(14 / 24, 14 / 24);
  context.fillStyle = '#ffffff';
  context.fill(new Path2D(GAUGE));
  map.addImage(id, context.getImageData(0, 0, canvas.width, canvas.height), {
    pixelRatio: ratio,
    stretchX: [[24 * ratio, 30 * ratio]],
    content: [22 * ratio, 2 * ratio, 34 * ratio, 18 * ratio],
  });
};
