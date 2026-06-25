# Lovelace ClimateCard

A Home Assistant lovelace custom gauge card for barometer, thermometer, humidity meter or anything you want with custom icons.

## Installation

### Via HACS (recommended)

This repository is not in the default HACS store, so add it as a **custom repository**:

1. In Home Assistant, go to **HACS**.
2. Click the **3-dot menu** (top right) → **Custom repositories**.
3. Paste the URL of this repository, e.g. `https://github.com/<your-username>/<your-repo>`.
4. Choose category **Dashboard**.
5. Click **Add**.
6. Find "ClimateCard" in HACS and click **Download**.
7. Reload your browser (HACS adds the resource for you automatically).

### Manually

1. Download `climatecard.js` and place it in `<config>/www/`, e.g. `<config>/www/climatecard.js`.
2. Add it as a Lovelace resource. In **Settings → Dashboards → top-right 3-dot menu → Resources**, add:

   ```yaml
   url: /local/climatecard.js
   type: module
   ```

   (Note: the old `type: js` resource format used in earlier versions of this README has long been removed from Home Assistant — always use `type: module`.)

3. Add the card to your dashboard as `custom:climate-card`.

## Visual editor

The card has a built-in GUI editor and shows up in the standard **"+ Add card"** picker in dashboard edit mode (search for "ClimateCard"), instead of only being addable through the manual/YAML editor. From there you can pick the entity, min/max, style, and severity colors using regular form fields — no YAML required. You can always switch a card to "Edit in YAML" afterwards if you want full control.

### Style presets

Choosing **Barometer**, **Thermometer** or **Vochtigheid (humidity)** as the style automatically fills in sensible `min`/`max` and severity colors, so you don't have to figure those out by hand:

| Style | min | max | green | yellow | red |
| ----- | --- | --- | ----- | ------ | --- |
| Barometer | 970 hPa | 1050 hPa | ≥ 1025 | ≥ 1010 | ≥ 990 |
| Thermometer | -15 °C | 40 °C | < 15 | < 25 | ≥ 25 (red ≥ 30) |
| Vochtigheid | 0 % | 100 % | < 40 | < 60 | ≥ 60 (red ≥ 75) |

This happens both in the visual editor (switching the style dropdown updates the form fields) and in plain YAML (if you set `card_style` but leave out `min`/`max`/`severity`, these defaults kick in automatically). You can still override any of these values — your own `min`, `max` or `severity` always win over the preset. The `custom` style has no preset, since it's meant for arbitrary entities/ranges.

Note: this card is made for a full row, don't try to put it in a grid or horizontal stack, it will look bad.

## Options

### Card options

| **Option**                | **Type**                            | **Description**                                                                                                                                                           |
| ------------------------- | ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `entity` ***(required)*** | string                              | The entity to track. Can be followed by an attribute to track `entity.attribute`                                                                                          |
| `min`                      | number                              | The gauge's minimum value. Optional for `card_style: barometer/thermometer/humidity` (see [style presets](#style-presets)); required otherwise.                          |
| `max`                      | number                              | The gauge's maximum value. Optional for `card_style: barometer/thermometer/humidity` (see [style presets](#style-presets)); required otherwise.                          |
| `entity_min`              | string                              | The entity that defines the minimum reached. Can be followed by an attribute to track `entity.attribute` (you have to create this entity, the card will not compute it!) |
| `entity_max`              | string                              | The entity that defines the maximum reached. Can be followed by an attribute to track `entity.attribute` (you have to create this entity, the card will not compute it!) |
| `title`                   | string                              | Card title to show.                                                                                                                                                        |
| `card_style`              | string                              | Set this to `thermometer`, `humidity` or `custom` to change icons. (Default is barometer theme; `custom` needs icon1, icon2, icon3!)                                      |
| `measurement`             | string                              | Custom unit of measurement                                                                                                                                                 |
| `icon1`                   | string                              | Icon on left side in custom style.                                                                                                                                         |
| `icon2`                   | string                              | Icon on center in custom style.                                                                                                                                            |
| `icon3`                   | string                              | Icon on right side in custom style.                                                                                                                                        |
| `icon_color`              | string                              | Icon color (default `var(--state-icon-color)`)                                                                                                                             |
| `severity`                | [severity object](#severity-object) | Severity map to change the gauge color.                                                                                                                                    |
| `decimals`                | number                              | Decimal precision of entity value.                                                                                                                                         |
| `tap_action`              | [action object](#action-object)     | Action on tap. Defaults to `more-info`.                                                                                                                                    |
| `hold_action`             | [action object](#action-object)     | Action on hold (~500ms). Defaults to `none`.                                                                                                                               |

#### Action object

Same `action` config used by other Lovelace cards: `more-info`, `toggle`, `call-service` (or `perform-action`), `navigate`, `url`, or `none`. The visual editor shows the standard HA action picker for these fields.

```yaml
tap_action:
  action: toggle
hold_action:
  action: navigate
  navigation_path: /lovelace/0
```

#### Severity object

| **Option**              | **Type** | **Description**                                                      |
| ------------------------ | -------- | ---------------------------------------------------------------------- |
| green ***(required)***  | number   | Value for the color green.                                            |
| yellow ***(required)*** | number   | Value for the color yellow.                                           |
| red ***(required)***    | number   | Value for the color red.                                              |
| max                     | number   | Maximum value of the last step, normal color will be rendered above   |

Example:

```yaml
severity:
  green: 1020
  yellow: 1000
  red: 900
```

## Tip

The maximum and minimum bounds have a hover tooltip with their own values.

## Full examples

```yaml
type: 'custom:climate-card'
entity: sensor.barometer
min: 980
max: 1050
entity_min: sensor.barometer_min_this_week
entity_max: sensor.barometer_max_this_week
title: Barometer
decimals: 0
severity:
  green: 1020
  yellow: 1000
  red: 900
```

```yaml
type: 'custom:climate-card'
entity: sensor.temperature
min: 15
max: 30
entity_min: sensor.temperature_min_this_week
entity_max: sensor.temperature_max_this_week
title: Thermometer
card_style: thermometer
severity:
  green: 22
  yellow: 24
  red: 27
```

```yaml
type: 'custom:climate-card'
entity: sensor.power
min: 0
max: 4000
entity_min: sensor.power_min_this_week
entity_max: sensor.power_max_this_week
title: Power Meter
card_style: custom
icon1: mdi:flash-off
icon2: mdi:flash-outline
icon3: mdi:flash
severity:
  green: 1000
  yellow: 2000
  red: 3000
  max: 5000
```

## Changelog

- Added style presets: choosing barometer/thermometer/humidity now auto-fills sensible min/max and severity colors (works in both the visual editor and plain YAML).
- Added a visual (GUI) config editor and registered the card in Home Assistant's "+ Add card" picker, so it behaves like a built-in card.
- Replaced the removed `--paper-item-icon-color` theme variable with `--state-icon-color` (falls back to the old variable, then `--primary-text-color`, for older HA versions).
- Fixed a logic bug where the min/max needle code ran even when `entity_min`/`entity_max` were not configured.
- Updated installation instructions to the current `type: module` Lovelace resource format.
