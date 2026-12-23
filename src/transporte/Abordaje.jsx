// Configuración → lo que cada cuenta enciende o apaga: que el conductor marque quién subió, que las
// familias avisen «Hoy no va» y que se confirme que el bus quedó vacío.
import { useState } from 'react';
import { Alert, Box, FormControlLabel, Switch, Typography } from '@mui/material';
import transporteApi from './api';
import { OPERACIONES } from './operaciones';

const Abordaje = ({ perfil, onCambio }) => {
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);
  const gente = OPERACIONES[perfil.operacion]?.pasajeros;

  const opciones = [
    {
      campo: 'avisoAusencias',
      titulo: 'Avisar «Hoy no va»',
      texto:
        gente.quien === 'familia'
          ? 'Las familias pueden avisar desde su enlace que hoy no va'
          : 'Cada uno puede avisar desde su enlace que hoy no va',
      detalle: `El conductor lo ve en su lista y vos en «Ahora», donde lo podés anular. Solo sirve el enlace personal. Apagado, lo marcás vos en el expediente de cada ${gente.singular}.`,
      guardar: (v) => transporteApi.configurarOpciones({ avisoAusencias: v }),
    },
    {
      campo: 'revisionBus',
      titulo: 'Bus vacío',
      texto: 'Al llegar, el conductor confirma que revisó el bus y no queda nadie',
      detalle:
        'Si pasan 10 minutos sin que lo confirme, te avisamos a vos y a él. Es un recordatorio: el sistema no detecta si hay alguien adentro.',
      guardar: (v) => transporteApi.configurarOpciones({ revisionBus: v }),
    },
    {
      campo: 'marcaAbordaje',
      titulo: 'Marca de abordaje',
      texto: 'El conductor marca en cada parada quién subió y quién no vino',
      detalle:
        'Solo se acepta con el GPS del bus en esa parada. Sin esto, el sistema igual dice si el bus se detuvo en cada parada; lo que no sabe es quién subió.',
      guardar: (v) => transporteApi.configurarAbordaje(v),
    },
  ];

  const cambiar = async (opcion, valor) => {
    setGuardando(true);
    setError('');
    try {
      await opcion.guardar(valor);
      onCambio({ [opcion.campo]: valor });
    } catch (e) {
      setError(e.message);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Box sx={{ px: { xs: 2, md: 3 }, pb: 3, maxWidth: 820 }}>
      {error && (
        <Alert severity="error" sx={{ mt: 1 }}>
          {error}
        </Alert>
      )}
      {opciones.map((o) => (
        <Box key={o.campo} sx={{ mt: 2 }}>
          <Typography variant="h6" component="h2" sx={{ fontWeight: 600 }}>
            {o.titulo}
          </Typography>
          <FormControlLabel
            control={
              <Switch
                checked={Boolean(perfil[o.campo])}
                disabled={guardando}
                onChange={(e) => cambiar(o, e.target.checked)}
              />
            }
            label={o.texto}
          />
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            {o.detalle}
          </Typography>
        </Box>
      ))}
    </Box>
  );
};

export default Abordaje;
