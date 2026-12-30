window.Patisserie = window.Patisserie || {};

(function (P) {
  'use strict';

  var cfg = P.config;

  // --- Puentes seguros hacia audio, partículas y utilidades de estado ---

  function playSfx(name, arg) {
    if (!P.audio) return;
    if (typeof P.audio.play === 'function') {
      P.audio.play(name, arg);
    } else if (typeof P.audio[name] === 'function') {
      P.audio[name](arg);
    }
  }

  function emitParticles(method, x, y, a, b, c) {
    var pt = P.particles;
    if (!pt) return;
    if (typeof pt[method] === 'function') {
      pt[method](x, y, a, b, c);
    } else if (method === 'burst' && typeof pt.spawnBurst === 'function') {
      pt.spawnBurst(x, y, a, b, c);
    } else if (method === 'smoke' && typeof pt.spawnSmoke === 'function') {
      pt.spawnSmoke(x, y, a, b);
    } else if (method === 'steam' && typeof pt.spawnSteam === 'function') {
      pt.spawnSteam(x, y, a);
    } else if (method === 'sparkle' && typeof pt.spawnSparkle === 'function') {
      pt.spawnSparkle(x, y, a, b);
    }
  }

  function floatText(x, y, text, color) {
    var pt = P.particles;
    if (!pt) return;
    if (typeof pt.floatText === 'function') {
      pt.floatText(x, y, text, color);
    } else if (typeof pt.spawnText === 'function') {
      pt.spawnText(x, y, text, color);
    }
  }

  function addShake(state, intensity, duration) {
    if (!state) return;
    var dur = duration || 0.24;
    if ((intensity || 0) >= (state.shakeIntensity || 0) || (state.shakeTime || 0) <= 0) {
      state.shakeIntensity = intensity || 4;
      state.shakeDuration = dur;
      state.shakeTime = dur;
    }
  }

  function getBalance(key, fallback) {
    if (cfg.BALANCE && cfg.BALANCE[key] != null) return cfg.BALANCE[key];
    return fallback;
  }

  function getBakeQuality(heat) {
    if (P.state && typeof P.state.getBakeQuality === 'function') {
      return P.state.getBakeQuality(heat);
    }
    var th = getBalance('bakeThresholds', { baking: 0.45, perfect: 0.72, overcooked: 0.88 });
    var maxH = getBalance('ovenMaxHeatProgress', 1);
    if (heat >= th.overcooked) return 'burnt';
    if (heat >= th.perfect) return 'overcooked';
    if (heat >= th.baking) return 'perfect';
    return heat > maxH * 0.08 ? 'baking' : 'raw';
  }

  // --- Normalización de ítems y catálogo de recetas ---

  var ALIASES = {
    egg: 'eggs',
    flour_bag: 'flour',
    sugar_bag: 'sugar',
    butter_block: 'butter',
    choco: 'chocolate',
    choco_bar: 'chocolate',
    dark_chocolate: 'chocolate',
    strawberries: 'strawberry',
    powdered_sugar: 'powder_sugar',
    icing_sugar: 'powder_sugar',
    whipped_cream: 'cream_vanilla',
    choco_cream: 'cream_choco',
    strawberry_cream: 'cream_strawberry'
  };

  function rawType(item) {
    if (!item) return null;
    if (typeof item === 'string') return item;
    return item.type || null;
  }

  function normType(item) {
    var t = rawType(item);
    return t ? (ALIASES[t] || t) : null;
  }

  function itemLabel(typeOrItem) {
    var t = rawType(typeOrItem);
    if (!t) return '';
    if (cfg.ITEM_DEFS && cfg.ITEM_DEFS[t] && cfg.ITEM_DEFS[t].name) {
      return cfg.ITEM_DEFS[t].name;
    }
    var fallback = {
      flour: 'Harina',
      sugar: 'Azúcar',
      butter: 'Mantequilla',
      eggs: 'Huevo',
      egg: 'Huevo',
      milk: 'Leche',
      cocoa: 'Cacao',
      chocolate: 'Chocolate',
      strawberry: 'Fresa',
      strawberry_sliced: 'Fresa picada',
      choco_shavings: 'Viruta choco',
      powder_sugar: 'Azúcar glas',
      sprinkles: 'Chispas',
      cream: 'Crema',
      cream_vanilla: 'Crema vainilla',
      cream_strawberry: 'Crema fresa',
      cream_choco: 'Crema choco',
      dough: 'Masa',
      dough_croissant: 'Masa croissant',
      dough_tart: 'Masa tartaleta',
      croissant_raw: 'Croissant crudo',
      tart_base_raw: 'Base tartaleta',
      batter_vanilla: 'Mezcla vainilla',
      batter_choco: 'Mezcla choco',
      baked_croissant: 'Croissant',
      baked_cupcake: 'Cupcake',
      baked_tart_base: 'Tartaleta',
      baked_cake: 'Bizcocho',
      bowl: 'Bowl',
      dirty_bowl: 'Bowl sucio',
      plate: 'Plato',
      dirty_plate: 'Plato sucio',
      box: 'Caja',
      assembled_dish: 'Postre'
    };
    return fallback[t] || t;
  }

  function makeItem(type, extra) {
    var obj = { type: type };
    if (extra) {
      var keys = Object.keys(extra);
      for (var i = 0; i < keys.length; i++) {
        obj[keys[i]] = extra[keys[i]];
      }
    }
    return obj;
  }

  function makeEmptyBowl() {
    return { type: 'bowl', state: 'empty', ingredients: [], result: null };
  }

  // Reglas de mezcla (ordenadas de más específicas a más generales)
  var MIX_RULES = [
    { req: ['flour', 'butter', 'sugar'], result: 'dough_tart', label: 'Masa tartaleta' },
    { req: ['flour', 'cocoa', 'eggs'], result: 'batter_choco', label: 'Mezcla choco' },
    { req: ['flour', 'chocolate', 'eggs'], result: 'batter_choco', label: 'Mezcla choco' },
    { req: ['flour', 'sugar', 'eggs'], result: 'batter_vanilla', label: 'Mezcla vainilla' },
    { req: ['flour', 'butter'], result: 'dough_croissant', label: 'Masa croissant' },
    { req: ['flour', 'eggs'], result: 'batter_vanilla', label: 'Mezcla vainilla' },
    { req: ['flour', 'cocoa'], result: 'batter_choco', label: 'Mezcla choco' },
    { req: ['flour', 'chocolate'], result: 'batter_choco', label: 'Mezcla choco' },
    { req: ['cream', 'strawberry'], result: 'cream_strawberry', label: 'Crema fresa' },
    { req: ['cream', 'strawberry_sliced'], result: 'cream_strawberry', label: 'Crema fresa' },
    { req: ['cream', 'cocoa'], result: 'cream_choco', label: 'Crema choco' },
    { req: ['cream', 'chocolate'], result: 'cream_choco', label: 'Crema choco' },
    { req: ['cream', 'choco_shavings'], result: 'cream_choco', label: 'Crema choco' },
    { req: ['cream', 'sugar'], result: 'cream_vanilla', label: 'Crema vainilla' },
    { req: ['cream'], result: 'cream_vanilla', label: 'Crema vainilla' }
  ];

  var BOWL_INGREDIENTS = {
    flour: true,
    butter: true,
    sugar: true,
    eggs: true,
    milk: true,
    cocoa: true,
    chocolate: true,
    cream: true,
    strawberry: true,
    strawberry_sliced: true,
    choco_shavings: true
  };

  var RAW_TO_BAKED = {
    croissant_raw: { type: 'baked_croissant', baseId: 'croissant' },
    batter_vanilla: { type: 'baked_cupcake', baseId: 'cupcake' },
    tart_base_raw: { type: 'baked_tart_base', baseId: 'tartlet' },
    batter_choco: { type: 'baked_cake', baseId: 'choco_cake' }
  };

  var BAKED_TO_BASE = {
    baked_croissant: 'croissant',
    baked_cupcake: 'cupcake',
    baked_tart_base: 'tartlet',
    baked_cake: 'choco_cake'
  };

  var CREAM_TYPES = {
    cream_vanilla: '#fff3d6',
    cream_strawberry: '#f4a4ba',
    cream_choco: '#6e422b'
  };

  var TOPPING_TYPES = {
    powder_sugar: '#ffffff',
    sprinkles: '#f29bc1',
    strawberry_sliced: '#d94854',
    choco_shavings: '#5c331e'
  };

  var CHOP_MAP = {
    strawberry: 'strawberry_sliced',
    chocolate: 'choco_shavings',
    cocoa: 'choco_shavings'
  };

  var DOUGH_TO_RAW = {
    dough_croissant: { mode: 'croissant', raw: 'croissant_raw' },
    dough_tart: { mode: 'tartlet', raw: 'tart_base_raw' },
    dough: { mode: 'any', rawByMode: { croissant: 'croissant_raw', tartlet: 'tart_base_raw' } }
  };

  function hasAllIngredients(list, req) {
    if (list.length !== req.length) return false;
    var used = {};
    for (var i = 0; i < req.length; i++) {
      var found = false;
      for (var j = 0; j < list.length; j++) {
        if (!used[j] && list[j] === req[i]) {
          used[j] = true;
          found = true;
          break;
        }
      }
      if (!found) return false;
    }
    return true;
  }

  function resolveMixResult(ingredients) {
    if (!ingredients || ingredients.length === 0) return null;
    var norm = [];
    for (var i = 0; i < ingredients.length; i++) {
      var n = normType(ingredients[i]);
      if (n !== 'milk') norm.push(n); // la leche enriquece sin romper la fórmula base
    }
    if (norm.length === 0) return null;
    for (var r = 0; r < MIX_RULES.length; r++) {
      if (hasAllIngredients(norm, MIX_RULES[r].req)) {
        return MIX_RULES[r].result;
      }
    }
    return null;
  }

  function canBowlAcceptMore(bowl, item) {
    if (!bowl || bowl.type !== 'bowl') return false;
    if (bowl.state === 'mixed' || bowl.state === 'mixing') return false;
    var n = normType(item);
    if (!n || !BOWL_INGREDIENTS[n]) return false;
    if ((bowl.ingredients || []).length >= 4) return false;
    // Evitar duplicar exactamente el mismo ingrediente
    for (var i = 0; i < bowl.ingredients.length; i++) {
      if (normType(bowl.ingredients[i]) === n) return false;
    }
    return true;
  }

  function isCreamItem(item) {
    if (!item) return null;
    var t = normType(item);
    if (CREAM_TYPES[t]) return t;
    if (t === 'bowl' && item.state === 'mixed' && CREAM_TYPES[item.result]) {
      return item.result;
    }
    return null;
  }

  function isToppingItem(item) {
    if (!item) return null;
    var t = normType(item);
    return TOPPING_TYPES[t] ? t : null;
  }

  function isBakedBase(item) {
    if (!item) return false;
    return !!BAKED_TO_BASE[rawType(item)];
  }

  function isAssembledDish(item) {
    return !!item && rawType(item) === 'assembled_dish';
  }

  function isRawOvenItem(item) {
    if (!item) return null;
    var t = rawType(item);
    if (RAW_TO_BAKED[t]) return t;
    if (t === 'bowl' && item.state === 'mixed' && RAW_TO_BAKED[item.result]) {
      return item.result;
    }
    return null;
  }

  function isDirtyItem(item) {
    var t = rawType(item);
    return t === 'dirty_plate' || t === 'dirty_bowl';
  }

  function isHotType(type) {
    return !!(cfg.ITEM_DEFS && cfg.ITEM_DEFS[type] && cfg.ITEM_DEFS[type].isHot) ||
      type === 'baked_croissant' ||
      type === 'baked_cupcake' ||
      type === 'baked_tart_base' ||
      type === 'baked_cake';
  }

  function cloneArray(arr) {
    return arr ? arr.slice() : [];
  }

  function packIntoContainer(item, containerType) {
    var baseId = null;
    var bakeQuality = 'perfect';
    var creamLayers = [];
    var toppings = [];
    if (isAssembledDish(item)) {
      baseId = item.baseId;
      bakeQuality = item.bakeQuality || 'perfect';
      creamLayers = cloneArray(item.creamLayers);
      toppings = cloneArray(item.toppings);
    } else if (isBakedBase(item)) {
      baseId = BAKED_TO_BASE[item.type];
      bakeQuality = item.bakeQuality || 'perfect';
      creamLayers = cloneArray(item.creamLayers);
      toppings = cloneArray(item.toppings);
    } else {
      return null;
    }
    return {
      type: 'assembled_dish',
      container: containerType,
      baseId: baseId,
      bakeQuality: bakeQuality,
      creamLayers: creamLayers,
      toppings: toppings,
      isHot: containerType === 'plate' && !!item.isHot
    };
  }

  function getItemColor(item) {
    var t = normType(item);
    if (t === 'strawberry' || t === 'strawberry_sliced') return '#d94854';
    if (t === 'cocoa' || t === 'chocolate' || t === 'choco_shavings' || t === 'baked_cake') return '#5c331e';
    if (t === 'butter' || t === 'baked_croissant' || t === 'dough_croissant') return '#e5b84b';
    if (t === 'cream_strawberry') return '#f4a4ba';
    if (t === 'cream_choco') return '#6e422b';
    if (item && item.bakeQuality === 'burnt') return '#2e221e';
    return '#f0e2c6';
  }

  // --- Inicialización de estados por estación ---

  function defaultStationState(st, mixerIndex) {
    var base = { pulse: 0, working: false, progress: 0 };
    if (st.type === 'mixer') {
      base.hasBowl = mixerIndex === 0;
      base.bowl = mixerIndex === 0 ? makeEmptyBowl() : null;
    } else if (st.type === 'oven') {
      base.item = null;
      base.heat = 0;
      base.warnedQuality = 'raw';
    } else if (st.type === 'sink') {
      base.cleanBowls = getBalance('initialCleanBowls', 2);
      base.dirtyQueue = [];
      base.washingItem = null;
    } else if (st.type === 'trash') {
      base.lidOpen = 0;
      base.dropAnim = 0;
      base.dropColor = '#e6d6bc';
    } else if (st.type === 'marble') {
      base.item = null;
    } else if (st.type === 'decorate') {
      base.item = null;
      base.pendingMod = null;
    } else if (st.type === 'plates') {
      base.count = getBalance('initialPlates', 6);
    } else if (st.type === 'dirty_rack') {
      base.items = [];
    } else if (st.type === 'serve') {
      base.bellTimer = 0;
      base.displayItem = null;
      base.displayTimer = 0;
    }
    return base;
  }

  function ensureStationStates(state, forceReset) {
    if (!state.stationStates || forceReset) {
      state.stationStates = {};
    }
    var stations = cfg.STATIONS || [];
    var mixerCount = 0;
    for (var i = 0; i < stations.length; i++) {
      var st = stations[i];
      var mIdx = st.type === 'mixer' ? mixerCount++ : -1;
      if (!state.stationStates[st.id] || forceReset) {
        state.stationStates[st.id] = defaultStationState(st, mIdx);
      } else {
        // Rellenar propiedades faltantes sin sobreescribir el estado vivo
        var def = defaultStationState(st, mIdx);
        var cur = state.stationStates[st.id];
        var ks = Object.keys(def);
        for (var k = 0; k < ks.length; k++) {
          if (cur[ks[k]] === undefined) cur[ks[k]] = def[ks[k]];
        }
      }
    }
    return state.stationStates;
  }

  function resetStations(state) {
    return ensureStationStates(state, true);
  }

  // --- Detección de estación cercana frente al chef ---

  function getFacingVector(facing) {
    if (facing === 'up') return { x: 0, y: -1 };
    if (facing === 'left') return { x: -1, y: 0 };
    if (facing === 'right') return { x: 1, y: 0 };
    return { x: 0, y: 1 };
  }

  function distToRect(px, py, st) {
    var cx = Math.max(st.x, Math.min(px, st.x + st.w));
    var cy = Math.max(st.y, Math.min(py, st.y + st.h));
    var dx = px - cx;
    var dy = py - cy;
    return Math.sqrt(dx * dx + dy * dy);
  }

  function findNearestStation(state) {
    var p = state.player;
    var f = getFacingVector(p.facing);
    var reachX = p.x + f.x * 24;
    var reachY = (p.y - 10) + f.y * 20;
    var maxRange = getBalance('interactRange', 48);
    var bestId = null;
    var bestScore = Infinity;
    var stations = cfg.STATIONS || [];

    for (var i = 0; i < stations.length; i++) {
      var st = stations[i];
      if (!st || st.nonInteractive || st.type === 'display') continue;
      var dReach = distToRect(reachX, reachY, st);
      var dBody = distToRect(p.x, p.y - 8, st);
      if (dBody > maxRange + 14 && dReach > maxRange) continue;
      // Priorizar la estación hacia la que apunta el chef
      var score = dReach * 0.72 + dBody * 0.28;
      if (score < bestScore) {
        bestScore = score;
        bestId = st.id;
      }
    }
    return bestId;
  }

  function isPlayerNearStation(player, st) {
    if (!player || !st) return false;
    var maxRange = getBalance('interactRange', 48) + 18;
    return distToRect(player.x, player.y - 8, st) <= maxRange;
  }

  // --- Textos contextuales claros para [E] ---

  function getStationPrompt(state, st) {
    if (!st || st.nonInteractive || st.type === 'display') return '';
    var ss = state.stationStates[st.id];
    if (!ss) return '';
    var held = state.player.heldItem;
    var heldT = rawType(held);

    if (st.type === 'pantry') {
      var yt = itemLabel(st.yields);
      if (!held) return 'Tomar ' + yt;
      if (heldT === 'bowl' && canBowlAcceptMore(held, st.yields)) {
        return 'Agregar ' + yt;
      }
      return 'Manos ocupadas';
    }

    if (st.type === 'mixer') {
      if (ss.hasBowl && ss.bowl) {
        if (ss.working) return 'Batiendo…';
        if (ss.bowl.state === 'mixed') {
          return !held ? 'Tomar ' + itemLabel(ss.bowl.result) : 'Manos ocupadas';
        }
        if (held && canBowlAcceptMore(ss.bowl, held)) {
          return 'Agregar ' + itemLabel(held);
        }
        if (!held) {
          var mixRes = resolveMixResult(ss.bowl.ingredients);
          if (mixRes) return 'Batir → ' + itemLabel(mixRes);
          if ((ss.bowl.ingredients || []).length === 0) return 'Retirar bowl';
          return 'Faltan ingredientes';
        }
        return 'Bowl en uso';
      }
      if (heldT === 'bowl') {
        return 'Colocar bowl';
      }
      return 'Coloca un bowl';
    }

    if (st.type === 'oven') {
      if (ss.item) {
        var q = getBakeQuality(ss.heat);
        if (q === 'raw') return 'Horneando…';
        var canTake = !held || heldT === 'plate' || heldT === 'box';
        if (!canTake) return q === 'perfect' ? '¡LISTO! Desocupa manos' : 'Desocupa manos';
        if (q === 'baking') return 'Sacar (poco hecho)';
        if (q === 'perfect') return held ? 'Emplatar ¡LISTO!' : '¡Sacar LISTO!';
        if (q === 'overcooked') return '¡Sacar pasado!';
        return 'Sacar quemado';
      }
      if (isRawOvenItem(held)) return 'Hornear';
      if (held && DOUGH_TO_RAW[rawType(held)]) return 'Moldea en mármol';
      return 'Vacío (masa/mezcla)';
    }

    if (st.type === 'marble') {
      if (ss.working) return 'Trabajando…';
      if (ss.item) {
        if (!held) return 'Tomar ' + itemLabel(ss.item);
        return 'Mesa ocupada';
      }
      if (held) {
        var ht = rawType(held);
        var doughSrc = ht === 'bowl' && held.state === 'mixed' ? held.result : ht;
        if (DOUGH_TO_RAW[doughSrc]) {
          var rule = DOUGH_TO_RAW[doughSrc];
          if (rule.mode === 'any' || rule.mode === st.mode) {
            return st.mode === 'croissant' ? 'Estirar croissant' : 'Formar tartaleta';
          }
          return rule.mode === 'croissant' ? 'Usa Mármol Croissant' : 'Usa Mármol Tartaleta';
        }
        if (CHOP_MAP[normType(held)]) {
          return 'Picar ' + itemLabel(held);
        }
      }
      return st.mode === 'croissant' ? 'Estirar masa / picar' : 'Moldear base / picar';
    }

    if (st.type === 'decorate') {
      if (ss.working) return 'Decorando…';
      if (ss.item) {
        var creamId = isCreamItem(held);
        if (creamId) {
          var layers = ss.item.creamLayers || [];
          if (layers.length >= 3) return 'Máx. 3 cremas';
          return 'Agregar ' + itemLabel(creamId);
        }
        var topId = isToppingItem(held);
        if (topId) {
          var tops = ss.item.toppings || [];
          if (tops.indexOf(topId) !== -1) return 'Ya tiene ' + itemLabel(topId);
          return 'Añadir ' + itemLabel(topId);
        }
        if (normType(held) === 'strawberry') return 'Pica fresa en mármol';
        if ((heldT === 'plate' || heldT === 'box') && !isAssembledDish(ss.item)) {
          return heldT === 'plate' ? 'Emplatar postre' : 'Guardar en caja';
        }
        if (!held) return 'Tomar postre';
        return 'No combinable';
      }
      if (isBakedBase(held) || isAssembledDish(held)) return 'Colocar para decorar';
      return 'Coloca postre horneado';
    }

    if (st.type === 'plates') {
      if (!held) {
        return ss.count > 0 ? 'Tomar plato (' + ss.count + ')' : '¡Sin platos! Lava loza';
      }
      if (isBakedBase(held)) {
        return ss.count > 0 ? 'Emplatar aquí' : '¡Lava platos!';
      }
      if (heldT === 'plate') return 'Devolver plato';
      return 'Platos (' + ss.count + ')';
    }

    if (st.type === 'boxes') {
      if (!held) return 'Tomar caja';
      if (isBakedBase(held) || (isAssembledDish(held) && held.container === 'plate')) {
        return 'Empacar en caja';
      }
      if (heldT === 'box') return 'Devolver caja';
      return 'Cajas para llevar';
    }

    if (st.type === 'dirty_rack') {
      if (!held && ss.items.length > 0) return 'Tomar ' + itemLabel(ss.items[0]);
      if (isDirtyItem(held)) return 'Dejar loza sucia';
      return ss.items.length > 0 ? 'Retira loza sucia' : 'Sin loza sucia';
    }

    if (st.type === 'sink') {
      if (ss.working) return 'Lavando…';
      if (isDirtyItem(held)) return 'Poner a lavar';
      if (heldT === 'bowl' && held.state === 'empty') return 'Guardar bowl';
      if (!held && (ss.washingItem || ss.dirtyQueue.length > 0)) return 'Lavar loza';
      if (!held && ss.cleanBowls > 0) return 'Tomar bowl limpio';
      return 'Lavaplatos';
    }

    if (st.type === 'trash') {
      if (!held) return 'Basura';
      if (heldT === 'bowl' && (held.ingredients.length > 0 || held.result)) return 'Vaciar bowl';
      if (isAssembledDish(held) && held.container === 'plate') return 'Tirar postre';
      return 'Descartar ' + itemLabel(held);
    }

    if (st.type === 'serve') {
      if (isAssembledDish(held)) return 'Entregar pedido';
      if (isBakedBase(held)) return 'Emplatar / encajar';
      return 'Mostrador de entrega';
    }

    return '';
  }

  // --- Registro externo de loza sucia ---

  function addDirtyDish(state, item) {
    var dish = typeof item === 'string' ? makeItem(item) : (item || makeItem('dirty_plate'));
    var stations = cfg.STATIONS || [];
    for (var i = 0; i < stations.length; i++) {
      if (stations[i].type === 'dirty_rack') {
        var rs = state.stationStates[stations[i].id];
        if (rs) {
          rs.items.push(dish);
          rs.pulse = 0.7;
          return true;
        }
      }
    }
    for (var j = 0; j < stations.length; j++) {
      if (stations[j].type === 'sink') {
        var sk = state.stationStates[stations[j].id];
        if (sk) {
          sk.dirtyQueue.push(dish);
          return true;
        }
      }
    }
    return false;
  }

  function returnCleanPlate(state, count) {
    var n = count || 1;
    var stations = cfg.STATIONS || [];
    for (var i = 0; i < stations.length; i++) {
      if (stations[i].type === 'plates') {
        state.stationStates[stations[i].id].count += n;
        state.stationStates[stations[i].id].pulse = 0.65;
        return;
      }
    }
  }

  // --- Entrega de pedido (delega en P.customers / P.orders si existen) ---

  function defaultTryDeliver(state, dish) {
    var waiting = [];
    for (var i = 0; i < (state.customers || []).length; i++) {
      var c = state.customers[i];
      if (c && c.state === 'waiting' && c.order) waiting.push(c);
    }
    if (waiting.length === 0) {
      return { ok: false, reason: 'Sin clientes esperando' };
    }
    // Comparar por contenedor, base, cremas y coberturas
    for (var w = 0; w < waiting.length; w++) {
      var cust = waiting[w];
      var ord = cust.order;
      if (ord.baseId !== dish.baseId) continue;
      if (ord.container && ord.container !== dish.container) continue;
      var oCreams = ord.creamLayers || [];
      var dCreams = dish.creamLayers || [];
      if (oCreams.length !== dCreams.length) continue;
      var cMatch = true;
      for (var ci = 0; ci < oCreams.length; ci++) {
        if (oCreams[ci] !== dCreams[ci]) {
          cMatch = false;
          break;
        }
      }
      if (!cMatch) continue;
      var oTops = (ord.toppings || []).slice().sort();
      var dTops = (dish.toppings || []).slice().sort();
      if (oTops.length !== dTops.length) continue;
      var tMatch = true;
      for (var ti = 0; ti < oTops.length; ti++) {
        if (oTops[ti] !== dTops[ti]) {
          tMatch = false;
          break;
        }
      }
      if (!tMatch) continue;
      // Match válido: despedir cliente feliz y devolver loza sucia si fue en plato
      cust.state = 'leaving';
      cust.moodOverride = 'happy';
      cust.carriedDish = dish;
      if (dish.container === 'plate') {
        addDirtyDish(state, makeItem('dirty_plate'));
      }
      return { ok: true, customer: cust, perfect: dish.bakeQuality === 'perfect' };
    }
    return { ok: false, reason: 'Pedido no coincide' };
  }

  // --- Interacciones por tipo de estación ---

  function interactPantry(state, st, ss) {
    var p = state.player;
    var yType = rawType(st.yields);
    if (!yType) return false;
    var cx = st.x + st.w * 0.5;
    var cy = st.y + 12;

    if (!p.heldItem) {
      p.heldItem = makeItem(yType);
      ss.pulse = 1;
      playSfx('pickup');
      emitParticles('sparkle', cx, cy, '#fff5d4', 4);
      return true;
    }

    if (rawType(p.heldItem) === 'bowl' && canBowlAcceptMore(p.heldItem, yType)) {
      p.heldItem.ingredients.push(yType);
      p.heldItem.state = 'filling';
      ss.pulse = 1;
      playSfx('place');
      floatText(p.x, p.y - 56, '+ ' + itemLabel(yType), '#fff3c4');
      return true;
    }

    playSfx('error');
    return false;
  }

  function interactMixer(state, st, ss) {
    var p = state.player;
    var held = p.heldItem;
    var heldT = rawType(held);
    var cx = st.x + st.w * 0.5;
    var cy = st.y + 10;

    if (!ss.hasBowl || !ss.bowl) {
      if (heldT === 'bowl') {
        ss.hasBowl = true;
        ss.bowl = held;
        ss.working = false;
        ss.progress = 0;
        p.heldItem = null;
        ss.pulse = 1;
        playSfx('place');
        return true;
      }
      playSfx('error');
      floatText(cx, st.y - 12, 'Necesita un bowl', '#f7c27c');
      return false;
    }

    // Si está batiendo, no interrumpir
    if (ss.working) return false;

    // Bowl ya mezclado: recoger
    if (ss.bowl.state === 'mixed') {
      if (!held) {
        p.heldItem = ss.bowl;
        ss.bowl = null;
        ss.hasBowl = false;
        ss.progress = 0;
        ss.pulse = 1;
        playSfx('pickup');
        return true;
      }
      playSfx('error');
      return false;
    }

    // Agregar ingrediente desde las manos al bowl en batidora
    if (held && canBowlAcceptMore(ss.bowl, held)) {
      ss.bowl.ingredients.push(rawType(held));
      ss.bowl.state = 'filling';
      p.heldItem = null;
      ss.pulse = 1;
      playSfx('place');
      emitParticles('burst', cx, cy, '#fff6df', 5, 42);
      floatText(cx, st.y - 14, '+ ' + itemLabel(held), '#fff3c4');
      return true;
    }

    // Manos vacías: iniciar mezcla o retirar bowl vacío
    if (!held) {
      var res = resolveMixResult(ss.bowl.ingredients);
      if (res) {
        ss.bowl.pendingResult = res;
        ss.bowl.state = 'mixing';
        ss.working = true;
        ss.progress = 0;
        ss.pulse = 0.85;
        playSfx('mix');
        return true;
      }
      if ((ss.bowl.ingredients || []).length === 0) {
        p.heldItem = ss.bowl;
        ss.bowl = null;
        ss.hasBowl = false;
        ss.pulse = 0.8;
        playSfx('pickup');
        return true;
      }
      playSfx('error');
      floatText(cx, st.y - 12, 'Combina ingredientes', '#f29f74');
      return false;
    }

    playSfx('error');
    return false;
  }

  function interactOven(state, st, ss) {
    var p = state.player;
    var held = p.heldItem;
    var heldT = rawType(held);
    var cx = st.x + st.w * 0.5;

    // Retirar producto del horno
    if (ss.item) {
      var q = getBakeQuality(ss.heat);
      if (q === 'raw') {
        playSfx('error');
        floatText(cx, st.y - 18, 'Aún está crudo', '#f4d28b');
        return false;
      }
      var baked = {
        type: ss.item.bakedType,
        baseId: ss.item.baseId,
        bakeQuality: q,
        isHot: true,
        creamLayers: [],
        toppings: []
      };

      if (!held) {
        p.heldItem = baked;
      } else if (heldT === 'plate' || heldT === 'box') {
        p.heldItem = packIntoContainer(baked, heldT);
      } else {
        playSfx('error');
        return false;
      }

      ss.item = null;
      ss.heat = 0;
      ss.warnedQuality = 'raw';
      ss.pulse = 1;
      p.ovenMittTimer = 1.8;
      playSfx(q === 'burnt' ? 'trash' : 'pickup');
      emitParticles('steam', cx, st.y + 8, 6);
      if (q === 'perfect') {
        floatText(cx, st.y - 24, '¡Horneado perfecto!', '#a3eb8b');
      } else if (q === 'burnt') {
        floatText(cx, st.y - 24, '¡Quemado!', '#f0746b');
      }
      return true;
    }

    // Introducir masa cruda o bowl de mezcla
    var rType = isRawOvenItem(held);
    if (!rType) {
      if (held && DOUGH_TO_RAW[rawType(held)]) {
        floatText(cx, st.y - 18, 'Estira en mármol primero', '#f7c27c');
      }
      playSfx('error');
      return false;
    }

    var def = RAW_TO_BAKED[rType];
    ss.item = {
      type: rType,
      bakedType: def.type,
      baseId: def.baseId
    };
    ss.heat = 0;
    ss.warnedQuality = 'raw';
    ss.pulse = 1;

    if (heldT === 'bowl') {
      p.heldItem = makeItem('dirty_bowl');
    } else {
      p.heldItem = null;
    }

    playSfx('oven_start');
    emitParticles('sparkle', cx, st.y + 24, '#ffc966', 5);
    return true;
  }

  function interactMarble(state, st, ss) {
    var p = state.player;
    var held = p.heldItem;
    var cx = st.x + st.w * 0.5;

    if (ss.working) return false;

    if (ss.item) {
      if (!held) {
        p.heldItem = ss.item;
        ss.item = null;
        ss.progress = 0;
        ss.pulse = 0.85;
        playSfx('pickup');
        return true;
      }
      playSfx('error');
      return false;
    }

    if (!held) return false;

    // 1. Picar fruta / chocolate
    var nt = normType(held);
    if (CHOP_MAP[nt]) {
      ss.item = held;
      ss.pendingResult = CHOP_MAP[nt];
      ss.workMode = 'chop';
      ss.workDuration = getBalance('chopTime', 1.6);
      ss.working = true;
      ss.progress = 0;
      ss.pulse = 0.85;
      p.heldItem = null;
      playSfx('chop');
      return true;
    }

    // 2. Estirar o moldear masa (directa o vertida desde bowl mezclado)
    var ht = rawType(held);
    var doughKey = ht === 'bowl' && held.state === 'mixed' ? held.result : ht;
    var dRule = DOUGH_TO_RAW[doughKey];
    if (dRule) {
      if (dRule.mode !== 'any' && dRule.mode !== st.mode) {
        playSfx('error');
        floatText(
          cx,
          st.y - 16,
          dRule.mode === 'croissant' ? 'Usa mesa Croissant' : 'Usa mesa Tartaleta',
          '#f7c27c'
        );
        return false;
      }
      var targetRaw = dRule.raw || dRule.rawByMode[st.mode];
      ss.item = makeItem(doughKey);
      ss.pendingResult = targetRaw;
      ss.workMode = 'roll';
      ss.workDuration = getBalance('rollTime', 2.0);
      ss.working = true;
      ss.progress = 0;
      ss.pulse = 0.85;
      p.heldItem = ht === 'bowl' ? makeItem('dirty_bowl') : null;
      playSfx('roll');
      return true;
    }

    playSfx('error');
    return false;
  }

  function interactDecorate(state, st, ss) {
    var p = state.player;
    var held = p.heldItem;
    var heldT = rawType(held);
    var cx = st.x + st.w * 0.5;

    if (ss.working) return false;

    if (!ss.item) {
      if (isBakedBase(held) || isAssembledDish(held)) {
        ss.item = held;
        if (!ss.item.creamLayers) ss.item.creamLayers = [];
        if (!ss.item.toppings) ss.item.toppings = [];
        p.heldItem = null;
        ss.pulse = 0.9;
        playSfx('place');
        return true;
      }
      playSfx('error');
      return false;
    }

    // Aplicar crema (pantry directo o bowl batido de crema)
    var creamId = isCreamItem(held);
    if (creamId) {
      if (!ss.item.creamLayers) ss.item.creamLayers = [];
      if (ss.item.creamLayers.length >= 3) {
        playSfx('error');
        floatText(cx, st.y - 16, 'Máximo 3 cremas', '#f29f74');
        return false;
      }
      ss.pendingMod = { kind: 'cream', id: creamId, color: CREAM_TYPES[creamId] };
      ss.workDuration = getBalance('pipeTime', 1.15);
      ss.working = true;
      ss.progress = 0;
      ss.pulse = 0.85;
      p.heldItem = heldT === 'bowl' ? makeItem('dirty_bowl') : null;
      playSfx('pipe');
      return true;
    }

    // Aplicar cobertura / topping
    var topId = isToppingItem(held);
    if (topId) {
      if (!ss.item.toppings) ss.item.toppings = [];
      if (ss.item.toppings.indexOf(topId) !== -1) {
        playSfx('error');
        return false;
      }
      ss.pendingMod = { kind: 'topping', id: topId, color: TOPPING_TYPES[topId] };
      ss.workDuration = getBalance('toppingTime', 0.65);
      ss.working = true;
      ss.progress = 0;
      ss.pulse = 0.85;
      p.heldItem = null;
      playSfx('place');
      return true;
    }

    // Recoger directamente en plato o caja si es base horneada sin envase
    if ((heldT === 'plate' || heldT === 'box') && !isAssembledDish(ss.item)) {
      p.heldItem = packIntoContainer(ss.item, heldT);
      ss.item = null;
      ss.pulse = 0.9;
      playSfx('pickup');
      return true;
    }

    // Aviso si trae fresa entera
    if (normType(held) === 'strawberry') {
      playSfx('error');
      floatText(cx, st.y - 16, 'Pícala en mármol primero', '#f7c27c');
      return false;
    }

    // Recoger con manos vacías
    if (!held) {
      p.heldItem = ss.item;
      ss.item = null;
      ss.pulse = 0.85;
      playSfx('pickup');
      return true;
    }

    playSfx('error');
    return false;
  }

  function interactPlates(state, st, ss) {
    var p = state.player;
    var held = p.heldItem;
    var heldT = rawType(held);
    var cx = st.x + st.w * 0.5;

    if (!held) {
      if (ss.count > 0) {
        ss.count -= 1;
        p.heldItem = makeItem('plate');
        ss.pulse = 0.9;
        playSfx('pickup');
        return true;
      }
      playSfx('error');
      floatText(cx, st.y - 14, '¡Lava platos!', '#f0746b');
      return false;
    }

    if (heldT === 'plate') {
      ss.count += 1;
      p.heldItem = null;
      ss.pulse = 0.7;
      playSfx('place');
      return true;
    }

    if (isBakedBase(held)) {
      if (ss.count <= 0) {
        playSfx('error');
        floatText(cx, st.y - 14, '¡Lava platos!', '#f0746b');
        return false;
      }
      ss.count -= 1;
      p.heldItem = packIntoContainer(held, 'plate');
      ss.pulse = 1;
      playSfx('place');
      return true;
    }

    playSfx('error');
    return false;
  }

  function interactBoxes(state, st, ss) {
    var p = state.player;
    var held = p.heldItem;
    var heldT = rawType(held);

    if (!held) {
      p.heldItem = makeItem('box');
      ss.pulse = 0.9;
      playSfx('pickup');
      return true;
    }

    if (heldT === 'box') {
      p.heldItem = null;
      ss.pulse = 0.7;
      playSfx('place');
      return true;
    }

    if (isBakedBase(held)) {
      p.heldItem = packIntoContainer(held, 'box');
      ss.pulse = 1;
      playSfx('place');
      return true;
    }

    if (isAssembledDish(held) && held.container === 'plate') {
      p.heldItem = packIntoContainer(held, 'box');
      returnCleanPlate(state, 1);
      ss.pulse = 1;
      playSfx('place');
      floatText(p.x, p.y - 54, 'Empacado en caja', '#fff3c4');
      return true;
    }

    playSfx('error');
    return false;
  }

  function interactDirtyRack(state, st, ss) {
    var p = state.player;
    var held = p.heldItem;

    if (!held && ss.items.length > 0) {
      p.heldItem = ss.items.shift();
      ss.pulse = 0.85;
      playSfx('pickup');
      return true;
    }

    if (isDirtyItem(held)) {
      ss.items.push(held);
      p.heldItem = null;
      ss.pulse = 0.85;
      playSfx('place');
      return true;
    }

    playSfx('error');
    return false;
  }

  function interactSink(state, st, ss) {
    var p = state.player;
    var held = p.heldItem;
    var heldT = rawType(held);

    if (ss.working) return false;

    if (isDirtyItem(held)) {
      ss.dirtyQueue.push(held);
      p.heldItem = null;
      ss.pulse = 0.9;
      playSfx('place');
      return true;
    }

    if (heldT === 'bowl' && held.state === 'empty') {
      ss.cleanBowls += 1;
      p.heldItem = null;
      ss.pulse = 0.8;
      playSfx('place');
      return true;
    }

    if (!held) {
      if (!ss.washingItem && ss.dirtyQueue.length > 0) {
        ss.washingItem = ss.dirtyQueue.shift();
        ss.progress = 0;
        ss.working = true;
        ss.pulse = 0.85;
        playSfx('wash');
        return true;
      }
      if (ss.washingItem) {
        ss.working = true;
        ss.pulse = 0.85;
        playSfx('wash');
        return true;
      }
      if (ss.cleanBowls > 0) {
        ss.cleanBowls -= 1;
        p.heldItem = makeEmptyBowl();
        ss.pulse = 0.85;
        playSfx('pickup');
        return true;
      }
    }

    playSfx('error');
    return false;
  }

  function interactTrash(state, st, ss) {
    var p = state.player;
    var held = p.heldItem;
    if (!held) return false;
    var heldT = rawType(held);
    var cx = st.x + st.w * 0.5;

    ss.lidOpen = 1;
    ss.dropAnim = 1;
    ss.dropColor = getItemColor(held);
    ss.pulse = 1;

    if (heldT === 'bowl' && (held.ingredients.length > 0 || held.result)) {
      p.heldItem = makeItem('dirty_bowl');
      floatText(cx, st.y - 12, 'Bowl vaciado', '#e6d6bc');
    } else if (isAssembledDish(held) && held.container === 'plate') {
      p.heldItem = makeItem('dirty_plate');
      floatText(cx, st.y - 12, 'Postre descartado', '#e6d6bc');
    } else {
      p.heldItem = null;
    }

    playSfx('trash');
    emitParticles('smoke', cx, st.y + 18, 4, '#a89f94');
    return true;
  }

  function interactServe(state, st, ss) {
    var p = state.player;
    var held = p.heldItem;
    var cx = st.x + st.w * 0.5;

    if (!isAssembledDish(held)) {
      playSfx('error');
      floatText(cx, st.y - 16, isBakedBase(held) ? 'Usa plato o caja' : 'Prepara un postre', '#f7c27c');
      return false;
    }

    var res = null;
    if (P.customers && typeof P.customers.tryDeliver === 'function') {
      res = P.customers.tryDeliver(state, held, st);
    } else if (P.orders && typeof P.orders.tryDeliver === 'function') {
      res = P.orders.tryDeliver(state, held, st);
    } else {
      res = defaultTryDeliver(state, held);
    }

    ss.pulse = 1;
    if (res && res.ok) {
      p.heldItem = null;
      ss.bellTimer = 0.72;
      ss.displayItem = held;
      ss.displayTimer = 1.45;
      playSfx('bell');
      emitParticles('burst', cx, st.y + 6, '#f7d56a', 12, 85);
      return true;
    }

    playSfx('error');
    floatText(cx, st.y - 16, (res && res.reason) || 'Pedido no coincide', '#f0746b');
    return false;
  }

  function interact(state) {
    if (!state || state.phase !== 'playing') return false;
    ensureStationStates(state, false);
    var id = state.nearestStationId || findNearestStation(state);
    if (!id) return false;
    var st = cfg.STATION_MAP && cfg.STATION_MAP[id];
    if (!st) return false;
    var ss = state.stationStates[id];
    if (!ss) return false;

    if (st.type === 'pantry') return interactPantry(state, st, ss);
    if (st.type === 'mixer') return interactMixer(state, st, ss);
    if (st.type === 'oven') return interactOven(state, st, ss);
    if (st.type === 'marble') return interactMarble(state, st, ss);
    if (st.type === 'decorate') return interactDecorate(state, st, ss);
    if (st.type === 'plates') return interactPlates(state, st, ss);
    if (st.type === 'boxes') return interactBoxes(state, st, ss);
    if (st.type === 'dirty_rack') return interactDirtyRack(state, st, ss);
    if (st.type === 'sink') return interactSink(state, st, ss);
    if (st.type === 'trash') return interactTrash(state, st, ss);
    if (st.type === 'serve') return interactServe(state, st, ss);
    return false;
  }

  // --- Actualización continua por frame ---

  function update(state, dt) {
    if (!state) return;
    ensureStationStates(state, false);

    var p = state.player;
    if ((p.ovenMittTimer || 0) > 0) {
      p.ovenMittTimer = Math.max(0, p.ovenMittTimer - dt);
    }

    var stations = cfg.STATIONS || [];
    var activeAnim = null;
    var maxH = getBalance('ovenMaxHeatProgress', 1);
    var bakeRate = getBalance('ovenBakeRate', maxH / 16.5);
    var mixDur = getBalance('mixTime', 2.4);
    var washDur = getBalance('washTime', 1.8);

    for (var i = 0; i < stations.length; i++) {
      var st = stations[i];
      var ss = state.stationStates[st.id];
      if (!ss) continue;
      var cx = st.x + st.w * 0.5;
      var near = isPlayerNearStation(p, st);

      // Animaciones táctiles generales
      if (ss.pulse > 0) ss.pulse = Math.max(0, ss.pulse - dt * 4.2);

      if (st.type === 'trash') {
        if (ss.lidOpen > 0) ss.lidOpen = Math.max(0, ss.lidOpen - dt * 2.8);
        if (ss.dropAnim > 0) ss.dropAnim = Math.max(0, ss.dropAnim - dt * 2.6);
      }

      if (st.type === 'serve') {
        if (ss.bellTimer > 0) ss.bellTimer = Math.max(0, ss.bellTimer - dt);
        if (ss.displayTimer > 0) {
          ss.displayTimer = Math.max(0, ss.displayTimer - dt);
          if (ss.displayTimer <= 0) ss.displayItem = null;
        }
      }

      if (state.phase !== 'playing') continue;

      // Horno: cocción y alertas térmicas
      if (st.type === 'oven' && ss.item) {
        ss.heat = Math.min(maxH, ss.heat + bakeRate * dt);
        var q = getBakeQuality(ss.heat);

        if (q === 'perfect' && ss.warnedQuality !== 'perfect' && ss.warnedQuality !== 'overcooked' && ss.warnedQuality !== 'burnt') {
          ss.warnedQuality = 'perfect';
          playSfx('oven_ready');
          emitParticles('sparkle', cx, st.y - 4, '#f7d56a', 9);
          floatText(cx, st.y - 36, '¡LISTO!', '#9df084');
        } else if (q === 'overcooked' && ss.warnedQuality !== 'overcooked' && ss.warnedQuality !== 'burnt') {
          ss.warnedQuality = 'overcooked';
          playSfx('oven_warn');
          emitParticles('steam', cx, st.y - 4, 5);
          floatText(cx, st.y - 36, '¡Se pasa!', '#f5ad54');
        } else if (q === 'burnt' && ss.warnedQuality !== 'burnt') {
          ss.warnedQuality = 'burnt';
          playSfx('oven_burn');
          addShake(state, 4.5, 0.25);
          emitParticles('smoke', cx, st.y - 6, 9, '#3d332f');
          floatText(cx, st.y - 36, '¡QUEMADO!', '#f06a60');
        } else if (q === 'burnt' && Math.random() < dt * 4.5) {
          emitParticles('smoke', cx, st.y - 8, 1, '#4a3d37');
        } else if (q === 'perfect' && Math.random() < dt * 2.2) {
          emitParticles('sparkle', cx + (Math.random() - 0.5) * 32, st.y + 8, '#ffefb0', 1);
        }
      }

      // Batidora: sigue avanzando más lento si te alejas, rápido si ayudas cerca
      if (st.type === 'mixer' && ss.working && ss.bowl) {
        var mSpeed = near && !p.heldItem ? 1.0 : 0.62;
        ss.progress += (dt / mixDur) * mSpeed;
        if (near && !p.heldItem) {
          activeAnim = { type: 'mix' };
        }
        if (ss.progress >= 1) {
          ss.progress = 0;
          ss.working = false;
          ss.bowl.state = 'mixed';
          ss.bowl.result = ss.bowl.pendingResult || resolveMixResult(ss.bowl.ingredients);
          delete ss.bowl.pendingResult;
          ss.pulse = 1;
          playSfx('ding');
          emitParticles('sparkle', cx, st.y + 8, '#fff2ba', 7);
          floatText(cx, st.y - 18, itemLabel(ss.bowl.result) + ' listo', '#b8eb9b');
        }
      }

      // Mármol: amasar/estirar croissant/tartaleta o picar ingredientes
      if (st.type === 'marble' && ss.working) {
        if (near && !p.heldItem) {
          var mDur = ss.workDuration || 1.8;
          ss.progress += dt / mDur;
          activeAnim = { type: ss.workMode === 'chop' ? 'chop' : 'roll' };
          if (ss.progress >= 1) {
            ss.progress = 0;
            ss.working = false;
            ss.item = makeItem(ss.pendingResult);
            delete ss.pendingResult;
            ss.pulse = 1;
            playSfx('ding');
            emitParticles('burst', cx, st.y + 8, '#fff4da', 6, 46);
            floatText(cx, st.y - 16, itemLabel(ss.item), '#fff2c4');
          }
        }
      }

      // Decoración: mangueado de crema y colocación de toppings
      if (st.type === 'decorate' && ss.working && ss.pendingMod) {
        if (near && !p.heldItem) {
          var dDur = ss.workDuration || 1.0;
          ss.progress += dt / dDur;
          activeAnim = { type: 'pipe', color: ss.pendingMod.color };
          if (ss.progress >= 1) {
            ss.progress = 0;
            ss.working = false;
            if (ss.pendingMod.kind === 'cream') {
              ss.item.creamLayers.push(ss.pendingMod.id);
            } else {
              ss.item.toppings.push(ss.pendingMod.id);
            }
            var addedName = itemLabel(ss.pendingMod.id);
            ss.pendingMod = null;
            ss.pulse = 1;
            playSfx('ding');
            emitParticles('sparkle', cx, st.y + 8, '#ffdce8', 6);
            floatText(cx, st.y - 16, '+ ' + addedName, '#ffd9e6');
          }
        }
      }

      // Lavaplatos: espuma y reposición de platos/bowls limpios
      if (st.type === 'sink' && ss.working && ss.washingItem) {
        if (near && !p.heldItem) {
          ss.progress += dt / washDur;
          activeAnim = { type: 'wash' };
          if (Math.random() < dt * 7) {
            emitParticles('sparkle', cx + (Math.random() - 0.5) * 28, st.y + 10, '#dcf4ff', 1);
          }
          if (ss.progress >= 1) {
            ss.progress = 0;
            var finished = rawType(ss.washingItem);
            ss.washingItem = null;
            ss.working = false;
            ss.pulse = 1;
            playSfx('ding');
            if (finished === 'dirty_bowl') {
              ss.cleanBowls += 1;
              floatText(cx, st.y - 18, '+1 Bowl limpio', '#9de0f7');
            } else {
              returnCleanPlate(state, 1);
              floatText(cx, st.y - 18, '+1 Plato limpio', '#9de0f7');
            }
            // Encadenar siguiente pieza sucia si el chef sigue ahí
            if (ss.dirtyQueue.length > 0) {
              ss.washingItem = ss.dirtyQueue.shift();
              ss.working = true;
              playSfx('wash');
            }
          }
        }
      }
    }

    // Asignar animación del chef y actualizar foco [E]
    p.actionAnim = activeAnim;
    state.nearestStationId = state.phase === 'playing' ? findNearestStation(state) : null;
    state.interactPrompt = state.nearestStationId
      ? getStationPrompt(state, cfg.STATION_MAP[state.nearestStationId])
      : '';
  }

  P.stations = {
    resetStations: resetStations,
    ensureStationStates: ensureStationStates,
    findNearestStation: findNearestStation,
    getStationPrompt: getStationPrompt,
    addDirtyDish: addDirtyDish,
    interact: interact,
    update: update,
    resolveMixResult: resolveMixResult
  };
})(window.Patisserie);