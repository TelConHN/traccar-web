import { Divider, List } from '@mui/material';
import StarIcon from '@mui/icons-material/Star';
import TimelineIcon from '@mui/icons-material/Timeline';
import PauseCircleFilledIcon from '@mui/icons-material/PauseCircleFilled';
import PlayCircleFilledIcon from '@mui/icons-material/PlayCircleFilled';
import NotificationsActiveIcon from '@mui/icons-material/NotificationsActive';
import PlaceIcon from '@mui/icons-material/Place';
import FormatListBulletedIcon from '@mui/icons-material/FormatListBulleted';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import LocalGasStationIcon from '@mui/icons-material/LocalGasStation';
import BarChartIcon from '@mui/icons-material/BarChart';
import RouteIcon from '@mui/icons-material/Route';
import EventRepeatIcon from '@mui/icons-material/EventRepeat';
import NotesIcon from '@mui/icons-material/Notes';
import ShareLocationIcon from '@mui/icons-material/ShareLocation';
import VerifiedUserIcon from '@mui/icons-material/VerifiedUser';
import SaveAltIcon from '@mui/icons-material/SaveAlt';
import { useSelector } from 'react-redux';
import { useLocation } from 'react-router-dom';
import { useTranslation } from '../../common/components/LocalizationProvider';
import {
  allowedReportKeys,
  useAdministrator,
  useFeatureDenied,
  useRestriction,
} from '../../common/util/permissions';
import MenuItem from '../../common/components/MenuItem';

const ReportsMenu = () => {
  const t = useTranslation();
  const location = useLocation();

  const admin = useAdministrator();
  const readonly = useRestriction('readonly');
  // Cada render arma la lista de nuevo: el selector devuelve el usuario, no un arreglo nuevo.
  const user = useSelector((state) => state.session.user);
  const allowedReports = allowedReportKeys(user);
  // «Mi respaldo» con el servicio «Reportes y respaldo». Sin él, la misma página cuenta qué trae y cómo
  // pedirlo; no se le ofrece a quien no lo contrata (conductores y encargados de Rutas, enlaces temporales).
  const hasBackup = !admin && allowedReports.includes('backup');
  const offerPlan = !admin && !hasBackup && !user.temporary && !user.attributes?.['rutas.rol'];

  // No pasa por los informes que habilita la administración: son los enlaces que la propia cuenta creó.
  const canShare = useSelector(
    ({ session }) => !session.server.attributes.disableShare && !session.user.temporary,
  );

  const canSee = (key) => admin || allowedReports.includes(key);
  // «Sin recorrido» en la cuenta (panel de administración): la repetición no se ofrece.
  const replayDenied = useFeatureDenied('sinRecorrido');

  const buildLink = (path) => {
    const sourceParams = new URLSearchParams(location.search);
    const deviceIds = sourceParams.getAll('deviceId');
    const groupIds = sourceParams.getAll('groupId');
    if (!deviceIds.length && !groupIds.length) {
      return path;
    }
    const params = new URLSearchParams();
    if (path === '/reports/chart' || path === '/reports/route' || path === '/replay') {
      const [firstDeviceId] = deviceIds;
      if (firstDeviceId != null) {
        params.append('deviceId', firstDeviceId);
      }
    } else {
      deviceIds.forEach((deviceId) => params.append('deviceId', deviceId));
      groupIds.forEach((groupId) => params.append('groupId', groupId));
    }
    const search = params.toString();
    return search ? `${path}?${search}` : path;
  };

  return (
    <>
      <List>
        {canSee('combined') && (
          <MenuItem
            title={t('reportCombined')}
            link={buildLink('/reports/combined')}
            icon={<StarIcon />}
            selected={location.pathname === '/reports/combined'}
          />
        )}
        {canSee('events') && (
          <MenuItem
            title={t('reportEvents')}
            link={buildLink('/reports/events')}
            icon={<NotificationsActiveIcon />}
            selected={location.pathname === '/reports/events'}
          />
        )}
        {canSee('geofences') && (
          <MenuItem
            title={t('sharedGeofences')}
            link={buildLink('/reports/geofences')}
            icon={<PlaceIcon />}
            selected={location.pathname === '/reports/geofences'}
          />
        )}
        {canSee('trips') && (
          <MenuItem
            title={t('reportTrips')}
            link={buildLink('/reports/trips')}
            icon={<PlayCircleFilledIcon />}
            selected={location.pathname === '/reports/trips'}
          />
        )}
        {canSee('stops') && (
          <MenuItem
            title={t('reportStops')}
            link={buildLink('/reports/stops')}
            icon={<PauseCircleFilledIcon />}
            selected={location.pathname === '/reports/stops'}
          />
        )}
        {canSee('summary') && (
          <MenuItem
            title={t('reportSummary')}
            link={buildLink('/reports/summary')}
            icon={<FormatListBulletedIcon />}
            selected={location.pathname === '/reports/summary'}
          />
        )}
        {canSee('chart') && (
          <MenuItem
            title={t('reportChart')}
            link={buildLink('/reports/chart')}
            icon={<TrendingUpIcon />}
            selected={location.pathname === '/reports/chart'}
          />
        )}
        {canSee('fuel') && (
          <MenuItem
            title="Combustible"
            link="/reports/fuel"
            icon={<LocalGasStationIcon />}
            selected={location.pathname === '/reports/fuel'}
          />
        )}
        {canSee('replay') && !replayDenied && (
          <MenuItem title={t('reportReplay')} link={buildLink('/replay')} icon={<RouteIcon />} />
        )}
        {canSee('route') && (
          <MenuItem
            title={t('reportPositions')}
            link={buildLink('/reports/route')}
            icon={<TimelineIcon />}
            selected={location.pathname === '/reports/route'}
          />
        )}
      </List>
      <Divider />
      <List>
        {(hasBackup || offerPlan) && (
          <MenuItem
            title={hasBackup ? 'Mi respaldo' : 'Más informes'}
            link="/reports/backup"
            icon={<SaveAltIcon />}
            selected={location.pathname === '/reports/backup'}
          />
        )}
        {canShare && (
          <MenuItem
            title="Enlaces compartidos"
            link="/reports/shares"
            icon={<ShareLocationIcon />}
            selected={location.pathname === '/reports/shares'}
          />
        )}
        {canSee('logs') && (
          <MenuItem
            title={t('sharedLogs')}
            link="/reports/logs"
            icon={<NotesIcon />}
            selected={location.pathname === '/reports/logs'}
          />
        )}
        {canSee('scheduled') && !readonly && (
          <MenuItem
            title={t('reportScheduled')}
            link="/reports/scheduled"
            icon={<EventRepeatIcon />}
            selected={location.pathname === '/reports/scheduled'}
          />
        )}
        {admin && (
          <MenuItem
            title={t('statisticsTitle')}
            link="/reports/statistics"
            icon={<BarChartIcon />}
            selected={['/reports/statistics', '/reports/device-statistics'].includes(
              location.pathname,
            )}
          />
        )}
        {admin && (
          <MenuItem
            title={t('reportAudit')}
            link="/reports/audit"
            icon={<VerifiedUserIcon />}
            selected={location.pathname === '/reports/audit'}
          />
        )}
      </List>
    </>
  );
};

export default ReportsMenu;
