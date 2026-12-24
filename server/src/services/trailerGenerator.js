
const seedrandom = require("seedrandom");

const TRAILER_STYLES = [
  "cinematic",
  "glitch",
  "neon",
  "dramatic",
  "minimal",
  "retro",
];

const COLOR_PALETTES = [
  ["#0f0c29", "#302b63", "#24243e"],
  ["#200122", "#6f0000", "#f12711"],
  ["#141e30", "#243b55", "#00c6ff"],
  ["#000000", "#434343", "#f5af19"],
  ["#1d2671", "#c33764", "#f7797d"],
  ["#16222a", "#3a6073", "#00d2ff"],
  ["#360033", "#0b8793", "#f80759"],
  ["#232526", "#414345", "#bdc3c7"],
];

const ANIMATIONS = [
  "zoom-in",
  "zoom-out",
  "slide-left",
  "slide-right",
  "rotate",
  "fade",
  "glitch",
];

function generateTrailer(seed, region, index, title) {
  const random = seedrandom(
    `${seed}:${region}:${index}:trailer`
  );

  const pick = (items) =>
    items[Math.floor(random() * items.length)];

  return {
    id: `${region}-${index}-trailer`,
    title,
    duration: 8,
    style: pick(TRAILER_STYLES),
    palette: pick(COLOR_PALETTES),
    animation: pick(ANIMATIONS),
    speed: Number((0.7 + random() * 1.1).toFixed(2)),
    zoom: Number((1.1 + random() * 1.5).toFixed(2)),
    rotation: Math.floor(random() * 31) - 15,
    titleDelay: Number((0.5 + random() * 2).toFixed(2)),
    particleCount: Math.floor(random() * 35) + 15,
    transition: pick(["fade", "wipe", "flash", "zoom"]),
  };
}

module.exports = { generateTrailer };
