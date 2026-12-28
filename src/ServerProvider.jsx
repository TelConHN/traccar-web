import { useEffect, useState } from 'react';
import { Alert, IconButton } from '@mui/material';
import ReplayIcon from '@mui/icons-material/Replay';
import { useDispatch, useSelector } from 'react-redux';
import { useAsyncTask } from './reactHelper';
import { sessionActions } from './store';
import Loader from './common/components/Loader';
import { useTranslation } from './common/components/LocalizationProvider';

const RETRY_DELAY = 5000;

const ServerProvider = ({ children }) => {
  const dispatch = useDispatch();
  const t = useTranslation();

  const initialized = useSelector((state) => !!state.session.server);
  const [error, setError] = useState(null);

  useAsyncTask(
    async ({ signal }) => {
      if (!error) {
        let response;
        try {
          response = await fetch('api/server', { signal });
        } catch (fetchError) {
          if (fetchError.name !== 'AbortError') {
            // Sin respuesta del servidor: distinguir "sin internet" de "hay red pero no llega"
            setError({ network: true, offline: !navigator.onLine });
          }
          return;
        }
        try {
          if (response.ok) {
            dispatch(sessionActions.updateServer(await response.json()));
          } else {
            const message = await response.text();
            throw Error(message || response.statusText);
          }
        } catch (responseError) {
          if (responseError.name !== 'AbortError') {
            setError({ message: responseError.message });
          }
        }
      }
    },
    [error, dispatch],
  );

  // Fallo de red: reintentar solo cada pocos segundos y apenas vuelva la conexión
  useEffect(() => {
    if (!error?.network) {
      return undefined;
    }
    const retry = () => setError(null);
    const timer = setTimeout(retry, RETRY_DELAY);
    window.addEventListener('online', retry);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('online', retry);
    };
  }, [error]);

  if (error) {
    let message = error.message;
    if (error.network) {
      message = error.offline ? t('errorNoInternet') : t('errorServerUnreachable');
    }
    return (
      <Alert
        severity="error"
        action={
          <IconButton color="inherit" size="small" onClick={() => setError(null)}>
            <ReplayIcon fontSize="inherit" />
          </IconButton>
        }
      >
        {message}
      </Alert>
    );
  }
  if (!initialized) {
    return <Loader />;
  }
  return children;
};

export default ServerProvider;
