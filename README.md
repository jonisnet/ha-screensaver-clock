# Screensaver Clock

[![Version](https://img.shields.io/github/v/release/jonisnet/ha-screensaver-clock?include_prereleases&style=flat-square&label=version&cacheSeconds=86400)](https://github.com/jonisnet/ha-screensaver-clock/releases)
[![Marketplace](https://img.shields.io/badge/Marketplace-custom_repository-orange?style=flat-square)](https://www.home-assistant.io/integrations/marketplace/)
[![License](https://img.shields.io/badge/license-MIT-green?style=flat-square)](https://github.com/jonisnet/ha-screensaver-clock/blob/main/LICENSE)
[![HA](https://img.shields.io/badge/Home%20Assistant-2025.4%2B-41bdf5?style=flat-square)](https://www.home-assistant.io)
[![Downloads](https://img.shields.io/github/downloads/jonisnet/ha-screensaver-clock/total?style=flat-square&label=downloads&cacheSeconds=86400)](https://github.com/jonisnet/ha-screensaver-clock/releases)
[![Validate](https://img.shields.io/github/actions/workflow/status/jonisnet/ha-screensaver-clock/validate.yml?style=flat-square&label=validate)](https://github.com/jonisnet/ha-screensaver-clock/actions/workflows/validate.yml)
[![Sponsor](https://img.shields.io/badge/sponsor-ea4aaa?style=flat-square&logo=githubsponsors&logoColor=white)](https://github.com/sponsors/jonisnet)
[![Buy Me A Coffee](https://img.shields.io/badge/buy_me_a_coffee-FFDD00?style=flat-square&logo=buymeacoffee&logoColor=black)](https://www.buymeacoffee.com/jonisnet)

An analog and digital clock for Home Assistant dashboards and wall tablets, made to be left on
screen for hours: it drifts slowly over the screen so no pixel shows the same thing for long,
switches to a dim night look, and can fill the whole screen without kiosk-mode or card-mod. Set up
entirely in the visual editor.

- **Moves against burn-in.** The clock glides along and bounces off the edges; slow, medium or fast.
- **Night look.** Between two times or while the sun is down: dimmer and in one warm colour.
- **Fills the screen.** Black over the whole dashboard, no header or sidebar. In edit mode and in
  the card editor it stays a normal card, so you can still edit the dashboard.
- **Extra lines.** Show sensor states, such as the outdoor temperature, under the date: as a
  list, or as tiles side by side with the name above the value.
- **Tap to leave.** Optionally go to another dashboard (the floorplan, say) on a tap.
- Analog, digital or both; side by side or stacked; 12- or 24-hour; your own colours.

## Installation

Home Assistant 2026.11 and newer have HACS built in as the **Marketplace**.

[![Open in the Marketplace](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=jonisnet&repository=ha-screensaver-clock&category=plugin)

1. Click the button above, or go to **Settings → Marketplace → Add from link** and enter
   `https://github.com/jonisnet/ha-screensaver-clock`.
2. Install **Screensaver Clock** and reload the browser.
3. Add the card with **+ Add card → Screensaver Clock**.

On Home Assistant before 2026.11, add the same address to HACS as a **Dashboard** custom
repository instead.

### As a tablet screensaver

Make a dashboard (or view) with only this card and `fullscreen: true`, and point your tablet's
screensaver to it — for example Fully Kiosk Browser's **Screensaver → Wallpaper URL**.

## Configuration

Everything can be set in the visual editor. In YAML:

```yaml
type: custom:screensaver-clock
fullscreen: true
drift_speed: slow
night: times
night_start: "23:00"
night_end: "07:00"
entities:
  - sensor.outdoor_temperature
tap_navigate: /dashboard-floorplan/0
```

| Option             | Default   | Meaning                                                                                  |
| ------------------ | --------- | ---------------------------------------------------------------------------------------- |
| `show`             | `both`    | `both`, `analog` or `digital`.                                                           |
| `layout`           | `auto`    | `auto` (side by side on a wide screen), `row` or `column`.                               |
| `fullscreen`       | `true`    | Cover the whole dashboard in `background`.                                               |
| `scale`            | `100`     | Size in percent (30–200). Shrinks by itself when the clock would not fit the screen.     |
| `show_date`        | `true`    | Date under the digital time.                                                             |
| `show_seconds`     | `false`   | Seconds in the digital time.                                                             |
| `second_hand`      | `true`    | Second hand on the analog clock.                                                         |
| `numbers`          | `true`    | Numbers on the dial.                                                                     |
| `ticks`            | `all`     | `all`, `hours` or `none`.                                                                |
| `hour_12`          | `false`   | 12-hour digital time.                                                                    |
| `background`       | `#000000` | Background colour.                                                                       |
| `color_*`          |           | `color_hour_hand`, `color_minute_hand`, `color_second_hand`, `color_face`, `color_text`. |
| `drift`            | `true`    | Move slowly over the screen.                                                             |
| `drift_speed`      | `slow`    | `slow`, `medium` or `fast`.                                                              |
| `night`            | `off`     | `off`, `times` (between `night_start` and `night_end`) or `sun`.                         |
| `night_brightness` | `35`      | Brightness at night in percent.                                                          |
| `night_color`      | `#ff6a3d` | One colour for everything at night.                                                      |
| `entities`         | `[]`      | Entities shown under the date; ids, or `{entity, name, icon}`.                           |
| `entities_style`   | `list`    | `list` (below each other) or `tiles` (side by side, name above, value below).            |
| `tap_navigate`     |           | Path to go to on a tap.                                                                  |

The clock follows the time zone set in your Home Assistant profile.

## License

MIT
