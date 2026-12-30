import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  WorldCanvas,
  type PlayMode,
  type WorldCanvasHandle,
} from './components/WorldCanvas';
import { GameHud, type BottomFilter } from './components/GameHud';
import { LayerControls } from './components/LayerControls';
import { LeftSidebar } from './components/LeftSidebar';
import { AreaDetailDrawer } from './components/AreaDetailDrawer';
import {
  BusinessModal,
  type BusinessModalState,
} from './components/BusinessModal';
import { TelemetryOverlay } from './components/TelemetryOverlay';
import { areasData, nodesData } from './data';
import type {
  AreaFeature,
  CameraTelemetry,
  DisplayMode,
  LayerVisibility,
  NodeFeature,
  SelectedEntity,
} from './types/gis';

const INITIAL_TELEMETRY: CameraTelemetry = {
  headingDeg: 45,
  pitchDeg: -22,
  altitudeM: 250,
  altitudeFt: 820,
  cameraLon: -67.62,
  cameraLat: -38.88,
  cursorLon: null,
  cursorLat: null,
  nearestCity: 'General Roca',
  nearestCityDistanceKm: 12,
};

const INITIAL_LAYERS: LayerVisibility = {
  areas: true,
  ductos: true,
  rutas: true,
  electricidad: true,
  nodos: true,
  etiquetas: true,
};

interface TourItem {
  id: string;
  label: string;
  entity: NonNullable<SelectedEntity>;
}

export const App: React.FC = () => {
  const worldHandleRef = useRef<WorldCanvasHandle | null>(null);
  const [playMode, setPlayMode] = useState<PlayMode>('helicopter');
  const [isNight, setIsNight] = useState(false);
  const [displayMode, setDisplayMode] = useState<DisplayMode>('tecnico');
  const [layersOpen, setLayersOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(true);
  const [layers, setLayers] = useState<LayerVisibility>(INITIAL_LAYERS);
  const [telemetry, setTelemetry] = useState<CameraTelemetry>(INITIAL_TELEMETRY);
  const [speedKmh, setSpeedKmh] = useState(0);
  const [selectedEntity, setSelectedEntity] = useState<SelectedEntity>(null);
  const [activeFilter, setActiveFilter] = useState<BottomFilter>('Todos');
  const [modal, setModal] = useState<BusinessModalState>({ open: false });
  const [proximityNode, setProximityNode] = useState<NodeFeature | null>(null);
  const [proximityDistKm, setProximityDistKm] = useState(0);

  // Ordered tour list combining areas + nodes filtered by the bottom pill bar
  const tourList: TourItem[] = useMemo(() => {
    const items: TourItem[] = [];
    for (const area of areasData.features) {
      if (activeFilter === 'Todos' || activeFilter === area.properties.estado) {
        items.push({
          id: area.properties.id,
          label: area.properties.nombre,
          entity: { kind: 'area', feature: area },
        });
      }
    }
    for (const node of nodesData.features) {
      if (activeFilter === 'Todos' || activeFilter === 'Nodos') {
        items.push({
          id: node.properties.id,
          label: node.properties.nombre,
          entity: { kind: 'node', feature: node },
        });
      }
    }
    return items;
  }, [activeFilter]);

  const visibleSiteIds = useMemo(
    () => new Set(tourList.map((t) => t.id)),
    [tourList]
  );

  const filterOptions = useMemo(() => {
    const disponibles = areasData.features.filter(
      (a) => a.properties.estado === 'Disponible'
    ).length;
    const evaluacion = areasData.features.filter(
      (a) => a.properties.estado === 'En evaluación'
    ).length;
    const produccion = areasData.features.filter(
      (a) => a.properties.estado === 'En producción'
    ).length;
    const nodosCount = nodesData.features.length;

    return [
      {
        key: 'Todos' as BottomFilter,
        label: 'Todos',
        count: areasData.features.length + nodosCount,
      },
      {
        key: 'Disponible' as BottomFilter,
        label: 'Disponible',
        count: disponibles,
        dotColor: '#10b981',
      },
      {
        key: 'En evaluación' as BottomFilter,
        label: 'En evaluación',
        count: evaluacion,
        dotColor: '#f59e0b',
      },
      {
        key: 'En producción' as BottomFilter,
        label: 'En producción',
        count: produccion,
        dotColor: '#38bdf8',
      },
      {
        key: 'Nodos' as BottomFilter,
        label: 'Nodos & Plantas',
        count: nodosCount,
        dotColor: '#f97316',
      },
    ];
  }, []);

  const currentTourIndex = useMemo(() => {
    if (!selectedEntity) return -1;
    const id =
      selectedEntity.kind === 'area'
        ? selectedEntity.feature.properties.id
        : selectedEntity.feature.properties.id;
    return tourList.findIndex((item) => item.id === id);
  }, [selectedEntity, tourList]);

  const stepTour = useCallback(
    (delta: number) => {
      if (tourList.length === 0) return;
      const baseIdx = currentTourIndex < 0 ? (delta > 0 ? -1 : 0) : currentTourIndex;
      const nextIdx = (baseIdx + delta + tourList.length) % tourList.length;
      const nextItem = tourList[nextIdx];
      setSelectedEntity(nextItem.entity);
      setLayersOpen(false);
      worldHandleRef.current?.focusSite(nextItem.id);
    },
    [currentTourIndex, tourList]
  );

  // Global game hotkeys: G (toggle Helicopter / 4x4), V (Aerial View), N (Next site), Esc (Close drawer/modal)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      const k = e.key.toLowerCase();

      if (k === 'n') {
        e.preventDefault();
        stepTour(1);
      } else if (k === 'g') {
        e.preventDefault();
        setPlayMode((prev) =>
          prev === 'ground4x4' ? 'helicopter' : 'ground4x4'
        );
      } else if (k === 'v') {
        e.preventDefault();
        setPlayMode((prev) => (prev === 'aerial' ? 'helicopter' : 'aerial'));
      } else if (k === 'escape') {
        if (modal.open) {
          setModal({ open: false });
        } else if (selectedEntity) {
          setSelectedEntity(null);
        } else if (playMode === 'ground4x4') {
          setPlayMode('helicopter');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modal.open, playMode, selectedEntity, stepTour]);

  const handleToggleLayer = useCallback((key: keyof LayerVisibility) => {
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const handleSelectEntity = useCallback((entity: SelectedEntity) => {
    setSelectedEntity(entity);
    if (entity) {
      setLayersOpen(false);
    }
  }, []);

  const handleSelectAreaFromSidebar = useCallback((area: AreaFeature) => {
    setSelectedEntity({ kind: 'area', feature: area });
    setLayersOpen(false);
    worldHandleRef.current?.focusSite(area.properties.id);
  }, []);

  const handleSelectNodeFromSidebar = useCallback((node: NodeFeature) => {
    setSelectedEntity({ kind: 'node', feature: node });
    setLayersOpen(false);
    worldHandleRef.current?.focusSite(node.properties.id);
  }, []);

  const handleTelemetryUpdate = useCallback(
    (nextTelemetry: CameraTelemetry, nextSpeedKmh: number) => {
      setTelemetry(nextTelemetry);
      setSpeedKmh(nextSpeedKmh);
    },
    []
  );

  const handleProximityTelemetryChange = useCallback(
    (node: NodeFeature | null, distKm: number) => {
      setProximityNode(node);
      setProximityDistKm(distKm);
    },
    []
  );

  const handleExploreGround = useCallback((area: AreaFeature) => {
    setPlayMode('ground4x4');
    setLayersOpen(false);
    setModal({ open: false });
    worldHandleRef.current?.focusSite(area.properties.id, true);
  }, []);

  const handleChangePlayMode = useCallback((nextMode: PlayMode) => {
    setPlayMode(nextMode);
    if (nextMode === 'aerial') {
      worldHandleRef.current?.resetRegionalView();
    }
  }, []);

  const prevSiteLabel =
    tourList.length > 0
      ? tourList[
          (Math.max(0, currentTourIndex) - 1 + tourList.length) % tourList.length
        ]?.label
      : undefined;
  const nextSiteLabel =
    tourList.length > 0
      ? tourList[(Math.max(0, currentTourIndex) + 1) % tourList.length]?.label
      : undefined;

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#070d1c]">
      <WorldCanvas
        playMode={playMode}
        isNight={isNight}
        layers={layers}
        selectedEntity={selectedEntity}
        visibleSiteIds={visibleSiteIds}
        onSelectEntity={handleSelectEntity}
        onTelemetryUpdate={handleTelemetryUpdate}
        onProximityTelemetryChange={handleProximityTelemetryChange}
        worldHandleRef={worldHandleRef}
      />

      <GameHud
        playMode={playMode}
        onChangePlayMode={handleChangePlayMode}
        isNight={isNight}
        onToggleDayNight={() => setIsNight((prev) => !prev)}
        displayMode={displayMode}
        onToggleDisplayMode={() =>
          setDisplayMode((prev) =>
            prev === 'comercial' ? 'tecnico' : 'comercial'
          )
        }
        layersOpen={layersOpen}
        onToggleLayers={() => setLayersOpen((prev) => !prev)}
        sidebarOpen={!sidebarCollapsed}
        onToggleSidebar={() => setSidebarCollapsed((prev) => !prev)}
        onZoomIn={() => worldHandleRef.current?.zoomBy(-1)}
        onZoomOut={() => worldHandleRef.current?.zoomBy(1)}
        onNextSite={() => stepTour(1)}
        onOpenBusinessDesk={() =>
          setModal({
            open: true,
            mode: 'contact',
            targetLabel:
              selectedEntity?.kind === 'area'
                ? `${selectedEntity.feature.properties.codigo} — ${selectedEntity.feature.properties.nombre}`
                : selectedEntity?.kind === 'node'
                  ? `Nodo ${selectedEntity.feature.properties.nombre}`
                  : 'Corredor Energético Río Negro — Consulta General',
          })
        }
        telemetry={telemetry}
        speedKmh={speedKmh}
        activeFilter={activeFilter}
        filterOptions={filterOptions}
        onChangeFilter={setActiveFilter}
        hasRightDrawer={selectedEntity !== null}
      />

      <TelemetryOverlay
        activeNode={proximityNode}
        distanceKm={proximityDistKm}
        displayMode={displayMode}
        onFocusNode={handleSelectNodeFromSidebar}
      />

      {!sidebarCollapsed && (
        <LeftSidebar
          areas={areasData.features}
          nodes={nodesData.features}
          selectedEntity={selectedEntity}
          onSelectArea={handleSelectAreaFromSidebar}
          onSelectNode={handleSelectNodeFromSidebar}
          isCollapsed={false}
          onToggleCollapse={() => setSidebarCollapsed(true)}
        />
      )}

      <AreaDetailDrawer
        selectedEntity={selectedEntity}
        onClose={() => setSelectedEntity(null)}
        onOpenDataRoom={(area) =>
          setModal({ open: true, mode: 'dataroom', area })
        }
        onOpenBusinessDesk={(targetLabel, refCode) =>
          setModal({ open: true, mode: 'contact', targetLabel, refCode })
        }
        onExploreGround={handleExploreGround}
        prevSiteLabel={prevSiteLabel}
        nextSiteLabel={nextSiteLabel}
        onPrevSite={() => stepTour(-1)}
        onNextSite={() => stepTour(1)}
      />

      <LayerControls
        isOpen={layersOpen}
        layers={layers}
        onToggleLayer={handleToggleLayer}
        onClose={() => setLayersOpen(false)}
      />

      <BusinessModal
        modal={modal}
        onClose={() => setModal({ open: false })}
        onSwitchToContact={(targetLabel, refCode) =>
          setModal({ open: true, mode: 'contact', targetLabel, refCode })
        }
      />
    </main>
  );
};

export default App;
