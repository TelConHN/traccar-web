import { useState } from 'react';

import {
  Alert,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Typography,
  FormControlLabel,
  Checkbox,
  FormGroup,
  Button,
  TextField,
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { useTranslation, useTranslationKeys } from '../common/components/LocalizationProvider';
import EditItemView from './components/EditItemView';
import { prefixString, unprefixString } from '../common/util/stringUtils';
import SelectField from '../common/components/SelectField';
import SettingsMenu from './components/SettingsMenu';
import { useAsyncTask, useCatch } from '../reactHelper';
import useSettingsStyles from './common/useSettingsStyles';
import fetchOrThrow from '../common/util/fetchOrThrow';
import VoltageAlarmsHelp from './components/VoltageAlarmsHelp';
import { useAdministrator } from '../common/util/permissions';

// Alarmas que calcula VoltageEventHandler con el voltaje del vehículo (no las manda el GPS).
const PLATFORM_ALARMS = ['powerDisconnected', 'lowVoltage', 'powerReconnected'];

// Avisos de combustible: los configura Telcon al calibrar; el cliente no los crea
// (el servidor lo rechaza en ClientRestrictions.checkNotification).
const FUEL_TYPES = ['deviceFuelDrop', 'deviceFuelIncrease'];
const FUEL_ALARMS = ['lowFuel'];
// Avisos de batería: necesitan un límite por unidad, que pone Telcon en el admin.
const BATTERY_ALARMS = ['vehicleBatteryLow', 'gpsBatteryLow'];

const NotificationPage = () => {
  const { classes } = useSettingsStyles();
  const t = useTranslation();
  const admin = useAdministrator();

  const [item, setItem] = useState();

  const alarms = useTranslationKeys((it) => it.startsWith('alarm'))
    .map((it) => ({
      key: unprefixString('alarm', it),
      name: t(it),
    }))
    .filter((it) => admin || ![...FUEL_ALARMS, ...BATTERY_ALARMS].includes(it.key));

  const managed = !admin && Boolean(item?.attributes?.gestionTelcon);

  const [types, setTypes] = useState();
  useAsyncTask(
    async ({ signal }) => {
      const response = await fetchOrThrow('api/notifications/types', { signal });
      const data = await response.json();
      setTypes(data.filter((it) => admin || !FUEL_TYPES.includes(it.type)));
    },
    [admin],
  );

  const testNotificators = useCatch(async () => {
    await Promise.all(
      item.notificators.split(/[, ]+/).map(async (notificator) => {
        await fetchOrThrow(`api/notifications/test/${notificator}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(item),
        });
      }),
    );
  });

  const validate = () =>
    item &&
    !managed &&
    item.type &&
    item.notificators &&
    (!item.notificators?.includes('command') || item.commandId);

  return (
    <EditItemView
      endpoint="notifications"
      item={item}
      setItem={setItem}
      validate={validate}
      menu={<SettingsMenu />}
      breadcrumbs={['settingsTitle', 'sharedNotification']}
    >
      {managed && (
        <Alert severity="info" sx={{ m: 2 }}>
          Este aviso lo administra Telcon. Para cambiarlo, pídelo a Telcon.
        </Alert>
      )}
      {item && !managed && (
        <>
          <Accordion defaultExpanded>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Typography variant="subtitle1">{t('sharedRequired')}</Typography>
            </AccordionSummary>
            <AccordionDetails className={classes.details}>
              <SelectField
                value={item.type}
                onChange={(e) => setItem({ ...item, type: e.target.value })}
                data={types}
                keyGetter={(it) => it.type}
                titleGetter={(it) => t(prefixString('event', it.type))}
                label={t('sharedType')}
                helperText={
                  ['geofenceEnter', 'geofenceExit', 'geofenceCrossed'].includes(item.type)
                    ? t('notificationGeofenceLabel')
                    : null
                }
              />
              {item.type === 'alarm' && (
                <SelectField
                  multiple
                  value={
                    item.attributes && item.attributes.alarms
                      ? item.attributes.alarms.split(/[, ]+/)
                      : []
                  }
                  onChange={(e) =>
                    setItem({
                      ...item,
                      attributes: { ...item.attributes, alarms: e.target.value.join() },
                    })
                  }
                  data={alarms}
                  keyGetter={(it) => it.key}
                  label={t('sharedAlarms')}
                />
              )}
              {item.type === 'alarm' &&
                item.attributes?.alarms
                  ?.split(/[, ]+/)
                  .some((alarm) => PLATFORM_ALARMS.includes(alarm)) && <VoltageAlarmsHelp />}
              <SelectField
                multiple
                value={item.notificators ? item.notificators.split(/[, ]+/) : []}
                onChange={(e) => setItem({ ...item, notificators: e.target.value.join() })}
                endpoint="api/notifications/notificators"
                keyGetter={(it) => it.type}
                titleGetter={(it) => t(prefixString('notificator', it.type))}
                label={t('notificationNotificators')}
              />
              {item.notificators?.includes('command') && (
                <SelectField
                  value={item.commandId}
                  onChange={(e) => setItem({ ...item, commandId: Number(e.target.value) })}
                  endpoint="api/commands"
                  titleGetter={(it) => it.description}
                  label={t('sharedSavedCommand')}
                />
              )}
              <Button
                variant="outlined"
                color="primary"
                onClick={testNotificators}
                disabled={!item.notificators}
              >
                {t('sharedTestNotificators')}
              </Button>
              <FormGroup>
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={item.always}
                      onChange={(e) => setItem({ ...item, always: e.target.checked })}
                    />
                  }
                  label={t('notificationAlways')}
                />
              </FormGroup>
            </AccordionDetails>
          </Accordion>
          <Accordion>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Typography variant="subtitle1">{t('sharedExtra')}</Typography>
            </AccordionSummary>
            <AccordionDetails className={classes.details}>
              <TextField
                value={item.description || ''}
                onChange={(e) => setItem({ ...item, description: e.target.value })}
                label={t('sharedDescription')}
              />
              <SelectField
                value={item.calendarId}
                onChange={(e) => setItem({ ...item, calendarId: Number(e.target.value) })}
                endpoint="api/calendars"
                label={t('sharedCalendar')}
              />
              {['geofenceEnter', 'geofenceExit', 'geofenceCrossed'].includes(item.type) && (
                <SelectField
                  multiple
                  value={item.attributes?.geofenceIds ? item.attributes.geofenceIds.split(',') : []}
                  onChange={(e) => {
                    const geofenceIds = e.target.value.join();
                    const attributes = { ...item.attributes };
                    if (geofenceIds) {
                      attributes.geofenceIds = geofenceIds;
                    } else {
                      delete attributes.geofenceIds;
                    }
                    setItem({ ...item, attributes });
                  }}
                  // Con solo las propias, al editar el aviso de un cliente sus geocercas no salían
                  // en la lista y se perdían del filtro al agregar o quitar cualquier otra.
                  endpoint={admin ? 'api/geofences?all=true' : 'api/geofences'}
                  keyGetter={(it) => String(it.id)}
                  label={t('sharedGeofences')}
                />
              )}
              <FormGroup>
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={item.attributes && item.attributes.priority}
                      onChange={(e) =>
                        setItem({
                          ...item,
                          attributes: { ...item.attributes, priority: e.target.checked },
                        })
                      }
                    />
                  }
                  label={t('sharedPriority')}
                />
              </FormGroup>
            </AccordionDetails>
          </Accordion>
        </>
      )}
    </EditItemView>
  );
};

export default NotificationPage;
