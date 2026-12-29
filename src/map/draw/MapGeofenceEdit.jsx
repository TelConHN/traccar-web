import '@mapbox/mapbox-gl-draw/dist/mapbox-gl-draw.css';
import * as maplibregl from 'maplibre-gl';
import MapboxDraw from '@mapbox/mapbox-gl-draw';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Tooltip,
} from '@mui/material';

import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { useTheme } from '@mui/material/styles';
import { map } from '../core/MapView';
import { findFonts, geofenceToFeature, geometryToArea } from '../core/mapUtil';
import { messagesActions, geofencesActions } from '../../store';
import { useCatchCallback } from '../../reactHelper';
import drawTheme from './theme';
import { editableModes, fixedModes } from './geofenceModes';
import { useTranslation } from '../../common/components/LocalizationProvider';
import fetchOrThrow from '../../common/util/fetchOrThrow';
import { useAdministrator } from '../../common/util/permissions';

MapboxDraw.constants.classes.CONTROL_BASE = 'maplibregl-ctrl';
MapboxDraw.constants.classes.CONTROL_PREFIX = 'maplibregl-ctrl-';
MapboxDraw.constants.classes.CONTROL_GROUP = 'maplibregl-ctrl-group';

// refresh: recarga el store (la pantalla de geocercas decide si son las propias o las de todos).
// visibleIds: si viene, solo se dibujan esas. onRemoveRequest: si viene, el bote de basura no
// borra directo sino que le pide confirmación a la pantalla. newQuery: se agrega al abrir el
// formulario de la geocerca recién dibujada (p. ej. ?cliente=ID desde la pestaña Usuarios).
const MapGeofenceEdit = ({
  selectedGeofenceId,
  refresh,
  visibleIds,
  onRemoveRequest,
  newQuery = '',
}) => {
  const theme = useTheme();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const t = useTranslation();
  const [hintAnchor, setHintAnchor] = useState(null);
  const [hintDismissed, setHintDismissed] = useState(false);
  const admin = useAdministrator();
  const [pendingChanges, setPendingChanges] = useState([]);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const draw = useMemo(
    () =>
      new MapboxDraw({
        displayControlsDefault: false,
        modes: admin ? editableModes : fixedModes,
        controls: {
          polygon: true,
          line_string: true,
          trash: true,
        },
        userProperties: true,
        styles: [
          ...drawTheme,
          {
            id: 'gl-draw-title',
            type: 'symbol',
            filter: ['all'],
            layout: {
              'text-field': '{user_name}',
              'text-font': findFonts(map),
              'text-size': 12,
            },
            paint: {
              'text-halo-color': 'white',
              'text-halo-width': 1,
            },
          },
        ],
      }),
    [admin],
  );

  const geofences = useSelector((state) => state.geofences.items);

  const defaultRefresh = useCatchCallback(async () => {
    const response = await fetchOrThrow('api/geofences');
    dispatch(geofencesActions.refresh(await response.json()));
  }, [dispatch]);
  const refreshGeofences = refresh || defaultRefresh;

  useEffect(() => {
    refreshGeofences();

    map.addControl(draw, theme.direction === 'rtl' ? 'top-right' : 'top-left');
    setHintAnchor(map.getContainer().querySelector('.mapbox-gl-draw_polygon'));

    const dismissHint = () => setHintDismissed(true);
    map.on('draw.modechange', dismissHint);
    map.on('draw.selectionchange', dismissHint);
    return () => {
      map.off('draw.modechange', dismissHint);
      map.off('draw.selectionchange', dismissHint);
      map.removeControl(draw);
    };
  }, [refreshGeofences, draw, theme.direction]);

  useEffect(() => {
    const listener = async (event) => {
      const feature = event.features[0];
      const newItem = { name: t('sharedGeofence'), area: geometryToArea(feature.geometry) };
      draw.delete(feature.id);
      try {
        const response = await fetchOrThrow('api/geofences', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(newItem),
        });
        const item = await response.json();
        navigate(`/settings/geofence/${item.id}${newQuery}`);
      } catch (error) {
        dispatch(messagesActions.push(error.message));
      }
    };

    map.on('draw.create', listener);
    return () => map.off('draw.create', listener);
  }, [dispatch, navigate, newQuery, draw, t]);

  useEffect(() => {
    const listener = async (event) => {
      const feature = event.features[0];
      // Quitarle un punto a un triángulo lo borra: se pregunta por el borrado, no por el cambio.
      setConfirmOpen(false);
      if (onRemoveRequest) {
        onRemoveRequest(feature.id);
        return;
      }
      try {
        await fetchOrThrow(`api/geofences/${feature.id}`, { method: 'DELETE' });
        refreshGeofences();
      } catch (error) {
        dispatch(messagesActions.push(error.message));
      }
    };

    map.on('draw.delete', listener);
    return () => map.off('draw.delete', listener);
  }, [dispatch, refreshGeofences, onRemoveRequest]);

  // Mover o cambiar la forma no se guarda solo: queda en espera hasta que el administrador responda.
  useEffect(() => {
    const listener = (event) => {
      const changes = event.features
        .filter((feature) => geofences[feature.id])
        .map((feature) => ({
          id: feature.id,
          name: geofences[feature.id].name,
          area: geometryToArea(feature.geometry),
        }));
      if (changes.length) {
        setPendingChanges(changes);
        setConfirmOpen(true);
      }
    };

    map.on('draw.update', listener);
    return () => map.off('draw.update', listener);
  }, [geofences]);

  const drawGeofences = useCallback(() => {
    draw.deleteAll();
    Object.values(geofences)
      .filter((geofence) => !visibleIds || visibleIds.has(geofence.id))
      .forEach((geofence) => {
        draw.add(geofenceToFeature(theme, geofence));
      });
  }, [geofences, visibleIds, draw, theme]);

  useEffect(() => drawGeofences(), [drawGeofences]);

  const handleCancelChanges = () => {
    setConfirmOpen(false);
    drawGeofences();
  };

  const handleSaveChanges = async () => {
    setSaving(true);
    try {
      for (const { id, area } of pendingChanges) {
        await fetchOrThrow(`api/geofences/${id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...geofences[id], area }),
        });
      }
    } catch (error) {
      dispatch(messagesActions.push(error.message));
      // No se guardó: vuelve a donde estaba, para no mostrar un lugar que no es el real.
      drawGeofences();
    }
    setSaving(false);
    setConfirmOpen(false);
    refreshGeofences();
  };

  useEffect(() => {
    if (selectedGeofenceId) {
      const feature = draw.get(selectedGeofenceId);
      if (!feature) {
        return;
      }
      let { coordinates } = feature.geometry;
      if (Array.isArray(coordinates[0][0])) {
        [coordinates] = coordinates;
      }
      const bounds = coordinates.reduce(
        (bounds, coordinate) => bounds.extend(coordinate),
        new maplibregl.LngLatBounds(coordinates[0], coordinates[1]),
      );
      const canvas = map.getCanvas();
      map.fitBounds(bounds, { padding: Math.min(canvas.width, canvas.height) * 0.1 });
    }
  }, [selectedGeofenceId, draw]);

  return (
    <>
      <Tooltip
        open={Boolean(hintAnchor) && !hintDismissed && !selectedGeofenceId}
        title={t('sharedGeofenceHint')}
        placement={theme.direction === 'rtl' ? 'left' : 'right'}
        arrow
        disableInteractive
        slotProps={{ popper: { anchorEl: hintAnchor } }}
      >
        <span />
      </Tooltip>
      <Dialog
        open={confirmOpen}
        onClose={saving ? undefined : handleCancelChanges}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>
          {pendingChanges.length === 1
            ? `¿Guardar el cambio de «${pendingChanges[0].name}»?`
            : `¿Guardar el cambio de ${pendingChanges.length} geocercas?`}
        </DialogTitle>
        <DialogContent>
          <DialogContentText>
            {pendingChanges.length === 1
              ? 'La geocerca se movió o cambió de forma.'
              : `Se movieron: ${pendingChanges.map((change) => change.name).join(', ')}.`}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCancelChanges} disabled={saving}>
            Cancelar
          </Button>
          <Button variant="contained" onClick={handleSaveChanges} disabled={saving}>
            Guardar
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

export default MapGeofenceEdit;
