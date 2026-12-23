// Los primeros pasos de un servicio, para una cuenta que todavía no armó nada. Los usan Rutas y
// Transporte: una sola tarjeta con los pasos en orden, azul lo hecho, amarillo el que toca —el
// único con botón lleno— y el resto en gris, esperando su turno.
//
// Lo hecho lo decide quien llama, con los datos de la cuenta: si se borra lo único que había, el
// paso vuelve a aparecer. Compacta es una tarjeta con el paso que falta, para cuando el servicio
// ya funciona pero queda algo por hacer.
import { Avatar, Box, Button, Paper, Stack, Typography } from '@mui/material';
import CheckIcon from '@mui/icons-material/Check';
import { AMARILLO, OSCURO, camino } from '../rutas/visual';

/// «Empecemos…» o «Te faltan 2 pasos…», según cuántos hay hechos.
export const tituloDePasos = (pasos, primero) => {
  const faltan = pasos.filter((p) => !p.listo).length;
  if (faltan === pasos.length) return primero;
  return `Te ${faltan === 1 ? 'falta 1 paso' : `faltan ${faltan} pasos`} para empezar`;
};

///   pasos: [{ clave, titulo, detalle, listo, accion: { texto, onClick }, saltar?: { texto, onClick } }]
///   icono, etiqueta, titulo, texto, extra: la cabecera (extra va entre el texto y los pasos).
const PrimerosPasos = ({ icono, etiqueta, titulo, texto, extra, pasos, compacta }) => {
  const siguiente = pasos.findIndex((p) => !p.listo);

  if (compacta) {
    if (siguiente < 0) return null;
    const paso = pasos[siguiente];
    return (
      <Paper
        variant="outlined"
        sx={{ p: 2, mt: 2 }}
        component="section"
        aria-label="Primeros pasos"
      >
        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
          Para terminar de configurar · paso {siguiente + 1} de {pasos.length}
        </Typography>
        <Typography sx={{ fontWeight: 600 }}>{paso.titulo}</Typography>
        <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.25 }}>
          {paso.detalle}
        </Typography>
        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', mt: 1.5 }}>
          <Button size="small" variant="outlined" onClick={paso.accion.onClick}>
            Hacerlo ahora
          </Button>
          {paso.saltar && (
            <Button size="small" onClick={paso.saltar.onClick}>
              {paso.saltar.texto}
            </Button>
          )}
        </Stack>
      </Paper>
    );
  }

  return (
    <Box
      sx={{ p: { xs: 2, md: 3 }, maxWidth: 760 }}
      component="section"
      aria-label="Primeros pasos"
    >
      <Stack direction="row" spacing={2} sx={{ alignItems: 'center', mb: 1 }}>
        <Avatar sx={{ bgcolor: 'marca.main', color: 'marca.contrastText', width: 48, height: 48 }}>
          {icono}
        </Avatar>
        <div>
          <Typography variant="overline" sx={{ color: 'text.secondary', lineHeight: 1.4 }}>
            {etiqueta}
          </Typography>
          <Typography variant="h5" component="h1" sx={{ fontWeight: 600 }}>
            {titulo}
          </Typography>
        </div>
      </Stack>
      <Typography sx={{ color: 'text.secondary', mb: 2 }}>{texto}</Typography>
      {extra}

      <Paper variant="outlined" component="ol" sx={{ listStyle: 'none', m: 0, px: 2, py: 0.5 }}>
        {pasos.map((paso, i) => {
          const toca = i === siguiente;
          let circulo = {
            borderColor: 'divider',
            bgcolor: 'background.paper',
            color: 'text.primary',
          };
          if (paso.listo) {
            circulo = { borderColor: camino, bgcolor: camino, color: 'background.paper' };
          } else if (toca) circulo = { borderColor: OSCURO, bgcolor: AMARILLO, color: OSCURO };
          return (
            <Box
              key={paso.clave ?? paso.titulo}
              component="li"
              sx={{
                display: 'grid',
                gridTemplateColumns: '34px minmax(0, 1fr)',
                columnGap: 1.75,
                py: 1.75,
                borderTop: i ? 1 : 0,
                borderColor: 'divider',
              }}
            >
              <Box
                sx={{
                  width: 34,
                  height: 34,
                  borderRadius: '50%',
                  border: 3,
                  boxSizing: 'border-box',
                  display: 'grid',
                  placeItems: 'center',
                  fontWeight: 700,
                  fontSize: 14,
                  ...circulo,
                }}
              >
                {paso.listo ? <CheckIcon sx={{ fontSize: 18 }} /> : i + 1}
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <Typography
                  variant="subtitle1"
                  component="h2"
                  sx={{
                    fontWeight: toca ? 700 : 500,
                    color: toca ? 'text.primary' : 'text.secondary',
                  }}
                >
                  {paso.titulo}
                </Typography>
                <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.25 }}>
                  {paso.listo ? 'Listo.' : paso.detalle}
                </Typography>
                {/* Un solo botón lleno: el del paso que toca. Saltar va como texto, sin peso. */}
                {toca && (
                  <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', mt: 1 }}>
                    <Button variant="contained" onClick={paso.accion.onClick}>
                      {paso.accion.texto}
                    </Button>
                    {paso.saltar && (
                      <Button onClick={paso.saltar.onClick}>{paso.saltar.texto}</Button>
                    )}
                  </Stack>
                )}
              </Box>
            </Box>
          );
        })}
      </Paper>
    </Box>
  );
};

export default PrimerosPasos;
