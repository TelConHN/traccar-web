import { Divider, List } from '@mui/material';
import TuneIcon from '@mui/icons-material/Tune';
import DrawIcon from '@mui/icons-material/Draw';
import NotificationsIcon from '@mui/icons-material/Notifications';
import FolderIcon from '@mui/icons-material/Folder';
import PersonIcon from '@mui/icons-material/Person';
import Inventory2Icon from '@mui/icons-material/Inventory2';
import SettingsIcon from '@mui/icons-material/Settings';
import BuildIcon from '@mui/icons-material/Build';
import PeopleIcon from '@mui/icons-material/People';
import TodayIcon from '@mui/icons-material/Today';
import SendIcon from '@mui/icons-material/Send';
import DynamicFeedIcon from '@mui/icons-material/DynamicFeed';
import RouterIcon from '@mui/icons-material/Router';
import SpeedIcon from '@mui/icons-material/Speed';
import DnsIcon from '@mui/icons-material/Dns';
import HelpIcon from '@mui/icons-material/Help';
import PaymentIcon from '@mui/icons-material/Payment';
import CampaignIcon from '@mui/icons-material/Campaign';
import CalculateIcon from '@mui/icons-material/Calculate';
import CreditCardIcon from '@mui/icons-material/CreditCard';
import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { useTranslation } from '../../common/components/LocalizationProvider';
import {
  useAdministrator,
  useFeatureDenied,
  useManager,
  useRestriction,
} from '../../common/util/permissions';
import useFeatures from '../../common/util/useFeatures';
import MenuItem from '../../common/components/MenuItem';

// «Pago» solo para la cuenta GPS principal de un cliente (lo decide el panel). Se pregunta una
// vez por sesión de la página: el menú se monta en cada pantalla de Ajustes.
// Por usuario: sin cerrar la pestaña se puede salir y entrar con otra cuenta.
const pagoDisponiblePorUsuario = new Map();
const usePagoDisponible = (admin, userId) => {
  const [disponible, setDisponible] = useState(
    admin ? false : pagoDisponiblePorUsuario.get(userId),
  );
  useEffect(() => {
    if (admin || pagoDisponiblePorUsuario.has(userId)) return undefined;
    let vigente = true;
    fetch('/api/rutas/cobro/pago/disponible')
      .then((r) => (r.ok ? r.json() : { disponible: false }))
      .then((d) => {
        pagoDisponiblePorUsuario.set(userId, !!d.disponible);
        if (vigente) setDisponible(!!d.disponible);
      })
      .catch(() => {});
    return () => {
      vigente = false;
    };
  }, [admin, userId]);
  return !!disponible;
};

const SettingsMenu = () => {
  const t = useTranslation();
  const location = useLocation();

  const readonly = useRestriction('readonly');
  const admin = useAdministrator();
  const manager = useManager();
  // «Sin comandos» en la cuenta (panel de administración).
  const commandsDenied = useFeatureDenied('sinComandos');
  const userId = useSelector((state) => state.session.user.id);
  const supportLink = useSelector((state) => state.session.server.attributes.support);
  const billingLink = useSelector((state) => state.session.user.attributes.billingLink);
  const speedLimitEnabled = useSelector(
    (state) => !!state.session.user.attributes?.speedLimitEnabled,
  );
  // Mandar un anuncio a todos los usuarios de la cuenta no es parte del servicio: lo habilita
  // TelConHN a la cuenta principal que lo pida (`anunciosEnabled`). Antes lo veía cualquier cuenta
  // con sub-usuarios —o sea todos los clientes—, y un encargado o un conductor no lo ve nunca.
  const anunciosEnabled = useSelector((state) => !!state.session.user.attributes?.anunciosEnabled);

  const features = useFeatures();
  const pagoDisponible = usePagoDisponible(admin, userId);

  return (
    <>
      <List>
        <MenuItem
          title={t('sharedPreferences')}
          link="/settings/preferences"
          icon={<TuneIcon />}
          selected={location.pathname === '/settings/preferences'}
        />
        {!readonly && (
          <>
            <MenuItem
              title={t('sharedNotifications')}
              link="/settings/notifications"
              icon={<NotificationsIcon />}
              selected={location.pathname.startsWith('/settings/notification')}
            />
            <MenuItem
              title={t('settingsUser')}
              link={`/settings/user/${userId}`}
              icon={<PersonIcon />}
              selected={location.pathname === `/settings/user/${userId}`}
            />
            <MenuItem
              title={t('deviceTitle')}
              link="/settings/devices"
              icon={<DnsIcon />}
              selected={location.pathname.startsWith('/settings/device')}
            />
            <MenuItem
              title={t('sharedGeofences')}
              link="/geofences"
              icon={<DrawIcon />}
              selected={location.pathname.startsWith('/settings/geofence')}
            />
            {!features.disableGroups && (
              <MenuItem
                title={t('settingsGroups')}
                link="/settings/groups"
                icon={<FolderIcon />}
                selected={location.pathname.startsWith('/settings/group')}
              />
            )}
            {!features.disableDrivers && (
              <MenuItem
                title={t('sharedDrivers')}
                link="/settings/drivers"
                icon={<PersonIcon />}
                selected={location.pathname.startsWith('/settings/driver')}
              />
            )}
            <MenuItem
              title={t('sharedProducts')}
              link="/settings/products"
              icon={<Inventory2Icon />}
              selected={location.pathname.startsWith('/settings/product')}
            />
            {!features.disableCalendars && (
              <MenuItem
                title={t('sharedCalendars')}
                link="/settings/calendars"
                icon={<TodayIcon />}
                selected={location.pathname.startsWith('/settings/calendar')}
              />
            )}
            {!features.disableComputedAttributes && (
              <MenuItem
                title={t('sharedComputedAttributes')}
                link="/settings/attributes"
                icon={<CalculateIcon />}
                selected={location.pathname.startsWith('/settings/attribute')}
              />
            )}
            {!features.disableMaintenance && (
              <MenuItem
                title={t('sharedMaintenance')}
                link="/settings/maintenances"
                icon={<BuildIcon />}
                selected={location.pathname.startsWith('/settings/maintenance')}
              />
            )}
            {!features.disableSavedCommands && !commandsDenied && (
              <MenuItem
                title={t('sharedSavedCommands')}
                link="/settings/commands"
                icon={<SendIcon />}
                selected={location.pathname.startsWith('/settings/command')}
              />
            )}
            {/* Un comando guardado a muchos equipos de una vez: solo administración. */}
            {admin && !features.disableSavedCommands && (
              <MenuItem
                title={t('bulkCommandsTitle')}
                link="/settings/bulk-commands"
                icon={<DynamicFeedIcon />}
                selected={location.pathname === '/settings/bulk-commands'}
              />
            )}
          </>
        )}
        {(admin || speedLimitEnabled) && (
          <MenuItem
            title={t('speedLimitTitle')}
            link="/settings/speedlimit"
            icon={<SpeedIcon />}
            selected={location.pathname === '/settings/speedlimit'}
          />
        )}
        {pagoDisponible && (
          <MenuItem
            title={t('pagoTitle')}
            link="/settings/pago"
            icon={<CreditCardIcon />}
            selected={location.pathname === '/settings/pago'}
          />
        )}
        {billingLink && (
          <MenuItem title={t('userBilling')} link={billingLink} icon={<PaymentIcon />} />
        )}
        {supportLink && (
          <MenuItem title={t('settingsSupport')} link={supportLink} icon={<HelpIcon />} />
        )}
      </List>
      <Divider />
      <List>
        {/* Puertos del servidor: solo administración (un cliente no configura su GPS). */}
        {admin && (
          <MenuItem
            title={t('settingsProtocols')}
            link="/settings/protocols"
            icon={<RouterIcon />}
            selected={location.pathname === '/settings/protocols'}
          />
        )}
        {manager && (
          <>
            {(admin || anunciosEnabled) && (
              <MenuItem
                title={t('serverAnnouncement')}
                link="/settings/announcement"
                icon={<CampaignIcon />}
                selected={location.pathname === '/settings/announcement'}
              />
            )}
            {admin && (
              <MenuItem
                title={t('settingsServer')}
                link="/settings/server"
                icon={<SettingsIcon />}
                selected={location.pathname === '/settings/server'}
              />
            )}
            <MenuItem
              title={t('settingsUsers')}
              link="/settings/users"
              icon={<PeopleIcon />}
              selected={
                location.pathname.startsWith('/settings/user') &&
                location.pathname !== `/settings/user/${userId}`
              }
            />
          </>
        )}
      </List>
    </>
  );
};

export default SettingsMenu;
