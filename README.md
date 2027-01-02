[![Marketplace Default][marketplace-badge]][marketplace-url]
[![GitHub Release][release-badge]][release-url]

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/dmatik/switcher-boiler-card/main/images/Switcher_logo_200_dark.png">
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/dmatik/switcher-boiler-card/main/images/Switcher_logo_200.png">
  <img alt="Switcher Logo" src="https://raw.githubusercontent.com/dmatik/switcher-boiler-card/main/images/Switcher_logo_200.png" width="200">
</picture>

# switcher-boiler-card

<a href="https://www.buymeacoffee.com/bg7MaEJHc" target="_blank"><img src="https://www.buymeacoffee.com/assets/img/custom_images/white_img.png" alt="Buy Me A Coffee" style="height: auto !important;width: auto !important;" ></a>

<table>
  <tr>
    <th align="center">Dashboard Card</th>
    <th align="center">More-Info Popup</th>
  </tr>
  <tr>
    <td align="center" valign="middle">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/dmatik/switcher-boiler-card/main/images/switcher_boiler_card_dark.png">
        <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/dmatik/switcher-boiler-card/main/images/switcher_boiler_card.png">
        <img alt="Switcher Boiler Card" src="https://raw.githubusercontent.com/dmatik/switcher-boiler-card/main/images/switcher_boiler_card.png" width="256">
      </picture>
    </td>
    <td align="center" valign="middle">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/dmatik/switcher-boiler-card/main/images/switcher_popup_dark.png">
        <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/dmatik/switcher-boiler-card/main/images/switcher_popup.png">
        <img alt="Switcher Boiler More-Info Popup" src="https://raw.githubusercontent.com/dmatik/switcher-boiler-card/main/images/switcher_popup.png" width="320">
      </picture>
    </td>
  </tr>
</table>

## What is switcher-boiler-card ?

Custom Switcher Boiler Switch card for Home Assistant.
Built to work with official [Switcher Integration](https://www.home-assistant.io/integrations/switcher_kis/) for Home Assistant.
The card designed to look and feel similar to other Tile cards in HA.

Welcome to our [Smart Home Israel](https://discord.gg/ayZ3Kkg) Discord channel to discuss.
#### For any question, feel free to leave comment in my [HA Community post](https://community.home-assistant.io/t/lovelace-switcher-boiler-card/826475).


### Features

-   Fully supports HA UI Editor (no need to edit YAML code).
-   Displays remaining time in state field.
-   Optional Switcher sensors: Shutdown time (duration string or live countdown for `device_class: timestamp` sensors, see `shutdown_time_format`), Auto-off (see `auto_off_time_format`), Current, and Power.
-   Configurable primary and secondary information (separate On and Off lines) with names, state, populated sensors (plus Temperature when `icon_sensor` is set) and free text, in any order.
-   Optional icon sensor, very useful to display water temperature (if you have it installed separatelly), instead if icon.
-   Optional temperature color thresholds when icon sensor is being used.
-   Optional, configurable color thresholds for Cold and Hot limits, when icon sensor is being used.
-   The time selection button loops through configurable timer values in minutes, when clicked.
-   Turn on with or without selected timer.
-   Optional 1-row tile mode (`show_buttons: false`) that hides the bottom button row while keeping controls available in the more-info popup.
-   Support editing in YAML as well (please see table below).

## Installation

> **Requires Home Assistant `2026.2.0` or newer.**

### Marketplace

Switcher Boiler Card is available in the [**Home Assistant Marketplace**][marketplace].

Use this link to directly go to the repository in the Marketplace:

[![Open your Home Assistant instance and open a repository in the Marketplace.](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=dmatik&repository=switcher-boiler-card&category=plugin)

_or_

1. Open **Marketplace** in Home Assistant
2. Search for "Switcher Boiler Card"
3. Click the download/install button.

### Manual

1. Download `switcher-boiler-card.js` file from the [latest release][release-url].
2. Put `switcher-boiler-card.js` file into your `config/www/switcher-boiler-card` folder.
3. Add reference to `switcher-boiler-card.js` in Dashboard. There's two way to do that:
    - **Using UI:** _Settings_ → _Dashboards_ → _More Options icon_ → _Resources_ → _Add Resource_ → Set _Url_ as `/local/switcher-boiler-card/switcher-boiler-card.js` → Set _Resource type_ as `JavaScript Module`.
      **Note:** If you do not see the Resources menu, you will need to enable _Advanced Mode_ in your _User Profile_
    - **Using YAML:** Add following code to `lovelace` section.
        ```yaml
        resources:
            - url: /local/switcher-boiler-card/switcher-boiler-card.js
              type: module
        ```

## Usage

### UI Editor
The card can be fully configured from HA UI Editor.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/dmatik/switcher-boiler-card/main/images/switcher_editor_dark.png">
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/dmatik/switcher-boiler-card/main/images/switcher_editor.png">
  <img alt="Switcher Boiler Card Editor" src="https://raw.githubusercontent.com/dmatik/switcher-boiler-card/main/images/switcher_editor.png">
</picture>


### YAML configuration


|        Name          |                        Description                                                    |             Required             |             Default             |
| -------------------- | ------------------------------------------------------------------------------------- | -------------------------------- | ------------------------------- |
| `type`               | `custom:switcher-boiler-card`                                                         | yes                              |                                 |
| `entity`             | Switcher switch entity                                                                | yes                              |                                 |
| `primary`            | First line of the card. Text or a list of [parts](#primary-and-secondary-information). Leave unset for the entity friendly name; `[]` hides the line. | no | entity friendly name |
| `icon`               | Card icon. Leave empty to take icon from entity.                                      | no                               | "mdi:waves"                     |
| `color`              | Active ("On") accent color (HA color name, CSS color, or `state` to follow HA's switch state color). | no                | `red`                           |
| `show_buttons`       | Show the bottom control button row. Set to `false` for a compact 1-row tile card.       | no                               | true                            |
| `shutdown_time`      | Shutdown time sensor entity (`device_class: timestamp` rendered as a live countdown, or duration string shown verbatim). | no                               |                                 |
| `shutdown_time_format` | How a `device_class: timestamp` `shutdown_time` is rendered. `short` = `1:05` over an hour, `15 min` under an hour (rounded up), `45 sec` in the final minute; `hh:mm:ss` = full countdown. Ignored for duration-string sensors. | no | `short` |
| `auto_off`           | Auto-off sensor entity (`device_class: duration`), rendered using `auto_off_time_format`. | no                               |                                 |
| `auto_off_time_format` | How `auto_off` is rendered. `short` = `1:05` over an hour, `15 min` under an hour, `45 sec` in the final minute; `hh:mm` = `05:00` (no seconds); `minutes` = raw minutes (`300 min`). | no | `short` |
| `current`            | Electric current sensor entity (`device_class: current`).                             | no                               |                                 |
| `power`              | Power consumption sensor entity (`device_class: power`).                              | no                               |                                 |
| `icon_sensor`        | Icon Sensor entity. Displayed when Switcher is On and Off. Must be numeric.           | no                               |                                 |
| `on_secondary`       | Second line while On. Same format as `primary`.                                       | no                               | state                           |
| `off_secondary`      | Second line while Off. Same format as `primary`.                                      | no                               | state                           |
| `color_thresholds`   | temperature color thresholds for icon sensor.                                         | no                               | false                           |
| `cold_threshold`     | Cold threshold upper limit.                                                           | no                               | 20                              |
| `hot_threshold`      | Hot threshold lower limit.                                                            | no                               | 50                              |
| `temp_resolution`    | Temperature resolution for decimal digits (0, 1 or 2).                                | no                               | 1                               |
| `timer_values`       | List of values for timer in minutes (from 1 to 150).                                  | no                               | 15, 30, 45, 60                  |

### Primary and secondary information

Like the Tile card in Home Assistant 2027.1, both lines accept any mix of these parts. It works on every supported Home Assistant version.

| Part | YAML |
| --- | --- |
| Entity, device, area or floor name | `{ type: name, name: entity }` (`device`, `area`, `floor`) |
| Switch state | `{ type: state }` |
| A configured boiler sensor | `{ type: sensor, sensor: power }` (`shutdown_time`, `auto_off`, `current`, `power`, `temperature`) |
| Your own text | `{ type: text, text: Boiler }` |

A plain string is shown as is (`primary: Boiler`). A part with no value is skipped. In the visual editor, pick parts from the list or type your own text, and drag the chips to reorder them.

Example: the area name followed by custom text, e.g. "Garage Boiler":

```yaml
primary:
  - type: name
    name: area
  - type: text
    text: Boiler
```

#### Cards made with `name` and `state_content`

`name`, `on_state_content` and `off_state_content` are still supported, and existing cards look the same. When you edit such a card in the visual editor, it is saved with `primary`, `on_secondary` and `off_secondary`. If a card has both the old and the new key, the new one is used. Versions of this card up to 3.1.5 do not read the new keys.

Example:

```yaml
type: custom:switcher-boiler-card
entity: switch.switcher_touch_d54f
primary: Boiler
icon: mdi:waves
show_buttons: true
shutdown_time: sensor.switcher_touch_d54f_shutdown_time
shutdown_time_format: short
auto_off: sensor.switcher_touch_d54f_auto_off
auto_off_time_format: short
current: sensor.switcher_touch_d54f_current
power: sensor.switcher_touch_d54f_power
icon_sensor: sensor.switcher_water_temperature
on_secondary:
  - type: sensor
    sensor: shutdown_time
  - type: sensor
    sensor: power
  - type: sensor
    sensor: current
off_secondary:
  - type: sensor
    sensor: auto_off
color_thresholds: true
cold_threshold: 20
hot_threshold: 50
temp_resolution: 1
timer_values:
  - "15"
  - "30"
  - "45"
  - "60"
```

## Development server

### Home assistant container

You can run a Home Assistant with docker by running:

```sh
npm run start:hass
```

Once it's done, go to Home Assistant instance [http://localhost:8123](http://localhost:8123) and start configuration.

#### Pre-release Home Assistant

To try a Home Assistant release before it is out, stop the stable container first (they use the same ports), then run one of:

| Version | Download the newest image | Start |
| --- | --- | --- |
| Beta | `npm run pull:hass:beta` | `npm run start:hass:beta` |
| Nightly (`dev`) | `npm run pull:hass:dev` | `npm run start:hass:dev` |

The first start copies `.hass_dev` to `.hass_run/beta` or `.hass_run/dev`, so your login and dashboards carry over and the stable database is never upgraded. Delete that folder to copy again. These commands also work on Windows.

#### Windows Users

```sh
npm run start:hass:cmd
```

### Development

In another terminal, install dependencies and run development server:

```sh
npm install
npm run watch
```

Server will start on port `4000`.

### Build

You can build the `switcher-boiler-card.js` file in `dist` folder without server by running the build command.

```sh
npm run build
```

## Optional

### Remaning Time Sensor

You can use the below Template Sensor in HA to display the Remeaning Time sesnor in more user frinedly way.  
Just replace `sensor.switcher_touch_d54f_shutdown_time` with your entities names.

```yaml
template:

    sensor:
      # Remaining Time (from shutdown_time)
      - name: "switcher_kis_remaining_time"
        unique_id: switcher_kis_remaining_time
        icon: mdi:timelapse
        state: >-
          {% set dt = states('sensor.switcher_touch_d54f_shutdown_time') | as_datetime(default=none) %}
          {% if dt is none %}
              --
          {% else %}
              {% set rem = (dt - now()).total_seconds() | int %}
              {% if rem <= 0 %}
                  --
              {% else %}
                  {% set hour_int = rem // 3600 %}
                  {% set min_int = (rem % 3600) // 60 %}
                  {% set sec_int = rem % 60 %}

                  {% if min_int > 0 %}
                    {% set min_int = min_int + 1 %}
                  {% endif %}
                  {% if min_int == 60 %}
                    {% set min_int = 0 %}
                    {% set hour_int = hour_int + 1 %}
                  {% endif %}

                  {% if hour_int == 0 and min_int == 0 %}
                      {{ sec_int }} sec
                  {% elif hour_int == 0 %}
                      {{ min_int }} min
                  {% else %}
                      {{ '%02d' % hour_int }}:{{ '%02d' % min_int }}
                  {% endif %}
              {% endif %}
          {% endif %}
```

## Credits

- The [`home-assistant-card`](.agents/skills/home-assistant-card/SKILL.md) AI agent skill is adapted from [Denys Dovhan](https://github.com/denysdovhan)'s [home-assistant-developer](https://github.com/denysdovhan/home-assistant-developer) repository (MIT License).


<!-- Badges -->
[marketplace-badge]: https://img.shields.io/badge/Marketplace-Default-orange.svg?style=for-the-badge&logo=home-assistant&logoColor=white
[release-badge]: https://img.shields.io/github/release/dmatik/switcher-boiler-card.svg?style=for-the-badge


<!-- References -->
[marketplace-url]: https://www.home-assistant.io/integrations/marketplace/
[marketplace]: https://www.home-assistant.io/integrations/marketplace/
[home-assistant]: https://www.home-assistant.io/
[release-url]: https://github.com/dmatik/switcher-boiler-card/releases
