import { describe, expect, it } from 'vitest';
import { parseFile } from '../src/parser';
import { buildSummary } from '../src/viewer/summary';
import type { Section } from '../src/viewer/summary';
import { asBlob, sampleMp4 } from './helpers/mp4';

const rowsOf = (s: Section) => Object.fromEntries(s.rows);
const file = { name: 'clip.mp4', size: 500, type: 'video/mp4', lastModified: 0 };

describe('buildSummary', async () => {
  const nodes = await parseFile(asBlob(sampleMp4({ withTags: true })));
  const s = buildSummary(nodes, file);

  it('разделы в нужном порядке', () => {
    expect(s.sections.map(x => x.title)).toEqual(['Файл', 'Контейнер', 'Дорожка 1 — Видео', 'Дорожка 2 — Аудио']);
  });

  it('файл и контейнер', () => {
    expect(rowsOf(s.sections[0])).toMatchObject({ 'Имя': 'clip.mp4', 'Размер': '500 Б', 'MIME (по мнению браузера)': 'video/mp4' });
    expect(rowsOf(s.sections[1])).toMatchObject({
      'Основной бренд': 'isom', 'Длительность': '0:00:10.000 (10.000 с)', 'Корневые боксы': 'ftyp, free, moov, mdat',
    });
    expect(rowsOf(s.sections[1])).not.toHaveProperty('Фрагментированный MP4');
  });

  it('видеодорожка', () => {
    expect(rowsOf(s.sections[2])).toMatchObject({
      'Кодек': 'avc1 (avc1.640028)',
      'Разрешение (кодек)': '1920 × 1080',
      'Поворот': '0°',
      'Кадров': 300,
      'Частота кадров': '30.000 fps',
      'Ключевых кадров': 5,
      'Профиль H.264': 'High (100)',
      'Уровень': '4.0',
      'Средний битрейт (расчёт)': '1200 кбит/с',
    });
  });

  it('аудиодорожка', () => {
    expect(rowsOf(s.sections[3])).toMatchObject({
      'Кодек': 'mp4a (AAC-LC)', 'Каналов': 2, 'Частота дискретизации': '48000 Гц', 'Битрейт (по esds)': '128 кбит/с', 'Язык': 'eng',
    });
  });

  it('теги', () => {
    expect(s.tags.map(t => [t.label, t.values.map(v => v.text)])).toEqual([
      ['Название', ['Тестовое видео']],
      ['Программа-кодировщик', ['Lavf61.1.100']],
      ['Номер трека', ['3 из 12']],
      ['Обложка', ['изображение image/png, 7 Б']],
      ['GPS-координаты', ['+50.4501+030.5234/']],
    ]);
    expect(s.tags[3].values[0].image?.mime).toBe('image/png');
    expect(s.xmp).toBeUndefined();
  });

  it('файл без тегов', async () => {
    const plain = buildSummary(await parseFile(asBlob(sampleMp4())), file);
    expect(plain.tags).toEqual([]);
  });
});
