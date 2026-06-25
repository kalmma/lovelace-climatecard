console.info(`%c CLIMATECARD \n%c      v1.7.0-beta.1 (tap/hold actions, HA 2025.5+ compatible, visual editor, style presets)`, 'color: orange; font-weight: bold; background: black', 'color: white; font-weight: bold; background: dimgray');

// Sensible default ranges + severity colors per card_style, so choosing a
// style (barometer/thermometer/humidity) gives a sane gauge out of the box
// without having to manually figure out min/max and color thresholds.
const CLIMATECARD_PRESETS = {
  barometer: {
    min: 970,
    max: 1050,
    severity: { red: 990, yellow: 1010, green: 1025 },
  },
  thermometer: {
    min: -15,
    max: 40,
    severity: { green: 15, yellow: 25, red: 30 },
  },
  humidity: {
    min: 0,
    max: 100,
    severity: { green: 40, yellow: 60, red: 75 },
  },
};

class ClimateCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
  }

  // Tells Home Assistant which element to use as the visual (GUI) editor
  // when this card is added/edited from the dashboard "Add card" picker.
  static getConfigElement() {
    return document.createElement('climate-card-editor');
  }

  // Default config used when the card is added via the GUI picker, so the
  // user starts with something sensible instead of an empty card.
  static getStubConfig(hass, entities) {
    const tempEntity = (entities || []).find((eid) => {
      const stateObj = hass.states[eid];
      return stateObj && stateObj.attributes && stateObj.attributes.device_class === 'temperature';
    });
    const fallbackEntity = (entities || []).find((eid) => eid.startsWith('sensor.'));
    const entity = tempEntity || fallbackEntity || '';
    const cardStyle = tempEntity ? 'thermometer' : 'barometer';
    const preset = CLIMATECARD_PRESETS[cardStyle];
    return {
      entity,
      min: preset.min,
      max: preset.max,
      title: 'Klimaat',
      card_style: cardStyle,
      severity: { ...preset.severity },
    };
  }

  setConfig(config) {
    if (!config.entity) {
      throw new Error('Please define an entity');
    }
    // For known styles (barometer/thermometer/humidity), min/max/severity
    // become optional: fall back to the matching preset when not provided.
    const preset = CLIMATECARD_PRESETS[config.card_style];
    const min = config.min != null ? config.min : preset ? preset.min : undefined;
    const max = config.max != null ? config.max : preset ? preset.max : undefined;
	if (max == null) {
		throw new Error('Please define the max config option');
	}
	if (min == null) {
		throw new Error('Please define the min config option');
	}

    const root = this.shadowRoot;
    if (root.lastChild) root.removeChild(root.lastChild);

    const cardConfig = Object.assign({}, config);
    if (!cardConfig.scale) cardConfig.scale = "50px";

    // Apply the preset min/max and, if the user hasn't set their own
    // severity colors, the preset severity too.
    cardConfig.min = min;
    cardConfig.max = max;
    if (!cardConfig.severity && preset) {
      cardConfig.severity = { ...preset.severity };
    }

    if (config.horizontal) {
      cardConfig.scale = "40px";
    }
    
    const entityParts = this._splitEntityAndAttribute(cardConfig.entity);
    cardConfig.entity = entityParts.entity;
    if (entityParts.attribute) cardConfig.attribute = entityParts.attribute;

    if (cardConfig.entity_min !== undefined) {
      const entityMinParts = this._splitEntityAndAttribute(cardConfig.entity_min);
      cardConfig.entity_min = entityMinParts.entity;
      if (entityMinParts.attribute) cardConfig.minAttribute = entityMinParts.attribute;
    }

    if (cardConfig.entity_max !== undefined) {
      const entityMaxParts = this._splitEntityAndAttribute(cardConfig.entity_max);
      cardConfig.entity_max = entityMaxParts.entity;
      if (entityMaxParts.attribute) cardConfig.maxAttribute = entityMaxParts.attribute;
    }

    cardConfig.tap_action = config.tap_action || { action: 'more-info' };
    cardConfig.hold_action = config.hold_action || { action: 'none' };

    if (config.icon_color !== undefined) {
        var icon_color = config.icon_color;
    } else {
        // --paper-item-icon-color was removed in HA 2025.5; --state-icon-color is the
        // modern replacement. Older paper var is kept as a fallback for ancient installs.
        var icon_color = "var(--state-icon-color, var(--paper-item-icon-color, var(--primary-text-color)))";
    }
	    
    let card_style = cardConfig.card_style;
    const card = document.createElement('ha-card');
    const content = document.createElement('div');
    const style = document.createElement('style');

    style.textContent = `
      ha-card {
        --base-unit: ${cardConfig.scale};
        height: calc(var(--base-unit)*3.5);
        position: relative;
      }
      .container{
        width: calc(var(--base-unit) * 4);
        height: calc(var(--base-unit) * 2.44);
        position: absolute;
        top: calc(var(--base-unit)*2.1);
        left: 50%;
        overflow: hidden;
        text-align: center;
        transform: translate(-50%, -50%);
      }
      .gauge-a{
        z-index: 1;
        position: absolute;
        background-color: var(--secondary-background-color);
        width: calc(var(--base-unit) * 4);
        height: calc(var(--base-unit) * 2);
        top: 0%;
        border-radius:calc(var(--base-unit) * 2.5) calc(var(--base-unit) * 2.5) 0px 0px ;
      }
      .gauge-b{
        z-index: 3;
        position: absolute;
        background-color: var(--card-background-color);
        width: calc(var(--base-unit) * 3.6);
        height: calc(var(--base-unit) * 2);
        top: calc(var(--base-unit) * 0.2);
        margin-left: calc(var(--base-unit) * 0.2);
        margin-right: auto;
        border-radius: calc(var(--base-unit) * 3.6) calc(var(--base-unit) * 3.6) 0px 0px ;
      }
      .gauge-c{
        z-index: 2;
        position: absolute;
        background-color: var(--label-badge-yellow);
        width: calc(var(--base-unit) * 4);
        height: calc(var(--base-unit) * 2);
        top: calc(var(--base-unit) * 2);
        margin-left: auto;
        margin-right: auto;
        border-radius: 0px 0px calc(var(--base-unit) * 2) calc(var(--base-unit) * 2) ;
        transform-origin: center top;
        transition: all 1.3s ease-in-out;
      }
      .gauge-data{
        z-index: 4;
        color: var(--primary-text-color);
        line-height: calc(var(--base-unit) * 0.3);
        position: absolute;
        width: calc(var(--base-unit) * 4);
        height: calc(var(--base-unit) * 2.1);
        top: calc(var(--base-unit) * 1.25);
        margin-left: auto;
        margin-right: auto;
        transition: all 1s ease-out;
      }
      .gauge-data #percent{
        font-size: calc(var(--base-unit) * 0.55);
      }
      .gauge-data #title{
        padding-top: calc(var(--base-unit) * 0.15);
        font-size: calc(var(--base-unit) * 0.30);
      }
      .gauge-icons{
            width: calc(var(--base-unit) * 4);
            height: calc(var(--base-unit) * 2.5);
            text-align: center;
            margin: 0 auto;
            padding-top: calc(var(--base-unit)*0.15);
        }
      .icon1{
            width: 18px;
            height: 18px;
            color: ${icon_color};
            float: left;
            padding-top: 3em;
        }
      .icon2{
            width: 18px;
            height: 18px;
            color: ${icon_color};
            padding-top: .5em;
            padding-right: 9px;
        }
      .icon3{
            width: 18px;
            height: 18px;
            color: ${icon_color};
            float: right;
            padding-top: 3em;
        }
      .gauge-footer{
            position: absolute;
            width: calc(var(--base-unit) *4);
            height: calc(var(--base-unit) *.75);
            top: calc(var(--base-unit) *2);
            z-index: 4;
            font-size: calc(var(--base-unit) * 0.30);
            font-weight: 400;
            padding-top: .25em;
            background: var(--card-background-color);
        }
      .gauge-footer .minval{
            float: left;
            color: #797575;
            padding-left: .5em;
        }
      .gauge-footer .maxval{
            float: right;
            color: #797575;
            padding-right: .25em;
        }
      .gauge-c hr {
            visibility: hidden;
        }
      .gauge-d{
        z-index: 100;
        position: absolute;
        width: calc(var(--base-unit) * 4);
        height: 0;
        top: calc(var(--base-unit) * 2);
        margin-left: auto;
        margin-right: auto;
        border-radius: 0px 0px calc(var(--base-unit) * 2) calc(var(--base-unit) * 2) ;
        transform-origin: center top;
        transition: all 1.3s ease-in-out;
        transform: rotate(45deg);
      }
      .gauge-e{
        z-index: 101;
        position: absolute;
        width: calc(var(--base-unit) * 4);
        height: 0;
        top: calc(var(--base-unit) * 2);
        margin-left: auto;
        margin-right: auto;
        border-radius: 0px 0px calc(var(--base-unit) * 2) calc(var(--base-unit) * 2) ;
        transform-origin: center top;
        transition: all 1.3s ease-in-out;
        transform: rotate(125deg);
      }
    `;
    content.innerHTML = `
    <div id="gauge-icons" class="gauge-icons" style="display: none;">
        <ha-icon class="icon1" icon="${cardConfig.icon1}"></ha-icon>
        <ha-icon class="icon2" icon="${cardConfig.icon2}"></ha-icon>
        <ha-icon class="icon3" icon="${cardConfig.icon3}"></ha-icon>
    </div>
    <div id="gauge-icons-baro" class="gauge-icons">
        <ha-icon class="icon1" icon=mdi:weather-pouring></ha-icon>
        <ha-icon class="icon2" icon=mdi:weather-partly-cloudy></ha-icon>
        <ha-icon class="icon3" icon=mdi:weather-sunny></ha-icon>
    </div>
    <div id="gauge-icons-thermo" class="gauge-icons" style="display: none;">
        <ha-icon class="icon1" icon=mdi:thermometer-low></ha-icon>
        <ha-icon class="icon2" icon=mdi:thermometer></ha-icon>
        <ha-icon class="icon3" icon=mdi:thermometer-high></ha-icon>
    </div>
    <div id="gauge-icons-water" class="gauge-icons" style="display: none;">
        <ha-icon class="icon1" icon=mdi:water-off></ha-icon>
        <ha-icon class="icon2" icon=mdi:water-percent></ha-icon>
        <ha-icon class="icon3" icon=mdi:water></ha-icon>
    </div>
    <div class="container">
        <div class="gauge-a">
        </div>
        <div class="gauge-b"></div>
        <div class="gauge-c" id="gauge"></div>
        <div class="gauge-d" id="recentMin">
            <svg id="svg_min" style="margin-right: 90%; width: 18px;height: 18px; margin-top: -6px; padding-bottom: 10px" viewBox="0 0 24 24">
                <title id="svg_min_title"></title>
                <path fill="blue" d="M7.41,15.41L12,10.83L16.59,15.41L18,14L12,8L6,14L7.41,15.41Z" />
	    </svg>
        </div>
        <div class="gauge-e" id="recentMax">
            <svg id="svg_max" style="margin-right: 90%; width: 18px;height: 18px; margin-top: -12px; padding-bottom:10px;" viewBox="0 0 24 24">
                <title id="svg_max_title"></title>
                <path fill="red" d="M7.41,8.58L12,13.17L16.59,8.58L18,10L12,16L6,10L7.41,8.58Z" />
            </svg>
        </div>
        <div class="gauge-data">
            <div id="percent"></div>
            <div id="title"></div>
        </div>
        <div class="gauge-footer">
            <span id="minval" class="minval"></span>
            <span id="maxval" class="maxval"></span>
        </div>
      </div>
    `;
    card.appendChild(content);
    card.appendChild(style);

    let holdTimer, startX, startY, holdFired;
    const HOLD_MS = 500;
    const MOVE_PX = 10;
    card.addEventListener('pointerdown', (ev) => {
      holdFired = false;
      startX = ev.clientX;
      startY = ev.clientY;
      holdTimer = setTimeout(() => {
        holdFired = true;
        this._handleAction(this._config.hold_action);
      }, HOLD_MS);
    });
    card.addEventListener('pointerup', (ev) => {
      clearTimeout(holdTimer);
      const moved = Math.hypot(ev.clientX - startX, ev.clientY - startY) > MOVE_PX;
      if (!holdFired && !moved) this._handleAction(this._config.tap_action);
    });
    card.addEventListener('pointercancel', () => clearTimeout(holdTimer));

    root.appendChild(card);
    this._config = cardConfig;
	
	if (card_style == "thermometer") {
		root.getElementById("gauge-icons-baro").style.display = 'none';
		root.getElementById("gauge-icons-water").style.display = 'none';
		root.getElementById("gauge-icons-thermo").style.display = 'block';
		root.getElementById("gauge-icons").style.display = 'none';
	} else if (card_style == "humidity") {
		root.getElementById("gauge-icons-baro").style.display = 'none';
		root.getElementById("gauge-icons-water").style.display = 'block';
		root.getElementById("gauge-icons-thermo").style.display = 'none';
		root.getElementById("gauge-icons").style.display = 'none';
	} else if (card_style == "custom") {
	    root.getElementById("gauge-icons-baro").style.display = 'none';
		root.getElementById("gauge-icons-water").style.display = 'none';
		root.getElementById("gauge-icons-thermo").style.display = 'none';
		root.getElementById("gauge-icons").style.display = 'block';
	}
  }

  _splitEntityAndAttribute(entity) {
      let parts = entity.split('.');
      if (parts.length < 3) {
          return { entity: entity };
      }

      return { attribute: parts.pop(), entity: parts.join('.') };
  }

  _fire(type, detail, options) {
    const node = this.shadowRoot;
    options = options || {};
    detail = (detail === null || detail === undefined) ? {} : detail;
    const event = new Event(type, {
      bubbles: options.bubbles === undefined ? true : options.bubbles,
      cancelable: Boolean(options.cancelable),
      composed: options.composed === undefined ? true : options.composed
    });
    event.detail = detail;
    node.dispatchEvent(event);
    return event;
  }

  _translateTurn(value, config) {
    return 5 * (value - config.min) / (config.max - config.min);
  }

  _handleAction(actionConfig) {
    if (!actionConfig || actionConfig.action === 'none') return;
    const entityId = actionConfig.entity || this._config.entity;
    switch (actionConfig.action) {
      case 'more-info':
        this._fire('hass-more-info', { entityId });
        break;
      case 'toggle':
        this._hass.callService(entityId.split('.')[0], 'toggle', { entity_id: entityId });
        break;
      case 'call-service':
      case 'perform-action': {
        const [domain, service] = (actionConfig.service || actionConfig.perform_action).split('.');
        this._hass.callService(domain, service, actionConfig.service_data || actionConfig.data, actionConfig.target);
        break;
      }
      case 'navigate':
        history.pushState(null, '', actionConfig.navigation_path);
        this._fire('location-changed', {}, { bubbles: false });
        break;
      case 'url':
        window.open(actionConfig.url_path, actionConfig.new_tab ? '_blank' : '_self');
        break;
    }
  }

  _computeSeverity(stateValue, sections) {
    let numberValue = Number(stateValue);
    const severityMap = {
      red: "var(--label-badge-red)",
      green: "var(--label-badge-green)",
      yellow: "var(--label-badge-yellow)",
      normal: "var(--label-badge-blue)",
    };
    if (!sections) return severityMap["normal"];
    let sortable = [];
    for (let severity in sections) {
      sortable.push([severity, sections[severity]]);
    }
    sortable.sort((a, b) => { return a[1] - b[1] });
    if (numberValue >= sortable[0][1] && numberValue < sortable[1][1]) {
      return severityMap[sortable[0][0]];
    }
    if (numberValue >= sortable[1][1] && numberValue < sortable[2][1]) {
      return severityMap[sortable[1][0]];
    }
    if (sortable.length === 4) {
      if (numberValue >= sortable[2][1] && numberValue < sortable[3][1]) {
        return severityMap[sortable[2][0]];
      }
      if (numberValue > sortable[3][1]) {
        return severityMap["normal"]
      }
    } else {
      if (numberValue >= sortable[2][1]) {
        return severityMap[sortable[2][0]];
      }
    }
    return severityMap["normal"];
  }

  _getEntityStateValue(entity, attribute) {
    if (!attribute) {
      return entity.state;
    }

    return entity.attributes[attribute];
  }

  set hass(hass) {
    this._hass = hass;
    const root = this.shadowRoot;
    const config = this._config;
    var entityState = this._getEntityStateValue(hass.states[config.entity], config.attribute);
    var maxEntityState = null;
    var minEntityState = null;
    if (config.entity_max !== undefined) {
        maxEntityState = this._getEntityStateValue(hass.states[config.entity_max], config.maxAttribute);
    } else {
        root.getElementById("recentMax").style.display = 'none';
    }
    if (config.entity_min !== undefined) {
        minEntityState = this._getEntityStateValue(hass.states[config.entity_min], config.minAttribute);
    } else {
        root.getElementById("recentMin").style.display = 'none';
    }

    let measurement = "";
    if (config.measurement == null) {
      if (hass.states[config.entity].attributes.unit_of_measurement === undefined) {
        measurement = '';
      } else {
        measurement = hass.states[config.entity].attributes.unit_of_measurement;
      }
    } else {
      measurement = config.measurement;
    }

	root.getElementById("minval").innerHTML = config.min;
	root.getElementById("maxval").innerHTML = config.max;
    
  // Set decimal precision
  if (config.decimals !== undefined) {
      // Only allow positive numbers
      if (config.decimals >= 0) {
        entityState = Math.round(parseFloat(entityState) * (10 ** config.decimals)) / (10 ** config.decimals)   // Round (https://stackoverflow.com/a/11832950)
        entityState = entityState.toFixed(config.decimals)  // Add trailing zeroes if applicable        
      }
  }

	if (entityState !== this._entityState) {
      root.getElementById("percent").textContent = `${entityState} ${measurement}`;
      root.getElementById("title").textContent = config.title;
      const turn = this._translateTurn(entityState, config) / 10;
      root.getElementById("gauge").style.transform = `rotate(${turn}turn)`;
      root.getElementById("gauge").style.backgroundColor = this._computeSeverity(entityState, config.severity);
      this._entityState = entityState;
    }
	if (config.entity_max !== undefined) {
	    if (maxEntityState !== this._maxEntityState) {
		    this._maxEntityState = maxEntityState;
		    const turn3 = this._translateTurn(maxEntityState, config) /10;  
		    root.getElementById("recentMax").style.transform = `rotate(${turn3}turn)`;
		    root.getElementById("svg_max_title").innerHTML = maxEntityState;
	    }
	}
	if (config.entity_min !== undefined) {
	    if (minEntityState !== this._minEntityState) {
		    this._minEntityState = minEntityState;
		    const turn2 = this._translateTurn(minEntityState, config) /10;
            root.getElementById("recentMin").style.transform = `rotate(${turn2}turn)`;
		    root.getElementById("svg_min_title").innerHTML = minEntityState;
	    } 
	}
    root.lastChild.hass = hass;
  }

  getCardSize() {
    return 1;
  }
}

customElements.define('climate-card', ClimateCard);

/* ------------------------------------------------------------------ */
/* Visual (GUI) config editor                                          */
/*                                                                      */
/* Reuses Home Assistant's own <ha-form> element (already loaded by    */
/* the frontend) so we get a proper entity picker, number inputs,      */
/* icon picker, etc. without needing a build step or bundling Lit.     */
/* ------------------------------------------------------------------ */

const CLIMATECARD_LABELS = {
  entity: 'Entiteit',
  title: 'Titel',
  min: 'Minimum',
  max: 'Maximum',
  card_style: 'Stijl',
  measurement: 'Eenheid (overschrijft de standaard van de entiteit)',
  decimals: 'Decimalen',
  entity_min: 'Entiteit voor weeklijkse minimumnaald (optioneel)',
  entity_max: 'Entiteit voor weeklijkse maximumnaald (optioneel)',
  icon_color: 'Iconkleur (optioneel, bv. var(--state-icon-color) of #ff9800)',
  tap_action: 'Bij klikken',
  hold_action: 'Bij ingedrukt houden',
  icon1: 'Icoon links',
  icon2: 'Icoon midden',
  icon3: 'Icoon rechts',
  severity: 'Kleurgrenzen (severity)',
  green: 'Groen vanaf',
  yellow: 'Geel vanaf',
  red: 'Rood vanaf',
};

const CLIMATECARD_HELPERS = {
  entity_min: 'Sensor die je zelf bijhoudt met de laagste waarde van de week.',
  entity_max: 'Sensor die je zelf bijhoudt met de hoogste waarde van de week.',
  icon1: "Alleen gebruikt als Stijl op 'Custom' staat.",
  icon2: "Alleen gebruikt als Stijl op 'Custom' staat.",
  icon3: "Alleen gebruikt als Stijl op 'Custom' staat.",
  card_style: 'Bij Barometer, Thermometer en Vochtigheid worden min/max en de kleurgrenzen automatisch ingevuld met passende waardes.',
  min: 'Wordt automatisch ingevuld voor Barometer/Thermometer/Vochtigheid; pas gerust aan.',
  max: 'Wordt automatisch ingevuld voor Barometer/Thermometer/Vochtigheid; pas gerust aan.',
};

class ClimateCardEditor extends HTMLElement {
  setConfig(config) {
    this._config = config || {};
    this._renderForm();
  }

  set hass(hass) {
    this._hass = hass;
    if (this._form) {
      this._form.hass = hass;
    }
  }

  get _baseSchema() {
    const hasPreset = !!CLIMATECARD_PRESETS[this._config && this._config.card_style];
    const schema = [
      {
        name: 'card_style',
        selector: {
          select: {
            mode: 'dropdown',
            options: [
              { value: 'barometer', label: 'Barometer (standaard)' },
              { value: 'thermometer', label: 'Thermometer' },
              { value: 'humidity', label: 'Vochtigheid' },
              { value: 'custom', label: 'Custom (eigen iconen)' },
            ],
          },
        },
      },
      { name: 'entity', required: true, selector: { entity: {} } },
      { name: 'title', selector: { text: {} } },
      { name: 'min', required: !hasPreset, selector: { number: { mode: 'box' } } },
      { name: 'max', required: !hasPreset, selector: { number: { mode: 'box' } } },
      { name: 'measurement', selector: { text: {} } },
      { name: 'decimals', selector: { number: { mode: 'box', min: 0, max: 5, step: 1 } } },
      { name: 'entity_min', selector: { entity: {} } },
      { name: 'entity_max', selector: { entity: {} } },
      { name: 'icon_color', selector: { text: {} } },
      { name: 'tap_action', selector: { ui_action: {} } },
      { name: 'hold_action', selector: { ui_action: {} } },
    ];

    if (this._config && this._config.card_style === 'custom') {
      schema.push(
        { name: 'icon1', selector: { icon: {} } },
        { name: 'icon2', selector: { icon: {} } },
        { name: 'icon3', selector: { icon: {} } }
      );
    }

    schema.push({
      name: 'severity',
      type: 'expandable',
      title: 'Kleurgrenzen (severity)',
      schema: [
        { name: 'green', selector: { number: { mode: 'box' } } },
        { name: 'yellow', selector: { number: { mode: 'box' } } },
        { name: 'red', selector: { number: { mode: 'box' } } },
        { name: 'max', selector: { number: { mode: 'box' } } },
      ],
    });

    return schema;
  }

  _renderForm() {
    if (!this._form) {
      this.innerHTML = '';
      this._form = document.createElement('ha-form');
      this._form.computeLabel = (s) => CLIMATECARD_LABELS[s.name] || s.name;
      this._form.computeHelper = (s) => CLIMATECARD_HELPERS[s.name] || '';
      this._form.addEventListener('value-changed', (ev) => {
        ev.stopPropagation();
        const newValue = ev.detail.value;
        const styleChanged = newValue.card_style !== this._config.card_style;
        let config = { ...newValue };

        // Selecting (or switching to) a known style auto-fills sensible
        // min/max + severity colors, so the user doesn't have to figure
        // those out by hand.
        if (styleChanged) {
          const preset = CLIMATECARD_PRESETS[newValue.card_style];
          if (preset) {
            config = {
              ...config,
              min: preset.min,
              max: preset.max,
              severity: { ...preset.severity },
            };
          }
        }

        this._config = config;
        this.dispatchEvent(
          new CustomEvent('config-changed', {
            detail: { config: this._config },
            bubbles: true,
            composed: true,
          })
        );
        this._renderForm();
      });
      this.appendChild(this._form);
    }
    this._form.hass = this._hass;
    this._form.schema = this._baseSchema;
    this._form.data = this._config;
  }
}

customElements.define('climate-card-editor', ClimateCardEditor);

/* Make the card show up in Home Assistant's "+ Add card" picker,        */
/* instead of only being addable by hand through the YAML/manual editor. */
window.customCards = window.customCards || [];
window.customCards.push({
  type: 'climate-card',
  name: 'ClimateCard',
  description:
    'Gauge card voor luchtdruk, temperatuur, vochtigheid of een eigen meting met aanpasbare iconen.',
  preview: false,
});

