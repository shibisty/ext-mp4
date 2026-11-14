/** Значение поля, отображаемого в таблице бокса. */
export type FieldValue = string | number;

export interface BoxImage {
  mime: string;
  bytes: Uint8Array<ArrayBuffer>;
}

/**
 * Машиночитаемые данные бокса. Набор полей зависит от типа бокса,
 * поэтому все поля необязательны.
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
  // таблицы сэмплов
  samples?: number;
  count?: number;
  total?: number;
  // кодеки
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
  // теги
  place?: string;
  value?: string;
  text?: string;
}

export interface BoxNode {
  /** FourCC типа бокса. */
  type: string;
  /** Тип как 32-битное число (нужно для ключей QuickTime `keys`). */
  typeNum: number;
  /** Абсолютное смещение бокса в файле. */
  offset: number;
  size: number;
  headerSize: number;
  /** Человекочитаемые поля для таблицы. */
  fields: Record<string, FieldValue>;
  children: BoxNode[];
  data: BoxData;
  uuid?: string;
  /** Текстовое содержимое (XMP, printable-данные). */
  text?: string;
  image?: BoxImage;
  /** Подпись тега (для элементов ilst / udta). */
  label?: string;
  /** Альтернативное отображение типа (например `#3` для ключей QuickTime). */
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

/** Минимум от File/Blob, который нужен парсеру. */
export interface BlobLike {
  readonly size: number;
  slice(start?: number, end?: number): { arrayBuffer(): Promise<ArrayBuffer> };
}
