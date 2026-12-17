// Pure logic for Screensaver Clock: no DOM, so all of it is unit-tested.

export const DRIFT_SPEEDS = { slow: 4, medium: 10, fast: 24 }; // pixels per second

export const DEFAULTS = {
  show: "both", // both | analog | digital
  layout: "auto", // auto | row | column
  fullscreen: true,
  background: "#000000",
  scale: 100,
  show_seconds: false,
  second_hand: true,
  show_date: true,
  hour_12: false,
  numbers: true,
  ticks: "all", // all | hours | none
  color_hour_hand: "#ffffff",
  color_minute_hand: "#0f7594",
  color_second_hand: "#d0d0d0",
  color_face: "#ffffff",
  color_text: "#ffffff",
  drift: true,
  drift_speed: "slow",
  night: "off", // off | times | sun
  night_start: "23:00",
  night_end: "07:00",
  night_brightness: 35,
  night_color: "#ff6a3d",
  entities: [],
  entities_style: "list", // list | tiles
};

/** Fills defaults and drops garbage, keeping unknown keys (visibility, grid_options …). */
export function normalizeConfig(config) {
  if (!config || typeof config !== "object") {
    throw new Error("Screensaver Clock: invalid configuration");
  }
  const out = { ...DEFAULTS, ...config };
  if (!["both", "analog", "digital"].includes(out.show)) out.show = "both";
  if (!["auto", "row", "column"].includes(out.layout)) out.layout = "auto";
  if (!["all", "hours", "none"].includes(out.ticks)) out.ticks = "all";
  if (!(out.drift_speed in DRIFT_SPEEDS)) out.drift_speed = "slow";
  if (!["off", "times", "sun"].includes(out.night)) out.night = "off";
  if (!["list", "tiles"].includes(out.entities_style))
    out.entities_style = "list";
  const scale = Number(out.scale);
  out.scale = Number.isFinite(scale) ? Math.min(200, Math.max(30, scale)) : 100;
  const bright = Number(out.night_brightness);
  out.night_brightness = Number.isFinite(bright)
    ? Math.min(100, Math.max(5, bright))
    : 35;
  out.entities = (Array.isArray(out.entities) ? out.entities : [])
    .map((e) => (typeof e === "string" ? { entity: e } : e))
    .filter(
      (e) =>
        e && typeof e === "object" && typeof e.entity === "string" && e.entity,
    );
  return out;
}

/** Removes values equal to their default so the YAML stays short. */
export function cleanConfig(config) {
  const out = {};
  for (const [key, value] of Object.entries(config)) {
    if (value === undefined || value === null || value === "") continue;
    if (
      key in DEFAULTS &&
      JSON.stringify(value) === JSON.stringify(DEFAULTS[key])
    )
      continue;
    out[key] = value;
  }
  return out;
}

/** Hands' angles in degrees for a time given as {h, m, s}. Hands move smoothly. */
export function handAngles({ h, m, s }) {
  return {
    hour: ((h % 12) + m / 60 + s / 3600) * 30,
    minute: (m + s / 60) * 6,
    second: s * 6,
  };
}

/** "23:00" → minutes after midnight, or null when it is not a time. */
export function parseTime(value) {
  const match = /^(\d{1,2}):(\d{2})/.exec(String(value || "").trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h > 23 || m > 59) return null;
  return h * 60 + m;
}

/** Whether `minutes` (after midnight) lies in the window start–end, which may cross midnight. */
export function inWindow(minutes, start, end) {
  if (start === null || end === null || start === end) return false;
  return start < end
    ? minutes >= start && minutes < end
    : minutes >= start || minutes < end;
}

/** Whether the night look applies now. */
export function isNight(config, minutes, sunState) {
  if (config.night === "times") {
    return inWindow(
      minutes,
      parseTime(config.night_start),
      parseTime(config.night_end),
    );
  }
  if (config.night === "sun") return sunState === "below_horizon";
  return false;
}

/**
 * One drift step: move by velocity × seconds and bounce off the edges, so the clock glides over
 * the whole free area and never stands still on the same pixels.
 */
export function driftStep(pos, vel, bounds, seconds) {
  let { x, y } = pos;
  let { vx, vy } = vel;
  const maxX = Math.max(0, bounds.width);
  const maxY = Math.max(0, bounds.height);
  x += vx * seconds;
  y += vy * seconds;
  if (x <= 0) {
    x = -x;
    vx = Math.abs(vx);
  } else if (x >= maxX) {
    x = maxX - (x - maxX);
    vx = -Math.abs(vx);
  }
  if (y <= 0) {
    y = -y;
    vy = Math.abs(vy);
  } else if (y >= maxY) {
    y = maxY - (y - maxY);
    vy = -Math.abs(vy);
  }
  return {
    pos: {
      x: Math.min(maxX, Math.max(0, x)),
      y: Math.min(maxY, Math.max(0, y)),
    },
    vel: { vx, vy },
  };
}

/** A velocity with the given speed in a not-too-flat direction, so it covers height as well. */
export function initialVelocity(speed, random = Math.random) {
  const angle = (25 + random() * 40) * (Math.PI / 180); // 25°–65°
  const sx = random() < 0.5 ? -1 : 1;
  const sy = random() < 0.5 ? -1 : 1;
  return { vx: sx * speed * Math.cos(angle), vy: sy * speed * Math.sin(angle) };
}

/** Hours, minutes and seconds in a time zone (null/undefined = the browser's own). */
export function timeParts(date, timeZone) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
    timeZone: timeZone || undefined,
  }).formatToParts(date);
  const get = (type) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return { h: get("hour"), m: get("minute"), s: get("second") };
}

export function stubConfig() {
  return { type: "custom:screensaver-clock", fullscreen: false };
}

/**
 * How much to shrink the clock so it fits the stage.
 * `current` is the factor the clock was measured at; `clock`/`stage` are {width, height} in pixels.
 * Returns a factor between 0.2 and 1; the clock then takes at most `room` of each side,
 * leaving space to drift. Small changes are ignored so the size never wobbles.
 */
export function fitFactor(current, clock, stage, room = 0.9) {
  if (!clock.width || !clock.height || !stage.width || !stage.height)
    return current;
  const natural = {
    width: clock.width / current,
    height: clock.height / current,
  };
  const wanted = Math.min(
    1,
    (stage.width * room) / natural.width,
    (stage.height * room) / natural.height,
  );
  const next = Math.max(0.2, Math.floor(wanted * 100) / 100);
  return Math.abs(next - current) < 0.02 ? current : next;
}
