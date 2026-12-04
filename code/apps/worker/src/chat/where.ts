// O local da perda dito em texto passa aos códigos do catálogo de espaços (US-05, US-30),
// como no formulário (US-31): uma sala (B201), só o edifício (B) ou, sem nenhum, o texto.

export type Place = {
  /** Códigos de sala (B201), de edifício (B) ou, sem nenhum, o texto dito. */
  locations: string[];
  /** Só o edifício, várias salas ou texto livre. */
  approximate: boolean;
};

// "B201", "b201", "F-205" ou "sala B 201". Com espaço, só depois de "sala":
// "a 100 metros" não é uma sala.
const ROOM = /\bsala\s+([a-z])\s?-?(\d{3})\b|\b([a-z])-?(\d{3})\b/gi;
const BUILDING = /\b(?:bloco|edif[ií]cio|ed\.)\s+([a-z])\b/gi;

export function parseWhere(said: string): Place {
  const text = said.trim();
  const rooms = [
    ...new Set(
      [...text.matchAll(ROOM)].map(
        ([, letter, number, bareLetter, bareNumber]) =>
          `${(letter ?? bareLetter).toUpperCase()}${number ?? bareNumber}`,
      ),
    ),
  ];
  const buildings = [
    ...new Set(
      [...text.matchAll(BUILDING)].map(([, letter]) => letter.toUpperCase()),
    ),
  ].filter((building) => !rooms.some((room) => room.startsWith(building)));

  const locations = [...rooms, ...buildings];
  if (locations.length === 0) {
    return { locations: [text.slice(0, 200)], approximate: true };
  }
  return {
    locations,
    approximate: !(rooms.length === 1 && buildings.length === 0),
  };
}

/** "B201, B202 (aproximado)", para o resumo. */
export function formatPlace({ locations, approximate }: Place): string {
  const places = locations.join(', ');
  return approximate ? `${places} (aproximado)` : places;
}
