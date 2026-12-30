window.Patisserie = window.Patisserie || {};

(function (P) {
  'use strict';

  var cfg = P.config;
  var nextUid = 1;

  function uid(prefix) {
    nextUid += 1;
    return (prefix || 'it') + '_' + nextUid;
  }

  function createEmptyBowl() {
    return {
      id: uid('bowl'),
      type: 'bowl',
      state: 'empty',
      ingredients: [],
      output: null,
      servings: 0,
      maxServings: 1,
      dirty: false
    };
  }

  function createItem(type, extra) {
    var item;
    if (type === 'bowl' || type === 'bowl_clean') {
      item = createEmptyBowl();
    } else if (type === 'bowl_dirty') {
      item = {
        id: uid('bwld'),
        type: 'bowl_dirty',
        state: 'dirty',
        ingredients: [],
        output: null,
        servings: 0,
        maxServings: 1,
        dirty: true
      };
    } else if (type === 'assembled_dish') {
      item = {
        id: uid('dish'),
        type: 'assembled_dish',
        container: 'plate',
        baseId: null,
        bakeQuality: null,
        creamLayers: [],
        toppings: []
      };
    } else {
      item = {
        id: uid(type),
        type: type
      };
    }

    if (extra) {
      var keys = Object.keys(extra);
      for (var i = 0; i < keys.length; i++) {
        var k = keys[i];
        item[k] = Array.isArray(extra[k]) ? extra[k].slice() : extra[k];
      }
    }
    return item;
  }

  function getBakeQuality(heat) {
    var t = cfg.BALANCE.bakeThresholds;
    if (heat < t.raw) return 'raw';
    if (heat < t.baking) return 'baking';
    if (heat < t.perfect) return 'perfect';
    if (heat < t.overcooked) return 'overcooked';
    return 'burnt';
  }

  function getBakeQualityLabel(quality) {
    if (quality === 'raw') return 'crudo';
    if (quality === 'baking') return 'horneando';
    if (quality === 'perfect') return 'perfecto';
    if (quality === 'overcooked') return 'pasado';
    if (quality === 'burnt') return 'quemado';
    return '';
  }

  function getCreamShortLabel(creamId) {
    if (creamId === 'cream_strawberry') return 'C. Frutilla';
    if (creamId === 'cream_choco') return 'Ganache';
    return 'Chantilly';
  }

  function getToppingShortLabel(toppingId) {
    if (toppingId === 'powder_sugar') return 'Az. flor';
    if (toppingId === 'sprinkles') return 'Chispas';
    if (toppingId === 'strawberry_sliced') return 'Frutillas';
    if (toppingId === 'choco_shavings') return 'Virutas';
    return toppingId;
  }

  function describeItem(item) {
    if (!item) return 'Manos libres';

    if (item.type === 'bowl') {
      if (item.state === 'empty') return 'Bowl limpio';
      if (item.state === 'ingredients') {
        var names = [];
        for (var i = 0; i < item.ingredients.length; i++) {
          var ingDef = cfg.ITEM_DEFS[item.ingredients[i]];
          names.push(ingDef ? ingDef.shortName : item.ingredients[i]);
        }
        return 'Bowl: ' + names.join(' + ');
      }
      if (item.state === 'mixed') {
        var outDef = cfg.ITEM_DEFS[item.output];
        var label = outDef ? outDef.shortName : 'Mezcla';
        if (item.maxServings > 1) {
          return 'Bowl: ' + label + ' (' + item.servings + '/' + item.maxServings + ')';
        }
        return 'Bowl: ' + label;
      }
    }

    if (item.type === 'assembled_dish') {
      var wrap = item.container === 'box' ? 'Caja' : 'Plato';
      if (!item.baseId) return wrap + ' vacía';
      var recipe = P.recipes.RECIPES[item.baseId];
      var parts = [recipe ? recipe.shortName : item.baseId];
      if (item.bakeQuality) {
        parts[0] += ' (' + getBakeQualityLabel(item.bakeQuality) + ')';
      }
      if (item.creamLayers && item.creamLayers.length > 0) {
        var cLabel = getCreamShortLabel(item.creamLayers[0]);
        parts.push(item.creamLayers.length > 1 ? 'x2 ' + cLabel : cLabel);
      }
      if (item.toppings && item.toppings.length > 0) {
        for (var j = 0; j < item.toppings.length; j++) {
          parts.push(getToppingShortLabel(item.toppings[j]));
        }
      }
      return wrap + ': ' + parts.join(' + ');
    }

    var def = cfg.ITEM_DEFS[item.type];
    var baseLabel = def ? def.name : item.type;
    if (item.bakeQuality && (def && def.category === 'baked')) {
      return baseLabel + ' (' + getBakeQualityLabel(item.bakeQuality) + ')';
    }
    return baseLabel;
  }

  function createPlayer() {
    var sp = cfg.WORLD.spawnPlayer;
    return {
      x: sp.x,
      y: sp.y,
      vx: 0,
      vy: 0,
      facing: sp.facing || 'up',
      dirX: 0,
      dirY: -1,
      heldItem: null,
      moving: false,
      walkPhase: 0,
      blinkTimer: 2.6,
      blinking: false,
      stress: 0,
      squashX: 1,
      squashY: 1,
      dashTimer: 0,
      dashCooldown: 0,
      dashDirX: 0,
      dashDirY: -1,
      ovenMittTimer: 0,
      stepDustTimer: 0,
      actionAnim: {
        type: null,
        timer: 0,
        duration: 0,
        progress: 0,
        stationId: null,
        color: null
      }
    };
  }

  function createInitialStationStates() {
    var map = {};
    var stations = cfg.STATIONS;
    for (var i = 0; i < stations.length; i++) {
      var st = stations[i];
      if (st.type === 'mixer') {
        map[st.id] = {
          hasBowl: true,
          bowl: createEmptyBowl(),
          progress: 0,
          working: false,
          pulse: 0,
          wobble: 0
        };
      } else if (st.type === 'oven') {
        map[st.id] = {
          slotIndex: st.slotIndex || 0,
          item: null,
          heat: 0,
          bakeTime: 10,
          bakeQuality: 'raw',
          doorOpen: 0,
          ringAlerted: false,
          burnAlerted: false,
          smokeTimer: 0,
          sparkleTimer: 0,
          pulse: 0
        };
      } else if (st.type === 'sink') {
        map[st.id] = {
          dirtyQueue: [],
          washingItem: null,
          progress: 0,
          working: false,
          cleanBowls: Math.max(0, cfg.BALANCE.initialBowls - 2),
          bubbleTimer: 0,
          pulse: 0
        };
      } else if (st.type === 'marble') {
        map[st.id] = {
          mode: st.mode || 'croissant',
          item: null,
          progress: 0,
          working: false,
          pulse: 0
        };
      } else if (st.type === 'decorate') {
        map[st.id] = {
          item: null,
          progress: 0,
          working: false,
          pulse: 0
        };
      } else if (st.type === 'plates') {
        map[st.id] = {
          count: cfg.BALANCE.initialCleanPlates,
          maxCount: cfg.BALANCE.initialCleanPlates,
          pulse: 0
        };
      } else if (st.type === 'boxes') {
        map[st.id] = {
          count: 99,
          infinite: true,
          pulse: 0
        };
      } else if (st.type === 'dirty_rack') {
        map[st.id] = {
          items: [],
          pendingReturns: [],
          pulse: 0
        };
      } else if (st.type === 'serve') {
        map[st.id] = {
          displayItem: null,
          displayTimer: 0,
          bellTimer: 0,
          pulse: 0
        };
      } else if (st.type === 'trash') {
        map[st.id] = {
          lidOpen: 0,
          dropAnim: 0,
          dropColor: '#d9c5a0',
          pulse: 0
        };
      } else {
        map[st.id] = {
          pulse: 0
        };
      }
    }
    return map;
  }

  var state = {
    phase: 'title', // 'title' | 'playing' | 'paused' | 'day_summary' | 'gameover'
    activeModal: null, // null | 'recipes' | 'controls'
    worldTime: 0,

    // Jornada actual
    day: 1,
    dayConfig: cfg.getDayConfig(1),
    timeElapsed: 0,
    dayDuration: cfg.getDayConfig(1).duration,
    rushHourTriggered: false,
    dayEnding: false,

    // Economía y progresión
    money: 0,
    totalEarned: 0,
    totalServed: 0,
    totalPerfect: 0,
    bestComboAllTime: 0,
    reputation: cfg.BALANCE.maxReputation,
    combo: 0,
    comboTimer: 0,
    gameOverReason: '',

    // Estadísticas del día
    dayStats: {
      earned: 0,
      tips: 0,
      served: 0,
      perfect: 0,
      lost: 0,
      rejected: 0,
      bestCombo: 0
    },

    // Retroalimentación visual / HUD
    bannerText: '',
    bannerTimer: 0,
    shakeTime: 0,
    shakeDuration: 0.1,
    shakeIntensity: 0,
    hitStopTimer: 0,
    bellPulse: 0,
    nearestStationId: null,
    interactPrompt: '',
    hudDirty: true,

    // Entidades
    player: createPlayer(),
    stationStates: createInitialStationStates(),
    customers: [],
    nextCustomerId: 1,
    spawnTimer: 2.0
  };

  function resetDayStats() {
    state.dayStats = {
      earned: 0,
      tips: 0,
      served: 0,
      perfect: 0,
      lost: 0,
      rejected: 0,
      bestCombo: 0
    };
  }

  function startDay(dayNumber) {
    var d = Math.max(1, Math.floor(dayNumber || 1));
    state.day = d;
    state.dayConfig = cfg.getDayConfig(d);
    state.dayDuration = state.dayConfig.duration;
    state.timeElapsed = 0;
    state.rushHourTriggered = false;
    state.dayEnding = false;
    state.combo = 0;
    state.comboTimer = 0;
    state.nearestStationId = null;
    state.interactPrompt = '';
    state.player = createPlayer();
    state.stationStates = createInitialStationStates();
    state.customers = [];
    state.spawnTimer = 1.8;
    resetDayStats();
    state.phase = 'playing';
    state.activeModal = null;
    state.hudDirty = true;

    if (state.dayConfig.newUnlock && P.recipes.RECIPES[state.dayConfig.newUnlock]) {
      var r = P.recipes.RECIPES[state.dayConfig.newUnlock];
      triggerBanner('Día ' + d + ' · ¡Nueva receta: ' + r.shortName + '!', 3.6);
    } else {
      triggerBanner('Día ' + d + ' · Meta: $' + state.dayConfig.goal, 2.8);
    }
  }

  function resetRun() {
    state.money = 0;
    state.totalEarned = 0;
    state.totalServed = 0;
    state.totalPerfect = 0;
    state.bestComboAllTime = 0;
    state.reputation = cfg.BALANCE.maxReputation;
    state.gameOverReason = '';
    state.shakeTime = 0;
    state.shakeIntensity = 0;
    state.hitStopTimer = 0;
    state.bellPulse = 0;
    state.bannerText = '';
    state.bannerTimer = 0;
    startDay(1);
  }

  function setPhase(nextPhase) {
    state.phase = nextPhase;
    state.hudDirty = true;
  }

  function triggerShake(intensity, duration) {
    var dur = Math.max(0.05, duration || 0.16);
    var amt = Math.max(1, intensity || 4);
    if (amt >= state.shakeIntensity || state.shakeTime <= 0.02) {
      state.shakeIntensity = amt;
      state.shakeDuration = dur;
      state.shakeTime = dur;
    }
  }

  function triggerBanner(text, duration) {
    state.bannerText = text || '';
    state.bannerTimer = duration || 2.6;
    state.hudDirty = true;
  }

  function addMoney(amount, isTip) {
    var val = Math.round(amount || 0);
    if (val <= 0) return;
    state.money += val;
    state.totalEarned += val;
    state.dayStats.earned += val;
    if (isTip) {
      state.dayStats.tips += val;
    }
    state.hudDirty = true;
  }

  function addReputation(delta) {
    var maxRep = cfg.BALANCE.maxReputation;
    state.reputation = Math.max(0, Math.min(maxRep, state.reputation + (delta || 0)));
    state.hudDirty = true;
    return state.reputation;
  }

  function advanceCombo() {
    state.combo += 1;
    state.comboTimer = cfg.BALANCE.comboTimeout;
    if (state.combo > state.dayStats.bestCombo) {
      state.dayStats.bestCombo = state.combo;
    }
    if (state.combo > state.bestComboAllTime) {
      state.bestComboAllTime = state.combo;
    }
    state.hudDirty = true;
    return state.combo;
  }

  function breakCombo() {
    if (state.combo > 0) {
      state.combo = 0;
      state.comboTimer = 0;
      state.hudDirty = true;
    }
  }

  function getComboMultiplier() {
    if (state.combo <= 1) return 1;
    var bonus = Math.min(cfg.BALANCE.maxComboBonus, (state.combo - 1) * 0.08);
    return 1 + bonus;
  }

  function queueDirtyPlateReturn(delay) {
    var rack = state.stationStates.dirty_rack;
    if (!rack) return;
    rack.pendingReturns.push({
      timer: typeof delay === 'number' ? delay : cfg.BALANCE.dirtyReturnDelay
    });
  }

  function triggerPlayerAction(type, duration, stationId, color) {
    var anim = state.player.actionAnim;
    anim.type = type;
    anim.duration = duration || 0.28;
    anim.timer = anim.duration;
    anim.progress = 0;
    anim.stationId = stationId || null;
    anim.color = color || null;
  }

  function bumpPlayerSquash(sx, sy) {
    state.player.squashX = sx;
    state.player.squashY = sy;
  }

  function pulseStation(stationId, amount) {
    var s = state.stationStates[stationId];
    if (s) {
      s.pulse = Math.max(s.pulse || 0, amount || 1);
    }
  }

  function getStationState(stationId) {
    return state.stationStates[stationId] || null;
  }

  function countPlatesInWorld() {
    var count = 0;
    var st = state.stationStates;
    var platesSt = st.plates_stack;
    if (platesSt) count += platesSt.count;
    var rack = st.dirty_rack;
    if (rack) count += rack.items.length + rack.pendingReturns.length;
    var sink = st.sink;
    if (sink) {
      if (sink.washingItem === 'plate_dirty') count += 1;
      for (var i = 0; i < sink.dirtyQueue.length; i++) {
        if (sink.dirtyQueue[i] === 'plate_dirty') count += 1;
      }
    }
    var pItem = state.player.heldItem;
    if (pItem && (pItem.type === 'plate_clean' || pItem.type === 'plate_dirty' || (pItem.type === 'assembled_dish' && pItem.container === 'plate'))) {
      count += 1;
    }
    var keys = Object.keys(st);
    for (var j = 0; j < keys.length; j++) {
      var obj = st[keys[j]];
      if (obj && obj.item && (obj.item.type === 'plate_clean' || obj.item.type === 'plate_dirty' || (obj.item.type === 'assembled_dish' && obj.item.container === 'plate'))) {
        count += 1;
      }
    }
    return count;
  }

  function tickFeedback(dt) {
    state.worldTime += dt;

    if (state.shakeTime > 0) {
      state.shakeTime = Math.max(0, state.shakeTime - dt);
      if (state.shakeTime === 0) state.shakeIntensity = 0;
    }

    if (state.bellPulse > 0) {
      state.bellPulse = Math.max(0, state.bellPulse - dt * 2.4);
    }

    if (state.bannerTimer > 0) {
      state.bannerTimer = Math.max(0, state.bannerTimer - dt);
      if (state.bannerTimer === 0) {
        state.bannerText = '';
        state.hudDirty = true;
      }
    }

    // Decaimiento suave de squash & stretch
    var p = state.player;
    var k = Math.min(1, dt * 14);
    p.squashX += (1 - p.squashX) * k;
    p.squashY += (1 - p.squashY) * k;

    // Parpadeo natural del chef
    p.blinkTimer -= dt;
    if (p.blinking) {
      if (p.blinkTimer <= 0) {
        p.blinking = false;
        p.blinkTimer = 2.4 + Math.random() * 2.8;
      }
    } else if (p.blinkTimer <= 0) {
      p.blinking = true;
      p.blinkTimer = 0.12;
    }

    if (p.ovenMittTimer > 0) {
      p.ovenMittTimer = Math.max(0, p.ovenMittTimer - dt);
    }

    // Animación transitoria de acción del chef
    if (p.actionAnim.timer > 0) {
      p.actionAnim.timer = Math.max(0, p.actionAnim.timer - dt);
      p.actionAnim.progress = p.actionAnim.duration > 0
        ? 1 - (p.actionAnim.timer / p.actionAnim.duration)
        : 1;
      if (p.actionAnim.timer === 0) {
        p.actionAnim.type = null;
      }
    }

    // Decaimiento de pulsos y tapas de estaciones
    var ids = Object.keys(state.stationStates);
    for (var i = 0; i < ids.length; i++) {
      var st = state.stationStates[ids[i]];
      if (st.pulse > 0) {
        st.pulse = Math.max(0, st.pulse - dt * 3.8);
      }
      if (typeof st.lidOpen === 'number' && st.lidOpen > 0) {
        st.lidOpen = Math.max(0, st.lidOpen - dt * 2.2);
      }
      if (typeof st.dropAnim === 'number' && st.dropAnim > 0) {
        st.dropAnim = Math.max(0, st.dropAnim - dt * 2.4);
      }
      if (typeof st.bellTimer === 'number' && st.bellTimer > 0) {
        st.bellTimer = Math.max(0, st.bellTimer - dt * 1.6);
      }
      if (typeof st.displayTimer === 'number' && st.displayTimer > 0) {
        st.displayTimer = Math.max(0, st.displayTimer - dt);
        if (st.displayTimer === 0) st.displayItem = null;
      }
      if (typeof st.wobble === 'number' && st.wobble > 0) {
        st.wobble = Math.max(0, st.wobble - dt * 3.5);
      }
    }

    // Temporizador de racha solo en partida activa
    if (state.phase === 'playing' && state.combo > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) {
        breakCombo();
      }
    }
  }

  function getClockFormatted() {
    var totalMinutes = 8 * 60 + Math.floor((state.timeElapsed / Math.max(1, state.dayDuration)) * (11 * 60));
    var hh = Math.floor(totalMinutes / 60);
    var mm = totalMinutes % 60;
    return (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm;
  }

  P.state = {
    data: state,
    uid: uid,
    createEmptyBowl: createEmptyBowl,
    createItem: createItem,
    getBakeQuality: getBakeQuality,
    getBakeQualityLabel: getBakeQualityLabel,
    getCreamShortLabel: getCreamShortLabel,
    getToppingShortLabel: getToppingShortLabel,
    describeItem: describeItem,
    startDay: startDay,
    resetRun: resetRun,
    setPhase: setPhase,
    triggerShake: triggerShake,
    triggerBanner: triggerBanner,
    addMoney: addMoney,
    addReputation: addReputation,
    advanceCombo: advanceCombo,
    breakCombo: breakCombo,
    getComboMultiplier: getComboMultiplier,
    queueDirtyPlateReturn: queueDirtyPlateReturn,
    triggerPlayerAction: triggerPlayerAction,
    bumpPlayerSquash: bumpPlayerSquash,
    pulseStation: pulseStation,
    getStationState: getStationState,
    countPlatesInWorld: countPlatesInWorld,
    tickFeedback: tickFeedback,
    getClockFormatted: getClockFormatted
  };
})(window.Patisserie);