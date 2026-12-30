// Geographically faithful, compressed & playable 3D Diorama Layout for Río Negro:
// - Río Negro river flows SOUTH of RN 22 (Alto Valle -> Valle Medio -> Conesa -> Viedma -> Atlantic).
// - Oilfield Triangle on the arid northern barda:
//     * Puesto Prado (Top / North apex)
//     * Puesto Flores (Bottom-Left / SW vertex)
//     * Estancia Vieja (Bottom-Right / SE vertex)
// - Viedma sits as a proper capital city on the SOUTH bank of the Río Negro near the Atlantic mouth.
// - Highways stay cleanly separate from the river and plants; pipelines dip UNDERGROUND at road crossings!

export const WORLD_WIDTH = 780;
export const WORLD_DEPTH = 560;
export const WATER_LEVEL = 0;

export interface WorldPoint2D {
  x: number;
  z: number;
}

// Río Negro river centerline — cleanly SOUTH of RN 22 all the way from Alto Valle to Viedma!
// Ends right at the Atlantic shoreline (x ~ 256, z ~ 20) so it never pokes into the ocean.
export const RIVER_POINTS: [number, number][] = [
  [-330, -34],
  [-245, -24],
  [-175, -18],
  [-105, -16],
  [-35, -18],
  [28, -22],   // Choele Choel bend
  [92, -16],   // General Conesa
  [158, -4],   // Guardia Mitre
  [218, 8],    // North of Viedma (Viedma sits on the SOUTH bank!)
  [254, 16],   // River mouth into Atlantic
];

// Explicit non-overlapping coordinates for every node & offer area
export const SITE_WORLD_POSITIONS: Record<string, WorldPoint2D> = {
  // Alto Valle / Cipolletti (North of Río Negro river, by RN 22)
  'node-alto-valle': { x: -232, z: -56 },

  // THE OILFIELD TRIANGLE (Arid northern barda, north of Alto Valle / RN 22):
  // Puesto Prado (Top apex), Puesto Flores (SW corner), Estancia Vieja (SE corner)
  'area-puesto-prado': { x: -116, z: -158 },   // Top / North apex
  'node-puesto-flores': { x: -154, z: -102 },  // Bottom-Left (SW)
  'area-estancia-vieja': { x: -78, z: -102 },  // Bottom-Right (SE)

  // Valle Medio: Estación Chelforó (north of river, south of RN 22) & Chelforó Sur (south of river)
  'node-chelforo': { x: -6, z: -42 },
  'area-chelforo-sur': { x: -34, z: 32 },

  // Golfo San Matías & Atlantic Coast
  'node-puerto-sae': { x: 118, z: 42 },
  'node-sesa-lng': { x: 76, z: 96 },
  'node-punta-colorada': { x: 68, z: 162 },

  // Viedma (Full provincial capital city on the SOUTH bank of the Río Negro river!)
  'node-viedma': { x: 214, z: 24 },
};

// Oilfield dry-zone centers (terrain turns patagonian ochre/sandstone around yacimientos & south meseta,
// while valleys & eastern plains stay lush green!)
export const ARID_OILFIELD_ZONES: { x: number; z: number; radius: number }[] = [
  { x: -116, z: -158, radius: 44 }, // Puesto Prado
  { x: -154, z: -102, radius: 38 }, // Puesto Flores
  { x: -78, z: -102, radius: 38 },  // Estancia Vieja
  { x: -34, z: 32, radius: 42 },    // Chelforó Sur meseta
];

// Cleanly separated highways & energy corridors
export const CORRIDOR_WORLD_PATHS: Record<string, [number, number][]> = {
  // Oleoducto VMOS (Crudo — naranja): Puesto Prado / Puesto Flores / Estancia Vieja -> Chelforó -> Meseta -> Punta Colorada
  'corr-vmos': [
    [-116, -152], // Puesto Prado collector
    [-150, -104], // Puesto Flores manifold
    [-82, -104],  // Estancia Vieja tie-in
    [-38, -74],
    [-10, -40],   // Estación Chelforó pumping bay
    [16, 12],     // Crosses river valley cleanly
    [36, 78],
    [48, 134],
    [62, 162],    // Punta Colorada tank terminal
  ],

  // Gasoducto San Matías (GNL — cian): Alto Valle -> Puesto Flores -> Estancia Vieja -> Chelforó -> SESA LNG
  'corr-gas-san-matias': [
    [-228, -62],
    [-188, -82],
    [-150, -98],  // Puesto Flores gas plant
    [-82, -98],   // Estancia Vieja gas tie-in
    [-34, -70],
    [-4, -38],    // Estación Chelforó compressor
    [28, 12],
    [52, 62],
    [70, 96],     // SESA LNG coastal plant
  ],

  // Ruta Nacional 22: runs cleanly NORTH of the Río Negro river (Alto Valle -> Valle Medio -> Río Colorado)
  // NEVER touches or clips the river!
  'corr-rn22': [
    [-290, -48],
    [-232, -40],
    [-175, -36],
    [-116, -34],
    [-55, -35],
    [-6, -58],    // Loops cleanly north of Estación Chelforó
    [52, -52],
    [118, -56],
    [190, -64],
  ],

  // Ruta Nacional 250: branches from Valle Medio across a proper bridge into Conesa & Viedma (south bank)
  'corr-rn250': [
    [52, -52],
    [82, -32],
    [98, 2],      // Crosses Río Negro river cleanly on a bridge!
    [146, 16],
    [192, 24],    // Enters Viedma from the west
  ],

  // Ruta Nacional 3: from Viedma west/south along Golfo San Matías (skirting WEST of coastal plants!)
  'corr-rn3': [
    [198, 34],    // Exits Viedma south-west
    [156, 30],
    [118, 24],    // North of Puerto SAE
    [68, 32],
    [46, 62],
    [46, 96],     // West of SESA LNG (Gasoducto dips underground here!)
    [42, 134],
    [40, 162],    // West of Punta Colorada (Oleoducto dips underground here!)
    [36, 200],
  ],

  // Red Eléctrica 132 kV — parallel offset so towers never stand inside roads or buildings
  'corr-lat132-valle': [
    [-250, -66],
    [-190, -62],
    [-122, -62],
    [-58, -64],
    [-6, -68],
    [56, -62],
  ],
  'corr-lat132-atlantico': [
    [56, -62],
    [96, -32],
    [110, 14],
    [58, 52],
    [56, 96],
    [52, 162],
  ],
  'corr-lat132-viedma': [
    [96, -32],
    [152, 6],
    [198, 16],
  ],
};

// Short clean paved access spur roads from main highways to each site entrance gate
export const ACCESS_SPUR_ROADS: [number, number][][] = [
  [[-232, -40], [-232, -47]],  // RN 22 -> Alto Valle
  [[-154, -35], [-154, -90]],  // RN 22 -> Puesto Flores
  [[-78, -35], [-78, -90]],    // RN 22 -> Estancia Vieja
  [[-116, -102], [-116, -145]],// Oilfield internal road -> Puesto Prado (top of triangle)
  [[-6, -58], [-6, -50]],      // RN 22 -> Estación Chelforó
  [[-34, -35], [-34, 20]],     // RN 22 -> Bridge over Río Negro -> Chelforó Sur
  [[118, 24], [118, 33]],      // RN 3 -> Puerto SAE
  [[46, 96], [62, 96]],        // RN 3 -> SESA LNG
  [[40, 162], [54, 162]],      // RN 3 -> Punta Colorada
];

export interface CorridorBadgeDef {
  id: string;
  label: string;
  color: string;
  type: 'ducto' | 'ruta' | 'electricidad';
  x: number;
  z: number;
}

export const CORRIDOR_BADGES: CorridorBadgeDef[] = [
  { id: 'badge-vmos-1', label: 'OLEODUCTO VMOS', color: '#f97316', type: 'ducto', x: -38, z: -74 },
  { id: 'badge-vmos-2', label: 'OLEODUCTO VMOS', color: '#f97316', type: 'ducto', x: 34, z: 108 },
  { id: 'badge-gas-1', label: 'GASODUCTO SAN MATÍAS', color: '#22d3ee', type: 'ducto', x: 26, z: 26 },
  { id: 'badge-rn22', label: 'RUTA NACIONAL 22', color: '#e2e8f0', type: 'ruta', x: -124, z: -34 },
  { id: 'badge-rn3', label: 'RUTA NACIONAL 3', color: '#e2e8f0', type: 'ruta', x: 46, z: 66 },
  { id: 'badge-132kv', label: 'RED ELÉCTRICA 132 kV', color: '#facc15', type: 'electricidad', x: -58, z: -64 },
];

const CENTER_LON = -65.75;
const CENTER_LAT = -40.15;
const SCALE_X = 76;
const SCALE_Z = 84;

export function getSiteWorldPosition(
  id: string,
  fallbackLon: number,
  fallbackLat: number
): WorldPoint2D {
  const mapped = SITE_WORLD_POSITIONS[id];
  if (mapped) return mapped;
  return {
    x: (fallbackLon - CENTER_LON) * SCALE_X,
    z: (CENTER_LAT - fallbackLat) * SCALE_Z,
  };
}

export function worldToLonLat(x: number, z: number): { lon: number; lat: number } {
  return {
    lon: CENTER_LON + x / SCALE_X,
    lat: CENTER_LAT - z / SCALE_Z,
  };
}
