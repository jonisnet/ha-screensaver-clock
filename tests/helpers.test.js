import { describe, expect, it } from "vitest";

import {
  DEFAULTS,
  cleanConfig,
  driftStep,
  fitFactor,
  handAngles,
  initialVelocity,
  inWindow,
  isNight,
  normalizeConfig,
  parseTime,
  timeParts,
} from "../src/helpers.js";

describe("normalizeConfig", () => {
  it("fills defaults and keeps unknown keys", () => {
    const c = normalizeConfig({ grid_options: { columns: 12 } });
    expect(c.show).toBe("both");
    expect(c.drift).toBe(true);
    expect(c.grid_options.columns).toBe(12);
  });

  it("clamps and repairs bad values", () => {
    const c = normalizeConfig({
      show: "x",
      scale: 999,
      night_brightness: 0,
      drift_speed: "warp",
    });
    expect(c.show).toBe("both");
    expect(c.scale).toBe(200);
    expect(c.night_brightness).toBe(5);
    expect(c.drift_speed).toBe("slow");
  });

  it("accepts entities as ids or objects and drops junk", () => {
    const c = normalizeConfig({
      entities: ["sensor.a", { entity: "sensor.b", name: "B" }, {}, 3],
    });
    expect(c.entities).toEqual([
      { entity: "sensor.a" },
      { entity: "sensor.b", name: "B" },
    ]);
  });

  it("rejects a non-object", () => {
    expect(() => normalizeConfig(null)).toThrow();
  });

  it("knows the two ways to show extra lines", () => {
    expect(normalizeConfig({}).entities_style).toBe("list");
    expect(normalizeConfig({ entities_style: "tiles" }).entities_style).toBe(
      "tiles",
    );
    expect(normalizeConfig({ entities_style: "grid" }).entities_style).toBe(
      "list",
    );
  });
});

describe("cleanConfig", () => {
  it("drops defaults so the YAML stays short", () => {
    expect(
      cleanConfig({
        type: "custom:screensaver-clock",
        ...DEFAULTS,
        scale: 120,
      }),
    ).toEqual({
      type: "custom:screensaver-clock",
      scale: 120,
    });
  });
});

describe("handAngles", () => {
  it("3:00:00 puts the hour hand at 90° and the minute hand at 0°", () => {
    expect(handAngles({ h: 15, m: 0, s: 0 })).toEqual({
      hour: 90,
      minute: 0,
      second: 0,
    });
  });

  it("moves the hour hand smoothly with the minutes", () => {
    expect(handAngles({ h: 6, m: 30, s: 0 }).hour).toBe(195);
  });
});

describe("night", () => {
  it("parses times and rejects nonsense", () => {
    expect(parseTime("23:00")).toBe(1380);
    expect(parseTime("07:05:00")).toBe(425);
    expect(parseTime("25:00")).toBeNull();
    expect(parseTime("")).toBeNull();
  });

  it("handles a window across midnight", () => {
    const start = parseTime("23:00");
    const end = parseTime("07:00");
    expect(inWindow(parseTime("23:30"), start, end)).toBe(true);
    expect(inWindow(parseTime("03:00"), start, end)).toBe(true);
    expect(inWindow(parseTime("07:00"), start, end)).toBe(false);
    expect(inWindow(parseTime("12:00"), start, end)).toBe(false);
  });

  it("uses times, the sun, or nothing", () => {
    const times = normalizeConfig({
      night: "times",
      night_start: "22:00",
      night_end: "06:00",
    });
    expect(isNight(times, parseTime("22:10"), "above_horizon")).toBe(true);
    const sun = normalizeConfig({ night: "sun" });
    expect(isNight(sun, 600, "below_horizon")).toBe(true);
    expect(isNight(sun, 600, "above_horizon")).toBe(false);
    expect(isNight(normalizeConfig({}), 0, "below_horizon")).toBe(false);
  });
});

describe("drift", () => {
  it("moves by velocity × time", () => {
    const r = driftStep(
      { x: 10, y: 10 },
      { vx: 4, vy: 2 },
      { width: 100, height: 100 },
      1,
    );
    expect(r.pos).toEqual({ x: 14, y: 12 });
  });

  it("bounces off the edges and stays inside", () => {
    const right = driftStep(
      { x: 98, y: 50 },
      { vx: 5, vy: 0 },
      { width: 100, height: 100 },
      1,
    );
    expect(right.pos.x).toBe(97);
    expect(right.vel.vx).toBeLessThan(0);
    const top = driftStep(
      { x: 50, y: 1 },
      { vx: 0, vy: -4 },
      { width: 100, height: 100 },
      1,
    );
    expect(top.pos.y).toBe(3);
    expect(top.vel.vy).toBeGreaterThan(0);
  });

  it("stays at 0 when there is no room", () => {
    const r = driftStep(
      { x: 0, y: 0 },
      { vx: 3, vy: 3 },
      { width: -20, height: 0 },
      1,
    );
    expect(r.pos).toEqual({ x: 0, y: 0 });
  });

  it("starts with the requested speed in a diagonal direction", () => {
    const v = initialVelocity(10, () => 0.5);
    expect(Math.hypot(v.vx, v.vy)).toBeCloseTo(10);
    expect(Math.abs(v.vy)).toBeGreaterThan(3);
  });
});

describe("timeParts", () => {
  it("reads hours in a given time zone", () => {
    const date = new Date("2026-12-14T12:34:56Z");
    expect(timeParts(date, "Europe/Amsterdam")).toEqual({
      h: 13,
      m: 34,
      s: 56,
    });
    expect(timeParts(date, "UTC")).toEqual({ h: 12, m: 34, s: 56 });
  });
});

describe("fitFactor", () => {
  const stage = { width: 1334, height: 800 };
  it("keeps full size when the clock fits", () => {
    expect(fitFactor(1, { width: 1000, height: 500 }, stage)).toBe(1);
  });
  it("shrinks a clock that is too wide", () => {
    // 118 units wide at 1.5 × 8 px = 1416 px: wider than the screen.
    const f = fitFactor(1, { width: 1416, height: 624 }, stage);
    expect(f).toBeLessThan(1);
    expect(1416 * f).toBeLessThanOrEqual(stage.width * 0.9);
  });
  it("measures from the size at the current factor", () => {
    expect(fitFactor(0.5, { width: 400, height: 200 }, stage)).toBe(1);
  });
  it("ignores tiny changes so the size does not wobble", () => {
    expect(fitFactor(0.84, { width: 1186, height: 500 }, stage)).toBe(0.84);
  });
  it("keeps the current factor when nothing is measured yet", () => {
    expect(fitFactor(0.7, { width: 0, height: 0 }, stage)).toBe(0.7);
  });
  it("never goes below 0.2", () => {
    expect(fitFactor(1, { width: 20000, height: 100 }, stage)).toBe(0.2);
  });
});
