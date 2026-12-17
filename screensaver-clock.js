/* Screensaver Clock v0.0.1-beta.3 */
(() => {
  // src/helpers.js
  var DRIFT_SPEEDS = { slow: 4, medium: 10, fast: 24 };
  var DEFAULTS = {
    show: "both",
    // both | analog | digital
    layout: "auto",
    // auto | row | column
    fullscreen: true,
    background: "#000000",
    scale: 100,
    show_seconds: false,
    second_hand: true,
    show_date: true,
    hour_12: false,
    numbers: true,
    ticks: "all",
    // all | hours | none
    color_hour_hand: "#ffffff",
    color_minute_hand: "#0f7594",
    color_second_hand: "#d0d0d0",
    color_face: "#ffffff",
    color_text: "#ffffff",
    drift: true,
    drift_speed: "slow",
    night: "off",
    // off | times | sun
    night_start: "23:00",
    night_end: "07:00",
    night_brightness: 35,
    night_color: "#ff6a3d",
    entities: [],
    entities_style: "list"
    // list | tiles
  };
  function normalizeConfig(config) {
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
    out.night_brightness = Number.isFinite(bright) ? Math.min(100, Math.max(5, bright)) : 35;
    out.entities = (Array.isArray(out.entities) ? out.entities : []).map((e4) => typeof e4 === "string" ? { entity: e4 } : e4).filter(
      (e4) => e4 && typeof e4 === "object" && typeof e4.entity === "string" && e4.entity
    );
    return out;
  }
  function cleanConfig(config) {
    const out = {};
    for (const [key, value] of Object.entries(config)) {
      if (value === void 0 || value === null || value === "") continue;
      if (key in DEFAULTS && JSON.stringify(value) === JSON.stringify(DEFAULTS[key]))
        continue;
      out[key] = value;
    }
    return out;
  }
  function handAngles({ h: h3, m: m2, s: s4 }) {
    return {
      hour: (h3 % 12 + m2 / 60 + s4 / 3600) * 30,
      minute: (m2 + s4 / 60) * 6,
      second: s4 * 6
    };
  }
  function parseTime(value) {
    const match = /^(\d{1,2}):(\d{2})/.exec(String(value || "").trim());
    if (!match) return null;
    const h3 = Number(match[1]);
    const m2 = Number(match[2]);
    if (h3 > 23 || m2 > 59) return null;
    return h3 * 60 + m2;
  }
  function inWindow(minutes, start, end) {
    if (start === null || end === null || start === end) return false;
    return start < end ? minutes >= start && minutes < end : minutes >= start || minutes < end;
  }
  function isNight(config, minutes, sunState) {
    if (config.night === "times") {
      return inWindow(
        minutes,
        parseTime(config.night_start),
        parseTime(config.night_end)
      );
    }
    if (config.night === "sun") return sunState === "below_horizon";
    return false;
  }
  function driftStep(pos, vel, bounds, seconds) {
    let { x: x2, y: y3 } = pos;
    let { vx, vy } = vel;
    const maxX = Math.max(0, bounds.width);
    const maxY = Math.max(0, bounds.height);
    x2 += vx * seconds;
    y3 += vy * seconds;
    if (x2 <= 0) {
      x2 = -x2;
      vx = Math.abs(vx);
    } else if (x2 >= maxX) {
      x2 = maxX - (x2 - maxX);
      vx = -Math.abs(vx);
    }
    if (y3 <= 0) {
      y3 = -y3;
      vy = Math.abs(vy);
    } else if (y3 >= maxY) {
      y3 = maxY - (y3 - maxY);
      vy = -Math.abs(vy);
    }
    return {
      pos: {
        x: Math.min(maxX, Math.max(0, x2)),
        y: Math.min(maxY, Math.max(0, y3))
      },
      vel: { vx, vy }
    };
  }
  function initialVelocity(speed, random = Math.random) {
    const angle = (25 + random() * 40) * (Math.PI / 180);
    const sx = random() < 0.5 ? -1 : 1;
    const sy = random() < 0.5 ? -1 : 1;
    return { vx: sx * speed * Math.cos(angle), vy: sy * speed * Math.sin(angle) };
  }
  function timeParts(date, timeZone) {
    const parts = new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
      timeZone: timeZone || void 0
    }).formatToParts(date);
    const get = (type) => Number(parts.find((p3) => p3.type === type)?.value ?? 0);
    return { h: get("hour"), m: get("minute"), s: get("second") };
  }
  function stubConfig() {
    return { type: "custom:screensaver-clock", fullscreen: false };
  }
  function fitFactor(current, clock, stage, room = 0.9) {
    if (!clock.width || !clock.height || !stage.width || !stage.height)
      return current;
    const natural = {
      width: clock.width / current,
      height: clock.height / current
    };
    const wanted = Math.min(
      1,
      stage.width * room / natural.width,
      stage.height * room / natural.height
    );
    const next = Math.max(0.2, Math.floor(wanted * 100) / 100);
    return Math.abs(next - current) < 0.02 ? current : next;
  }

  // src/translations.js
  var TRANSLATIONS = {
    en: {
      card_name: "Screensaver Clock",
      card_description: "An analog and digital clock that drifts over the screen against burn-in, with a night look.",
      section_view: "Display",
      section_colors: "Colours",
      section_drift: "Movement against burn-in",
      section_night: "Night look",
      section_extra: "Extra lines and tap",
      show: "Show",
      show_both: "Analog and digital",
      show_analog: "Only analog",
      show_digital: "Only digital",
      layout: "Arrangement",
      layout_auto: "Automatic (side by side on a wide screen)",
      layout_row: "Side by side",
      layout_column: "Stacked",
      fullscreen: "Fill the whole screen (no header or sidebar)",
      fullscreen_help: "The card covers the dashboard in black. In edit mode and in the editor it stays a normal card.",
      scale: "Size (%)",
      hour_12: "12-hour clock",
      show_seconds: "Seconds in the digital time",
      second_hand: "Second hand",
      show_date: "Date",
      numbers: "Numbers on the dial",
      ticks: "Ticks",
      ticks_all: "Hours and minutes",
      ticks_hours: "Only hours",
      ticks_none: "None",
      background: "Background",
      color_hour_hand: "Hour hand",
      color_minute_hand: "Minute hand",
      color_second_hand: "Second hand",
      color_face: "Dial (ticks and numbers)",
      color_text: "Digital time and date",
      drift: "Drift slowly over the screen",
      drift_help: "The clock glides along and bounces off the edges, so no pixel shows the same thing for long.",
      drift_speed: "Speed",
      speed_slow: "Slow",
      speed_medium: "Medium",
      speed_fast: "Fast",
      night: "Night look",
      night_off: "Off",
      night_times: "Between two times",
      night_sun: "While the sun is down",
      night_start: "From",
      night_end: "Until",
      night_brightness: "Brightness at night (%)",
      night_color: "Colour at night",
      entities: "Extra lines under the date",
      entities_style: "Show them",
      entities_list: "Below each other (icon, name and value on one line)",
      entities_tiles: "Side by side (name above, value below)",
      tap_navigate: "On tap, go to",
      tap_navigate_help: "Optional, e.g. the floorplan. Empty: a tap does nothing."
    },
    nl: {
      card_name: "Screensaver Clock",
      card_description: "Een analoge en digitale klok die tegen inbranden over het scherm beweegt, met een nachtstand.",
      section_view: "Weergave",
      section_colors: "Kleuren",
      section_drift: "Bewegen tegen inbranden",
      section_night: "Nachtstand",
      section_extra: "Extra regels en tikken",
      show: "Tonen",
      show_both: "Analoog en digitaal",
      show_analog: "Alleen analoog",
      show_digital: "Alleen digitaal",
      layout: "Indeling",
      layout_auto: "Automatisch (naast elkaar op een breed scherm)",
      layout_row: "Naast elkaar",
      layout_column: "Onder elkaar",
      fullscreen: "Hele scherm vullen (geen kop of zijbalk)",
      fullscreen_help: "De kaart legt zich zwart over het dashboard. In de bewerkmodus en in de editor blijft het een gewone kaart.",
      scale: "Grootte (%)",
      hour_12: "12-uursklok",
      show_seconds: "Seconden in de digitale tijd",
      second_hand: "Secondewijzer",
      show_date: "Datum",
      numbers: "Cijfers op de wijzerplaat",
      ticks: "Streepjes",
      ticks_all: "Uren en minuten",
      ticks_hours: "Alleen uren",
      ticks_none: "Geen",
      background: "Achtergrond",
      color_hour_hand: "Uurwijzer",
      color_minute_hand: "Minutenwijzer",
      color_second_hand: "Secondewijzer",
      color_face: "Wijzerplaat (streepjes en cijfers)",
      color_text: "Digitale tijd en datum",
      drift: "Langzaam over het scherm bewegen",
      drift_help: "De klok glijdt rustig verder en kaatst terug tegen de randen, zodat geen pixel lang hetzelfde toont.",
      drift_speed: "Snelheid",
      speed_slow: "Langzaam",
      speed_medium: "Gemiddeld",
      speed_fast: "Snel",
      night: "Nachtstand",
      night_off: "Uit",
      night_times: "Tussen twee tijden",
      night_sun: "Zolang de zon onder is",
      night_start: "Van",
      night_end: "Tot",
      night_brightness: "Helderheid 's nachts (%)",
      night_color: "Kleur 's nachts",
      entities: "Extra regels onder de datum",
      entities_style: "Tonen als",
      entities_list: "Onder elkaar (icoon, naam en waarde op \xE9\xE9n regel)",
      entities_tiles: "Naast elkaar (naam erboven, waarde eronder)",
      tap_navigate: "Bij tikken naar",
      tap_navigate_help: "Optioneel, bijv. de plattegrond. Leeg: tikken doet niets."
    }
  };
  function translator(hass) {
    const lang = (hass?.locale?.language || hass?.language || "en").split("-")[0];
    const table = TRANSLATIONS[lang] || TRANSLATIONS.en;
    return (key) => table[key] ?? TRANSLATIONS.en[key] ?? key;
  }

  // node_modules/@lit/reactive-element/css-tag.js
  var t = globalThis;
  var e = t.ShadowRoot && (void 0 === t.ShadyCSS || t.ShadyCSS.nativeShadow) && "adoptedStyleSheets" in Document.prototype && "replace" in CSSStyleSheet.prototype;
  var s = Symbol();
  var o = /* @__PURE__ */ new WeakMap();
  var n = class {
    constructor(t3, e4, o5) {
      if (this._$cssResult$ = true, o5 !== s) throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");
      this.cssText = t3, this.t = e4;
    }
    get styleSheet() {
      let t3 = this.o;
      const s4 = this.t;
      if (e && void 0 === t3) {
        const e4 = void 0 !== s4 && 1 === s4.length;
        e4 && (t3 = o.get(s4)), void 0 === t3 && ((this.o = t3 = new CSSStyleSheet()).replaceSync(this.cssText), e4 && o.set(s4, t3));
      }
      return t3;
    }
    toString() {
      return this.cssText;
    }
  };
  var r = (t3) => new n("string" == typeof t3 ? t3 : t3 + "", void 0, s);
  var i = (t3, ...e4) => {
    const o5 = 1 === t3.length ? t3[0] : e4.reduce((e5, s4, o6) => e5 + ((t4) => {
      if (true === t4._$cssResult$) return t4.cssText;
      if ("number" == typeof t4) return t4;
      throw Error("Value passed to 'css' function must be a 'css' function result: " + t4 + ". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.");
    })(s4) + t3[o6 + 1], t3[0]);
    return new n(o5, t3, s);
  };
  var S = (s4, o5) => {
    if (e) s4.adoptedStyleSheets = o5.map((t3) => t3 instanceof CSSStyleSheet ? t3 : t3.styleSheet);
    else for (const e4 of o5) {
      const o6 = document.createElement("style"), n4 = t.litNonce;
      void 0 !== n4 && o6.setAttribute("nonce", n4), o6.textContent = e4.cssText, s4.appendChild(o6);
    }
  };
  var c = e ? (t3) => t3 : (t3) => t3 instanceof CSSStyleSheet ? ((t4) => {
    let e4 = "";
    for (const s4 of t4.cssRules) e4 += s4.cssText;
    return r(e4);
  })(t3) : t3;

  // node_modules/@lit/reactive-element/reactive-element.js
  var { is: i2, defineProperty: e2, getOwnPropertyDescriptor: h, getOwnPropertyNames: r2, getOwnPropertySymbols: o2, getPrototypeOf: n2 } = Object;
  var a = globalThis;
  var c2 = a.trustedTypes;
  var l = c2 ? c2.emptyScript : "";
  var p = a.reactiveElementPolyfillSupport;
  var d = (t3, s4) => t3;
  var u = { toAttribute(t3, s4) {
    switch (s4) {
      case Boolean:
        t3 = t3 ? l : null;
        break;
      case Object:
      case Array:
        t3 = null == t3 ? t3 : JSON.stringify(t3);
    }
    return t3;
  }, fromAttribute(t3, s4) {
    let i5 = t3;
    switch (s4) {
      case Boolean:
        i5 = null !== t3;
        break;
      case Number:
        i5 = null === t3 ? null : Number(t3);
        break;
      case Object:
      case Array:
        try {
          i5 = JSON.parse(t3);
        } catch (t4) {
          i5 = null;
        }
    }
    return i5;
  } };
  var f = (t3, s4) => !i2(t3, s4);
  var b = { attribute: true, type: String, converter: u, reflect: false, useDefault: false, hasChanged: f };
  Symbol.metadata ??= Symbol("metadata"), a.litPropertyMetadata ??= /* @__PURE__ */ new WeakMap();
  var y = class extends HTMLElement {
    static addInitializer(t3) {
      this._$Ei(), (this.l ??= []).push(t3);
    }
    static get observedAttributes() {
      return this.finalize(), this._$Eh && [...this._$Eh.keys()];
    }
    static createProperty(t3, s4 = b) {
      if (s4.state && (s4.attribute = false), this._$Ei(), this.prototype.hasOwnProperty(t3) && ((s4 = Object.create(s4)).wrapped = true), this.elementProperties.set(t3, s4), !s4.noAccessor) {
        const i5 = Symbol(), h3 = this.getPropertyDescriptor(t3, i5, s4);
        void 0 !== h3 && e2(this.prototype, t3, h3);
      }
    }
    static getPropertyDescriptor(t3, s4, i5) {
      const { get: e4, set: r4 } = h(this.prototype, t3) ?? { get() {
        return this[s4];
      }, set(t4) {
        this[s4] = t4;
      } };
      return { get: e4, set(s5) {
        const h3 = e4?.call(this);
        r4?.call(this, s5), this.requestUpdate(t3, h3, i5);
      }, configurable: true, enumerable: true };
    }
    static getPropertyOptions(t3) {
      return this.elementProperties.get(t3) ?? b;
    }
    static _$Ei() {
      if (this.hasOwnProperty(d("elementProperties"))) return;
      const t3 = n2(this);
      t3.finalize(), void 0 !== t3.l && (this.l = [...t3.l]), this.elementProperties = new Map(t3.elementProperties);
    }
    static finalize() {
      if (this.hasOwnProperty(d("finalized"))) return;
      if (this.finalized = true, this._$Ei(), this.hasOwnProperty(d("properties"))) {
        const t4 = this.properties, s4 = [...r2(t4), ...o2(t4)];
        for (const i5 of s4) this.createProperty(i5, t4[i5]);
      }
      const t3 = this[Symbol.metadata];
      if (null !== t3) {
        const s4 = litPropertyMetadata.get(t3);
        if (void 0 !== s4) for (const [t4, i5] of s4) this.elementProperties.set(t4, i5);
      }
      this._$Eh = /* @__PURE__ */ new Map();
      for (const [t4, s4] of this.elementProperties) {
        const i5 = this._$Eu(t4, s4);
        void 0 !== i5 && this._$Eh.set(i5, t4);
      }
      this.elementStyles = this.finalizeStyles(this.styles);
    }
    static finalizeStyles(s4) {
      const i5 = [];
      if (Array.isArray(s4)) {
        const e4 = new Set(s4.flat(1 / 0).reverse());
        for (const s5 of e4) i5.unshift(c(s5));
      } else void 0 !== s4 && i5.push(c(s4));
      return i5;
    }
    static _$Eu(t3, s4) {
      const i5 = s4.attribute;
      return false === i5 ? void 0 : "string" == typeof i5 ? i5 : "string" == typeof t3 ? t3.toLowerCase() : void 0;
    }
    constructor() {
      super(), this._$Ep = void 0, this.isUpdatePending = false, this.hasUpdated = false, this._$Em = null, this._$Ev();
    }
    _$Ev() {
      this._$ES = new Promise((t3) => this.enableUpdating = t3), this._$AL = /* @__PURE__ */ new Map(), this._$E_(), this.requestUpdate(), this.constructor.l?.forEach((t3) => t3(this));
    }
    addController(t3) {
      (this._$EO ??= /* @__PURE__ */ new Set()).add(t3), void 0 !== this.renderRoot && this.isConnected && t3.hostConnected?.();
    }
    removeController(t3) {
      this._$EO?.delete(t3);
    }
    _$E_() {
      const t3 = /* @__PURE__ */ new Map(), s4 = this.constructor.elementProperties;
      for (const i5 of s4.keys()) this.hasOwnProperty(i5) && (t3.set(i5, this[i5]), delete this[i5]);
      t3.size > 0 && (this._$Ep = t3);
    }
    createRenderRoot() {
      const t3 = this.shadowRoot ?? this.attachShadow(this.constructor.shadowRootOptions);
      return S(t3, this.constructor.elementStyles), t3;
    }
    connectedCallback() {
      this.renderRoot ??= this.createRenderRoot(), this.enableUpdating(true), this._$EO?.forEach((t3) => t3.hostConnected?.());
    }
    enableUpdating(t3) {
    }
    disconnectedCallback() {
      this._$EO?.forEach((t3) => t3.hostDisconnected?.());
    }
    attributeChangedCallback(t3, s4, i5) {
      this._$AK(t3, i5);
    }
    _$ET(t3, s4) {
      const i5 = this.constructor.elementProperties.get(t3), e4 = this.constructor._$Eu(t3, i5);
      if (void 0 !== e4 && true === i5.reflect) {
        const h3 = (void 0 !== i5.converter?.toAttribute ? i5.converter : u).toAttribute(s4, i5.type);
        this._$Em = t3, null == h3 ? this.removeAttribute(e4) : this.setAttribute(e4, h3), this._$Em = null;
      }
    }
    _$AK(t3, s4) {
      const i5 = this.constructor, e4 = i5._$Eh.get(t3);
      if (void 0 !== e4 && this._$Em !== e4) {
        const t4 = i5.getPropertyOptions(e4), h3 = "function" == typeof t4.converter ? { fromAttribute: t4.converter } : void 0 !== t4.converter?.fromAttribute ? t4.converter : u;
        this._$Em = e4;
        const r4 = h3.fromAttribute(s4, t4.type);
        this[e4] = r4 ?? this._$Ej?.get(e4) ?? r4, this._$Em = null;
      }
    }
    requestUpdate(t3, s4, i5, e4 = false, h3) {
      if (void 0 !== t3) {
        const r4 = this.constructor;
        if (false === e4 && (h3 = this[t3]), i5 ??= r4.getPropertyOptions(t3), !((i5.hasChanged ?? f)(h3, s4) || i5.useDefault && i5.reflect && h3 === this._$Ej?.get(t3) && !this.hasAttribute(r4._$Eu(t3, i5)))) return;
        this.C(t3, s4, i5);
      }
      false === this.isUpdatePending && (this._$ES = this._$EP());
    }
    C(t3, s4, { useDefault: i5, reflect: e4, wrapped: h3 }, r4) {
      i5 && !(this._$Ej ??= /* @__PURE__ */ new Map()).has(t3) && (this._$Ej.set(t3, r4 ?? s4 ?? this[t3]), true !== h3 || void 0 !== r4) || (this._$AL.has(t3) || (this.hasUpdated || i5 || (s4 = void 0), this._$AL.set(t3, s4)), true === e4 && this._$Em !== t3 && (this._$Eq ??= /* @__PURE__ */ new Set()).add(t3));
    }
    async _$EP() {
      this.isUpdatePending = true;
      try {
        await this._$ES;
      } catch (t4) {
        Promise.reject(t4);
      }
      const t3 = this.scheduleUpdate();
      return null != t3 && await t3, !this.isUpdatePending;
    }
    scheduleUpdate() {
      return this.performUpdate();
    }
    performUpdate() {
      if (!this.isUpdatePending) return;
      if (!this.hasUpdated) {
        if (this.renderRoot ??= this.createRenderRoot(), this._$Ep) {
          for (const [t5, s5] of this._$Ep) this[t5] = s5;
          this._$Ep = void 0;
        }
        const t4 = this.constructor.elementProperties;
        if (t4.size > 0) for (const [s5, i5] of t4) {
          const { wrapped: t5 } = i5, e4 = this[s5];
          true !== t5 || this._$AL.has(s5) || void 0 === e4 || this.C(s5, void 0, i5, e4);
        }
      }
      let t3 = false;
      const s4 = this._$AL;
      try {
        t3 = this.shouldUpdate(s4), t3 ? (this.willUpdate(s4), this._$EO?.forEach((t4) => t4.hostUpdate?.()), this.update(s4)) : this._$EM();
      } catch (s5) {
        throw t3 = false, this._$EM(), s5;
      }
      t3 && this._$AE(s4);
    }
    willUpdate(t3) {
    }
    _$AE(t3) {
      this._$EO?.forEach((t4) => t4.hostUpdated?.()), this.hasUpdated || (this.hasUpdated = true, this.firstUpdated(t3)), this.updated(t3);
    }
    _$EM() {
      this._$AL = /* @__PURE__ */ new Map(), this.isUpdatePending = false;
    }
    get updateComplete() {
      return this.getUpdateComplete();
    }
    getUpdateComplete() {
      return this._$ES;
    }
    shouldUpdate(t3) {
      return true;
    }
    update(t3) {
      this._$Eq &&= this._$Eq.forEach((t4) => this._$ET(t4, this[t4])), this._$EM();
    }
    updated(t3) {
    }
    firstUpdated(t3) {
    }
  };
  y.elementStyles = [], y.shadowRootOptions = { mode: "open" }, y[d("elementProperties")] = /* @__PURE__ */ new Map(), y[d("finalized")] = /* @__PURE__ */ new Map(), p?.({ ReactiveElement: y }), (a.reactiveElementVersions ??= []).push("2.1.2");

  // node_modules/lit-html/lit-html.js
  var t2 = globalThis;
  var i3 = (t3) => t3;
  var s2 = t2.trustedTypes;
  var e3 = s2 ? s2.createPolicy("lit-html", { createHTML: (t3) => t3 }) : void 0;
  var h2 = "$lit$";
  var o3 = `lit$${Math.random().toFixed(9).slice(2)}$`;
  var n3 = "?" + o3;
  var r3 = `<${n3}>`;
  var l2 = document;
  var c3 = () => l2.createComment("");
  var a2 = (t3) => null === t3 || "object" != typeof t3 && "function" != typeof t3;
  var u2 = Array.isArray;
  var d2 = (t3) => u2(t3) || "function" == typeof t3?.[Symbol.iterator];
  var f2 = "[ 	\n\f\r]";
  var v = /<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g;
  var _ = /-->/g;
  var m = />/g;
  var p2 = RegExp(`>|${f2}(?:([^\\s"'>=/]+)(${f2}*=${f2}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`, "g");
  var g = /'/g;
  var $ = /"/g;
  var y2 = /^(?:script|style|textarea|title)$/i;
  var x = (t3) => (i5, ...s4) => ({ _$litType$: t3, strings: i5, values: s4 });
  var b2 = x(1);
  var w = x(2);
  var T = x(3);
  var E = Symbol.for("lit-noChange");
  var A = Symbol.for("lit-nothing");
  var C = /* @__PURE__ */ new WeakMap();
  var P = l2.createTreeWalker(l2, 129);
  function V(t3, i5) {
    if (!u2(t3) || !t3.hasOwnProperty("raw")) throw Error("invalid template strings array");
    return void 0 !== e3 ? e3.createHTML(i5) : i5;
  }
  var N = (t3, i5) => {
    const s4 = t3.length - 1, e4 = [];
    let n4, l3 = 2 === i5 ? "<svg>" : 3 === i5 ? "<math>" : "", c4 = v;
    for (let i6 = 0; i6 < s4; i6++) {
      const s5 = t3[i6];
      let a3, u3, d3 = -1, f3 = 0;
      for (; f3 < s5.length && (c4.lastIndex = f3, u3 = c4.exec(s5), null !== u3); ) f3 = c4.lastIndex, c4 === v ? "!--" === u3[1] ? c4 = _ : void 0 !== u3[1] ? c4 = m : void 0 !== u3[2] ? (y2.test(u3[2]) && (n4 = RegExp("</" + u3[2], "g")), c4 = p2) : void 0 !== u3[3] && (c4 = p2) : c4 === p2 ? ">" === u3[0] ? (c4 = n4 ?? v, d3 = -1) : void 0 === u3[1] ? d3 = -2 : (d3 = c4.lastIndex - u3[2].length, a3 = u3[1], c4 = void 0 === u3[3] ? p2 : '"' === u3[3] ? $ : g) : c4 === $ || c4 === g ? c4 = p2 : c4 === _ || c4 === m ? c4 = v : (c4 = p2, n4 = void 0);
      const x2 = c4 === p2 && t3[i6 + 1].startsWith("/>") ? " " : "";
      l3 += c4 === v ? s5 + r3 : d3 >= 0 ? (e4.push(a3), s5.slice(0, d3) + h2 + s5.slice(d3) + o3 + x2) : s5 + o3 + (-2 === d3 ? i6 : x2);
    }
    return [V(t3, l3 + (t3[s4] || "<?>") + (2 === i5 ? "</svg>" : 3 === i5 ? "</math>" : "")), e4];
  };
  var S2 = class _S {
    constructor({ strings: t3, _$litType$: i5 }, e4) {
      let r4;
      this.parts = [];
      let l3 = 0, a3 = 0;
      const u3 = t3.length - 1, d3 = this.parts, [f3, v2] = N(t3, i5);
      if (this.el = _S.createElement(f3, e4), P.currentNode = this.el.content, 2 === i5 || 3 === i5) {
        const t4 = this.el.content.firstChild;
        t4.replaceWith(...t4.childNodes);
      }
      for (; null !== (r4 = P.nextNode()) && d3.length < u3; ) {
        if (1 === r4.nodeType) {
          if (r4.hasAttributes()) for (const t4 of r4.getAttributeNames()) if (t4.endsWith(h2)) {
            const i6 = v2[a3++], s4 = r4.getAttribute(t4).split(o3), e5 = /([.?@])?(.*)/.exec(i6);
            d3.push({ type: 1, index: l3, name: e5[2], strings: s4, ctor: "." === e5[1] ? I : "?" === e5[1] ? L : "@" === e5[1] ? z : H }), r4.removeAttribute(t4);
          } else t4.startsWith(o3) && (d3.push({ type: 6, index: l3 }), r4.removeAttribute(t4));
          if (y2.test(r4.tagName)) {
            const t4 = r4.textContent.split(o3), i6 = t4.length - 1;
            if (i6 > 0) {
              r4.textContent = s2 ? s2.emptyScript : "";
              for (let s4 = 0; s4 < i6; s4++) r4.append(t4[s4], c3()), P.nextNode(), d3.push({ type: 2, index: ++l3 });
              r4.append(t4[i6], c3());
            }
          }
        } else if (8 === r4.nodeType) if (r4.data === n3) d3.push({ type: 2, index: l3 });
        else {
          let t4 = -1;
          for (; -1 !== (t4 = r4.data.indexOf(o3, t4 + 1)); ) d3.push({ type: 7, index: l3 }), t4 += o3.length - 1;
        }
        l3++;
      }
    }
    static createElement(t3, i5) {
      const s4 = l2.createElement("template");
      return s4.innerHTML = t3, s4;
    }
  };
  function M(t3, i5, s4 = t3, e4) {
    if (i5 === E) return i5;
    let h3 = void 0 !== e4 ? s4._$Co?.[e4] : s4._$Cl;
    const o5 = a2(i5) ? void 0 : i5._$litDirective$;
    return h3?.constructor !== o5 && (h3?._$AO?.(false), void 0 === o5 ? h3 = void 0 : (h3 = new o5(t3), h3._$AT(t3, s4, e4)), void 0 !== e4 ? (s4._$Co ??= [])[e4] = h3 : s4._$Cl = h3), void 0 !== h3 && (i5 = M(t3, h3._$AS(t3, i5.values), h3, e4)), i5;
  }
  var R = class {
    constructor(t3, i5) {
      this._$AV = [], this._$AN = void 0, this._$AD = t3, this._$AM = i5;
    }
    get parentNode() {
      return this._$AM.parentNode;
    }
    get _$AU() {
      return this._$AM._$AU;
    }
    u(t3) {
      const { el: { content: i5 }, parts: s4 } = this._$AD, e4 = (t3?.creationScope ?? l2).importNode(i5, true);
      P.currentNode = e4;
      let h3 = P.nextNode(), o5 = 0, n4 = 0, r4 = s4[0];
      for (; void 0 !== r4; ) {
        if (o5 === r4.index) {
          let i6;
          2 === r4.type ? i6 = new k(h3, h3.nextSibling, this, t3) : 1 === r4.type ? i6 = new r4.ctor(h3, r4.name, r4.strings, this, t3) : 6 === r4.type && (i6 = new Z(h3, this, t3)), this._$AV.push(i6), r4 = s4[++n4];
        }
        o5 !== r4?.index && (h3 = P.nextNode(), o5++);
      }
      return P.currentNode = l2, e4;
    }
    p(t3) {
      let i5 = 0;
      for (const s4 of this._$AV) void 0 !== s4 && (void 0 !== s4.strings ? (s4._$AI(t3, s4, i5), i5 += s4.strings.length - 2) : s4._$AI(t3[i5])), i5++;
    }
  };
  var k = class _k {
    get _$AU() {
      return this._$AM?._$AU ?? this._$Cv;
    }
    constructor(t3, i5, s4, e4) {
      this.type = 2, this._$AH = A, this._$AN = void 0, this._$AA = t3, this._$AB = i5, this._$AM = s4, this.options = e4, this._$Cv = e4?.isConnected ?? true;
    }
    get parentNode() {
      let t3 = this._$AA.parentNode;
      const i5 = this._$AM;
      return void 0 !== i5 && 11 === t3?.nodeType && (t3 = i5.parentNode), t3;
    }
    get startNode() {
      return this._$AA;
    }
    get endNode() {
      return this._$AB;
    }
    _$AI(t3, i5 = this) {
      t3 = M(this, t3, i5), a2(t3) ? t3 === A || null == t3 || "" === t3 ? (this._$AH !== A && this._$AR(), this._$AH = A) : t3 !== this._$AH && t3 !== E && this._(t3) : void 0 !== t3._$litType$ ? this.$(t3) : void 0 !== t3.nodeType ? this.T(t3) : d2(t3) ? this.k(t3) : this._(t3);
    }
    O(t3) {
      return this._$AA.parentNode.insertBefore(t3, this._$AB);
    }
    T(t3) {
      this._$AH !== t3 && (this._$AR(), this._$AH = this.O(t3));
    }
    _(t3) {
      this._$AH !== A && a2(this._$AH) ? this._$AA.nextSibling.data = t3 : this.T(l2.createTextNode(t3)), this._$AH = t3;
    }
    $(t3) {
      const { values: i5, _$litType$: s4 } = t3, e4 = "number" == typeof s4 ? this._$AC(t3) : (void 0 === s4.el && (s4.el = S2.createElement(V(s4.h, s4.h[0]), this.options)), s4);
      if (this._$AH?._$AD === e4) this._$AH.p(i5);
      else {
        const t4 = new R(e4, this), s5 = t4.u(this.options);
        t4.p(i5), this.T(s5), this._$AH = t4;
      }
    }
    _$AC(t3) {
      let i5 = C.get(t3.strings);
      return void 0 === i5 && C.set(t3.strings, i5 = new S2(t3)), i5;
    }
    k(t3) {
      u2(this._$AH) || (this._$AH = [], this._$AR());
      const i5 = this._$AH;
      let s4, e4 = 0;
      for (const h3 of t3) e4 === i5.length ? i5.push(s4 = new _k(this.O(c3()), this.O(c3()), this, this.options)) : s4 = i5[e4], s4._$AI(h3), e4++;
      e4 < i5.length && (this._$AR(s4 && s4._$AB.nextSibling, e4), i5.length = e4);
    }
    _$AR(t3 = this._$AA.nextSibling, s4) {
      for (this._$AP?.(false, true, s4); t3 !== this._$AB; ) {
        const s5 = i3(t3).nextSibling;
        i3(t3).remove(), t3 = s5;
      }
    }
    setConnected(t3) {
      void 0 === this._$AM && (this._$Cv = t3, this._$AP?.(t3));
    }
  };
  var H = class {
    get tagName() {
      return this.element.tagName;
    }
    get _$AU() {
      return this._$AM._$AU;
    }
    constructor(t3, i5, s4, e4, h3) {
      this.type = 1, this._$AH = A, this._$AN = void 0, this.element = t3, this.name = i5, this._$AM = e4, this.options = h3, s4.length > 2 || "" !== s4[0] || "" !== s4[1] ? (this._$AH = Array(s4.length - 1).fill(new String()), this.strings = s4) : this._$AH = A;
    }
    _$AI(t3, i5 = this, s4, e4) {
      const h3 = this.strings;
      let o5 = false;
      if (void 0 === h3) t3 = M(this, t3, i5, 0), o5 = !a2(t3) || t3 !== this._$AH && t3 !== E, o5 && (this._$AH = t3);
      else {
        const e5 = t3;
        let n4, r4;
        for (t3 = h3[0], n4 = 0; n4 < h3.length - 1; n4++) r4 = M(this, e5[s4 + n4], i5, n4), r4 === E && (r4 = this._$AH[n4]), o5 ||= !a2(r4) || r4 !== this._$AH[n4], r4 === A ? t3 = A : t3 !== A && (t3 += (r4 ?? "") + h3[n4 + 1]), this._$AH[n4] = r4;
      }
      o5 && !e4 && this.j(t3);
    }
    j(t3) {
      t3 === A ? this.element.removeAttribute(this.name) : this.element.setAttribute(this.name, t3 ?? "");
    }
  };
  var I = class extends H {
    constructor() {
      super(...arguments), this.type = 3;
    }
    j(t3) {
      this.element[this.name] = t3 === A ? void 0 : t3;
    }
  };
  var L = class extends H {
    constructor() {
      super(...arguments), this.type = 4;
    }
    j(t3) {
      this.element.toggleAttribute(this.name, !!t3 && t3 !== A);
    }
  };
  var z = class extends H {
    constructor(t3, i5, s4, e4, h3) {
      super(t3, i5, s4, e4, h3), this.type = 5;
    }
    _$AI(t3, i5 = this) {
      if ((t3 = M(this, t3, i5, 0) ?? A) === E) return;
      const s4 = this._$AH, e4 = t3 === A && s4 !== A || t3.capture !== s4.capture || t3.once !== s4.once || t3.passive !== s4.passive, h3 = t3 !== A && (s4 === A || e4);
      e4 && this.element.removeEventListener(this.name, this, s4), h3 && this.element.addEventListener(this.name, this, t3), this._$AH = t3;
    }
    handleEvent(t3) {
      "function" == typeof this._$AH ? this._$AH.call(this.options?.host ?? this.element, t3) : this._$AH.handleEvent(t3);
    }
  };
  var Z = class {
    constructor(t3, i5, s4) {
      this.element = t3, this.type = 6, this._$AN = void 0, this._$AM = i5, this.options = s4;
    }
    get _$AU() {
      return this._$AM._$AU;
    }
    _$AI(t3) {
      M(this, t3);
    }
  };
  var B = t2.litHtmlPolyfillSupport;
  B?.(S2, k), (t2.litHtmlVersions ??= []).push("3.3.3");
  var D = (t3, i5, s4) => {
    const e4 = s4?.renderBefore ?? i5;
    let h3 = e4._$litPart$;
    if (void 0 === h3) {
      const t4 = s4?.renderBefore ?? null;
      e4._$litPart$ = h3 = new k(i5.insertBefore(c3(), t4), t4, void 0, s4 ?? {});
    }
    return h3._$AI(t3), h3;
  };

  // node_modules/lit-element/lit-element.js
  var s3 = globalThis;
  var i4 = class extends y {
    constructor() {
      super(...arguments), this.renderOptions = { host: this }, this._$Do = void 0;
    }
    createRenderRoot() {
      const t3 = super.createRenderRoot();
      return this.renderOptions.renderBefore ??= t3.firstChild, t3;
    }
    update(t3) {
      const r4 = this.render();
      this.hasUpdated || (this.renderOptions.isConnected = this.isConnected), super.update(t3), this._$Do = D(r4, this.renderRoot, this.renderOptions);
    }
    connectedCallback() {
      super.connectedCallback(), this._$Do?.setConnected(true);
    }
    disconnectedCallback() {
      super.disconnectedCallback(), this._$Do?.setConnected(false);
    }
    render() {
      return E;
    }
  };
  i4._$litElement$ = true, i4["finalized"] = true, s3.litElementHydrateSupport?.({ LitElement: i4 });
  var o4 = s3.litElementPolyfillSupport;
  o4?.({ LitElement: i4 });
  (s3.litElementVersions ??= []).push("4.2.2");

  // src/screensaver-clock.js
  var VERSION = true ? "0.0.1-beta.3" : "dev";
  var fireEvent = (node, type, detail) => {
    node.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
  };
  var ScreensaverClock = class extends i4 {
    static properties = {
      hass: { attribute: false },
      preview: { type: Boolean },
      _now: { state: true },
      _wide: { state: true },
      _fit: { state: true }
    };
    static getConfigElement() {
      return document.createElement("screensaver-clock-editor");
    }
    static getStubConfig() {
      return stubConfig();
    }
    constructor() {
      super();
      this._now = /* @__PURE__ */ new Date();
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
        this._now = /* @__PURE__ */ new Date();
        this._timer = setTimeout(this._tick, 1e3 - Date.now() % 1e3 + 5);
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
      }
      return true;
    }
    _timeZone() {
      const locale = this.hass?.locale;
      return locale?.time_zone === "server" ? this.hass?.config?.time_zone : void 0;
    }
    _measure() {
      const stage = this.shadowRoot?.querySelector(".stage");
      if (!stage) return;
      this._wide = stage.clientWidth >= stage.clientHeight * 1.15;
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
        { width: stage.clientWidth, height: stage.clientHeight }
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
        const x2 = Math.max(0, (stage.clientWidth - clock.offsetWidth) / 2);
        const y3 = Math.max(0, (stage.clientHeight - clock.offsetHeight) / 2);
        clock.style.transform = `translate(${x2}px, ${y3}px)`;
        return;
      }
      const bounds = {
        width: stage.clientWidth - clock.offsetWidth,
        height: stage.clientHeight - clock.offsetHeight
      };
      const speed = DRIFT_SPEEDS[this._config.drift_speed];
      if (!this._pos || !this._vel) {
        this._pos = { x: Math.random() * Math.max(0, bounds.width), y: Math.random() * Math.max(0, bounds.height) };
        this._vel = initialVelocity(speed);
        this._last = Date.now();
      }
      const now = Date.now();
      const seconds = Math.min(5, (now - (this._last || now)) / 1e3);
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
    _analog(t3, colors) {
      const c4 = this._config;
      const a3 = handAngles(t3);
      const ticks = [];
      if (c4.ticks !== "none") {
        for (let i5 = 0; i5 < 60; i5++) {
          const hour = i5 % 5 === 0;
          if (!hour && c4.ticks === "hours") continue;
          ticks.push(
            w`<line x1="100" y1=${hour ? 6 : 7} x2="100" y2=${hour ? 17 : 12}
            stroke=${colors.face} stroke-width=${hour ? 3 : 1.2} stroke-linecap="round"
            transform="rotate(${i5 * 6} 100 100)"></line>`
          );
        }
      }
      const numbers = c4.numbers ? Array.from({ length: 12 }, (_2, i5) => {
        const n4 = i5 + 1;
        const angle = n4 * 30 * Math.PI / 180;
        return w`<text x=${100 + 70 * Math.sin(angle)} y=${100 - 70 * Math.cos(angle)}
            fill=${colors.face} font-size="15" text-anchor="middle" dominant-baseline="central">${n4}</text>`;
      }) : "";
      const hand = (angle, length, width, color, tail = 12) => w`<line x1="100" y1=${100 + tail} x2="100" y2=${100 - length}
        stroke=${color} stroke-width=${width} stroke-linecap="round"
        transform="rotate(${angle} 100 100)"></line>`;
      return b2`<svg class="analog" viewBox="0 0 200 200" aria-hidden="true">
      <circle cx="100" cy="100" r="97" fill="none" stroke=${colors.face} stroke-width="2.5"></circle>
      ${ticks} ${numbers} ${hand(a3.hour, 48, 7, colors.hour)} ${hand(a3.minute, 74, 5, colors.minute)}
      ${c4.second_hand ? hand(a3.second, 82, 1.6, colors.second, 20) : ""}
      <circle cx="100" cy="100" r="5" fill=${colors.minute}></circle>
    </svg>`;
    }
    _digital(colors) {
      const c4 = this._config;
      const lang = this.hass?.locale?.language || "en";
      const timeZone = this._timeZone();
      const time = new Intl.DateTimeFormat(lang, {
        hour: "2-digit",
        minute: "2-digit",
        second: c4.show_seconds ? "2-digit" : void 0,
        hour12: c4.hour_12,
        timeZone
      }).format(this._now);
      const date = new Intl.DateTimeFormat(lang, {
        weekday: "long",
        day: "numeric",
        month: "long",
        timeZone
      }).format(this._now);
      const tiles = c4.entities_style === "tiles";
      const lines = c4.entities.map((item) => {
        const stateObj = this.hass?.states[item.entity];
        if (!stateObj) return null;
        const value = this.hass.formatEntityState ? this.hass.formatEntityState(stateObj) : stateObj.state;
        const name = item.name ?? (tiles ? stateObj.attributes.friendly_name || "" : "");
        const icon = item.icon || (tiles ? "" : stateObj.attributes.icon);
        if (tiles) {
          return b2`<div class="tile">
            <div class="tile-name">
              ${icon ? b2`<ha-icon .icon=${icon}></ha-icon>` : ""}${name}
            </div>
            <div class="tile-value">${value}</div>
          </div>`;
        }
        return b2`<div class="line">
          ${icon ? b2`<ha-icon .icon=${icon}></ha-icon>` : ""}${name ? b2`<span>${name}</span>` : ""}
          <span>${value}</span>
        </div>`;
      }).filter(Boolean);
      return b2`<div class="digital" style="color:${colors.text}">
      <div class="time">${time}</div>
      ${c4.show_date ? b2`<div class="date">${date}</div>` : ""}
      ${lines.length ? b2`<div class="lines ${tiles ? "tiles" : ""}">${lines}</div>` : ""}
    </div>`;
    }
    render() {
      if (!this._config) return b2``;
      const c4 = this._config;
      const t3 = timeParts(this._now, this._timeZone());
      const minutes = t3.h * 60 + t3.m;
      const night = isNight(c4, minutes, this.hass?.states["sun.sun"]?.state);
      const colors = night ? {
        hour: c4.night_color,
        minute: c4.night_color,
        second: c4.night_color,
        face: c4.night_color,
        text: c4.night_color
      } : {
        hour: c4.color_hour_hand,
        minute: c4.color_minute_hand,
        second: c4.color_second_hand,
        face: c4.color_face,
        text: c4.color_text
      };
      const row = c4.layout === "row" || c4.layout === "auto" && this._wide;
      const full = this._fullscreen;
      return b2`<div
      class="stage ${full ? "full" : ""} ${row ? "row" : "column"} ${c4.drift ? "drifting" : ""}"
      style="background:${c4.background};--sc-scale:${c4.scale / 100 * this._fit};"
      @click=${this._tap}
    >
      <div class="clock" style="opacity:${night ? c4.night_brightness / 100 : 1}">
        ${c4.show !== "digital" ? this._analog(t3, colors) : ""}
        ${c4.show !== "analog" ? this._digital(colors) : ""}
      </div>
    </div>`;
    }
    static styles = i`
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
  };
  var ScreensaverClockEditor = class extends i4 {
    static properties = {
      hass: { attribute: false },
      _config: { state: true }
    };
    setConfig(config) {
      this._config = normalizeConfig(config);
    }
    _changed(event) {
      event.stopPropagation();
      const value = { ...this._config, ...event.detail.value };
      if (Array.isArray(event.detail.value.entities)) {
        const known = Object.fromEntries(this._config.entities.map((e4) => [e4.entity, e4]));
        value.entities = event.detail.value.entities.map(
          (id) => typeof id === "string" ? known[id] || { entity: id } : id
        );
      }
      const rest = { ...value };
      delete rest.type;
      const out = cleanConfig({ type: "custom:screensaver-clock", ...rest });
      if (out.entities) {
        out.entities = out.entities.map((e4) => Object.keys(e4).length === 1 ? e4.entity : e4);
      }
      this._config = normalizeConfig(out);
      fireEvent(this, "config-changed", { config: out });
    }
    render() {
      if (!this.hass || !this._config) return b2``;
      const t3 = translator(this.hass);
      const select = (options) => ({
        select: { mode: "dropdown", options: options.map(([value, key]) => ({ value, label: t3(key) })) }
      });
      const color = { text: { type: "color" } };
      const schema = [
        {
          type: "expandable",
          name: "",
          title: t3("section_view"),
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
                { name: "hour_12", selector: { boolean: {} } }
              ]
            },
            { name: "ticks", selector: select([["all", "ticks_all"], ["hours", "ticks_hours"], ["none", "ticks_none"]]) }
          ]
        },
        {
          type: "expandable",
          name: "",
          title: t3("section_colors"),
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
                { name: "color_face", selector: color }
              ]
            }
          ]
        },
        {
          type: "expandable",
          name: "",
          title: t3("section_drift"),
          icon: "mdi:cursor-move",
          flatten: true,
          schema: [
            { name: "drift", selector: { boolean: {} } },
            { name: "drift_speed", selector: select([["slow", "speed_slow"], ["medium", "speed_medium"], ["fast", "speed_fast"]]) }
          ]
        },
        {
          type: "expandable",
          name: "",
          title: t3("section_night"),
          icon: "mdi:weather-night",
          flatten: true,
          schema: [
            { name: "night", selector: select([["off", "night_off"], ["times", "night_times"], ["sun", "night_sun"]]) },
            {
              type: "grid",
              name: "",
              schema: [
                { name: "night_start", selector: { time: {} } },
                { name: "night_end", selector: { time: {} } }
              ]
            },
            { name: "night_brightness", selector: { number: { min: 5, max: 100, step: 5, mode: "slider", unit_of_measurement: "%" } } },
            { name: "night_color", selector: color }
          ]
        },
        {
          type: "expandable",
          name: "",
          title: t3("section_extra"),
          icon: "mdi:format-list-text",
          flatten: true,
          schema: [
            { name: "entities", selector: { entity: { multiple: true } } },
            {
              name: "entities_style",
              selector: select([
                ["list", "entities_list"],
                ["tiles", "entities_tiles"]
              ])
            },
            { name: "tap_navigate", selector: { navigation: {} } }
          ]
        }
      ];
      const helpers = {
        fullscreen: "fullscreen_help",
        drift: "drift_help",
        tap_navigate: "tap_navigate_help"
      };
      const data = { ...this._config, entities: this._config.entities.map((e4) => e4.entity) };
      return b2`<ha-form
      .hass=${this.hass}
      .data=${data}
      .schema=${schema}
      .computeLabel=${(s4) => t3(s4.name)}
      .computeHelper=${(s4) => helpers[s4.name] ? t3(helpers[s4.name]) : void 0}
      @value-changed=${this._changed}
    ></ha-form>`;
    }
  };
  if (!customElements.get("screensaver-clock")) customElements.define("screensaver-clock", ScreensaverClock);
  if (!customElements.get("screensaver-clock-editor")) {
    customElements.define("screensaver-clock-editor", ScreensaverClockEditor);
  }
  window.customCards = window.customCards || [];
  if (!window.customCards.some((card) => card.type === "screensaver-clock")) {
    const t3 = translator(document.querySelector("home-assistant")?.hass);
    window.customCards.push({
      type: "screensaver-clock",
      name: t3("card_name"),
      description: t3("card_description"),
      preview: true,
      documentationURL: "https://github.com/jonisnet/ha-screensaver-clock"
    });
  }
  console.info(`%c SCREENSAVER-CLOCK %c v${VERSION} `, "background:#0f7594;color:#fff", "");
})();
