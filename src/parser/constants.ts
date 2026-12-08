/*
 * Lookup tables: box descriptions, tag names, codec and color space codes.
 * Values are English source strings; the UI translates them with `t()` at the place of use.
 */

/** Boxes that contain only other boxes. */
export const CONTAINERS: ReadonlySet<string> = new Set(['moov', 'trak', 'mdia', 'minf', 'stbl', 'edts', 'dinf', 'mvex', 'moof', 'traf', 'sinf', 'schi', 'rinf', 'tref', 'mfra']);

/** Human-readable description of a box type. */
export const DESC: Readonly<Record<string, string>> = {
  ftyp: 'File type and compatible brands', styp: 'Segment type', moov: 'Movie metadata (container)', mvhd: 'Movie header',
  trak: 'Track', tkhd: 'Track header', mdia: 'Track media', mdhd: 'Media header', hdlr: 'Handler type',
  minf: 'Media information', vmhd: 'Video header', smhd: 'Sound header', dinf: 'Data information', dref: 'Data references',
  'url ': 'Data URL', stbl: 'Sample tables', stsd: 'Sample descriptions (codecs)', stts: 'Sample timing', ctts: 'Composition offsets',
  stss: 'Key frames', stsc: 'Samples per chunk', stsz: 'Sample sizes', stco: 'Chunk offsets (32-bit)', co64: 'Chunk offsets (64-bit)',
  edts: 'Edit list', elst: 'Edits', udta: 'User data', meta: 'Metadata', ilst: 'Tag list', keys: 'Metadata keys',
  mdat: 'Media data (frames/sound)', free: 'Free space', skip: 'Skip', wide: 'Size extension', uuid: 'Extension (UUID)',
  moof: 'Movie fragment', mfhd: 'Fragment header', traf: 'Track fragment', tfhd: 'Track fragment header', tfdt: 'Fragment decode time',
  trun: 'Fragment samples', mvex: 'Movie extends (fMP4)', mehd: 'Fragmented movie duration', trex: 'Track defaults (fMP4)',
  sidx: 'Segment index', mfra: 'Fragment random access', pssh: 'DRM (PSSH)', sinf: 'Protection information', frma: 'Original format',
  schm: 'Protection scheme', schi: 'Scheme information', avcC: 'H.264 configuration', hvcC: 'H.265 configuration', av1C: 'AV1 configuration', vpcC: 'VP9 configuration',
  esds: 'Elementary stream descriptor', colr: 'Color space', pasp: 'Pixel aspect ratio', btrt: 'Bitrate', clli: 'HDR: light levels',
  mdcv: 'HDR: mastering display', fiel: 'Field order', dOps: 'Opus configuration', XMP_: 'XMP metadata', data: 'Tag value', mean: 'Namespace', name: 'Name',
  tref: 'Track references', sdtp: 'Sample dependencies', sbgp: 'Sample groups', sgpd: 'Sample group description',
};

/** iTunes / QuickTime tag atoms (ilst items and © atoms in udta). */
export const ATOMS: Readonly<Record<string, string>> = {
  '\xA9nam': 'Title', '\xA9ART': 'Artist', '\xA9alb': 'Album', '\xA9day': 'Date / year', '\xA9too': 'Encoding software',
  '\xA9cmt': 'Comment', '\xA9gen': 'Genre', '\xA9grp': 'Grouping', '\xA9lyr': 'Lyrics',
  '\xA9xyz': 'GPS coordinates', '\xA9mod': 'Model', '\xA9swr': 'Software', '\xA9dir': 'Director',
  '\xA9prd': 'Producer', '\xA9cpy': 'Copyright', '\xA9des': 'Description', '\xA9inf': 'Information', '\xA9fmt': 'Format',
  '\xA9src': 'Source', '\xA9ope': 'Original artist', '\xA9req': 'Requirements', '\xA9enc': 'Encoded by',
  '\xA9mvn': 'Movement name', '\xA9mvi': 'Movement number', '\xA9con': 'Conductor', '\xA9dis': 'Distributor', '\xA9edl': 'Editor',
  '\xA9ed1': 'Edit 1', '\xA9hst': 'Host', '\xA9pub': 'Publisher', '\xA9prf': 'Performers (prf)', '\xA9arg': 'Arranger',
  '\xA9ard': 'Art director', '\xA9cak': 'Acknowledgement', '\xA9trk': 'Track name', '\xA9sne': 'Sound engineer', '\xA9sol': 'Soloist',
  '\xA9sfx': 'Sound effects', '\xA9st3': 'Subtitle', '\xA9swf': 'Screenwriter', '\xA9thx': 'Thanks', '\xA9url': 'URL',
  '\xA9wrn': 'Warning', '\xA9wrt': 'Lyricist', '\xA9mak': 'Manufacturer', '\xA9nrt': 'Narrator', '\xA9lab': 'Label',
  aART: 'Album artist', covr: 'Cover art', cprt: 'Copyright', desc: 'Description', ldes: 'Long description',
  trkn: 'Track number', disk: 'Disc number', tmpo: 'Tempo (BPM)', cpil: 'Compilation', pgap: 'Gapless playback', stik: 'Media type',
  gnre: 'Genre (ID3)', tvsh: 'TV show', tvsn: 'Season', tves: 'Episode', tven: 'Episode title', tvnn: 'TV network',
  purd: 'Purchase date', apID: 'Apple ID', ownr: 'Owner', soal: 'Sort: album', soar: 'Sort: artist',
  sonm: 'Sort: title', soaa: 'Sort: album artist', soco: 'Sort: composer', sosn: 'Sort: TV show',
  keyw: 'Keywords', catg: 'Category', hdvd: 'HD video', rtng: 'Rating', cnID: 'Catalog ID', atID: 'Artist ID',
  plID: 'Playlist ID', geID: 'Genre ID', akID: 'Account type', sfID: 'Store front', xid: 'ID', '----': 'Custom tag',
};

/** Well-known QuickTime `keys` names (iPhone and other cameras). */
export const KEYNAMES: Readonly<Record<string, string>> = {
  'com.apple.quicktime.location.ISO6709': 'GPS coordinates', 'com.apple.quicktime.make': 'Manufacturer',
  'com.apple.quicktime.model': 'Model', 'com.apple.quicktime.software': 'Software', 'com.apple.quicktime.creationdate': 'Creation date',
  'com.apple.quicktime.author': 'Author', 'com.apple.quicktime.title': 'Title', 'com.apple.quicktime.description': 'Description',
};

/** Well-known types of the `data` atom. */
export const DATA_TYPES: Readonly<Record<number, string>> = { 0: 'binary (implicit)', 1: 'UTF-8', 2: 'UTF-16', 3: 'S/JIS', 13: 'JPEG', 14: 'PNG', 21: 'signed int', 22: 'unsigned int', 23: 'float32', 24: 'float64', 27: 'BMP' };
/** 3GPP text tags in udta. */
export const GPP: Readonly<Record<string, string>> = { cprt: 'Copyright', titl: 'Title', dscp: 'Description', perf: 'Artist', auth: 'Author', gnre: 'Genre', albm: 'Album', kywd: 'Keywords' };
export const PRIMARIES: Readonly<Record<number, string>> = { 1: 'BT.709', 4: 'BT.470M', 5: 'BT.601 (625)', 6: 'BT.601 (525)', 9: 'BT.2020', 11: 'DCI-P3', 12: 'Display P3' };
export const TRANSFER: Readonly<Record<number, string>> = { 1: 'BT.709', 6: 'BT.601', 13: 'sRGB', 14: 'BT.2020 (10-bit)', 15: 'BT.2020 (12-bit)', 16: 'PQ (SMPTE ST 2084, HDR10)', 18: 'HLG' };
export const MATRIX: Readonly<Record<number, string>> = { 0: 'Identity (RGB)', 1: 'BT.709', 5: 'BT.601 (625)', 6: 'BT.601 (525)', 9: 'BT.2020 NCL', 10: 'BT.2020 CL' };
export const AVC_PROFILES: Readonly<Record<number, string>> = { 44: 'CAVLC 4:4:4 Intra', 66: 'Baseline', 77: 'Main', 88: 'Extended', 100: 'High', 110: 'High 10', 122: 'High 4:2:2', 244: 'High 4:4:4 Predictive' };
/** MPEG-4 object type indication (esds). */
export const OTI: Readonly<Record<number, string>> = { 0x20: 'MPEG-4 Visual', 0x21: 'H.264/AVC', 0x40: 'AAC (MPEG-4 Audio)', 0x69: 'MP3 (MPEG-2)', 0x6b: 'MP3 (MPEG-1)', 0x66: 'AAC Main', 0x67: 'AAC LC', 0x68: 'AAC SSR' };
/** MPEG-4 audio object types (AudioSpecificConfig). */
export const AOT: Readonly<Record<number, string>> = { 1: 'AAC Main', 2: 'AAC-LC', 3: 'AAC SSR', 4: 'AAC LTP', 5: 'HE-AAC (SBR)', 29: 'HE-AAC v2 (PS)', 23: 'ER AAC LD', 39: 'ER AAC ELD', 42: 'USAC' };
/** Sampling frequency index → Hz. */
export const SFREQ: readonly number[] = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350];
/** hdlr handler types. */
export const HANDLERS: Readonly<Record<string, string>> = { vide: 'Video', soun: 'Audio', text: 'Text', sbtl: 'Subtitles', subt: 'Subtitles', tmcd: 'Timecode', meta: 'Metadata', hint: 'Hint', clcp: 'Closed captions', mdir: 'iTunes tags', mdta: 'QuickTime tags' };

/**
 * Table values that are UI text (translated). Codec and standard names
 * such as `BT.709` or `AAC-LC` are not, and stay as they are.
 */
export const TRANSLATED_TABLES = { DESC, ATOMS, KEYNAMES, GPP, HANDLERS } as const;
