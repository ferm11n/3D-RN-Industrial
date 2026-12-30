export type AreaStatus = 'Disponible' | 'En evaluación' | 'En producción';

export type NodeCategory =
  | 'polo_servicios'
  | 'yacimiento'
  | 'estacion_bombeo'
  | 'terminal_crudo'
  | 'puerto'
  | 'lng_offshore'
  | 'capital';

export type CorridorType = 'ducto' | 'ruta' | 'electricidad';

export interface TelemetryMetric {
  id: string;
  label: string;
  value: string;
  unit: string;
  status: 'nominal' | 'alerta' | 'optimo';
  delta?: string;
}

export interface NodeTelemetry {
  isMock: boolean;
  updatedLabel: string;
  wellCountActive: number;
  wellCountTotal: number;
  metrics: TelemetryMetric[];
}

export interface GroundWaypoint {
  id: string;
  name: string;
  type: 'acceso' | 'pozo' | 'campamento' | 'mirador' | 'subestacion';
  lon: number;
  lat: number;
  description: string;
}

export interface AreaProperties {
  id: string;
  codigo: string;
  nombre: string;
  cuenca: string;
  estado: AreaStatus;
  superficie_km2: number;
  recurso: string;
  ciudad_cercana: string;
  distancia_ciudad_km: number;
  distancia_ruta_km: number;
  ruta_referencia: string;
  distancia_energia_km: number;
  resumen_ejecutivo: string;
  destacados: string[];
  pliego_ref: string;
  centroide: [number, number]; // [lon, lat]
  hitos: GroundWaypoint[];
}

export interface AreaFeature {
  type: 'Feature';
  properties: AreaProperties;
  geometry: {
    type: 'Polygon';
    coordinates: number[][][];
  };
}

export interface AreasGeoJSON {
  type: 'FeatureCollection';
  name: string;
  features: AreaFeature[];
}

export interface NodeProperties {
  id: string;
  nombre: string;
  subtitulo: string;
  categoria: NodeCategory;
  ciudad_referencia: string;
  altitud_m: number;
  operativo: boolean;
  descripcion: string;
  capacidad_clave: string;
  modelUrl?: string;
  assetKind:
    | 'industrial_hub'
    | 'oilfield_battery'
    | 'pumping_station'
    | 'tank_terminal'
    | 'port_pier'
    | 'lng_offshore'
    | 'institutional_hq';
  telemetry?: NodeTelemetry;
}

export interface NodeFeature {
  type: 'Feature';
  properties: NodeProperties;
  geometry: {
    type: 'Point';
    coordinates: [number, number]; // [lon, lat]
  };
}

export interface NodesGeoJSON {
  type: 'FeatureCollection';
  name: string;
  features: NodeFeature[];
}

export interface CorridorProperties {
  id: string;
  nombre: string;
  tipo: CorridorType;
  subtipo: string;
  color: string;
  ancho: number;
  descripcion: string;
  longitud_km: number;
}

export interface CorridorFeature {
  type: 'Feature';
  properties: CorridorProperties;
  geometry: {
    type: 'LineString';
    coordinates: [number, number][];
  };
}

export interface CorridorsGeoJSON {
  type: 'FeatureCollection';
  name: string;
  features: CorridorFeature[];
}

export interface LayerVisibility {
  areas: boolean;
  ductos: boolean;
  rutas: boolean;
  electricidad: boolean;
  nodos: boolean;
  etiquetas: boolean;
}

export interface CameraTelemetry {
  headingDeg: number;
  pitchDeg: number;
  altitudeM: number;
  altitudeFt: number;
  cameraLon: number;
  cameraLat: number;
  cursorLon: number | null;
  cursorLat: number | null;
  nearestCity: string;
  nearestCityDistanceKm: number;
}

export type SelectedEntity =
  | { kind: 'area'; feature: AreaFeature }
  | { kind: 'node'; feature: NodeFeature }
  | null;

export type AppViewMode = 'aerial' | 'ground';
export type DisplayMode = 'comercial' | 'tecnico';
