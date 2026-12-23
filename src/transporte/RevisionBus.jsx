// «Bus vacío»: al llegar a la última parada, el conductor camina el bus y lo confirma.
//
// Es un recordatorio y un registro de quién lo dijo, no un sensor. Ningún texto de acá puede dar a
// entender que el sistema sabe si quedó alguien adentro.
import { useState } from 'react';
import { Alert, AlertTitle, Button, Typography } from '@mui/material';
import transporteApi from './api';

const hora = (d) => new Date(d).toLocaleTimeString('es-HN', { hour: '2-digit', minute: '2-digit' });

/// `revision` es lo que manda el servidor, o null si todavía no toca (o la cuenta no la usa).
const RevisionBus = ({ viajeId, revision, conductor = false, puedeConfirmar = true, onHecho }) => {
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  if (!revision) return null;

  if (revision.en) {
    return (
      <Alert severity="success">
        {conductor
          ? `Revisaste el bus a las ${hora(revision.en)}. Gracias.`
          : `${revision.por ?? 'Alguien'} confirmó a las ${hora(revision.en)} que revisó el bus y no quedaba nadie.`}
      </Alert>
    );
  }

  const confirmar = async () => {
    setOcupado(true);
    setError('');
    try {
      await transporteApi.revisarBus(viajeId);
      await onHecho();
    } catch (e) {
      setError(e.message);
    } finally {
      setOcupado(false);
    }
  };

  const subieron = revision.subieron.length > 0 && (
    <Typography variant="body2" sx={{ mt: 1 }}>
      Subieron: <strong>{revision.subieron.join(', ')}</strong>.
    </Typography>
  );
  return (
    <Alert
      severity={conductor || revision.vencida ? 'warning' : 'info'}
      // El texto ocupa todo el ancho: en un teléfono el botón al costado lo dejaba en una columna.
      sx={{ '& .MuiAlert-message': { flexGrow: 1 } }}
    >
      <AlertTitle>
        {conductor ? 'Antes de bajarte, revisá el bus' : 'Falta confirmar que el bus quedó vacío'}
      </AlertTitle>
      {conductor
        ? 'Caminá hasta el fondo y mirá asiento por asiento, también debajo.'
        : 'El conductor lo confirma desde su teléfono, con el bus en la última parada.'}
      {subieron}
      {error && (
        <Typography variant="body2" sx={{ mt: 1, color: 'error.main', fontWeight: 600 }}>
          {error}
        </Typography>
      )}
      {puedeConfirmar && (
        <>
          {!conductor && (
            <Typography variant="body2" sx={{ mt: 1 }}>
              Si ya hablaste con él y lo revisó, podés confirmarlo vos: queda a tu nombre.
            </Typography>
          )}
          <Button
            variant={conductor ? 'contained' : 'outlined'}
            color={conductor ? 'primary' : 'inherit'}
            disabled={ocupado}
            onClick={confirmar}
            fullWidth={conductor}
            sx={{ mt: 1.5, minHeight: 48 }}
          >
            {conductor ? 'Revisé el bus y no queda nadie' : 'Ya se revisó y no queda nadie'}
          </Button>
        </>
      )}
    </Alert>
  );
};

export default RevisionBus;
