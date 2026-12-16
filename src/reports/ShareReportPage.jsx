// Todos los enlaces compartidos, de todos los vehículos y grupos. Cada cuenta ve los suyos; la
// administración ve los de todas, con quién compartió cada uno. El enlace en sí no viene: acá solo se
// consulta, para mandarlo o quitarlo está Compartir.
import { useState } from 'react';
import { Container, LinearProgress, Stack, Typography } from '@mui/material';
import PageLayout from '../common/components/PageLayout';
import { useAdministrator } from '../common/util/permissions';
import fetchOrThrow from '../common/util/fetchOrThrow';
import { useAsyncTask } from '../reactHelper';
import ShareHistoryPanel from '../settings/components/ShareHistoryPanel';
import useLinkedPeople from '../settings/common/useLinkedPeople';
import ReportsMenu from './components/ReportsMenu';

const ShareReportPage = () => {
  const admin = useAdministrator();
  const personas = useLinkedPeople();
  const [shares, setShares] = useState(null);

  useAsyncTask(async ({ signal }) => {
    const response = await fetchOrThrow('api/share/report', { signal });
    setShares(await response.json());
  }, []);

  const activos = shares?.filter((share) => share.status === 'active').length ?? 0;

  return (
    <PageLayout menu={<ReportsMenu />} breadcrumbs={['reportTitle', 'Enlaces compartidos']}>
      <Container maxWidth="lg" sx={{ py: { xs: 2, md: 3 } }}>
        <Stack spacing={2}>
          <div>
            <Typography variant="h5" component="h1" sx={{ fontWeight: 600 }}>
              Enlaces compartidos
            </Typography>
            <Typography variant="body2" color="textSecondary">
              {admin
                ? 'Qué vehículos se compartieron, quién lo hizo y a quién.'
                : 'Qué vehículos compartió, a quién y hasta cuándo.'}
              {shares && ` Ahora hay ${activos} ${activos === 1 ? 'activo' : 'activos'}.`}
            </Typography>
          </div>
          {shares ? (
            <ShareHistoryPanel
              shares={shares}
              titulo="Todos los vehículos"
              personas={personas}
              conVehiculo
              conCuenta={admin}
            />
          ) : (
            <LinearProgress />
          )}
        </Stack>
      </Container>
    </PageLayout>
  );
};

export default ShareReportPage;
