// Public API of three-cad-measure (docs/PLUGIN.md, section 5).
export const VERSION = '0.1.0';

export type { Edge, EdgeShape, Entity, Face, FaceShape, FaceSource, Row, Vertex } from './types';
export { classifyEdge, classifyFace, eigen3 } from './classify';
export { angleBetween, axisOf, direction, edgeCenter, maxPair, minPair, segSeg, shapeOf, type Pair } from './distance';
export { estimatedFaces } from './estimate';
export { arcLength, distanceRow, measure, mm } from './measure';
export { MeasureHost, type HostOptions } from './host';
export { buildTopology, faceRanges, meshTopology, type MeshTopology, type Topology } from './topology';
export { pickCorner, pickTopology, SNAP_PX } from './picker';
export { COLORS } from './overlay';
export { MeasureTool, type MeasureState, type MeasureToolOptions, type Picker } from './tool';
