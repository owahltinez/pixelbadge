/** Filament colors by the letter that marks their pixels in a sprite. */
export const PALETTE = {
  W: { name: "white", hex: "#F5F5F0" },
  A: { name: "gray", hex: "#8C8C8C" },
  K: { name: "black", hex: "#1A1A1A" },
  R: { name: "red", hex: "#D22B1E" },
  O: { name: "orange", hex: "#E68C1E" },
  Y: { name: "yellow", hex: "#F2C41C" },
  G: { name: "green", hex: "#4FA83A" },
  B: { name: "blue", hex: "#1E50C8" },
  P: { name: "purple", hex: "#7B3FA0" },
  I: { name: "pink", hex: "#EE82B4" },
  N: { name: "brown", hex: "#7D4B19" },
  S: { name: "tan", hex: "#F5AF78" },
} as const;

export type Letter = keyof typeof PALETTE;
export const LETTERS = Object.keys(PALETTE) as Letter[];

/** The letter for a color name, if it is one. */
export const letterOf = (name: string): Letter | undefined =>
  LETTERS.find((l) => PALETTE[l].name === name);
