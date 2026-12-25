const seedrandom = require("seedrandom");

const TRAILER_STYLES = [
  "cinematic", "glitch", "neon", "dramatic", "minimal", "retro",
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
  "zoom-in", "zoom-out", "slide-left", "slide-right",
  "rotate", "fade", "glitch",
];

const TRANSITIONS = ["fade", "wipe", "flash", "zoom"];

const VIDEO_CLIPS = Array.from(
  { length: 27 },
  (_, index) => `clip-${String(index + 1).padStart(2, "0")}.mp4`
);

function generateTrailer(seed, region, index, title) {
  const random = seedrandom(`${seed}:${region}:${index}:trailer`);

  const pick = (items) =>
    items[Math.floor(random() * items.length)];

  const shuffledClips = [...VIDEO_CLIPS];

  for (let i = shuffledClips.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [shuffledClips[i], shuffledClips[j]] = [
      shuffledClips[j],
      shuffledClips[i],
    ];
  }

  const segmentCount = random() < 0.5 ? 2 : 3;
  const selectedClips = shuffledClips.slice(0, segmentCount);
  const baseDuration = 8 / segmentCount;
  let elapsed = 0;

  const segments = selectedClips.map((clip, segmentIndex) => {
    const duration =
      segmentIndex === segmentCount - 1
        ? Number((8 - elapsed).toFixed(3))
        : Number(baseDuration.toFixed(3));

    const segment = {
      clip,
      start: 0,
      duration,
      playbackRate: Number((0.85 + random() * 0.5).toFixed(2)),
      zoom: Number((1 + random() * 0.3).toFixed(2)),
      brightness: Number((0.75 + random() * 0.5).toFixed(2)),
      saturation: Number((0.8 + random() * 0.8).toFixed(2)),
      transition: pick(TRANSITIONS),
    };

    elapsed += duration;
    return segment;
  });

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
    transition: pick(TRANSITIONS),
    segments,
  };
}

module.exports = { generateTrailer };
