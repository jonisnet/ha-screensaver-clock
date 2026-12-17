import {
  DRIFT_SPEEDS,
  cleanConfig,
  driftStep,
  fitFactor,
  handAngles,
  initialVelocity,
  isNight,
  normalizeConfig,
  stubConfig,
  timeParts,
} from "./helpers.js";
import { translator } from "./translations.js";
// Lit is bundled rather than borrowed from Home Assistant's own elements: a dashboard resource
// can run before those exist (a direct link, a wall tablet after a restart).
import { LitElement, html, css, svg } from "lit";

// eslint-disable-next-line no-undef
const VERSION = typeof __CARD_VERSION__ === "string" ? __CARD_VERSION__ : "dev";

const fireEvent = (node, type, detail) => {
  node.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
};

// ---------------------------------------------------------------------------
// The card
// ---------------------------------------------------------------------------

class ScreensaverClock extends LitElement {
  static properties = {
    hass: { attribute: false },
    preview: { type: Boolean },
    _now: { state: true },
    _wide: { state: true },
    _fit: { state: true },
  };

  static getConfigElement() {
    return document.createElement("screensaver-clock-editor");
  }

  static getStubConfig() {
    return stubConfig();
  }

  constructor() {
    super();
    this._now = new Date();
    this._wide = true;
    this._fit = 1;
    this._pos = null;
    this._vel = null;
  }

  setConfig(config) {
    this._config = normalizeConfig(config);
    this._vel = null;
  }

  connectedCallback() {
    super.connectedCallback();
    this._tick = () => {
      this._now = new Date();
      // Align to the start of the next second so the second hand ticks on time.
      this._timer = setTimeout(this._tick, 1000 - (Date.now() % 1000) + 5);
    };
    this._tick();
    this._resize = new ResizeObserver(() => this._measure());
  }

  disconnectedCallback() {
    clearTimeout(this._timer);
    this._resize?.disconnect();
    super.disconnectedCallback();
  }

  /** In edit mode and in the card editor a full-screen clock would cover the controls. */
  get _fullscreen() {
    if (!this._config?.fullscreen || this.preview) return false;
    try {
      if (new URLSearchParams(window.location.search).get("edit") === "1") return false;
    } catch {
      // No location (tests): treat as a normal page.
    }
    return true;
  }

  _timeZone() {
    const locale = this.hass?.locale;
    return locale?.time_zone === "server" ? this.hass?.config?.time_zone : undefined;
  }

  _measure() {
    const stage = this.shadowRoot?.querySelector(".stage");
    if (!stage) return;
    this._wide = stage.clientWidth >= stage.clientHeight * 1.15;
    // A new screen size can make the clock fit (or not) again.
    this.requestUpdate();
  }

  /** Shrink the clock when the chosen size would not fit (wide time with seconds, small screen). */
  _autoFit() {
    const stage = this.shadowRoot?.querySelector(".stage");
    const clock = this.shadowRoot?.querySelector(".clock");
    if (!stage || !clock) return;
    const next = fitFactor(
      this._fit,
      { width: clock.offsetWidth, height: clock.offsetHeight },
      { width: stage.clientWidth, height: stage.clientHeight },
    );
    if (next !== this._fit) this._fit = next;
  }

  updated() {
    this._autoFit();
    if (!this._resize?._observing) {
      const stage = this.shadowRoot?.querySelector(".stage");
      if (stage && this._resize) {
        this._resize.observe(stage);
        this._resize._observing = true;
      }
    }
    this._drift();
  }

  _drift() {
    const stage = this.shadowRoot?.querySelector(".stage");
    const clock = this.shadowRoot?.querySelector(".clock");
    if (!stage || !clock) return;
    if (!this._config.drift) {
      // Centred when not drifting.
      const x = Math.max(0, (stage.clientWidth - clock.offsetWidth) / 2);
      const y = Math.max(0, (stage.clientHeight - clock.offsetHeight) / 2);
      clock.style.transform = `translate(${x}px, ${y}px)`;
      return;
    }
    const bounds = {
      width: stage.clientWidth - clock.offsetWidth,
      height: stage.clientHeight - clock.offsetHeight,
    };
    const speed = DRIFT_SPEEDS[this._config.drift_speed];
    if (!this._pos || !this._vel) {
      this._pos = { x: Math.random() * Math.max(0, bounds.width), y: Math.random() * Math.max(0, bounds.height) };
      this._vel = initialVelocity(speed);
      this._last = Date.now();
    }
    const now = Date.now();
    const seconds = Math.min(5, (now - (this._last || now)) / 1000);
    this._last = now;
    const next = driftStep(this._pos, this._vel, bounds, seconds);
    this._pos = next.pos;
    this._vel = next.vel;
    clock.style.transform = `translate(${this._pos.x}px, ${this._pos.y}px)`;
  }

  _tap() {
    const path = this._config.tap_navigate;
    if (!path) return;
    window.history.pushState(null, "", path);
    fireEvent(window, "location-changed", { replace: false });
  }

  getCardSize() {
    return 6;
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6, rows: "auto" };
  }

  _analog(t, colors) {
    const c = this._config;
    const a = handAngles(t);
    const ticks = [];
    if (c.ticks !== "none") {
      for (let i = 0; i < 60; i++) {
        const hour = i % 5 === 0;
        if (!hour && c.ticks === "hours") continue;
        ticks.push(
          svg`<line x1="100" y1=${hour ? 6 : 7} x2="100" y2=${hour ? 17 : 12}
            stroke=${colors.face} stroke-width=${hour ? 3 : 1.2} stroke-linecap="round"
            transform="rotate(${i * 6} 100 100)"></line>`,
        );
      }
    }
    const numbers = c.numbers
      ? Array.from({ length: 12 }, (_, i) => {
          const n = i + 1;
          const angle = (n * 30 * Math.PI) / 180;
          return svg`<text x=${100 + 70 * Math.sin(angle)} y=${100 - 70 * Math.cos(angle)}
            fill=${colors.face} font-size="15" text-anchor="middle" dominant-baseline="central">${n}</text>`;
        })
      : "";
    const hand = (angle, length, width, color, tail = 12) =>
      svg`<line x1="100" y1=${100 + tail} x2="100" y2=${100 - length}
        stroke=${color} stroke-width=${width} stroke-linecap="round"
        transform="rotate(${angle} 100 100)"></line>`;
    return html`<svg class="analog" viewBox="0 0 200 200" aria-hidden="true">
      <circle cx="100" cy="100" r="97" fill="none" stroke=${colors.face} stroke-width="2.5"></circle>
      ${ticks} ${numbers} ${hand(a.hour, 48, 7, colors.hour)} ${hand(a.minute, 74, 5, colors.minute)}
      ${c.second_hand ? hand(a.second, 82, 1.6, colors.second, 20) : ""}
      <circle cx="100" cy="100" r="5" fill=${colors.minute}></circle>
    </svg>`;
  }

  _digital(colors) {
    const c = this._config;
    const lang = this.hass?.locale?.language || "en";
    const timeZone = this._timeZone();
    const time = new Intl.DateTimeFormat(lang, {
      hour: "2-digit",
      minute: "2-digit",
      second: c.show_seconds ? "2-digit" : undefined,
      hour12: c.hour_12,
      timeZone,
    }).format(this._now);
    const date = new Intl.DateTimeFormat(lang, {
      weekday: "long",
      day: "numeric",
      month: "long",
      timeZone,
    }).format(this._now);
    const tiles = c.entities_style === "tiles";
    const lines = c.entities
      .map((item) => {
        const stateObj = this.hass?.states[item.entity];
        if (!stateObj) return null;
        const value = this.hass.formatEntityState
          ? this.hass.formatEntityState(stateObj)
          : stateObj.state;
        const name = item.name ?? (tiles ? stateObj.attributes.friendly_name || "" : "");
        const icon = item.icon || (tiles ? "" : stateObj.attributes.icon);
        if (tiles) {
          return html`<div class="tile">
            <div class="tile-name">
              ${icon ? html`<ha-icon .icon=${icon}></ha-icon>` : ""}${name}
            </div>
            <div class="tile-value">${value}</div>
          </div>`;
        }
        return html`<div class="line">
          ${icon ? html`<ha-icon .icon=${icon}></ha-icon>` : ""}${name
            ? html`<span>${name}</span>`
            : ""}
          <span>${value}</span>
        </div>`;
      })
      .filter(Boolean);
    return html`<div class="digital" style="color:${colors.text}">
      <div class="time">${time}</div>
      ${c.show_date ? html`<div class="date">${date}</div>` : ""}
      ${lines.length ? html`<div class="lines ${tiles ? "tiles" : ""}">${lines}</div>` : ""}
    </div>`;
  }

  render() {
    if (!this._config) return html``;
    const c = this._config;
    const t = timeParts(this._now, this._timeZone());
    const minutes = t.h * 60 + t.m;
    const night = isNight(c, minutes, this.hass?.states["sun.sun"]?.state);
    const colors = night
      ? {
          hour: c.night_color,
          minute: c.night_color,
          second: c.night_color,
          face: c.night_color,
          text: c.night_color,
        }
      : {
          hour: c.color_hour_hand,
          minute: c.color_minute_hand,
          second: c.color_second_hand,
          face: c.color_face,
          text: c.color_text,
        };
    const row = c.layout === "row" || (c.layout === "auto" && this._wide);
    const full = this._fullscreen;
    return html`<div
      class="stage ${full ? "full" : ""} ${row ? "row" : "column"} ${c.drift ? "drifting" : ""}"
      style="background:${c.background};--sc-scale:${(c.scale / 100) * this._fit};"
      @click=${this._tap}
    >
      <div class="clock" style="opacity:${night ? c.night_brightness / 100 : 1}">
        ${c.show !== "digital" ? this._analog(t, colors) : ""}
        ${c.show !== "analog" ? this._digital(colors) : ""}
      </div>
    </div>`;
  }

  static styles = css`
    :host {
      display: block;
    }
    .stage {
      position: relative;
      width: 100%;
      aspect-ratio: 16 / 10;
      overflow: hidden;
      border-radius: var(--ha-card-border-radius, 12px);
      container-type: size;
      --u: calc(var(--sc-scale) * 1cqmin);
      user-select: none;
      -webkit-tap-highlight-color: transparent;
    }
    .stage.full {
      position: fixed;
      inset: 0;
      width: 100vw;
      height: 100vh;
      aspect-ratio: auto;
      border-radius: 0;
      z-index: 100;
    }
    .clock {
      position: absolute;
      top: 0;
      left: 0;
      display: flex;
      align-items: center;
      gap: calc(6 * var(--u));
      will-change: transform;
      transition: opacity 2s ease;
    }
    .drifting .clock {
      transition:
        transform 1s linear,
        opacity 2s ease;
    }
    .column .clock {
      flex-direction: column;
      gap: calc(3 * var(--u));
    }
    .analog {
      width: calc(52 * var(--u));
      height: calc(52 * var(--u));
      flex: none;
    }
    .column .analog {
      width: calc(44 * var(--u));
      height: calc(44 * var(--u));
    }
    .analog text {
      font-family: var(--ha-font-family-body, Roboto, sans-serif);
    }
    .digital {
      display: flex;
      flex-direction: column;
      align-items: center;
      font-family: var(--ha-font-family-body, Roboto, sans-serif);
      white-space: nowrap;
    }
    .time {
      font-size: calc(15 * var(--u));
      font-weight: 600;
      line-height: 1;
      font-variant-numeric: tabular-nums;
    }
    .date {
      font-size: calc(4.6 * var(--u));
      margin-top: calc(1.5 * var(--u));
    }
    .lines {
      margin-top: calc(2 * var(--u));
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: calc(0.8 * var(--u));
      font-size: calc(3.6 * var(--u));
      opacity: 0.85;
    }
    .line {
      display: flex;
      align-items: center;
      gap: calc(1.2 * var(--u));
    }
    .lines.tiles {
      flex-direction: row;
      align-items: flex-start;
      gap: calc(5 * var(--u));
      margin-top: calc(3.5 * var(--u));
      opacity: 1;
    }
    .tile {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: calc(0.6 * var(--u));
    }
    .tile-name {
      display: flex;
      align-items: center;
      gap: calc(0.8 * var(--u));
      font-size: calc(3.2 * var(--u));
      opacity: 0.75;
    }
    .tile-name ha-icon {
      --mdc-icon-size: calc(3.4 * var(--u));
    }
    .tile-value {
      font-size: calc(5.2 * var(--u));
      font-weight: 500;
      font-variant-numeric: tabular-nums;
    }
    .line ha-icon {
      --mdc-icon-size: calc(4 * var(--u));
    }
  `;
}

// ---------------------------------------------------------------------------
// The visual editor
// ---------------------------------------------------------------------------

class ScreensaverClockEditor extends LitElement {
  static properties = {
    hass: { attribute: false },
    _config: { state: true },
  };

  setConfig(config) {
    this._config = normalizeConfig(config);
  }

  _changed(event) {
    event.stopPropagation();
    const value = { ...this._config, ...event.detail.value };
    // The entity selector gives a list of ids; keep names/icons someone set in YAML.
    if (Array.isArray(event.detail.value.entities)) {
      const known = Object.fromEntries(this._config.entities.map((e) => [e.entity, e]));
      value.entities = event.detail.value.entities.map((id) =>
        typeof id === "string" ? known[id] || { entity: id } : id,
      );
    }
    const rest = { ...value };
    delete rest.type;
    const out = cleanConfig({ type: "custom:screensaver-clock", ...rest });
    if (out.entities) {
      out.entities = out.entities.map((e) => (Object.keys(e).length === 1 ? e.entity : e));
    }
    this._config = normalizeConfig(out);
    fireEvent(this, "config-changed", { config: out });
  }

  render() {
    if (!this.hass || !this._config) return html``;
    const t = translator(this.hass);
    const select = (options) => ({
      select: { mode: "dropdown", options: options.map(([value, key]) => ({ value, label: t(key) })) },
    });
    const color = { text: { type: "color" } };
    const schema = [
      {
        type: "expandable",
        name: "",
        title: t("section_view"),
        icon: "mdi:clock-outline",
        expanded: true,
        flatten: true,
        schema: [
          { name: "show", selector: select([["both", "show_both"], ["analog", "show_analog"], ["digital", "show_digital"]]) },
          { name: "layout", selector: select([["auto", "layout_auto"], ["row", "layout_row"], ["column", "layout_column"]]) },
          { name: "fullscreen", selector: { boolean: {} } },
          { name: "scale", selector: { number: { min: 30, max: 200, step: 5, mode: "slider", unit_of_measurement: "%" } } },
          {
            type: "grid",
            name: "",
            schema: [
              { name: "show_date", selector: { boolean: {} } },
              { name: "show_seconds", selector: { boolean: {} } },
              { name: "second_hand", selector: { boolean: {} } },
              { name: "numbers", selector: { boolean: {} } },
              { name: "hour_12", selector: { boolean: {} } },
            ],
          },
          { name: "ticks", selector: select([["all", "ticks_all"], ["hours", "ticks_hours"], ["none", "ticks_none"]]) },
        ],
      },
      {
        type: "expandable",
        name: "",
        title: t("section_colors"),
        icon: "mdi:palette-outline",
        flatten: true,
        schema: [
          {
            type: "grid",
            name: "",
            schema: [
              { name: "background", selector: color },
              { name: "color_text", selector: color },
              { name: "color_hour_hand", selector: color },
              { name: "color_minute_hand", selector: color },
              { name: "color_second_hand", selector: color },
              { name: "color_face", selector: color },
            ],
          },
        ],
      },
      {
        type: "expandable",
        name: "",
        title: t("section_drift"),
        icon: "mdi:cursor-move",
        flatten: true,
        schema: [
          { name: "drift", selector: { boolean: {} } },
          { name: "drift_speed", selector: select([["slow", "speed_slow"], ["medium", "speed_medium"], ["fast", "speed_fast"]]) },
        ],
      },
      {
        type: "expandable",
        name: "",
        title: t("section_night"),
        icon: "mdi:weather-night",
        flatten: true,
        schema: [
          { name: "night", selector: select([["off", "night_off"], ["times", "night_times"], ["sun", "night_sun"]]) },
          {
            type: "grid",
            name: "",
            schema: [
              { name: "night_start", selector: { time: {} } },
              { name: "night_end", selector: { time: {} } },
            ],
          },
          { name: "night_brightness", selector: { number: { min: 5, max: 100, step: 5, mode: "slider", unit_of_measurement: "%" } } },
          { name: "night_color", selector: color },
        ],
      },
      {
        type: "expandable",
        name: "",
        title: t("section_extra"),
        icon: "mdi:format-list-text",
        flatten: true,
        schema: [
          { name: "entities", selector: { entity: { multiple: true } } },
          {
            name: "entities_style",
            selector: select([
              ["list", "entities_list"],
              ["tiles", "entities_tiles"],
            ]),
          },
          { name: "tap_navigate", selector: { navigation: {} } },
        ],
      },
    ];
    const helpers = {
      fullscreen: "fullscreen_help",
      drift: "drift_help",
      tap_navigate: "tap_navigate_help",
    };
    const data = { ...this._config, entities: this._config.entities.map((e) => e.entity) };
    return html`<ha-form
      .hass=${this.hass}
      .data=${data}
      .schema=${schema}
      .computeLabel=${(s) => t(s.name)}
      .computeHelper=${(s) => (helpers[s.name] ? t(helpers[s.name]) : undefined)}
      @value-changed=${this._changed}
    ></ha-form>`;
  }
}

if (!customElements.get("screensaver-clock")) customElements.define("screensaver-clock", ScreensaverClock);
if (!customElements.get("screensaver-clock-editor")) {
  customElements.define("screensaver-clock-editor", ScreensaverClockEditor);
}

window.customCards = window.customCards || [];
if (!window.customCards.some((card) => card.type === "screensaver-clock")) {
  const t = translator(document.querySelector("home-assistant")?.hass);
  window.customCards.push({
    type: "screensaver-clock",
    name: t("card_name"),
    description: t("card_description"),
    preview: true,
    documentationURL: "https://github.com/jonisnet/ha-screensaver-clock",
  });
}

console.info(`%c SCREENSAVER-CLOCK %c v${VERSION} `, "background:#0f7594;color:#fff", "");
