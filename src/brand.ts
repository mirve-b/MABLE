/** The Mable palette for the brand guide. */
export const BRAND_COLOURS = [
  {
    group: "Primary",
    colours: [
      { name: "Ink", hex: "#000000", role: "Background" },
      { name: "Pink", hex: "#F7C4D8", role: "Headlines, script, stitch" },
    ],
  },
  {
    group: "Secondary",
    colours: [
      { name: "Ivory", hex: "#E9E3DC", role: "Surfaces, satin" },
      { name: "Dusk", hex: "#A3B8C8", role: "Small details" },
    ],
  },
  {
    group: "Accent",
    colours: [{ name: "Deep dusk", hex: "#506C82", role: "Contact button only" }],
  },
] as const;
