// Textos y filtros de los enlaces compartidos. Los usan la pantalla Compartir, el reporte, el Excel y
// el PDF: así todos dicen lo mismo.
import dayjs from 'dayjs';

export const fechaHora = (fecha) =>
  fecha
    ? new Date(fecha).toLocaleString('es-HN', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      })
    : '—';

export const falta = (fecha) => {
  const minutos = Math.max(1, dayjs(fecha).diff(dayjs(), 'minute'));
  if (minutos < 60) return `${minutos} min`;
  const horas = Math.floor(minutos / 60);
  if (horas < 48) return `${horas} h`;
  return `${Math.floor(horas / 24)} días`;
};

export const nombreDe = (share) => share.name || share.emails[0] || 'Enlace sin nombre';

export const ESTADOS = {
  active: 'Activo',
  expired: 'Venció',
  removed: 'Quitado',
};

// El id puede repetirse (0 en los enlaces viejos): con la fecha ya no.
export const claveDe = (share) => `${share.id}-${share.created}-${share.objectId ?? ''}`;

// El mes en que se creó, en la hora de quien mira: «2026-12».
export const mesDe = (share) => (share.created ? dayjs(share.created).format('YYYY-MM') : '');

export const nombreMes = (mes) => {
  const texto = new Date(`${mes}-15T12:00:00`).toLocaleDateString('es-HN', {
    month: 'long',
    year: 'numeric',
  });
  return texto.charAt(0).toUpperCase() + texto.slice(1);
};

// Sin tildes ni mayúsculas: «mecanico» encuentra «El mecánico».
const normalizar = (texto) => texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export const SIN_FILTROS = { texto: '', mes: '', estado: '', vehiculo: '', cuenta: '' };

// `nombres`: correo → nombre de la persona enlazada, para encontrarla también por su nombre.
export const filtrar = (shares, { texto, mes, estado, vehiculo, cuenta }, nombres) => {
  const buscado = normalizar(texto.trim());
  return shares.filter(
    (share) =>
      (!mes || mesDe(share) === mes) &&
      (!estado || share.status === estado) &&
      (!vehiculo || share.objectName === vehiculo) &&
      (!cuenta || share.ownerName === cuenta) &&
      (!buscado ||
        normalizar(
          [
            share.name || '',
            ...share.emails.flatMap((e) => [e, nombres.get(e.toLowerCase()) || '']),
          ].join(' '),
        ).includes(buscado)),
  );
};

export const describirFiltros = ({ texto, mes, estado, vehiculo, cuenta }) =>
  [
    vehiculo && `Vehículo o grupo: ${vehiculo}`,
    cuenta && `Compartido por: ${cuenta}`,
    texto.trim() && `Correo, persona o nombre: «${texto.trim()}»`,
    mes && `Mes: ${nombreMes(mes)}`,
    estado && `Estado: ${ESTADOS[estado]}`,
  ]
    .filter(Boolean)
    .join(' · ') || 'Todos los enlaces del último año';
