window.Patisserie = window.Patisserie || {};

(function (P) {
  'use strict';

  var cfg = P.config;

  // --- Puentes seguros hacia audio, partículas y personajes ---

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
    var dur = duration || 0.22;
    if ((intensity || 0) >= (state.shakeIntensity || 0) || (state.shakeTime || 0) <= 0) {
      state.shakeIntensity = intensity || 3.5;
      state.shakeDuration = dur;
      state.shakeTime = dur;
    }
  }

  function toast(msg, kind) {
    if (P.ui && typeof P.ui.showToast === 'function') {
      P.ui.showToast(msg, kind);
    }
  }

  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  // --- Catálogos base (con respaldo si config.js usa otros nombres) ---

  var BASE_DEFS = {
    croissant: {
      id: 'croissant',
      name: 'Croissant',
      price: 24,
      creams: ['cream_vanilla', 'cream_choco'],
      toppings: ['powder_sugar', 'choco_shavings'],
      allowPlain: true
    },
    cupcake: {
      id: 'cupcake',
      name: 'Cupcake',
      price: 28,
      creams: ['cream_vanilla', 'cream_strawberry', 'cream_choco'],
      toppings: ['sprinkles', 'powder_sugar', 'strawberry_sliced'],
      allowPlain: false
    },
    tartlet: {
      id: 'tartlet',
      name: 'Tartaleta',
      price: 36,
      creams: ['cream_vanilla', 'cream_strawberry'],
      toppings: ['strawberry_sliced', 'powder_sugar'],
      allowPlain: false
    },
    choco_cake: {
      id: 'choco_cake',
      name: 'Torta Choco',
      price: 44,
      creams: ['cream_choco', 'cream_vanilla', 'cream_strawberry'],
      toppings: ['choco_shavings', 'strawberry_sliced', 'sprinkles'],
      allowPlain: false
    }
  };

  var ARCHETYPES = {
    regular: {
      id: 'regular',
      label: 'Habitual',
      color: '#6f8a73',
      patienceMult: 1.0,
      tipMult: 1.0,
      speed: 96,
      boxChance: 0.25,
      repPenaltyFactor: 1
    },
    hurried: {
      id: 'hurried',
      label: 'Apurado',
      color: '#c9783e',
      patienceMult: 0.66,
      tipMult: 1.25,
      speed: 132,
      boxChance: 0.78,
      repPenaltyFactor: 1
    },
    celebrating: {
      id: 'celebrating',
      label: 'Celebración',
      color: '#c96b88',
      patienceMult: 1.12,
      tipMult: 1.35,
      speed: 92,
      boxChance: 0.35,
      repPenaltyFactor: 1
    },
    critic: {
      id: 'critic',
      label: 'Crítico VIP',
      color: '#b88628',
      patienceMult: 0.84,
      tipMult: 1.75,
      speed: 88,
      boxChance: 0.05,
      repPenaltyFactor: 2
    }
  };

  var CREAM_NAMES = {
    cream_vanilla: 'Vainilla',
    cream_strawberry: 'Fresa',
    cream_choco: 'Choco'
  };

  var TOPPING_NAMES = {
    powder_sugar: 'Azúcar glas',
    sprinkles: 'Chispas',
    strawberry_sliced: 'Fresa picada',
    choco_shavings: 'Viruta choco'
  };

  var DAY_DEFS = [
    {
      day: 1,
      title: 'Mañana tranquila',
      duration: 115,
      goal: 110,
      maxCustomers: 3,
      spawnMin: 9.5,
      spawnMax: 13.5,
      basePatience: 64,
      recipes: ['croissant', 'cupcake'],
      maxCreams: 1,
      maxToppings: 1,
      allowBox: false,
      weights: { regular: 80, hurried: 20, celebrating: 0, critic: 0 }
    },
    {
      day: 2,
      title: 'Hora del té',
      duration: 125,
      goal: 190,
      maxCustomers: 4,
      spawnMin: 8.0,
      spawnMax: 12.0,
      basePatience: 60,
      recipes: ['croissant', 'cupcake', 'tartlet'],
      maxCreams: 1,
      maxToppings: 1,
      allowBox: true,
      weights: { regular: 52, hurried: 24, celebrating: 24, critic: 0 }
    },
    {
      day: 3,
      title: 'Dulce bullicio',
      duration: 135,
      goal: 290,
      maxCustomers: 4,
      spawnMin: 7.0,
      spawnMax: 10.5,
      basePatience: 56,
      recipes: ['croissant', 'cupcake', 'tartlet', 'choco_cake'],
      maxCreams: 2,
      maxToppings: 1,
      allowBox: true,
      weights: { regular: 44, hurried: 22, celebrating: 22, critic: 12 }
    },
    {
      day: 4,
      title: 'Tarde de gala',
      duration: 145,
      goal: 400,
      maxCustomers: 5,
      spawnMin: 6.2,
      spawnMax: 9.5,
      basePatience: 53,
      recipes: ['croissant', 'cupcake', 'tartlet', 'choco_cake'],
      maxCreams: 2,
      maxToppings: 2,
      allowBox: true,
      weights: { regular: 34, hurried: 24, celebrating: 26, critic: 16 }
    },
    {
      day: 5,
      title: 'Gran crítica Maison Dorée',
      duration: 155,
      goal: 520,
      maxCustomers: 5,
      spawnMin: 5.4,
      spawnMax: 8.6,
      basePatience: 50,
      recipes: ['croissant', 'cupcake', 'tartlet', 'choco_cake'],
      maxCreams: 3,
      maxToppings: 2,
      allowBox: true,
      weights: { regular: 28, hurried: 24, celebrating: 26, critic: 22 }
    }
  ];

  function getDayCount() {
    if (cfg.DAYS && cfg.DAYS.length) return cfg.DAYS.length;
    return DAY_DEFS.length;
  }

  function getDayConfig(dayNum) {
    var d = Math.max(1, dayNum || 1);
    var idx = Math.min(d - 1, DAY_DEFS.length - 1);
    var base = DAY_DEFS[idx];
    if (cfg.DAYS && cfg.DAYS[d - 1]) {
      var ext = cfg.DAYS[d - 1];
      return {
        day: d,
        title: ext.title || base.title,
        duration: ext.duration || base.duration,
        goal: ext.goal || ext.target || base.goal,
        maxCustomers: ext.maxCustomers || base.maxCustomers,
        spawnMin: ext.spawnMin || base.spawnMin,
        spawnMax: ext.spawnMax || base.spawnMax,
        basePatience: ext.basePatience || base.basePatience,
        recipes: ext.recipes || base.recipes,
        maxCreams: ext.maxCreams != null ? ext.maxCreams : base.maxCreams,
        maxToppings: ext.maxToppings != null ? ext.maxToppings : base.maxToppings,
        allowBox: ext.allowBox != null ? ext.allowBox : base.allowBox,
        weights: ext.weights || base.weights
      };
    }
    return base;
  }

  // --- Posiciones del salón alineadas con draw-world.js ---

  function getLoungeSlots() {
    var W = (cfg.CANVAS && cfg.CANVAS.width) || 1280;
    var H = (cfg.CANVAS && cfg.CANVAS.height) || 720;
    var counterFrontY = (cfg.WORLD && cfg.WORLD.counterFrontY) || 548;
    var slotY = clamp(counterFrontY + 62, 608, H - 76);
    var aisleY = clamp(slotY + 42, slotY + 26, H - 42);
    var xs = [458, 554, 650, 746, 842];
    var slots = [];
    for (var i = 0; i < xs.length; i++) {
      slots.push({ x: xs[i], y: slotY });
    }
    return {
      slots: slots,
      aisleY: aisleY,
      doorX: Math.min(W - 86, 1166),
      doorY: H + 34
    };
  }

  // --- Inicialización / escala de reputación ---

  function isHundredRepScale(state) {
    if (state.maxReputation && state.maxReputation > 10) return true;
    if (!state.maxReputation && (state.reputation || 0) > 10) return true;
    return false;
  }

  function makeEmptyDayStats() {
    return {
      served: 0,
      perfect: 0,
      lost: 0,
      revenue: 0,
      tips: 0,
      bestCombo: 0,
      criticsServed: 0
    };
  }

  function ensureCustomerState(state) {
    if (!state.customers) state.customers = [];
    if (state.customerSeq == null) state.customerSeq = 1;
    if (state.orderSeq == null) state.orderSeq = 1;
    if (state.spawnTimer == null) state.spawnTimer = 2.0;
    if (state.combo == null) state.combo = 0;
    if (state.coins == null) state.coins = 0;
    if (state.score == null) state.score = 0;
    if (state.tipsTotal == null) state.tipsTotal = 0;
    if (state.servedCount == null) state.servedCount = 0;
    if (state.lostCount == null) state.lostCount = 0;
    if (state.perfectCount == null) state.perfectCount = 0;
    if (state.day == null) state.day = 1;
    if (state.maxReputation == null) {
      state.maxReputation = (state.reputation && state.reputation > 10) ? 100 : 5;
    }
    if (state.reputation == null) {
      state.reputation = state.maxReputation;
    }
    if (!state.dayStats) {
      state.dayStats = makeEmptyDayStats();
    }
    var dc = getDayConfig(state.day);
    if (!state.dayDuration) state.dayDuration = dc.duration;
    if (!state.dayGoal) state.dayGoal = dc.goal;
    if (state.stress == null) state.stress = 0;
  }

  function resetDay(state, dayNum) {
    if (dayNum != null) state.day = Math.max(1, dayNum);
    var dc = getDayConfig(state.day);
    state.customers = [];
    state.spawnTimer = 1.6;
    state.combo = 0;
    state.timeElapsed = 0;
    state.dayDuration = dc.duration;
    state.dayGoal = dc.goal;
    state.dayTitle = dc.title;
    state.dayStats = makeEmptyDayStats();
    state.dayResult = null;
    state.stress = 0;
    if (state.player) state.player.stress = 0;
    if (state.maxReputation == null) state.maxReputation = 5;
    state.reputation = state.maxReputation;
    if (P.ui && typeof P.ui.clearTickets === 'function') {
      P.ui.clearTickets();
    }
  }

  // --- Generación de arquetipo y pedido ---

  function pickArchetype(dayCfg) {
    var w = dayCfg.weights;
    var keys = ['regular', 'hurried', 'celebrating', 'critic'];
    var total = 0;
    for (var i = 0; i < keys.length; i++) {
      total += w[keys[i]] || 0;
    }
    if (total <= 0) return 'regular';
    var roll = Math.random() * total;
    var acc = 0;
    for (var j = 0; j < keys.length; j++) {
      acc += w[keys[j]] || 0;
      if (roll <= acc) return keys[j];
    }
    return 'regular';
  }

  function generateOrder(state, dayCfg, archId) {
    var pool = dayCfg.recipes || ['croissant', 'cupcake'];
    if (archId === 'hurried') {
      var fast = pool.filter(function (id) { return id === 'croissant' || id === 'cupcake'; });
      if (fast.length > 0) pool = fast;
    } else if (archId === 'critic') {
      var prestige = pool.filter(function (id) { return id === 'tartlet' || id === 'choco_cake'; });
      if (prestige.length > 0) pool = prestige;
    }

    var baseId = pick(pool);
    var def = BASE_DEFS[baseId] || BASE_DEFS.croissant;

    // Contenedor: plato o caja
    var arch = ARCHETYPES[archId] || ARCHETYPES.regular;
    var container = (dayCfg.allowBox && Math.random() < arch.boxChance) ? 'box' : 'plate';

    // Capas de crema (0 a dayCfg.maxCreams)
    var creamLayers = [];
    var maxCr = dayCfg.maxCreams;
    var wantCreams = 0;
    if (archId === 'celebrating') {
      wantCreams = Math.min(maxCr, Math.max(1, maxCr >= 2 && Math.random() < 0.6 ? 2 : 1));
    } else if (archId === 'critic') {
      wantCreams = Math.min(maxCr, Math.max(1, maxCr >= 2 ? 2 : 1));
    } else if (archId === 'hurried') {
      wantCreams = def.allowPlain && Math.random() < 0.55 ? 0 : Math.min(1, maxCr);
    } else {
      wantCreams = def.allowPlain && Math.random() < 0.42 ? 0 : (maxCr >= 2 && Math.random() < 0.28 ? 2 : 1);
    }
    if (baseId === 'croissant' && archId !== 'celebrating' && Math.random() < 0.58) {
      wantCreams = 0;
    }

    for (var c = 0; c < wantCreams; c++) {
      creamLayers.push(pick(def.creams));
    }

    // Coberturas / toppings
    var toppings = [];
    var maxTop = dayCfg.maxToppings;
    var availTops = def.toppings.slice();
    var wantTops = 0;
    if (archId === 'celebrating' || archId === 'critic') {
      wantTops = Math.min(maxTop, maxTop >= 2 && Math.random() < 0.55 ? 2 : 1);
    } else if (archId === 'hurried') {
      wantTops = Math.random() < 0.45 ? 1 : 0;
    } else {
      wantTops = Math.random() < 0.68 ? 1 : 0;
    }

    for (var t = 0; t < wantTops && availTops.length > 0; t++) {
      var pickIdx = Math.floor(Math.random() * availTops.length);
      toppings.push(availTops.splice(pickIdx, 1)[0]);
    }

    var basePrice = def.price + creamLayers.length * 7 + toppings.length * 6;
    if (archId === 'critic') basePrice += 12;

    var seq = state.orderSeq++;
    return {
      id: seq,
      type: 'assembled_dish',
      baseId: baseId,
      baseName: def.name,
      container: container,
      bakeQuality: 'perfect',
      creamLayers: creamLayers,
      toppings: toppings,
      basePrice: basePrice
    };
  }

  function findFreeSlotIndex(state, maxSlots) {
    var used = {};
    for (var i = 0; i < state.customers.length; i++) {
      var c = state.customers[i];
      if (c && c.state !== 'leaving' && c.slotIndex != null) {
        used[c.slotIndex] = true;
      }
    }
    var limit = Math.min(maxSlots || 4, 5);
    for (var s = 0; s < limit; s++) {
      if (!used[s]) return s;
    }
    return -1;
  }

  function countActiveCustomers(state) {
    var n = 0;
    for (var i = 0; i < state.customers.length; i++) {
      if (state.customers[i] && state.customers[i].state !== 'leaving') n++;
    }
    return n;
  }

  function spawnCustomer(state, forcedArchId) {
    ensureCustomerState(state);
    var dayCfg = getDayConfig(state.day);
    var slotIdx = findFreeSlotIndex(state, dayCfg.maxCustomers);
    if (slotIdx < 0) return null;

    var geo = getLoungeSlots();
    var target = geo.slots[slotIdx];
    var archId = forcedArchId || pickArchetype(dayCfg);
    var arch = ARCHETYPES[archId] || ARCHETYPES.regular;
    var order = generateOrder(state, dayCfg, archId);
    var maxPat = Math.round(dayCfg.basePatience * arch.patienceMult + order.creamLayers.length * 5 + order.toppings.length * 3);

    var app = (P.drawChars && typeof P.drawChars.randomAppearance === 'function')
      ? P.drawChars.randomAppearance(archId)
      : { skin: '#f2c39d', hair: '#4d2f20', hairStyle: 'short', outfit: arch.color, pants: '#3a4650', shoes: '#2c1d16', accent: '#ede3d0', glasses: false, hat: 'none', blush: 0.3 };
    app.balloonSeed = Math.random() * 10;

    var cust = {
      id: state.customerSeq++,
      archetypeId: archId,
      archetypeLabel: arch.label,
      appearance: app,
      x: geo.doorX,
      y: geo.doorY,
      targetX: target.x,
      targetY: target.y,
      aisleY: geo.aisleY,
      slotIndex: slotIdx,
      facing: 'up',
      speed: arch.speed,
      patience: maxPat,
      maxPatience: maxPat,
      state: 'entering',
      moodOverride: null,
      walkPhase: Math.random() * 6,
      blinking: false,
      blinkTimer: 2 + Math.random() * 3,
      carriedDish: null,
      order: order,
      spawnTime: state.worldTime || 0
    };

    state.customers.push(cust);
    playSfx(archId === 'critic' ? 'ding' : 'door');
    if (archId === 'critic') {
      toast('★ ¡Llegó un Crítico VIP!', 'gold');
    }
    return cust;
  }

  // --- Comparación justa de postres y entrega ---

  function sameSortedList(a, b) {
    if (a.length !== b.length) return false;
    var sa = a.slice().sort();
    var sb = b.slice().sort();
    for (var i = 0; i < sa.length; i++) {
      if (sa[i] !== sb[i]) return false;
    }
    return true;
  }

  function sameExactList(a, b) {
    if (a.length !== b.length) return false;
    for (var i = 0; i < a.length; i++) {
      if (a[i] !== b[i]) return false;
    }
    return true;
  }

  function applyReputationDelta(state, amountUnits) {
    if (isHundredRepScale(state)) {
      state.reputation = clamp(state.reputation + amountUnits * 20, 0, state.maxReputation || 100);
    } else {
      state.reputation = clamp(state.reputation + amountUnits, 0, state.maxReputation || 5);
    }
  }

  function tryDeliver(state, dish, serveStation) {
    ensureCustomerState(state);
    if (!dish || dish.type !== 'assembled_dish') {
      return { ok: false, reason: 'Prepara un postre completo' };
    }

    var sx = serveStation ? (serveStation.x + serveStation.w * 0.5) : state.player.x;
    var sy = serveStation ? serveStation.y : state.player.y - 30;

    if (dish.bakeQuality === 'burnt') {
      return { ok: false, reason: '¡Quemado! Descártalo en basura' };
    }

    var waiting = [];
    for (var i = 0; i < state.customers.length; i++) {
      var c = state.customers[i];
      if (c && c.state === 'waiting' && c.order) waiting.push(c);
    }
    if (waiting.length === 0) {
      return { ok: false, reason: 'No hay clientes esperando' };
    }

    var dCreams = dish.creamLayers || [];
    var dTops = dish.toppings || [];

    // 1. Buscar coincidencia exacta (priorizando el cliente más urgente)
    var bestCust = null;
    var bestRatio = Infinity;
    var exactCreams = true;

    for (var w = 0; w < waiting.length; w++) {
      var cu = waiting[w];
      var ord = cu.order;
      if (ord.baseId !== dish.baseId) continue;
      if (ord.container !== dish.container) continue;
      if (!sameSortedList(ord.toppings || [], dTops)) continue;
      if (!sameExactList(ord.creamLayers || [], dCreams)) continue;
      var ratio = cu.maxPatience > 0 ? (cu.patience / cu.maxPatience) : 1;
      if (ratio < bestRatio) {
        bestRatio = ratio;
        bestCust = cu;
      }
    }

    // 2. Respaldo amigable: mismas cremas en distinto orden
    if (!bestCust) {
      exactCreams = false;
      for (var w2 = 0; w2 < waiting.length; w2++) {
        var cu2 = waiting[w2];
        var ord2 = cu2.order;
        if (ord2.baseId !== dish.baseId) continue;
        if (ord2.container !== dish.container) continue;
        if (!sameSortedList(ord2.toppings || [], dTops)) continue;
        if (!sameSortedList(ord2.creamLayers || [], dCreams)) continue;
        var ratio2 = cu2.maxPatience > 0 ? (cu2.patience / cu2.maxPatience) : 1;
        if (ratio2 < bestRatio) {
          bestRatio = ratio2;
          bestCust = cu2;
        }
      }
    }

    // Mensaje claro de por qué no coincidió
    if (!bestCust) {
      var hasBase = waiting.some(function (cu) { return cu.order.baseId === dish.baseId; });
      if (!hasBase) return { ok: false, reason: 'Nadie pidió ' + (BASE_DEFS[dish.baseId] ? BASE_DEFS[dish.baseId].name : 'eso') };
      var hasContainer = waiting.some(function (cu) { return cu.order.baseId === dish.baseId && cu.order.container === dish.container; });
      if (!hasContainer) {
        return { ok: false, reason: dish.container === 'plate' ? 'El pedido va en caja' : 'El pedido va en plato' };
      }
      return { ok: false, reason: 'Revisa cremas o toppings' };
    }

    // --- Cálculo de pago, calidad, propina y combo ---
    var arch = ARCHETYPES[bestCust.archetypeId] || ARCHETYPES.regular;
    var patRatio = bestCust.maxPatience > 0 ? (bestCust.patience / bestCust.maxPatience) : 1;
    var isPerfectBake = dish.bakeQuality === 'perfect';
    var qMult = isPerfectBake ? 1.0 : (dish.bakeQuality === 'overcooked' ? 0.65 : 0.5);
    var orderMult = exactCreams ? 1.0 : 0.85;

    var basePay = Math.round(bestCust.order.basePrice * qMult * orderMult);
    var tip = 0;
    if (isPerfectBake) {
      state.combo = (state.combo || 0) + 1;
      var comboBonus = Math.min(0.6, (state.combo - 1) * 0.12);
      var rawTip = bestCust.order.basePrice * (0.14 + patRatio * 0.28 + comboBonus) * arch.tipMult;
      tip = Math.max(4, Math.round(rawTip));
      state.dayStats.perfect += 1;
      state.perfectCount += 1;
      if (bestCust.archetypeId === 'critic') {
        state.dayStats.criticsServed += 1;
        applyReputationDelta(state, 1);
      }
    } else {
      state.combo = 0;
      if (bestCust.archetypeId === 'critic') {
        applyReputationDelta(state, -1);
      }
    }

    if (state.combo > state.dayStats.bestCombo) {
      state.dayStats.bestCombo = state.combo;
    }

    var total = basePay + tip;
    state.coins += total;
    state.score += total + (isPerfectBake ? state.combo * 10 : 0);
    state.tipsTotal += tip;
    state.servedCount += 1;
    state.dayStats.served += 1;
    state.dayStats.revenue += basePay;
    state.dayStats.tips += tip;

    // Retorno automático del plato sucio al escurridor
    if (dish.container === 'plate' && P.stations && typeof P.stations.addDirtyDish === 'function') {
      P.stations.addDirtyDish(state, { type: 'dirty_plate' });
    }

    // Despedir al cliente feliz
    bestCust.state = 'leaving';
    bestCust.moodOverride = isPerfectBake ? 'happy' : 'neutral';
    bestCust.carriedDish = dish;
    bestCust.facing = 'right';

    // Retroalimentación visual y sonora
    var tagColor = isPerfectBake ? '#9af084' : '#f5c26b';
    var msg = '+$' + total + (tip > 0 ? ' (+$' + tip + ' prop.)' : '');
    floatText(sx, sy - 22, msg, tagColor);
    if (isPerfectBake) {
      floatText(bestCust.x, bestCust.y - 68, state.combo >= 3 ? '¡PERFECTO x' + state.combo + '!' : '¡Delicioso! ★', '#ffe680');
      emitParticles('sparkle', bestCust.x, bestCust.y - 44, '#ffe680', 9);
      if (bestCust.archetypeId === 'critic' || state.combo >= 3) {
        addShake(state, 3.2, 0.16);
      }
    } else {
      floatText(bestCust.x, bestCust.y - 64, dish.bakeQuality === 'overcooked' ? 'Algo pasado' : 'Poco hecho', '#f5ad54');
    }

    return { ok: true, customer: bestCust, perfect: isPerfectBake, payout: total, tip: tip };
  }

  // --- Cierre de día / Victoria / Derrota ---

  function finishDay(state) {
    ensureCustomerState(state);
    var totalDays = getDayCount();
    var earned = state.dayStats.revenue + state.dayStats.tips;
    var goal = state.dayGoal;
    var passed = earned >= goal && state.reputation > 0;
    var stars = 0;
    if (passed) {
      stars = 1;
      if (earned >= Math.round(goal * 1.25) || state.dayStats.lost === 0) stars = 2;
      if (earned >= Math.round(goal * 1.45) && state.dayStats.lost <= 1) stars = 3;
    }

    state.dayResult = {
      day: state.day,
      title: getDayConfig(state.day).title,
      passed: passed,
      stars: stars,
      goal: goal,
      earned: earned,
      revenue: state.dayStats.revenue,
      tips: state.dayStats.tips,
      served: state.dayStats.served,
      perfect: state.dayStats.perfect,
      lost: state.dayStats.lost,
      bestCombo: state.dayStats.bestCombo,
      isLastDay: state.day >= totalDays
    };

    if (!passed) {
      state.phase = 'gameover';
      playSfx('gameover');
    } else if (state.day >= totalDays) {
      state.phase = 'victory';
      playSfx('victory');
    } else {
      state.phase = 'day_end';
      playSfx('day_end');
    }
  }

  // --- Movimiento y actualización continua por frame ---

  function moveToward(c, tx, ty, dt, speed) {
    var dx = tx - c.x;
    var dy = ty - c.y;
    var dist = Math.sqrt(dx * dx + dy * dy);
    if (dist <= speed * dt || dist < 1.5) {
      c.x = tx;
      c.y = ty;
      return true;
    }
    var nx = dx / dist;
    var ny = dy / dist;
    c.x += nx * speed * dt;
    c.y += ny * speed * dt;
    if (Math.abs(nx) > Math.abs(ny)) {
      c.facing = nx > 0 ? 'right' : 'left';
    } else {
      c.facing = ny > 0 ? 'down' : 'up';
    }
    c.walkPhase += dt * (speed / 92);
    return false;
  }

  function update(state, dt) {
    ensureCustomerState(state);
    if (state.phase !== 'playing') return;

    var dayCfg = getDayConfig(state.day);
    var geo = getLoungeSlots();
    var timeLeft = Math.max(0, state.dayDuration - (state.timeElapsed || 0));

    // Spawning con ritmo dinámico (se detiene en los últimos 14s)
    if (timeLeft > 14 && countActiveCustomers(state) < dayCfg.maxCustomers) {
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0) {
        var spawned = spawnCustomer(state);
        if (spawned) {
          var progress = clamp((state.timeElapsed || 0) / Math.max(1, state.dayDuration), 0, 1);
          var rushFactor = progress > 0.3 && progress < 0.8 ? 0.82 : 1.05;
          var span = Math.max(0.5, dayCfg.spawnMax - dayCfg.spawnMin);
          state.spawnTimer = (dayCfg.spawnMin + Math.random() * span) * rushFactor;
        } else {
          state.spawnTimer = 2.0;
        }
      }
    }

    var worstUrgency = 0;

    for (var i = state.customers.length - 1; i >= 0; i--) {
      var c = state.customers[i];
      if (!c) {
        state.customers.splice(i, 1);
        continue;
      }

      // Parpadeo natural
      c.blinkTimer -= dt;
      if (c.blinkTimer <= 0) {
        c.blinking = !c.blinking;
        c.blinkTimer = c.blinking ? 0.13 : (2.6 + Math.random() * 3.2);
      }

      if (c.state === 'entering') {
        if (c.y > c.aisleY + 2) {
          moveToward(c, geo.doorX, c.aisleY, dt, c.speed);
        } else if (Math.abs(c.x - c.targetX) > 2) {
          moveToward(c, c.targetX, c.aisleY, dt, c.speed);
        } else {
          var arrived = moveToward(c, c.targetX, c.targetY, dt, c.speed * 0.9);
          if (arrived) {
            c.state = 'waiting';
            c.facing = 'up';
          }
        }
      } else if (c.state === 'waiting') {
        c.facing = 'up';
        c.patience = Math.max(0, c.patience - dt);
        var urg = 1 - (c.patience / Math.max(1, c.maxPatience));
        if (urg > worstUrgency) worstUrgency = urg;

        if (c.patience <= 0) {
          var arch = ARCHETYPES[c.archetypeId] || ARCHETYPES.regular;
          c.state = 'leaving';
          c.moodOverride = 'angry';
          c.carriedDish = null;
          state.combo = 0;
          state.lostCount += 1;
          state.dayStats.lost += 1;
          applyReputationDelta(state, -arch.repPenaltyFactor);
          playSfx('error');
          floatText(c.x, c.y - 64, c.archetypeId === 'critic' ? '¡Crítico furioso!' : '¡Se marchó!', '#f26a63');
          addShake(state, c.archetypeId === 'critic' ? 6 : 3.5, 0.25);

          if (state.reputation <= 0) {
            finishDay(state);
            return;
          }
        }
      } else if (c.state === 'leaving') {
        var leaveSpeed = c.moodOverride === 'angry' ? c.speed * 1.25 : c.speed * 1.05;
        if (Math.abs(c.x - geo.doorX) > 4 && c.y < c.aisleY - 2) {
          moveToward(c, c.x, c.aisleY, dt, leaveSpeed);
        } else if (Math.abs(c.x - geo.doorX) > 4) {
          moveToward(c, geo.doorX, c.aisleY, dt, leaveSpeed);
        } else {
          var exited = moveToward(c, geo.doorX, geo.doorY + 20, dt, leaveSpeed);
          if (exited) {
            state.customers.splice(i, 1);
          }
        }
      }
    }

    // Estrés sutil para la expresión del chef según urgencia de la fila
    var targetStress = clamp(worstUrgency * 0.9, 0, 1);
    state.stress = (state.stress || 0) + (targetStress - (state.stress || 0)) * Math.min(1, dt * 4);
    if (state.player) {
      state.player.stress = state.stress;
    }

    // Cierre automático cuando concluye la jornada
    if ((state.timeElapsed || 0) >= state.dayDuration) {
      finishDay(state);
    }
  }

  function getOrderNames() {
    return {
      bases: BASE_DEFS,
      creams: CREAM_NAMES,
      toppings: TOPPING_NAMES,
      archetypes: ARCHETYPES
    };
  }

  P.customers = {
    ensureCustomerState: ensureCustomerState,
    resetDay: resetDay,
    getDayCount: getDayCount,
    getDayConfig: getDayConfig,
    spawnCustomer: spawnCustomer,
    tryDeliver: tryDeliver,
    finishDay: finishDay,
    update: update,
    getOrderNames: getOrderNames
  };
})(window.Patisserie);