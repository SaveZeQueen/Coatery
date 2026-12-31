// Lettering. `wide` is the average letter width in ems, used to fit text.
export const FONTS = {
  grenze: { name: 'Grenze', family: 'Grenze', weight: 600, wide: 0.5 },
  'grenze-gotisch': { name: 'Grenze Gotisch', family: 'Grenze Gotisch', weight: 600, wide: 0.46 },
  cinzel: { name: 'Cinzel', family: 'Cinzel', weight: 700, wide: 0.72, caps: true },
  cormorant: { name: 'Cormorant SC', family: 'Cormorant SC', weight: 700, wide: 0.62 },
  fell: { name: 'IM Fell English', family: 'IM Fell English', weight: 400, wide: 0.52 },
  uncial: { name: 'Uncial Antiqua', family: 'Uncial Antiqua', weight: 400, wide: 0.68 },
  medieval: { name: 'MedievalSharp', family: 'MedievalSharp', weight: 400, wide: 0.6 },
  metamorphous: { name: 'Metamorphous', family: 'Metamorphous', weight: 400, wide: 0.7 },
  pirata: { name: 'Pirata One', family: 'Pirata One', weight: 400, wide: 0.45 },
  oswald: { name: 'Oswald', family: 'Oswald', weight: 600, wide: 0.56, caps: true },
};
/** Look up a font id. Unknown ids are treated as the user's own family name. */
export const fontOf = (id) =>
  FONTS[id] ?? (id ? { name: id, family: id, weight: 400, wide: 0.66 } : FONTS.grenze);
