window.Patisserie = window.Patisserie || {};

(function (P) {
  'use strict';

  var CANVAS = {
    width: 1280,
    height: 720,
    maxDt: 0.05
  };

  var COLORS = {
    // Paredes y carpintería
    wallTop: '#f3e8d2',
    wallSage: '#829c85',
    wallSageDark: '#647d67',
    wallTrim: '#d8b46d',
    woodBase: '#6f4b33',
    woodMid: '#9a6b44',
    woodLight: '#c59565',
    woodHighlight: '#dfb583',

    // Piso cocina (ajedrez suave cálido / terrazo)
    tileLight: '#f4ead8',
    tileAlt: '#e6d7bd',
    tileGrout: '#d4c2a4',
    tileSpeckA: 'rgba(176, 132, 92, 0.22)',
    tileSpeckB: 'rgba(116, 138, 118, 0.18)',

    // Piso salón clientes (roble miel)
    loungeWoodA: '#b88656',
    loungeWoodB: '#a97748',
    loungeWoodC: '#c59666',
    loungeGrout: 'rgba(68, 41, 22, 0.28)',

    // Mármol y metales
    marbleBase: '#fbf9f4',
    marbleVein: '#cfd5d8',
    marbleShadow: '#d8d3c8',
    brass: '#d7a240',
    brassLight: '#f4d27d',
    copper: '#c87c4b',
    copperDark: '#8b4e29',
    steel: '#4b4d52',
    steelLight: '#7b7f86',
    steelDark: '#2c2d31',

    // Horno e iluminación cálida
    ovenGlowCore: '#ffdfa0',
    ovenGlowMid: '#ff9638',
    ovenGlowEdge: '#c84b1a',
    glassTint: 'rgba(208, 236, 245, 0.34)',
    glassGlare: 'rgba(255, 255, 255, 0.52)',

    // Estados de paciencia y horneado
    patienceHigh: '#6ea862',
    patienceMid: '#e4b33d',
    patienceLow: '#c94c42',
    bakeRaw: '#f5e8c8',
    bakeBaking: '#e8b970',
    bakePerfect: '#cf8230',
    bakeOver: '#874c24',
    bakeBurnt: '#2c2321',

    // Resaltado interactivo
    highlightGold: '#f7ce68',
    shadowContact: 'rgba(38, 23, 14, 0.28)'
  };

  var PALETTE_SKIN = ['#f9dcc4', '#f1c29b', '#e2a87c', '#c68658', '#9b6440', '#704429'];
  var PALETTE_HAIR = ['#2e1d16', '#4a2e1f', '#6d452b', '#a86b38', '#d39c57', '#7b2f2a', '#4d4a4c', '#c8c3bd'];
  var PALETTE_OUTFITS = {
    regular: ['#5d7a8c', '#7b8c6e', '#b56e5c', '#8b6f8e', '#587d76', '#c48f4d'],
    hurried: ['#3a4e63', '#49525c', '#9e4742', '#3d5f5b'],
    celebrating: ['#c96d83', '#d4a149', '#6e9c8c', '#8b6bb0', '#d17b54'],
    critic: ['#2f2a30', '#422c34', '#2c3a3e']
  };

  var BALANCE = {
    playerSpeed: 235,
    dashSpeed: 560,
    dashDuration: 0.16,
    dashCooldown: 0.9,
    interactRadius: 76,
    holdAutoRepeat: 0.12,

    // Tiempos de preparación (segundos)
    mixTime: 2.1,
    rollTime: 1.15,
    shapeTime: 0.95,
    chopTime: 1.05,
    pipeTime: 0.6,
    washTime: 1.85,

    // Raciones y capacidad
    bowlCreamServings: 2,
    initialBowls: 3,
    initialCleanPlates: 6,
    maxDirtyPlates: 6,
    maxQueue: 4,

    // Curva térmica normalizada del horno (0 -> 1.85)
    bakeThresholds: {
      raw: 0.34,
      baking: 0.85,
      perfect: 1.26,
      overcooked: 1.60,
      burnt: 1.60
    },
    ovenMaxHeatProgress: 1.85,

    // Economía y reputación
    maxReputation: 5,
    comboTimeout: 28,
    maxComboBonus: 0.4,
    speedTipMaxRatio: 0.35,
    rushHourStart: 0.72,

    // Tiempos del cliente
    dirtyReturnDelay: 2.6,
    happyExitTime: 0.9,
    angryExitTime: 0.8
  };

  var CUSTOMER_ARCHETYPES = {
    regular: {
      id: 'regular',
      label: 'Regular',
      patienceMult: 1.0,
      speed: 92,
      tipMult: 1.0,
      repGain: 0.15,
      repLoss: 0.75,
      modifierChance: 0.32,
      maxModifiers: 1,
      badgeColor: '#6f8a73',
      acceptsImperfect: true,
      wantsQuick: false,
      wantsShowpiece: false,
      prop: 'none'
    },
    hurried: {
      id: 'hurried',
      label: 'Apurado',
      patienceMult: 0.68,
      speed: 138,
      tipMult: 1.45,
      repGain: 0.2,
      repLoss: 0.75,
      modifierChance: 0.28,
      maxModifiers: 1,
      badgeColor: '#c46a3f',
      acceptsImperfect: true,
      wantsQuick: true,
      wantsShowpiece: false,
      prop: 'briefcase'
    },
    celebrating: {
      id: 'celebrating',
      label: 'Celebrando',
      patienceMult: 1.28,
      speed: 82,
      tipMult: 1.35,
      repGain: 0.25,
      repLoss: 0.85,
      modifierChance: 0.78,
      maxModifiers: 2,
      badgeColor: '#b56a88',
      acceptsImperfect: false,
      wantsQuick: false,
      wantsShowpiece: true,
      prop: 'balloon'
    },
    critic: {
      id: 'critic',
      label: 'Crítico VIP',
      patienceMult: 0.92,
      speed: 86,
      tipMult: 2.0,
      repGain: 0.5,
      repLoss: 1.5,
      modifierChance: 0.65,
      maxModifiers: 2,
      badgeColor: '#b9861f',
      acceptsImperfect: false,
      wantsQuick: false,
      wantsShowpiece: true,
      prop: 'notebook'
    }
  };

  var DAYS = [
    {
      day: 1,
      duration: 115,
      goal: 420,
      unlockedRecipes: ['croissant', 'cupcake'],
      newUnlock: null,
      maxConcurrent: 3,
      spawnMin: 12,
      spawnMax: 17,
      basePatience: 68,
      archetypeWeights: { regular: 0.65, hurried: 0.28, celebrating: 0.07, critic: 0.0 }
    },
    {
      day: 2,
      duration: 125,
      goal: 680,
      unlockedRecipes: ['croissant', 'cupcake', 'tartlet'],
      newUnlock: 'tartlet',
      maxConcurrent: 3,
      spawnMin: 10.5,
      spawnMax: 15,
      basePatience: 64,
      archetypeWeights: { regular: 0.48, hurried: 0.27, celebrating: 0.18, critic: 0.07 }
    },
    {
      day: 3,
      duration: 135,
      goal: 980,
      unlockedRecipes: ['croissant', 'cupcake', 'tartlet', 'choco_cake'],
      newUnlock: 'choco_cake',
      maxConcurrent: 4,
      spawnMin: 9.5,
      spawnMax: 13.8,
      basePatience: 61,
      archetypeWeights: { regular: 0.36, hurried: 0.24, celebrating: 0.24, critic: 0.16 }
    },
    {
      day: 4,
      duration: 140,
      goal: 1340,
      unlockedRecipes: ['croissant', 'cupcake', 'tartlet', 'choco_cake'],
      newUnlock: null,
      maxConcurrent: 4,
      spawnMin: 8.2,
      spawnMax: 12.2,
      basePatience: 56,
      archetypeWeights: { regular: 0.3, hurried: 0.26, celebrating: 0.24, critic: 0.2 }
    },
    {
      day: 5,
      duration: 150,
      goal: 1760,
      unlockedRecipes: ['croissant', 'cupcake', 'tartlet', 'choco_cake'],
      newUnlock: null,
      maxConcurrent: 4,
      spawnMin: 7.4,
      spawnMax: 10.8,
      basePatience: 52,
      archetypeWeights: { regular: 0.24, hurried: 0.26, celebrating: 0.25, critic: 0.25 }
    }
  ];

  function getDayConfig(dayNumber) {
    var d = Math.max(1, Math.floor(dayNumber || 1));
    if (d <= DAYS.length) {
      return DAYS[d - 1];
    }
    var extra = d - DAYS.length;
    return {
      day: d,
      duration: 150,
      goal: 1760 + extra * 420,
      unlockedRecipes: ['croissant', 'cupcake', 'tartlet', 'choco_cake'],
      newUnlock: null,
      maxConcurrent: 4,
      spawnMin: Math.max(5.5, 7.4 - extra * 0.35),
      spawnMax: Math.max(8.2, 10.8 - extra * 0.4),
      basePatience: Math.max(42, 52 - extra * 2),
      archetypeWeights: { regular: 0.22, hurried: 0.26, celebrating: 0.24, critic: 0.28 }
    };
  }

  var WORLD = {
    wallBottomY: 162,
    kitchenTopY: 164,
    kitchenBottomY: 508,
    counterFrontY: 568,
    loungeTopY: 576,
    kitchenBounds: {
      minX: 74,
      maxX: 1206,
      minY: 168,
      maxY: 502
    },
    spawnPlayer: { x: 640, y: 454, facing: 'up' },
    barriers: [
      { x: 56, y: 508, w: 118, h: 60 },
      { x: 1106, y: 508, w: 118, h: 60 }
    ]
  };

  var QUEUE_SLOTS = [
    { x: 472, y: 634 },
    { x: 590, y: 634 },
    { x: 708, y: 634 },
    { x: 826, y: 634 }
  ];

  var DOORS = {
    entry: { x: 1164, y: 748, standX: 1126, standY: 660 },
    exitRight: { x: 1170, y: 748 },
    exitLeft: { x: 126, y: 748 }
  };

  // Definición de estaciones con geometría sin solapamientos y pasillos amplios
  var STATIONS = [
    // --- Fila trasera (y: 164, h: 62) ---
    {
      id: 'pantry_flour',
      type: 'pantry',
      label: 'Harina',
      actionHint: 'Tomar Harina',
      yields: 'flour',
      accent: '#f0e4ce',
      x: 78, y: 164, w: 86, h: 62,
      ix: 121, iy: 248, facing: 'up'
    },
    {
      id: 'pantry_eggs',
      type: 'pantry',
      label: 'Huevos',
      actionHint: 'Tomar Huevos',
      yields: 'eggs',
      accent: '#f3d497',
      x: 168, y: 164, w: 86, h: 62,
      ix: 211, iy: 248, facing: 'up'
    },
    {
      id: 'pantry_butter_sugar',
      type: 'pantry',
      label: 'Mant./Azúcar',
      actionHint: 'Mantequilla y Azúcar',
      yields: 'butter_sugar',
      accent: '#f6df8f',
      x: 258, y: 164, w: 94, h: 62,
      ix: 305, iy: 248, facing: 'up'
    },
    {
      id: 'pantry_dough',
      type: 'pantry',
      label: 'Masa Base',
      actionHint: 'Tomar Masa',
      yields: 'dough',
      accent: '#e9cfa4',
      x: 356, y: 164, w: 90, h: 62,
      ix: 401, iy: 248, facing: 'up'
    },
    {
      id: 'mixer_1',
      type: 'mixer',
      label: 'Batido 1',
      actionHint: 'Batir',
      accent: '#9db4a1',
      x: 472, y: 164, w: 108, h: 62,
      ix: 526, iy: 248, facing: 'up'
    },
    {
      id: 'mixer_2',
      type: 'mixer',
      label: 'Batido 2',
      actionHint: 'Batir',
      accent: '#9db4a1',
      x: 584, y: 164, w: 108, h: 62,
      ix: 638, iy: 248, facing: 'up'
    },
    {
      id: 'oven_1',
      type: 'oven',
      slotIndex: 0,
      label: 'Horno Izq.',
      actionHint: 'Hornear',
      accent: '#d98143',
      x: 718, y: 164, w: 118, h: 62,
      ix: 777, iy: 248, facing: 'up'
    },
    {
      id: 'oven_2',
      type: 'oven',
      slotIndex: 1,
      label: 'Horno Der.',
      actionHint: 'Hornear',
      accent: '#d98143',
      x: 840, y: 164, w: 118, h: 62,
      ix: 899, iy: 248, facing: 'up'
    },
    {
      id: 'sink',
      type: 'sink',
      label: 'Lavaplatos',
      actionHint: 'Lavar',
      accent: '#7aa9bd',
      x: 984, y: 164, w: 124, h: 62,
      ix: 1046, iy: 248, facing: 'up'
    },
    {
      id: 'trash',
      type: 'trash',
      label: 'Basurero',
      actionHint: 'Desechar',
      accent: '#8d5b4c',
      x: 1122, y: 164, w: 78, h: 62,
      ix: 1161, iy: 248, facing: 'up'
    },

    // --- Pared izquierda (Despensa fresca) ---
    {
      id: 'pantry_strawberry',
      type: 'pantry',
      label: 'Frutillas',
      actionHint: 'Tomar Frutillas',
      yields: 'strawberry',
      accent: '#db5c6a',
      x: 74, y: 266, w: 84, h: 66,
      ix: 178, iy: 299, facing: 'left'
    },
    {
      id: 'pantry_chocolate',
      type: 'pantry',
      label: 'Chocolate',
      actionHint: 'Tomar Chocolate',
      yields: 'chocolate',
      accent: '#6f4632',
      x: 74, y: 342, w: 84, h: 66,
      ix: 178, iy: 375, facing: 'left'
    },
    {
      id: 'pantry_cream',
      type: 'pantry',
      label: 'Crema',
      actionHint: 'Tomar Crema',
      yields: 'cream',
      accent: '#fdf4e2',
      x: 74, y: 418, w: 84, h: 66,
      ix: 178, iy: 451, facing: 'left'
    },

    // --- Pared derecha (Acabados y platos) ---
    {
      id: 'pantry_powder_sugar',
      type: 'pantry',
      label: 'Azúcar Flor',
      actionHint: 'Azúcar Flor',
      yields: 'powder_sugar',
      accent: '#eef3f7',
      x: 1122, y: 266, w: 84, h: 66,
      ix: 1102, iy: 299, facing: 'right'
    },
    {
      id: 'pantry_sprinkles',
      type: 'pantry',
      label: 'Chispas',
      actionHint: 'Tomar Chispas',
      yields: 'sprinkles',
      accent: '#e28cb5',
      x: 1122, y: 342, w: 84, h: 66,
      ix: 1102, iy: 375, facing: 'right'
    },
    {
      id: 'plates_stack',
      type: 'plates',
      label: 'Platos',
      actionHint: 'Tomar Plato',
      yields: 'plate_clean',
      accent: '#e9ecee',
      x: 1122, y: 418, w: 84, h: 66,
      ix: 1102, iy: 451, facing: 'right'
    },

    // --- Isla central de mármol (Y-sorting real) ---
    {
      id: 'marble_1',
      type: 'marble',
      mode: 'croissant',
      label: 'Mármol: Croissant',
      actionHint: 'Estirar / Picar',
      accent: '#d9b26f',
      x: 338, y: 334, w: 120, h: 66,
      ix: 398, iy: 422, facing: 'up'
    },
    {
      id: 'marble_2',
      type: 'marble',
      mode: 'tartlet',
      label: 'Mármol: Tartaleta',
      actionHint: 'Moldear / Picar',
      accent: '#cb7b63',
      x: 462, y: 334, w: 120, h: 66,
      ix: 522, iy: 422, facing: 'up'
    },
    {
      id: 'decorate_1',
      type: 'decorate',
      label: 'Decorar 1',
      actionHint: 'Decorar',
      accent: '#c98899',
      x: 604, y: 334, w: 114, h: 66,
      ix: 661, iy: 422, facing: 'up'
    },
    {
      id: 'decorate_2',
      type: 'decorate',
      label: 'Decorar 2',
      actionHint: 'Decorar',
      accent: '#c98899',
      x: 722, y: 334, w: 114, h: 66,
      ix: 779, iy: 422, facing: 'up'
    },
    {
      id: 'boxes_stack',
      type: 'boxes',
      label: 'Cajas',
      actionHint: 'Tomar Caja',
      yields: 'box_clean',
      accent: '#91a88e',
      x: 840, y: 334, w: 102, h: 66,
      ix: 891, iy: 422, facing: 'up'
    },

    // --- Vitrina frontal y mostrador de entrega ---
    {
      id: 'display_left',
      type: 'display',
      label: 'Vitrina',
      actionHint: '',
      nonInteractive: true,
      accent: '#d9b56a',
      x: 174, y: 508, w: 286, h: 60,
      ix: 317, iy: 486, facing: 'down'
    },
    {
      id: 'serve_1',
      type: 'serve',
      label: 'Entrega',
      actionHint: 'Entregar',
      accent: '#e2b54f',
      x: 460, y: 508, w: 180, h: 60,
      ix: 550, iy: 486, facing: 'down'
    },
    {
      id: 'serve_2',
      type: 'serve',
      label: 'Entrega',
      actionHint: 'Entregar',
      accent: '#e2b54f',
      x: 640, y: 508, w: 180, h: 60,
      ix: 730, iy: 486, facing: 'down'
    },
    {
      id: 'dirty_rack',
      type: 'dirty_rack',
      label: 'Loza Sucia',
      actionHint: 'Retirar Sucia',
      accent: '#9c8b7e',
      x: 820, y: 508, w: 112, h: 60,
      ix: 876, iy: 486, facing: 'down'
    },
    {
      id: 'display_right',
      type: 'display',
      label: 'Vitrina',
      actionHint: '',
      nonInteractive: true,
      accent: '#d9b56a',
      x: 932, y: 508, w: 174, h: 60,
      ix: 1019, iy: 486, facing: 'down'
    }
  ];

  var STATION_MAP = {};
  for (var i = 0; i < STATIONS.length; i++) {
    STATION_MAP[STATIONS[i].id] = STATIONS[i];
  }

  // Catálogo maestro de ítems e ingredientes
  var ITEM_DEFS = {
    // Ingredientes crudos
    flour: { id: 'flour', name: 'Harina', shortName: 'Harina', category: 'raw', color: '#f5ede0' },
    eggs: { id: 'eggs', name: 'Huevos', shortName: 'Huevos', category: 'raw', color: '#f4d493' },
    butter_sugar: { id: 'butter_sugar', name: 'Mantequilla y azúcar', shortName: 'Mant./Az.', category: 'raw', color: '#f6de87' },
    dough: { id: 'dough', name: 'Masa base', shortName: 'Masa', category: 'raw', color: '#e6ca9b' },
    strawberry: { id: 'strawberry', name: 'Frutilla entera', shortName: 'Frutilla', category: 'raw', color: '#d84f60' },
    chocolate: { id: 'chocolate', name: 'Barra de chocolate', shortName: 'Chocolate', category: 'raw', color: '#5e3824' },
    cream: { id: 'cream', name: 'Crema líquida', shortName: 'Crema', category: 'raw', color: '#fcf4e3' },
    powder_sugar: { id: 'powder_sugar', name: 'Azúcar flor', shortName: 'Az. Flor', category: 'topping', color: '#f6f8fa' },
    sprinkles: { id: 'sprinkles', name: 'Chispas de colores', shortName: 'Chispas', category: 'topping', color: '#e688b0' },

    // Procesados en mármol
    dough_sheet: { id: 'dough_sheet', name: 'Masa estirada', shortName: 'Estirada', category: 'prep', color: '#ecd5ac' },
    croissant_raw: { id: 'croissant_raw', name: 'Croissant crudo', shortName: 'Crois. crudo', category: 'raw_baked', bakeTime: 9.0, yieldsBaked: 'baked_croissant', color: '#edd4a2' },
    tart_base_raw: { id: 'tart_base_raw', name: 'Base de tartaleta', shortName: 'Base cruda', category: 'raw_baked', bakeTime: 11.2, yieldsBaked: 'baked_tart_base', color: '#ebd09a' },
    strawberry_sliced: { id: 'strawberry_sliced', name: 'Rodajas de frutilla', shortName: 'Frut. rod.', category: 'topping', color: '#e04f62' },
    choco_shavings: { id: 'choco_shavings', name: 'Virutas de chocolate', shortName: 'Virutas', category: 'topping', color: '#53301f' },

    // Mezclas batidas en bowl
    batter_vanilla: { id: 'batter_vanilla', name: 'Masa de cupcake', shortName: 'Masa cupc.', category: 'batter', bakeTime: 10.5, yieldsBaked: 'baked_cupcake', color: '#f7e4b5' },
    batter_choco: { id: 'batter_choco', name: 'Masa de torta choco', shortName: 'Masa choco', category: 'batter', bakeTime: 13.0, yieldsBaked: 'baked_cake', color: '#6b3f28' },
    cream_vanilla: { id: 'cream_vanilla', name: 'Crema chantilly', shortName: 'C. Vainilla', category: 'cream', color: '#fff8ea' },
    cream_strawberry: { id: 'cream_strawberry', name: 'Crema de frutilla', shortName: 'C. Frutilla', category: 'cream', color: '#f3a6b8' },
    cream_choco: { id: 'cream_choco', name: 'Ganache de chocolate', shortName: 'C. Choco', category: 'cream', color: '#583220' },

    // Contenedores
    bowl_clean: { id: 'bowl_clean', name: 'Bowl limpio', shortName: 'Bowl', category: 'container', color: '#c4d2d6' },
    bowl_dirty: { id: 'bowl_dirty', name: 'Bowl sucio', shortName: 'Bowl sucio', category: 'dirty', color: '#9c836e' },
    plate_clean: { id: 'plate_clean', name: 'Plato limpio', shortName: 'Plato', category: 'container', color: '#f4f6f7' },
    plate_dirty: { id: 'plate_dirty', name: 'Plato sucio', shortName: 'Plato sucio', category: 'dirty', color: '#b59d88' },
    box_clean: { id: 'box_clean', name: 'Caja para llevar', shortName: 'Caja', category: 'container', color: '#e5d4bb' },

    // Bases horneadas
    baked_croissant: { id: 'baked_croissant', name: 'Croissant horneado', shortName: 'Croissant', category: 'baked', recipeId: 'croissant', isHot: true, color: '#d48d3a' },
    baked_cupcake: { id: 'baked_cupcake', name: 'Cupcake horneado', shortName: 'Cupcake', category: 'baked', recipeId: 'cupcake', isHot: true, color: '#d9a45c' },
    baked_tart_base: { id: 'baked_tart_base', name: 'Tartaleta horneada', shortName: 'Tartaleta', category: 'baked', recipeId: 'tartlet', isHot: true, color: '#cf9348' },
    baked_cake: { id: 'baked_cake', name: 'Bizcocho de chocolate', shortName: 'Bizcocho', category: 'baked', recipeId: 'choco_cake', isHot: true, color: '#57301d' },

    // Plato o caja armada
    assembled_dish: { id: 'assembled_dish', name: 'Postre emplatado', shortName: 'Postre', category: 'dish', color: '#e7b36a' }
  };

  var CONTROLS = {
    up: ['KeyW', 'ArrowUp'],
    down: ['KeyS', 'ArrowDown'],
    left: ['KeyA', 'ArrowLeft'],
    right: ['KeyD', 'ArrowRight'],
    interact: ['KeyE', 'Space'],
    dash: ['ShiftLeft', 'ShiftRight'],
    pause: ['KeyP', 'Escape']
  };

  P.config = {
    CANVAS: CANVAS,
    COLORS: COLORS,
    PALETTE_SKIN: PALETTE_SKIN,
    PALETTE_HAIR: PALETTE_HAIR,
    PALETTE_OUTFITS: PALETTE_OUTFITS,
    BALANCE: BALANCE,
    CUSTOMER_ARCHETYPES: CUSTOMER_ARCHETYPES,
    DAYS: DAYS,
    getDayConfig: getDayConfig,
    WORLD: WORLD,
    QUEUE_SLOTS: QUEUE_SLOTS,
    DOORS: DOORS,
    STATIONS: STATIONS,
    STATION_MAP: STATION_MAP,
    ITEM_DEFS: ITEM_DEFS,
    CONTROLS: CONTROLS
  };
})(window.Patisserie);