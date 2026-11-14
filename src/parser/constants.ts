/* Справочники: описания боксов, имена тегов, коды кодеков и цветовых пространств. */

export const CONTAINERS: ReadonlySet<string> = new Set(['moov', 'trak', 'mdia', 'minf', 'stbl', 'edts', 'dinf', 'mvex', 'moof', 'traf', 'sinf', 'schi', 'rinf', 'tref', 'mfra']);

export const DESC: Readonly<Record<string, string>> = {
  ftyp: 'Тип файла и совместимые бренды', styp: 'Тип сегмента', moov: 'Метаданные фильма (контейнер)', mvhd: 'Заголовок фильма',
  trak: 'Дорожка', tkhd: 'Заголовок дорожки', mdia: 'Медиа дорожки', mdhd: 'Заголовок медиа', hdlr: 'Тип обработчика',
  minf: 'Медиа-информация', vmhd: 'Видео-заголовок', smhd: 'Аудио-заголовок', dinf: 'Информация о данных', dref: 'Ссылки на данные',
  'url ': 'URL данных', stbl: 'Таблицы сэмплов', stsd: 'Описания сэмплов (кодеки)', stts: 'Тайминги сэмплов', ctts: 'Смещения композиции',
  stss: 'Ключевые кадры', stsc: 'Сэмплы по чанкам', stsz: 'Размеры сэмплов', stco: 'Смещения чанков (32 бит)', co64: 'Смещения чанков (64 бит)',
  edts: 'Список правок', elst: 'Правки', udta: 'Пользовательские данные', meta: 'Метаданные', ilst: 'Список тегов', keys: 'Ключи метаданных',
  mdat: 'Медиаданные (кадры/звук)', free: 'Свободное место', skip: 'Пропуск', wide: 'Расширение размера', uuid: 'Расширение (UUID)',
  moof: 'Фрагмент фильма', mfhd: 'Заголовок фрагмента', traf: 'Фрагмент дорожки', tfhd: 'Заголовок фрагмента дорожки', tfdt: 'Время декодирования фрагмента',
  trun: 'Сэмплы фрагмента', mvex: 'Расширения фильма (fMP4)', mehd: 'Длительность фрагментированного фильма', trex: 'Умолчания дорожки (fMP4)',
  sidx: 'Индекс сегментов', mfra: 'Произвольный доступ к фрагментам', pssh: 'DRM (PSSH)', sinf: 'Информация о защите', frma: 'Оригинальный формат',
  schm: 'Схема защиты', schi: 'Информация схемы', avcC: 'Конфигурация H.264', hvcC: 'Конфигурация H.265', av1C: 'Конфигурация AV1', vpcC: 'Конфигурация VP9',
  esds: 'Дескриптор элементарного потока', colr: 'Цветовое пространство', pasp: 'Пиксельное соотношение', btrt: 'Битрейт', clli: 'HDR: уровни яркости',
  mdcv: 'HDR: мастеринг-дисплей', fiel: 'Развёртка', dOps: 'Конфигурация Opus', XMP_: 'XMP-метаданные', data: 'Значение тега', mean: 'Пространство имён', name: 'Имя',
  tref: 'Ссылки между дорожками', sdtp: 'Зависимости сэмплов', sbgp: 'Группы сэмплов', sgpd: 'Описание групп сэмплов',
};

export const ATOMS: Readonly<Record<string, string>> = {
  '\xA9nam': 'Название', '\xA9ART': 'Исполнитель', '\xA9alb': 'Альбом', '\xA9day': 'Дата / год', '\xA9too': 'Программа-кодировщик',
  '\xA9cmt': 'Комментарий', '\xA9gen': 'Жанр', '\xA9grp': 'Группа', '\xA9lyr': 'Текст песни',
  '\xA9xyz': 'GPS-координаты', '\xA9mod': 'Модель', '\xA9swr': 'ПО', '\xA9dir': 'Режиссёр',
  '\xA9prd': 'Продюсер', '\xA9cpy': 'Авторские права', '\xA9des': 'Описание', '\xA9inf': 'Информация', '\xA9fmt': 'Формат',
  '\xA9src': 'Источник', '\xA9ope': 'Оригинальный исполнитель', '\xA9req': 'Требования', '\xA9enc': 'Кодировщик',
  '\xA9mvn': 'Название части', '\xA9mvi': 'Номер части', '\xA9con': 'Дирижёр', '\xA9dis': 'Дистрибьютор', '\xA9edl': 'Монтажёр',
  '\xA9ed1': 'Правка 1', '\xA9hst': 'Хост', '\xA9pub': 'Издатель', '\xA9prf': 'Исполнитель (prf)', '\xA9arg': 'Аранжировщик',
  '\xA9ard': 'Арт-директор', '\xA9cak': 'Подпись', '\xA9trk': 'Трек', '\xA9sne': 'Звукорежиссёр', '\xA9sol': 'Солист',
  '\xA9sfx': 'Звуковые эффекты', '\xA9st3': 'Субтитры', '\xA9swf': 'Автор сценария', '\xA9thx': 'Благодарности', '\xA9url': 'URL',
  '\xA9wrn': 'Предупреждение', '\xA9wrt': 'Автор текста', '\xA9mak': 'Производитель', '\xA9nrt': 'Рассказчик', '\xA9lab': 'Лейбл',
  aART: 'Исполнитель альбома', covr: 'Обложка', cprt: 'Авторские права', desc: 'Описание', ldes: 'Длинное описание',
  trkn: 'Номер трека', disk: 'Номер диска', tmpo: 'Темп (BPM)', cpil: 'Сборник (compilation)', pgap: 'Без пауз', stik: 'Тип медиа',
  gnre: 'Жанр (ID3)', tvsh: 'Сериал', tvsn: 'Сезон', tves: 'Эпизод', tven: 'Название эпизода', tvnn: 'Телесеть',
  purd: 'Дата покупки', apID: 'Apple ID', ownr: 'Владелец', soal: 'Сортировка: альбом', soar: 'Сортировка: исполнитель',
  sonm: 'Сортировка: название', soaa: 'Сортировка: исполнитель альбома', soco: 'Сортировка: автор', sosn: 'Сортировка: сериал',
  keyw: 'Ключевые слова', catg: 'Категория', hdvd: 'HD-видео', rtng: 'Рейтинг', cnID: 'Catalog ID', atID: 'Artist ID',
  plID: 'Playlist ID', geID: 'Genre ID', akID: 'Account type', sfID: 'Store front', xid: 'ID', '----': 'Пользовательский тег',
};

export const KEYNAMES: Readonly<Record<string, string>> = {
  'com.apple.quicktime.location.ISO6709': 'GPS-координаты', 'com.apple.quicktime.make': 'Производитель',
  'com.apple.quicktime.model': 'Модель', 'com.apple.quicktime.software': 'ПО', 'com.apple.quicktime.creationdate': 'Дата создания',
  'com.apple.quicktime.author': 'Автор', 'com.apple.quicktime.title': 'Название', 'com.apple.quicktime.description': 'Описание',
};

export const DATA_TYPES: Readonly<Record<number, string>> = { 0: 'binary (implicit)', 1: 'UTF-8', 2: 'UTF-16', 3: 'S/JIS', 13: 'JPEG', 14: 'PNG', 21: 'signed int', 22: 'unsigned int', 23: 'float32', 24: 'float64', 27: 'BMP' };
export const GPP: Readonly<Record<string, string>> = { cprt: 'Авторские права', titl: 'Название', dscp: 'Описание', perf: 'Исполнитель', auth: 'Автор', gnre: 'Жанр', albm: 'Альбом', kywd: 'Ключевые слова' };
export const PRIMARIES: Readonly<Record<number, string>> = { 1: 'BT.709', 4: 'BT.470M', 5: 'BT.601 (625)', 6: 'BT.601 (525)', 9: 'BT.2020', 11: 'DCI-P3', 12: 'Display P3' };
export const TRANSFER: Readonly<Record<number, string>> = { 1: 'BT.709', 6: 'BT.601', 13: 'sRGB', 14: 'BT.2020 (10 бит)', 15: 'BT.2020 (12 бит)', 16: 'PQ (SMPTE ST 2084, HDR10)', 18: 'HLG' };
export const MATRIX: Readonly<Record<number, string>> = { 0: 'Identity (RGB)', 1: 'BT.709', 5: 'BT.601 (625)', 6: 'BT.601 (525)', 9: 'BT.2020 NCL', 10: 'BT.2020 CL' };
export const AVC_PROFILES: Readonly<Record<number, string>> = { 44: 'CAVLC 4:4:4 Intra', 66: 'Baseline', 77: 'Main', 88: 'Extended', 100: 'High', 110: 'High 10', 122: 'High 4:2:2', 244: 'High 4:4:4 Predictive' };
export const OTI: Readonly<Record<number, string>> = { 0x20: 'MPEG-4 Visual', 0x21: 'H.264/AVC', 0x40: 'AAC (MPEG-4 Audio)', 0x69: 'MP3 (MPEG-2)', 0x6b: 'MP3 (MPEG-1)', 0x66: 'AAC Main', 0x67: 'AAC LC', 0x68: 'AAC SSR' };
export const AOT: Readonly<Record<number, string>> = { 1: 'AAC Main', 2: 'AAC-LC', 3: 'AAC SSR', 4: 'AAC LTP', 5: 'HE-AAC (SBR)', 29: 'HE-AAC v2 (PS)', 23: 'ER AAC LD', 39: 'ER AAC ELD', 42: 'USAC' };
export const SFREQ: readonly number[] = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350];
export const HANDLERS: Readonly<Record<string, string>> = { vide: 'Видео', soun: 'Аудио', text: 'Текст', sbtl: 'Субтитры', subt: 'Субтитры', tmcd: 'Таймкод', meta: 'Метаданные', hint: 'Hint', clcp: 'Closed captions', mdir: 'Теги iTunes', mdta: 'Теги QuickTime' };
