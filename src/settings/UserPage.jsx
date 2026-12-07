import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Typography,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  FormControlLabel,
  Checkbox,
  FormGroup,
  TextField,
  Button,
  InputAdornment,
  IconButton,
  OutlinedInput,
  Dialog,
  DialogContent,
  DialogActions,
  Alert,
  Divider,
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import DeleteForeverIcon from '@mui/icons-material/DeleteForever';
import CachedIcon from '@mui/icons-material/Cached';
import CloseIcon from '@mui/icons-material/Close';
import { useDispatch, useSelector } from 'react-redux';
import EditItemView from './components/EditItemView';
import EditAttributesAccordion from './components/EditAttributesAccordion';
import { useTranslation } from '../common/components/LocalizationProvider';
import useUserAttributes from '../common/attributes/useUserAttributes';
import { sessionActions } from '../store';
import SelectField from '../common/components/SelectField';
import PasswordField from '../common/components/PasswordField';
import TotpQrCodeButton from '../common/components/TotpQrCodeButton';
import SettingsMenu from './components/SettingsMenu';
import useCommonUserAttributes from '../common/attributes/useCommonUserAttributes';
import {
  allowedReportKeys,
  useAdministrator,
  useRestriction,
  useManager,
} from '../common/util/permissions';
import { useCatch } from '../reactHelper';
import useMapStyles from '../map/core/useMapStyles';
import { map } from '../map/core/MapView';
import useSettingsStyles from './common/useSettingsStyles';
import fetchOrThrow from '../common/util/fetchOrThrow';

const UserPage = () => {
  const { classes } = useSettingsStyles();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const t = useTranslation();

  const admin = useAdministrator();
  const manager = useManager();
  const fixedEmail = useRestriction('fixedEmail');

  const currentUser = useSelector((state) => state.session.user);
  const registrationEnabled = useSelector((state) => state.session.server.registration);
  const openIdForced = useSelector((state) => state.session.server.openIdForce);
  const totpEnable = useSelector((state) => state.session.server.attributes.totpEnable);
  const totpForce = useSelector((state) => state.session.server.attributes.totpForce);

  const mapStyles = useMapStyles();
  const commonUserAttributes = useCommonUserAttributes(t);
  const userAttributes = useUserAttributes(t);

  const { id } = useParams();
  const [item, setItem] = useState(id === currentUser.id.toString() ? currentUser : null);

  const [deleteEmail, setDeleteEmail] = useState();
  const [deleteFailed, setDeleteFailed] = useState(false);
  const [revokeDialogOpen, setRevokeDialogOpen] = useState(false);
  const [revokeToken, setRevokeToken] = useState('');

  const handleDelete = useCatch(async () => {
    if (deleteEmail === currentUser.email) {
      setDeleteFailed(false);
      await fetchOrThrow(`api/users/${currentUser.id}`, { method: 'DELETE' });
      navigate('/login');
      dispatch(sessionActions.updateUser(null));
    } else {
      setDeleteFailed(true);
    }
  });

  const handleGenerateTotp = useCatch(async () => {
    const response = await fetchOrThrow('api/users/totp', { method: 'POST' });
    setItem({ ...item, totpKey: await response.text() });
  });

  const closeRevokeDialog = () => {
    setRevokeDialogOpen(false);
    setRevokeToken('');
  };

  const handleRevokeToken = useCatch(async () => {
    await fetchOrThrow('api/session/token/revoke', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ token: revokeToken }).toString(),
    });
    closeRevokeDialog();
  });

  const [searchParams, setSearchParams] = useSearchParams();
  const attribute = searchParams.get('attribute');

  useEffect(() => {
    if (item && attribute) {
      if (!item.attributes.hasOwnProperty(attribute)) {
        setItem({ ...item, attributes: { ...item.attributes, [attribute]: '' } });

        const newParams = new URLSearchParams(searchParams);
        newParams.delete('attribute');
        setSearchParams(newParams, { replace: true });
      }
    }
  }, [item, searchParams, setSearchParams, attribute]);

  const onItemSaved = (result) => {
    if (result.id === currentUser.id) {
      dispatch(sessionActions.updateUser(result));
    }
  };

  const validate = () =>
    item &&
    item.name &&
    item.email &&
    (item.id || item.password || openIdForced) &&
    (admin || !totpForce || item.totpKey);

  // Reportes que ve una cuenta que no es administradora (el menú Reportes los filtra con esto).
  const reportOptions = [
    { key: 'combined', label: t('reportCombined') },
    { key: 'events', label: t('reportEvents') },
    { key: 'geofences', label: t('sharedGeofences') },
    { key: 'trips', label: t('reportTrips') },
    { key: 'stops', label: t('reportStops') },
    { key: 'summary', label: t('reportSummary') },
    { key: 'chart', label: t('reportChart') },
    { key: 'fuel', label: 'Combustible' },
    { key: 'replay', label: t('reportReplay') },
    { key: 'route', label: t('reportPositions') },
    { key: 'logs', label: t('sharedLogs') },
    { key: 'scheduled', label: t('reportScheduled') },
  ];
  const allowedReports = allowedReportKeys(item);
  const reportsConfigured = item?.attributes?.allowedReports != null;
  const setAllowedReports = (keys) =>
    setItem({
      ...item,
      attributes: {
        ...item.attributes,
        // En el orden del menú, sin repetidos.
        allowedReports: reportOptions
          .map(({ key }) => key)
          .filter((key) => keys.includes(key))
          .join(','),
      },
    });

  return (
    <EditItemView
      endpoint="users"
      item={item}
      setItem={setItem}
      defaultItem={admin ? { deviceLimit: -1 } : {}}
      validate={validate}
      onItemSaved={onItemSaved}
      menu={<SettingsMenu />}
      breadcrumbs={['settingsTitle', 'settingsUser']}
    >
      {item && (
        <>
          <Accordion defaultExpanded={!attribute}>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Typography variant="subtitle1">{t('sharedRequired')}</Typography>
            </AccordionSummary>
            <AccordionDetails className={classes.details}>
              <TextField
                value={item.name || ''}
                onChange={(e) => setItem({ ...item, name: e.target.value })}
                label={t('sharedName')}
              />
              <TextField
                value={item.email || ''}
                onChange={(e) => setItem({ ...item, email: e.target.value })}
                label={t('userEmail')}
                disabled={fixedEmail && item.id === currentUser.id}
              />
              {!openIdForced && (
                <PasswordField
                  onChange={(e) => setItem({ ...item, password: e.target.value })}
                  label={t('userPassword')}
                />
              )}
              {totpEnable && (
                <FormControl>
                  <InputLabel>{t('loginTotpKey')}</InputLabel>
                  <OutlinedInput
                    readOnly
                    label={t('loginTotpKey')}
                    value={item.totpKey || ''}
                    endAdornment={
                      <InputAdornment position="end">
                        <TotpQrCodeButton email={item.email} totpKey={item.totpKey} />
                        <IconButton size="small" edge="end" onClick={handleGenerateTotp}>
                          <CachedIcon fontSize="small" />
                        </IconButton>
                        <IconButton
                          size="small"
                          edge="end"
                          onClick={() => setItem({ ...item, totpKey: null })}
                        >
                          <CloseIcon fontSize="small" />
                        </IconButton>
                      </InputAdornment>
                    }
                  />
                </FormControl>
              )}
            </AccordionDetails>
          </Accordion>
          <Accordion>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Typography variant="subtitle1">{t('sharedPreferences')}</Typography>
            </AccordionSummary>
            <AccordionDetails className={classes.details}>
              <TextField
                value={item.phone || ''}
                onChange={(e) => setItem({ ...item, phone: e.target.value })}
                label={t('sharedPhone')}
              />
              <FormControl>
                <InputLabel>{t('mapDefault')}</InputLabel>
                <Select
                  label={t('mapDefault')}
                  value={item.map || 'openFreeMap'}
                  onChange={(e) => setItem({ ...item, map: e.target.value })}
                >
                  {mapStyles
                    .filter((style) => style.available)
                    .map((style) => (
                      <MenuItem key={style.id} value={style.id}>
                        <Typography component="span">{style.title}</Typography>
                      </MenuItem>
                    ))}
                </Select>
              </FormControl>
              <FormControl>
                <InputLabel>{t('settingsCoordinateFormat')}</InputLabel>
                <Select
                  label={t('settingsCoordinateFormat')}
                  value={item.coordinateFormat || 'dd'}
                  onChange={(e) => setItem({ ...item, coordinateFormat: e.target.value })}
                >
                  <MenuItem value="dd">{t('sharedDecimalDegrees')}</MenuItem>
                  <MenuItem value="ddm">{t('sharedDegreesDecimalMinutes')}</MenuItem>
                  <MenuItem value="dms">{t('sharedDegreesMinutesSeconds')}</MenuItem>
                </Select>
              </FormControl>
              <FormControl>
                <InputLabel>{t('settingsSpeedUnit')}</InputLabel>
                <Select
                  label={t('settingsSpeedUnit')}
                  value={(item.attributes && item.attributes.speedUnit) || 'kn'}
                  onChange={(e) =>
                    setItem({
                      ...item,
                      attributes: { ...item.attributes, speedUnit: e.target.value },
                    })
                  }
                >
                  <MenuItem value="kn">{t('sharedKn')}</MenuItem>
                  <MenuItem value="kmh">{t('sharedKmh')}</MenuItem>
                  <MenuItem value="mph">{t('sharedMph')}</MenuItem>
                </Select>
              </FormControl>
              <FormControl>
                <InputLabel>{t('settingsDistanceUnit')}</InputLabel>
                <Select
                  label={t('settingsDistanceUnit')}
                  value={(item.attributes && item.attributes.distanceUnit) || 'km'}
                  onChange={(e) =>
                    setItem({
                      ...item,
                      attributes: { ...item.attributes, distanceUnit: e.target.value },
                    })
                  }
                >
                  <MenuItem value="km">{t('sharedKm')}</MenuItem>
                  <MenuItem value="mi">{t('sharedMi')}</MenuItem>
                  <MenuItem value="nmi">{t('sharedNmi')}</MenuItem>
                </Select>
              </FormControl>
              <FormControl>
                <InputLabel>{t('settingsAltitudeUnit')}</InputLabel>
                <Select
                  label={t('settingsAltitudeUnit')}
                  value={(item.attributes && item.attributes.altitudeUnit) || 'm'}
                  onChange={(e) =>
                    setItem({
                      ...item,
                      attributes: { ...item.attributes, altitudeUnit: e.target.value },
                    })
                  }
                >
                  <MenuItem value="m">{t('sharedMeters')}</MenuItem>
                  <MenuItem value="ft">{t('sharedFeet')}</MenuItem>
                </Select>
              </FormControl>
              <FormControl>
                <InputLabel>{t('settingsVolumeUnit')}</InputLabel>
                <Select
                  label={t('settingsVolumeUnit')}
                  value={(item.attributes && item.attributes.volumeUnit) || 'ltr'}
                  onChange={(e) =>
                    setItem({
                      ...item,
                      attributes: { ...item.attributes, volumeUnit: e.target.value },
                    })
                  }
                >
                  <MenuItem value="ltr">{t('sharedLiter')}</MenuItem>
                  <MenuItem value="usGal">{t('sharedUsGallon')}</MenuItem>
                  <MenuItem value="impGal">{t('sharedImpGallon')}</MenuItem>
                </Select>
              </FormControl>
              <SelectField
                value={item.attributes && item.attributes.timezone}
                onChange={(e) =>
                  setItem({ ...item, attributes: { ...item.attributes, timezone: e.target.value } })
                }
                endpoint="api/server/timezones"
                keyGetter={(it) => it}
                titleGetter={(it) => it}
                label={t('sharedTimezone')}
              />
              <TextField
                value={item.poiLayer || ''}
                onChange={(e) => setItem({ ...item, poiLayer: e.target.value })}
                label={t('mapPoiLayer')}
              />
            </AccordionDetails>
          </Accordion>
          <Accordion>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Typography variant="subtitle1">{t('sharedLocation')}</Typography>
            </AccordionSummary>
            <AccordionDetails className={classes.details}>
              <TextField
                type="number"
                value={item.latitude || 0}
                onChange={(e) => setItem({ ...item, latitude: Number(e.target.value) })}
                label={t('positionLatitude')}
              />
              <TextField
                type="number"
                value={item.longitude || 0}
                onChange={(e) => setItem({ ...item, longitude: Number(e.target.value) })}
                label={t('positionLongitude')}
              />
              <TextField
                type="number"
                value={item.zoom || 0}
                onChange={(e) => setItem({ ...item, zoom: Number(e.target.value) })}
                label={t('serverZoom')}
              />
              <Button
                variant="outlined"
                color="primary"
                onClick={() => {
                  const { lng, lat } = map.getCenter();
                  setItem({
                    ...item,
                    latitude: Number(lat.toFixed(6)),
                    longitude: Number(lng.toFixed(6)),
                    zoom: Number(map.getZoom().toFixed(1)),
                  });
                }}
              >
                {t('mapCurrentLocation')}
              </Button>
            </AccordionDetails>
          </Accordion>
          <Accordion>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Typography variant="subtitle1">{t('sharedPermissions')}</Typography>
            </AccordionSummary>
            <AccordionDetails className={classes.details}>
              <TextField
                label={t('userExpirationTime')}
                type="date"
                value={item.expirationTime ? item.expirationTime.split('T')[0] : '2099-01-01'}
                onChange={(e) => {
                  if (e.target.value) {
                    setItem({ ...item, expirationTime: new Date(e.target.value).toISOString() });
                  }
                }}
                disabled={!manager}
              />
              <TextField
                type="number"
                value={item.deviceLimit || 0}
                onChange={(e) => setItem({ ...item, deviceLimit: Number(e.target.value) })}
                label={t('userDeviceLimit')}
                disabled={!admin}
              />
              <TextField
                type="number"
                value={item.userLimit || 0}
                onChange={(e) => setItem({ ...item, userLimit: Number(e.target.value) })}
                label={t('userUserLimit')}
                disabled={!admin}
              />
              <Button variant="outlined" color="primary" onClick={() => setRevokeDialogOpen(true)}>
                {t('userRevokeToken')}
              </Button>
              <FormGroup>
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={item.disabled}
                      onChange={(e) => setItem({ ...item, disabled: e.target.checked })}
                    />
                  }
                  label={t('sharedDisabled')}
                  disabled={!manager}
                />
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={item.administrator}
                      onChange={(e) => setItem({ ...item, administrator: e.target.checked })}
                    />
                  }
                  label={t('userAdmin')}
                  disabled={!admin}
                />
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={item.readonly}
                      onChange={(e) => setItem({ ...item, readonly: e.target.checked })}
                    />
                  }
                  label={t('serverReadonly')}
                  disabled={!manager}
                />
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={item.deviceReadonly}
                      onChange={(e) => setItem({ ...item, deviceReadonly: e.target.checked })}
                    />
                  }
                  label={t('userDeviceReadonly')}
                  disabled={!manager}
                />
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={item.limitCommands}
                      onChange={(e) => setItem({ ...item, limitCommands: e.target.checked })}
                    />
                  }
                  label={t('userLimitCommands')}
                  disabled={!manager}
                />
                {item.limitCommands && item.attributes?.speedLimitEnabled && (
                  <Alert severity="warning" sx={{ mt: -1 }}>
                    {t('speedLimitConflictWarning')}
                  </Alert>
                )}
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={item.disableReports}
                      onChange={(e) => setItem({ ...item, disableReports: e.target.checked })}
                    />
                  }
                  label={t('userDisableReports')}
                  disabled={!manager}
                />
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={item.fixedEmail}
                      onChange={(e) => setItem({ ...item, fixedEmail: e.target.checked })}
                    />
                  }
                  label={t('userFixedEmail')}
                  disabled={!manager}
                />
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={!!item.attributes?.showDetails}
                      onChange={(e) =>
                        setItem({
                          ...item,
                          attributes: { ...item.attributes, showDetails: e.target.checked },
                        })
                      }
                    />
                  }
                  label={t('userShowDetails')}
                  disabled={!admin}
                />
              </FormGroup>
            </AccordionDetails>
          </Accordion>
          {admin && !item.administrator && (
            <Accordion>
              <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                <Typography variant="subtitle1">{t('userSpeedLimitEnabled')}</Typography>
              </AccordionSummary>
              <AccordionDetails className={classes.details}>
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={!!item.attributes?.speedLimitEnabled}
                      onChange={(e) =>
                        setItem({
                          ...item,
                          attributes: {
                            ...item.attributes,
                            speedLimitEnabled: e.target.checked,
                          },
                        })
                      }
                    />
                  }
                  label={t('userSpeedLimitEnabled')}
                />
              </AccordionDetails>
            </Accordion>
          )}
          {admin && !item.administrator && (
            <Accordion>
              <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                <Typography variant="subtitle1">{t('userReportPermissions')}</Typography>
              </AccordionSummary>
              <AccordionDetails className={classes.details}>
                <Typography variant="body2" color="textSecondary">
                  Solo puede abrir los reportes marcados; el servidor rechaza los demás aunque los
                  pida por fuera de la aplicación. Si no marca ninguno, no ve reportes. Se guarda
                  con el botón Guardar.
                </Typography>
                {!reportsConfigured && (
                  <Alert severity="info">
                    Esta cuenta nunca se configuró: por ahora solo tiene «{t('reportReplay')}», como
                    hasta ahora.
                  </Alert>
                )}
                {item.disableReports && (
                  <Alert severity="warning">
                    Esta cuenta tiene marcado «{t('userDisableReports')}» en Permisos: no puede
                    abrir ningún reporte aunque los marque aquí. Desmárquelo para que sirvan.
                  </Alert>
                )}
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={allowedReports.length === reportOptions.length}
                      indeterminate={
                        allowedReports.length > 0 && allowedReports.length < reportOptions.length
                      }
                      onChange={(e) =>
                        setAllowedReports(
                          e.target.checked ? reportOptions.map(({ key }) => key) : [],
                        )
                      }
                    />
                  }
                  label={<Typography sx={{ fontWeight: 'bold' }}>Todos los reportes</Typography>}
                />
                <Divider />
                {reportOptions.map(({ key, label }) => (
                  <FormControlLabel
                    key={key}
                    control={
                      <Checkbox
                        checked={allowedReports.includes(key)}
                        onChange={(e) =>
                          setAllowedReports(
                            e.target.checked
                              ? [...allowedReports, key]
                              : allowedReports.filter((r) => r !== key),
                          )
                        }
                      />
                    }
                    label={label}
                  />
                ))}
              </AccordionDetails>
            </Accordion>
          )}
          <EditAttributesAccordion
            attribute={attribute}
            attributes={item.attributes}
            setAttributes={(attributes) => setItem({ ...item, attributes })}
            definitions={{ ...commonUserAttributes, ...userAttributes }}
            focusAttribute={attribute}
          />
          {registrationEnabled && item.id === currentUser.id && !manager && (
            <Accordion>
              <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                <Typography variant="subtitle1" color="error">
                  {t('userDeleteAccount')}
                </Typography>
              </AccordionSummary>
              <AccordionDetails className={classes.details}>
                <TextField
                  value={deleteEmail}
                  onChange={(e) => setDeleteEmail(e.target.value)}
                  label={t('userEmail')}
                  error={deleteFailed}
                />
                <Button
                  variant="outlined"
                  color="error"
                  onClick={handleDelete}
                  startIcon={<DeleteForeverIcon />}
                >
                  {t('userDeleteAccount')}
                </Button>
              </AccordionDetails>
            </Accordion>
          )}
        </>
      )}
      <Dialog open={revokeDialogOpen} onClose={closeRevokeDialog} fullWidth maxWidth="xs">
        <DialogContent className={classes.details}>
          <TextField
            value={revokeToken}
            onChange={(e) => setRevokeToken(e.target.value)}
            label={t('userToken')}
            autoFocus
            fullWidth
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={closeRevokeDialog}>{t('sharedCancel')}</Button>
          <Button onClick={handleRevokeToken} disabled={!revokeToken} variant="contained">
            {t('userRevokeToken')}
          </Button>
        </DialogActions>
      </Dialog>
    </EditItemView>
  );
};

export default UserPage;
