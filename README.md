# EDHIPSA — Mundo 3D Interactivo & Data Room Territorial (Río Negro)

Aplicación web 3D estilo maqueta/videojuego interactivo 100% open-source (**React + TypeScript + Three.js + Tailwind CSS**) para **EDHIPSA** (Río Negro, Argentina). Permite sobrevolar en helicóptero o recorrer en camioneta 4x4 el territorio comprimido y jugable de Río Negro: desde el Alto Valle y Puesto Flores hasta Estación Chelforó, Puerto SAE, SESA LNG, Punta Colorada (VMOS) y Viedma.

## Características Principales
- **Terreno Patagónico 3D esculpido**: bardas, mesetas, valle irrigado del Río Negro y Golfo San Matías a escala comprimida jugable (recorrés de punta a punta en segundos).
- **Infraestructura física 3D con sombras reales**:
  - **Caños / Ductos 3D** con soportes y válvulas (Oleoducto VMOS en naranja y Gasoducto San Matías en cian).
  - **Torres de Alta Tensión 132 kV** con tendido de cables y **Rutas Nacionales 3D** (RN 22, RN 250, RN 3).
  - **Plantas y nodos en 3D animados**: Puesto Flores (batería, tanques, antorcha encendida, piletas y 4 cigüeñas bombeando), Chelforó (estación de bombeo y colectores), Punta Colorada (6 tanques de crudo, ducto submarino, monoboya y petrolero VLCC), Puerto SAE (muelle, grúas, contenedores y buque), SESA LNG (2 buques FLNG con esferas criogénicas Moss), Alto Valle y Viedma.
  - **Áreas en oferta**: perímetro iluminado 3D, estacas en vértices, torre de perforación, campamento modular, **NPCs con EPP** y **fauna patagónica** (guanacos y cóndores planeando).
- **3 Modos de exploración instantáneos**:
  - **Helicóptero** (`WASD` + `Q/E` altura, rotor animado y sombra proyectada en el terreno).
  - **Camioneta 4x4** (`G` o botón *Bajar al terreno en 4x4*, sigue la pendiente del terreno, polvo trasero y faros en modo Noche).
  - **Vista Aérea** (`V`, órbita libre, pan y zoom `-`/`+`).
- **Data Room y Mesa de Negocio**: carteles flotantes 3D clickeables, barra inferior de filtros por estado, navegación `Anterior / Siguiente` (`N`), descarga real de `.geojson` y formulario validado de Mesa de Negocio.

## Inicio Rápido
```bash
npm install
npm run dev
```
Abrir `http://localhost:5173`.
