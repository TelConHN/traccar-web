import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import { CssBaseline, StyledEngineProvider } from '@mui/material';
import store from './store';
import { LocalizationProvider } from './common/components/LocalizationProvider';
import MessageHandler from './common/components/MessageHandler';
import Navigation from './Navigation';
import preloadImages from './map/core/preloadImages';
import NativeInterface from './common/components/NativeInterface';
import ServerProvider from './ServerProvider';
import ErrorBoundary from './ErrorBoundary';
import AppThemeProvider from './AppThemeProvider';

preloadImages();

// Tras cada despliegue cambian los nombres de los archivos de la app (MainMap-xxxx.js...). Una
// pestaña abierta desde antes pide los viejos, que ya no existen, y queda en blanco con «Failed to
// fetch dynamically imported module». Vite avisa con este evento: se recarga para tomar la versión
// nueva. Como mucho una vez por minuto, por si el archivo de verdad no está (no entrar en bucle).
window.addEventListener('vite:preloadError', (event) => {
  const last = Number(sessionStorage.getItem('reloadOnNewVersion') || 0);
  if (Date.now() - last > 60000) {
    sessionStorage.setItem('reloadOnNewVersion', String(Date.now()));
    event.preventDefault();
    window.location.reload();
  }
});

const root = createRoot(document.getElementById('root'));
root.render(
  <ErrorBoundary>
    <Provider store={store}>
      <LocalizationProvider>
        <StyledEngineProvider injectFirst>
          <AppThemeProvider>
            <CssBaseline />
            <ServerProvider>
              <BrowserRouter basename={new URL(document.baseURI).pathname}>
                <Navigation />
              </BrowserRouter>
              <MessageHandler />
              <NativeInterface />
            </ServerProvider>
          </AppThemeProvider>
        </StyledEngineProvider>
      </LocalizationProvider>
    </Provider>
  </ErrorBoundary>,
);
