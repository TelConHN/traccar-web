// Los dibujos de Rutas y Transporte: qué es cada cosa sin tener que leerlo.
//
// Son SVG propios y no fotos: pesan poco, se ven nítidos en cualquier pantalla y llevan el mismo bus
// amarillo del mapa. Los colores son fijos porque es un dibujo, no un control: se ve igual con el
// tema claro y con el oscuro. Todos van con `aria-hidden`: el texto de al lado ya lo dice.
import { Box } from '@mui/material';
import { keyframes } from '@mui/material/styles';
import { AMARILLO, AZUL_CAMINO, OSCURO } from './colores';

const PIEL = ['#f2b38a', '#c98659', '#e8a27a', '#8d5a3b'];

const Rueda = ({ x }) => (
  <>
    <circle cx={x} cy="57" r="8.5" fill={OSCURO} />
    <circle cx={x} cy="57" r="3.5" fill="#cfcfd4" />
  </>
);

const Bus = ({ gente = 3 }) => (
  <g>
    <ellipse cx="60" cy="61" rx="54" ry="4" fill="#000" opacity=".28" />
    <path
      d="M8 18q0-10 10-10h78q11 0 14 11l4 17v18q0 4-4 4H12q-4 0-4-4z"
      fill={AMARILLO}
      stroke={OSCURO}
      strokeOpacity=".35"
    />
    <path d="M8 40h106v14q0 4-4 4H12q-4 0-4-4z" fill="#000" opacity=".13" />
    <path d="M8 44h106" stroke={OSCURO} strokeWidth="3" />
    {PIEL.map((piel, i) => (
      <g key={piel} transform={`translate(${i * 19} 0)`}>
        <rect x="14" y="15" width="16" height="17" rx="3" fill="#24333f" />
        {i < gente && (
          <>
            <circle cx="22" cy="26" r="4.6" fill={piel} />
            <path d="M15 32q7-6 14 0z" fill="#fff" />
          </>
        )}
      </g>
    ))}
    <path d="M92 15h7q6 0 8 6l3 11H92z" fill="#9ed4ee" />
    <Rueda x={29} />
    <Rueda x={90} />
    <rect x="109" y="39" width="5" height="6" rx="2" fill="#fff6c9" />
  </g>
);

const Camion = () => (
  <g>
    <ellipse cx="60" cy="61" rx="54" ry="4" fill="#000" opacity=".28" />
    <rect
      x="6"
      y="8"
      width="70"
      height="48"
      rx="4"
      fill="#f4f4f5"
      stroke={OSCURO}
      strokeOpacity=".35"
    />
    <path d="M6 44h70v8q0 4-4 4H10q-4 0-4-4z" fill="#c9c9cf" />
    <path d="M79 20h16q6 0 9 6l6 12q2 3 2 6v12H79z" fill={AMARILLO} />
    <path d="M84 25h10q4 0 6 4l5 9H84z" fill="#24333f" />
    <Rueda x={27} />
    <Rueda x={94} />
    <path d="M28 20h26v20H28z" fill="#d9a066" />
    <path d="M38 20h6v20h-6z" fill="#b97f45" />
  </g>
);

const Persona = ({ x, y, ropa, escala = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${escala})`}>
    <path d="M-15 36q0-20 15-20t15 20z" fill={ropa} />
    <circle cy="4" r="10" fill="#d99a6c" />
    <path d="M-10 3q0-12 10-12t10 12q-5-6-10-6t-10 6z" fill="#3b2415" />
  </g>
);

const Pin = ({ x, y }) => (
  <g transform={`translate(${x} ${y})`}>
    <path d="M0-30a13 13 0 0 1 13 13Q13-9 0 4-13-9-13-17A13 13 0 0 1 0-30z" fill="#d8433a" />
    <circle cy="-17" r="5" fill="#fff" />
  </g>
);

/// El vehículo de una tarjeta: bus con gente adentro, o camión con su carga.
export const Vehiculo = ({ tipo = 'bus', gente = 3, ancho = 88, sx }) => (
  <Box
    component="svg"
    viewBox="0 0 120 68"
    aria-hidden="true"
    sx={{ width: ancho, height: 'auto', flexShrink: 0, display: 'block', ...sx }}
  >
    {tipo === 'camion' ? <Camion /> : <Bus gente={gente} />}
  </Box>
);

const TAREAS = {
  persona: (
    <>
      <Persona x={36} y={30} ropa="#6fb7e8" escala={1.2} />
      <g transform="translate(62 14) scale(.8)">
        <Bus gente={2} />
      </g>
    </>
  ),
  conductor: (
    <>
      <Persona x={36} y={30} ropa="#ff9d76" escala={1.2} />
      <Persona x={124} y={30} ropa="#59b978" escala={1.2} />
      <path
        d="M62 32h34m-9-8 9 8-9 8M98 56H64m9-8-9 8 9 8"
        stroke={AZUL_CAMINO}
        strokeWidth="5"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  ),
  telefono: (
    <>
      <rect
        x="56"
        y="4"
        width="48"
        height="78"
        rx="9"
        fill="#101012"
        stroke="#8b8b92"
        strokeWidth="3"
      />
      <rect x="62" y="12" width="36" height="42" rx="3" fill="#efe9df" />
      <path d="M66 48q6-20 14-14t14-16" stroke={AZUL_CAMINO} strokeWidth="4" fill="none" />
      <circle cx="80" cy="34" r="6" fill={AMARILLO} stroke={OSCURO} strokeWidth="2" />
      <rect x="62" y="59" width="36" height="14" rx="4" fill={AMARILLO} />
      <Persona x={28} y={38} ropa="#b48be0" />
      <Persona x={132} y={38} ropa="#6fb7e8" escala={0.85} />
    </>
  ),
  camino: (
    <>
      <path
        d="M14 70q26-2 34-24t34-16 26 22 38-30"
        stroke={AZUL_CAMINO}
        strokeWidth="7"
        fill="none"
        strokeLinecap="round"
      />
      {[
        [14, 70],
        [60, 31],
        [104, 50],
        [146, 22],
      ].map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r="8" fill="#fff" stroke={OSCURO} strokeWidth="4" />
      ))}
    </>
  ),
  entrega: (
    <>
      <g transform="translate(4 16) scale(.82)">
        <Camion />
      </g>
      <g transform="translate(134 60) scale(1.35)">
        <Pin x={0} y={0} />
      </g>
    </>
  ),
  repetir: (
    <>
      <path
        d="M44 44a36 36 0 0 1 64-20M116 40a36 36 0 0 1-64 20"
        stroke={AZUL_CAMINO}
        strokeWidth="7"
        fill="none"
        strokeLinecap="round"
      />
      <path d="M112 8v20H92zM48 76V56h20z" fill={AZUL_CAMINO} />
      <g transform="translate(56 27) scale(.4)">
        <Camion />
      </g>
    </>
  ),
  buscar: (
    <>
      <g transform="translate(6 14) scale(.82)">
        <Camion />
      </g>
      <circle cx="122" cy="34" r="18" fill="#fff" stroke={OSCURO} strokeWidth="6" />
      <path d="m135 48 14 16" stroke={OSCURO} strokeWidth="8" strokeLinecap="round" />
      <path
        d="m114 34 6 6 10-12"
        stroke={AZUL_CAMINO}
        strokeWidth="5"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  ),
};

/// El dibujo de una tarea del botón «+»: `cual` es una clave de TAREAS.
export const DibujoTarea = ({ cual }) => (
  <Box
    component="svg"
    viewBox="0 0 160 84"
    aria-hidden="true"
    sx={{ width: '100%', height: 84, display: 'block' }}
  >
    {TAREAS[cual]}
  </Box>
);

const CIRCUITO = 'M60 98V52q0-20 20-20h180q20 0 20 20v46q0 20-20 20H80q-20 0-20-20z';
const vuelta = keyframes({ to: { offsetDistance: '100%' } });
const turno = keyframes({ '0%': { opacity: 1 }, '50%, 100%': { opacity: 0 } });

const Escena = ({ children }) => (
  <Box
    component="svg"
    viewBox="0 0 340 150"
    preserveAspectRatio="xMidYMid slice"
    aria-hidden="true"
    sx={{ width: '100%', height: 'auto', display: 'block' }}
  >
    {children}
  </Box>
);

/// Transporte: el bus da siempre la misma vuelta.
export const EscenaFija = () => (
  <Escena>
    <rect width="340" height="150" fill="#dfe9d8" />
    <path d="M0 60h340M120 0v150M240 0v150" stroke="#fff" strokeWidth="12" />
    <path d={CIRCUITO} fill="none" stroke={AZUL_CAMINO} strokeWidth="7" />
    {[
      [60, 80],
      [150, 32],
      [280, 76],
      [180, 118],
    ].map(([x, y]) => (
      <circle key={x} cx={x} cy={y} r="9" fill="#fff" stroke={OSCURO} strokeWidth="4" />
    ))}
    <Box
      component="g"
      sx={{
        offsetPath: `path('${CIRCUITO}')`,
        offsetRotate: '0deg',
        offsetDistance: '22%',
        '@media (prefers-reduced-motion: no-preference)': {
          animation: `${vuelta} 7s linear infinite`,
        },
      }}
    >
      <g transform="translate(-27 -24) scale(.45)">
        <Bus gente={4} />
      </g>
    </Box>
  </Escena>
);

const Dia = ({ nombre, trazo, puntos, espera }) => (
  <Box
    component="g"
    sx={{
      opacity: espera ? 0 : 1,
      '@media (prefers-reduced-motion: no-preference)': {
        animation: `${turno} 8s step-end infinite`,
        animationDelay: espera ? '-4s' : '0s',
      },
    }}
  >
    <path
      d={trazo}
      fill="none"
      stroke={AZUL_CAMINO}
      strokeWidth="7"
      strokeDasharray="3 11"
      strokeLinecap="round"
    />
    {puntos.map(([x, y]) => (
      <Pin key={x} x={x} y={y} />
    ))}
    <rect x="12" y="12" width="78" height="28" rx="14" fill={OSCURO} />
    <text x="51" y="31" textAnchor="middle" fill="#fff" fontSize="15" fontWeight="700">
      {nombre}
    </text>
  </Box>
);

/// Rutas: el lunes unas direcciones, el martes otras.
export const EscenaCambia = () => (
  <Escena>
    <rect width="340" height="150" fill="#f0e6d2" />
    <path d="M0 74h340M120 0v150M240 0v150" stroke="#fff" strokeWidth="12" />
    <Dia
      nombre="Lunes"
      trazo="M30 120 100 50 190 96 290 34"
      puntos={[
        [100, 50],
        [190, 96],
        [290, 40],
      ]}
    />
    <Dia
      nombre="Martes"
      espera
      trazo="M30 120 150 116 210 40 304 104"
      puntos={[
        [150, 116],
        [210, 42],
        [304, 104],
      ]}
    />
    <g transform="translate(6 92) scale(.5)">
      <Camion />
    </g>
  </Escena>
);
