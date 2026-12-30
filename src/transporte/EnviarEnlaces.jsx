// A quién ya se le mandó el enlace del bus y a quién falta, con un botón por familia.
//
// Antes había que abrir «Nuevo enlace», elegir el tipo y buscar a la persona en una lista, una vez
// por cada una: con doscientos estudiantes nadie lo termina. Acá están todas a la vista, las que
// faltan primero, y «Empezar a enviar» las va pasando de una en una.
import { useState } from 'react';
import { Box, Button, Paper, Stack, TextField, Typography } from '@mui/material';
import WhatsAppIcon from '@mui/icons-material/WhatsApp';
import { Estado } from '../rutas/visual';

/// Cuántas se dibujan de una vez; el resto se encuentra con el buscador o con «Ver más».
const TANDA = 50;

/// Sin parada, la familia abre el enlace y no ve ningún bus: eso va antes que todo lo demás.
const estadoDe = (enlace, sinParada) => {
  if (sinParada) return { tono: 'atencion', texto: 'Le falta la parada' };
  if (!enlace) return { tono: 'gris', texto: 'Falta enviar' };
  if (!enlace.vigente) return { tono: 'atencion', texto: 'Ya no funciona' };
  return enlace.usos > 0
    ? { tono: 'ok', texto: 'Ya lo abrió' }
    : { tono: 'gris', texto: 'Creado, sin abrir' };
};

const EnviarEnlaces = ({ contactos, enlaces, palabras, onEnviar, onCambiar, onCortar }) => {
  const [busqueda, setBusqueda] = useState('');
  const [cuantas, setCuantas] = useState(TANDA);

  // El más nuevo de cada contacto: la lista viene del servidor por fecha, la última primero.
  const porContacto = new Map();
  enlaces
    .filter((e) => e.clase === 'personal')
    .forEach((e) => {
      const ya = porContacto.get(e.contactoId);
      if (!ya || (!ya.vigente && e.vigente)) porContacto.set(e.contactoId, e);
    });
  const filas = contactos.map((c) => ({ ...c, enlace: porContacto.get(c.id) ?? null }));
  const faltan = filas.filter((f) => !f.enlace?.vigente && !f.sinParada);
  const sinParada = filas.filter((f) => f.sinParada).length;
  const texto = busqueda.trim().toLowerCase();
  const visibles = [
    ...filas.filter((f) => f.sinParada),
    ...faltan,
    ...filas.filter((f) => f.enlace?.vigente && !f.sinParada),
  ].filter((f) => `${f.nombre} ${f.persona ?? ''}`.toLowerCase().includes(texto));

  return (
    <>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1.5}
        sx={{ alignItems: { sm: 'center' }, justifyContent: 'space-between', mb: 2 }}
      >
        <Typography sx={{ fontWeight: 700 }}>
          {faltan.length + sinParada === 0
            ? 'Ya tienen todos su enlace'
            : `${filas.length - faltan.length - sinParada} de ${filas.length} ${palabras.quienes} con enlace`}
        </Typography>
        {faltan.length > 1 && (
          <Button variant="contained" startIcon={<WhatsAppIcon />} onClick={() => onEnviar(faltan)}>
            Empezar a enviar ({faltan.length})
          </Button>
        )}
      </Stack>
      {filas.length > 8 && (
        <TextField
          size="small"
          fullWidth
          placeholder="Buscar por nombre"
          slotProps={{ htmlInput: { 'aria-label': 'Buscar por nombre' } }}
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          sx={{ mb: 1.5 }}
        />
      )}
      <Paper variant="outlined">
        {visibles.slice(0, cuantas).map((f, i) => {
          const est = estadoDe(f.enlace, f.sinParada);
          return (
            <Box
              key={f.id}
              sx={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                columnGap: 2,
                rowGap: 1,
                px: 2,
                py: 1.25,
                borderTop: i ? 1 : 0,
                borderColor: 'divider',
              }}
            >
              <Box sx={{ flex: '1 1 200px', minWidth: 0 }}>
                <Typography sx={{ fontWeight: 600 }}>{f.nombre}</Typography>
                <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                  {[f.persona !== f.nombre && f.persona, f.telefono ?? 'sin teléfono']
                    .filter(Boolean)
                    .join(' · ')}
                </Typography>
              </Box>
              <Estado tono={est.tono} texto={est.texto} />
              {f.enlace?.vigente ? (
                <Stack direction="row" spacing={0.5}>
                  <Button
                    data-aprender={`mandar-otro-${f.id}`}
                    onClick={() => onCambiar(f.enlace, f)}
                  >
                    Mandar otro
                  </Button>
                  <Button color="error" onClick={() => onCortar(f.enlace)}>
                    Cortar
                  </Button>
                </Stack>
              ) : (
                <Button
                  data-aprender="enviar-enlace"
                  variant="outlined"
                  startIcon={<WhatsAppIcon />}
                  onClick={() => onEnviar([f])}
                >
                  Enviar
                </Button>
              )}
            </Box>
          );
        })}
        {visibles.length === 0 && (
          <Typography sx={{ p: 2, color: 'text.secondary' }}>Nadie con ese nombre.</Typography>
        )}
      </Paper>
      {visibles.length > cuantas && (
        <Button onClick={() => setCuantas((n) => n + TANDA)} sx={{ mt: 1 }}>
          Ver más ({visibles.length - cuantas})
        </Button>
      )}
    </>
  );
};

export default EnviarEnlaces;
