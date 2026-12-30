import areasRaw from './areas.json';
import nodesRaw from './nodes.json';
import corridorsRaw from './corridors.json';
import type { AreasGeoJSON, CorridorsGeoJSON, NodesGeoJSON } from '../types/gis';

// Capa de acceso a datos preparada para ser reemplazada por fetch a FastAPI + PostGIS
export const areasData = areasRaw as AreasGeoJSON;
export const nodesData = nodesRaw as NodesGeoJSON;
export const corridorsData = corridorsRaw as CorridorsGeoJSON;
