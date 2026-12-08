const stripes = Array.from({ length: 7 }, (_, i) => `<rect y="${i * 2}" width="19" height="1" fill="#B31942"/>`).join('');
const stars = Array.from({ length: 9 }, (_, row) => Array.from({ length: row % 2 ? 5 : 6 }, (_, column) =>
  `<circle cx="${(column + (row % 2 ? 1 : .5)) * 1.24}" cy="${(row + .5) * .77}" r=".15" fill="#fff"/>`).join('')).join('');

export const languageFlags = {
  'pt-BR': '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 14"><rect width="20" height="14" fill="#009739"/><path d="M10 1.7 18.3 7 10 12.3 1.7 7Z" fill="#FEDD00"/><circle cx="10" cy="7" r="3.5" fill="#012169"/><path d="M6.6 6.4c2.2-.5 4.6.2 6.6 1.7" fill="none" stroke="#fff" stroke-width=".65"/></svg>',
  en: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 19 13"><rect width="19" height="13" fill="#fff"/>${stripes}<rect width="7.6" height="7" fill="#0A3161"/>${stars}</svg>`,
} as const;
