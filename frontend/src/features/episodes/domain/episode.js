export function readEpisodeDraft(fields, file) {
  const series = String(fields.get('series') ?? '').trim();
  const title = String(fields.get('title') ?? '').trim();
  const number = Number(fields.get('number'));
  if (!series || series.length > 120 || !title || title.length > 160) {
    throw new Error('Escribe la serie y el nombre del capítulo.');
  }
  if (!Number.isInteger(number) || number < 1 || number > 9999) {
    throw new Error('El número de capítulo debe estar entre 1 y 9999.');
  }
  if (!file?.size || !/\.mp4$/i.test(file.name) || (file.type && file.type !== 'video/mp4')) {
    throw new Error('Selecciona un archivo MP4.');
  }

  return { series_title: series, episode_number: number, episode_title: title, file };
}
