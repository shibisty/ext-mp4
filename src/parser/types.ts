/** Value of a field shown in a box table. */
export type FieldValue = string | number;

export interface BoxImage {
  mime: string;
  bytes: Uint8Array<ArrayBuffer>;
}

/**
 * Machine-readable box data. The set of fields depends on the box type,
 * so every field is optional.
 */
export interface BoxData {
  // ftyp / styp
  major?: string;
  minor?: number;
  compat?: string[];
  // mvhd / tkhd / mdhd
  created?: number;
  modified?: number;
  timescale?: number;
  duration?: number;
  rate?: number;
  volume?: number;
  nextTrack?: number;
  id?: number;
  layer?: number;
  altGroup?: number;
  rotation?: number;
  width?: number;
  height?: number;
  enabled?: boolean;
  lang?: string;
  // hdlr
  handler?: string;
  name?: string;
  // sample tables
  samples?: number;
  count?: number;
  total?: number;
  // codecs
  format?: string;
  compressor?: string;
  depth?: number;
  channels?: number;
  sampleSize?: number;
  sampleRate?: number;
  codec?: string;
  profile?: number;
  level?: number;
  tier?: number;
  bitDepth?: number;
  // esds
  oti?: number;
  streamType?: number;
  maxBitrate?: number;
  avgBitrate?: number;
  aot?: number;
  sfi?: number;
  chan?: number;
  // colr / pasp / btrt / clli
  primaries?: number;
  transfer?: number;
  matrix?: number;
  fullRange?: number;
  h?: number;
  v?: number;
  max?: number;
  avg?: number;
  maxCLL?: number;
  maxFALL?: number;
  // XMP
  isXmp?: boolean;
  // tags
  place?: string;
  value?: string;
  text?: string;
}

export interface BoxNode {
  /** Box type FourCC. */
  type: string;
  /** Type as a 32-bit number (needed for QuickTime `keys` indices). */
  typeNum: number;
  /** Absolute offset of the box in the file. */
  offset: number;
  size: number;
  headerSize: number;
  /** Human-readable fields for the table, in the UI language at parse time. */
  fields: Record<string, FieldValue>;
  children: BoxNode[];
  data: BoxData;
  uuid?: string;
  /** Text content (XMP, printable data). */
  text?: string;
  image?: BoxImage;
  /** Tag label (ilst / udta items). */
  label?: string;
  /** Alternative type display (for example `#3` for QuickTime keys). */
  typeDisplay?: string;
  isTag?: boolean;
}

export interface ParseState {
  keys: string[];
  handler: string | null;
}

export interface ParseContext {
  st: ParseState;
  parent?: string;
  inStsd?: boolean;
  inIlst?: boolean;
  inItem?: boolean;
  inUdta?: boolean;
  itemType?: string;
}

/** The part of File/Blob the parser needs. */
export interface BlobLike {
  readonly size: number;
  slice(start?: number, end?: number): { arrayBuffer(): Promise<ArrayBuffer> };
}
