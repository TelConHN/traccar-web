import MapboxDraw from '@mapbox/mapbox-gl-draw';

const { simple_select: SimpleSelect, direct_select: DirectSelect } = MapboxDraw.modes;

// Administrador: puede mover y cambiar la forma, pero antes de guardar se le pregunta. Para que
// salga una sola pregunta y al terminar, el arrastre se cierra al salir del mapa (si no, quedaba
// abierto y volvía a avisar al regresar) y agregar un punto no avisa hasta soltarlo.
export const editableModes = {
  ...MapboxDraw.modes,
  simple_select: {
    ...SimpleSelect,
    onMouseOut(state) {
      if (state.dragMoving) this.fireUpdate();
      this.stopExtendedInteractions(state);
      return true;
    },
  },
  direct_select: {
    ...DirectSelect,
    onMidpoint(state, e) {
      this.startDragging(state, e);
      const about = e.featureTarget.properties;
      state.feature.addCoordinate(about.coord_path, about.lng, about.lat);
      state.selectedCoordPaths = [about.coord_path];
    },
    onMouseOut(state) {
      if (state.dragMoving) this.fireUpdate();
      this.stopDragging(state);
      return true;
    },
  },
};

// Los demás: la geocerca se puede elegir, pero no arrastrar ni cambiarle los puntos. Arrastrar
// encima de ella mueve el mapa. El servidor también lo rechaza (GeofenceResource.update).
export const fixedModes = {
  ...MapboxDraw.modes,
  simple_select: {
    ...SimpleSelect,
    startOnActiveFeature() {},
    clickOnVertex() {},
    clickOnFeature(state, e) {
      const selected = this.isSelected(e.featureTarget.properties.id);
      if (selected && !e.originalEvent?.shiftKey) return;
      SimpleSelect.clickOnFeature.call(this, state, e);
      this.updateUIClasses({ mouse: 'pointer' });
    },
    toDisplayFeatures(state, geojson, display) {
      geojson.properties.active = this.isSelected(geojson.properties.id) ? 'true' : 'false';
      display(geojson);
      this.fireActionable();
    },
  },
};
