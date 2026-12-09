export const siteCopyGroups = [
  {
    label: 'Blog y transmisión',
    fields: [
      { key: 'blog_location', label: 'Ubicación', defaultValue: 'México', maxLength: 48 },
      { key: 'blog_label', label: 'Nombre de la sección', defaultValue: 'BLOG', maxLength: 36 },
      { key: 'blog_subtitle', label: 'Subtítulo', defaultValue: 'La Doble eRRe', maxLength: 80 },
      { key: 'broadcast_motto', label: 'Lema del reproductor', defaultValue: 'HECHO DESDE ABAJO.', maxLength: 100 },
    ],
  },
  {
    label: 'Artistas',
    fields: [
      { key: 'roster_title', label: 'Título de la sección', defaultValue: 'La First Class', maxLength: 48 },
      { key: 'c4rlo_role', label: 'Cargo de c4rlo', defaultValue: 'Artista · Cofundador', maxLength: 64 },
      { key: 'c4rlo_location', label: 'Ubicación de c4rlo', defaultValue: 'Pachuca, México', maxLength: 64 },
      { key: 'c4rlo_quote', label: 'Frase de c4rlo', defaultValue: 'Música de sexo y entre otros sentimientos obscuros, y deseos mundanos del corazón.', maxLength: 240, multiline: true },
      { key: 'c4rlo_bio', label: 'Biografía de c4rlo', defaultValue: 'La Flor del MAAAL; R&B, Urbano, Rock. Chile mole y pozole for your lil ass jajsj', maxLength: 800, multiline: true },
      { key: 'felik_role', label: 'Cargo de Felik', defaultValue: 'Artista · Cofundador', maxLength: 64 },
      { key: 'felik_location', label: 'Ubicación de Felik', defaultValue: 'Releva Records', maxLength: 64 },
      { key: 'felik_quote', label: 'Frase de Felik', defaultValue: 'Rock y Urbano', maxLength: 240, multiline: true },
      { key: 'felik_bio', label: 'Biografía de Felik', defaultValue: 'Un universo propio dentro de Releva. El archivo musical se abrirá con el próximo lanzamiento.', maxLength: 800, multiline: true },
      { key: 'felik_status', label: 'Estado del archivo de Felik', defaultValue: 'Archivo en preparación', maxLength: 80 },
    ],
  },
  {
    label: 'Merch',
    fields: [
      { key: 'merch_tag', label: 'Etiqueta', defaultValue: 'OBJETOS / EDICIONES FÍSICAS', maxLength: 64 },
      { key: 'merch_title', label: 'Título', defaultValue: 'MERCH', maxLength: 28 },
      { key: 'merch_summary', label: 'Frase', defaultValue: 'La señal también se lleva puesta.', maxLength: 180, multiline: true },
      { key: 'merch_status', label: 'Texto de la pestaña', defaultValue: 'PRÓXIMAMENTE', maxLength: 60 },
      { key: 'merch_description', label: 'Descripción', defaultValue: 'Prendas, objetos y ediciones físicas. El catálogo todavía no está disponible; no se aceptan pedidos.', maxLength: 800, multiline: true },
    ],
  },
  {
    label: 'Play',
    fields: [
      { key: 'play_tag', label: 'Etiqueta', defaultValue: 'ZONA INTERACTIVA / EXPERIMENTOS', maxLength: 64 },
      { key: 'play_title', label: 'Título', defaultValue: 'PLAY', maxLength: 28 },
      { key: 'play_summary', label: 'Descripción', defaultValue: 'Otra forma de entrar al universo.', maxLength: 180, multiline: true },
      { key: 'play_link_label', label: 'Texto del enlace al juego', defaultValue: 'Jugar Bloody Bottles', maxLength: 60 },
    ],
  },
  {
    label: 'About Us y pie de página',
    fields: [
      { key: 'about_label', label: 'Etiqueta de la sección', defaultValue: 'ARCHIVO RR / ABOUT US', maxLength: 64 },
      { key: 'about_title', label: 'Título', defaultValue: 'ESTO ES RELEVA.', maxLength: 64 },
      { key: 'about_base', label: 'Base', defaultValue: 'Pachuca, México', maxLength: 64 },
      { key: 'about_credits', label: 'Créditos', defaultValue: 'c4rlo & Felik', maxLength: 100 },
      { key: 'about_tagline', label: 'Frase', defaultValue: 'sex0 4udible', maxLength: 160 },
      { key: 'footer_caption', label: 'Texto del pie de página', defaultValue: 'RELEVA RECORDS · PACHUCA, MX', maxLength: 100 },
    ],
  },
];

export const siteCopyFields = new Map(
  siteCopyGroups.flatMap(({ fields }) => fields.map((field) => [field.key, field])),
);

export function readSiteCopy(rows) {
  const values = new Map();
  for (const { key, value } of rows) {
    const field = siteCopyFields.get(key);
    if (field && typeof value === 'string' && value.trim() && value.length <= field.maxLength) {
      values.set(key, value);
    }
  }
  return values;
}

export function changedSiteCopy(formData, savedValues) {
  const changes = [];
  for (const [key, field] of siteCopyFields) {
    const value = formData.get(key)?.trim();
    if (!value || value.length > field.maxLength) {
      throw new Error(`Revisa el campo «${field.label}». Debe contener entre 1 y ${field.maxLength} caracteres.`);
    }
    if (value !== (savedValues.get(key) ?? field.defaultValue)) changes.push({ key, value });
  }
  return changes;
}
