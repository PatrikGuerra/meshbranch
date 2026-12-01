// Public API of three-cad-measure (docs/PLUGIN.md, section 5). Everything else is internal.
export const VERSION = '0.1.0';

export { MeasureTool, type MeasureState, type MeasureToolOptions, type Picker } from './tool';
export { MeasureHost, type HostOptions } from './host';
export { estimatedFaces } from './estimate';
export { buildTopology, faceRanges, type Topology } from './topology';
export { measure } from './measure';
export type { Edge, EdgeShape, Entity, Face, FaceShape, FaceSource, Row, Vertex } from './types';
