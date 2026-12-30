window.Patisserie = window.Patisserie || {};

(function (P) {
  'use strict';

  var MODIFIERS = {
    no_powder_sugar: {
      id: 'no_powder_sugar',
      name: 'Sin azúcar flor',
      shortLabel: 'Sin azúcar',
      badgeColor: '#a8524c',
      priceBonus: 0,
      icon: 'no_sugar'
    },
    strawberry_cream: {
      id: 'strawberry_cream',
      name: 'Crema de frutilla',
      shortLabel: 'C. Frutilla',
      badgeColor: '#cc5d78',
      priceBonus: 25,
      icon: 'straw_cream'
    },
    double_cream: {
      id: 'double_cream',
      name: 'Doble crema',
      shortLabel: 'x2 Crema',
      badgeColor: '#c4832c',
      priceBonus: 35,
      icon: 'double_cream'
    },
    box: {
      id: 'box',
      name: 'Para llevar en caja',
      shortLabel: 'En caja',
      badgeColor: '#5f7e60',
      priceBonus: 20,
      icon: 'box'
    }
  };

  var RECIPES = {
    croissant: {
      id: 'croissant',
      name: 'Croissant Clásico',
      shortName: 'Croissant',
      unlockDay: 1,
      basePrice: 120,
      rawBakeItem: 'croissant_raw',
      bakedItem: 'baked_croissant',
      defaultCream: [],
      defaultToppings: ['powder_sugar'],
      allowedModifiers: ['no_powder_sugar', 'box'],
      isQuick: true,
      isShowpiece: false,
      accentColor: '#d48d3a',
      steps: [
        'Masa base → Mármol: Croissant (estirar y moldear)',
        'Hornear hasta punto dorado perfecto',
        'Emplatar en plato limpio (o caja)',
        'Espolvorear azúcar flor (salvo "Sin azúcar")'
      ]
    },
    cupcake: {
      id: 'cupcake',
      name: 'Cupcake Decorado',
      shortName: 'Cupcake',
      unlockDay: 1,
      basePrice: 165,
      rawBakeItem: 'batter_vanilla',
      bakedItem: 'baked_cupcake',
      defaultCream: ['cream_vanilla'],
      defaultToppings: ['sprinkles'],
      allowedModifiers: ['strawberry_cream', 'double_cream', 'box'],
      isQuick: true,
      isShowpiece: false,
      accentColor: '#db8cb2',
      steps: [
        'Batir Harina + Huevos + Mant./Azúcar en Bowl',
        'Verter en horno hasta punto dorado perfecto',
        'Batir Crema (o Crema + Frutilla) para manga',
        'Emplatar, decorar con crema y añadir chispas'
      ]
    },
    tartlet: {
      id: 'tartlet',
      name: 'Tartaleta de Frutilla',
      shortName: 'Tartaleta',
      unlockDay: 2,
      basePrice: 225,
      rawBakeItem: 'tart_base_raw',
      bakedItem: 'baked_tart_base',
      defaultCream: ['cream_vanilla'],
      defaultToppings: ['strawberry_sliced'],
      allowedModifiers: ['strawberry_cream', 'double_cream', 'box'],
      isQuick: false,
      isShowpiece: false,
      accentColor: '#d65563',
      steps: [
        'Masa base → Mármol: Tartaleta (estirar y moldear)',
        'Hornear base hasta punto dorado perfecto',
        'Picar frutilla en mármol y batir crema',
        'Emplatar, aplicar crema y frutillas en rodajas'
      ]
    },
    choco_cake: {
      id: 'choco_cake',
      name: 'Torta de Chocolate Gourmet',
      shortName: 'Torta Choco',
      unlockDay: 3,
      basePrice: 325,
      rawBakeItem: 'batter_choco',
      bakedItem: 'baked_cake',
      defaultCream: ['cream_choco'],
      defaultToppings: ['choco_shavings', 'strawberry_sliced', 'powder_sugar'],
      allowedModifiers: ['double_cream', 'no_powder_sugar', 'box'],
      isQuick: false,
      isShowpiece: true,
      accentColor: '#693c26',
      steps: [
        'Batir Harina + Huevos + Mant./Azúcar + Chocolate',
        'Hornear bizcocho hasta punto dorado perfecto',
        'Batir Crema + Chocolate (ganache de cobertura)',
        'Añadir virutas, rodajas de frutilla y azúcar flor'
      ]
    }
  };

  var RECIPE_LIST = [
    RECIPES.croissant,
    RECIPES.cupcake,
    RECIPES.tartlet,
    RECIPES.choco_cake
  ];

  function getUnlockedRecipes(day) {
    var d = Math.max(1, day || 1);
    var list = [];
    for (var i = 0; i < RECIPE_LIST.length; i++) {
      if (RECIPE_LIST[i].unlockDay <= d) {
        list.push(RECIPE_LIST[i]);
      }
    }
    return list;
  }

  function normalizeModifiers(recipe, requestedMods) {
    var unique = [];
    if (!requestedMods || !requestedMods.length) return unique;
    for (var i = 0; i < requestedMods.length; i++) {
      var modId = requestedMods[i];
      if (
        MODIFIERS[modId] &&
        recipe.allowedModifiers.indexOf(modId) !== -1 &&
        unique.indexOf(modId) === -1
      ) {
        unique.push(modId);
      }
    }
    return unique;
  }

  function getBasePrice(recipeId, modifierIds) {
    var recipe = RECIPES[recipeId];
    if (!recipe) return 0;
    var mods = normalizeModifiers(recipe, modifierIds);
    var total = recipe.basePrice;
    for (var i = 0; i < mods.length; i++) {
      total += MODIFIERS[mods[i]].priceBonus;
    }
    return total;
  }

  function buildOrder(recipeId, modifierIds, archetypeId) {
    var recipe = RECIPES[recipeId] || RECIPES.croissant;
    var mods = normalizeModifiers(recipe, modifierIds);
    var container = mods.indexOf('box') !== -1 ? 'box' : 'plate';

    var creamLayers = recipe.defaultCream.slice();
    if (mods.indexOf('strawberry_cream') !== -1 && creamLayers.length > 0) {
      creamLayers = ['cream_strawberry'];
    }
    if (mods.indexOf('double_cream') !== -1 && creamLayers.length > 0) {
      creamLayers = [creamLayers[0], creamLayers[0]];
    }

    var toppings = recipe.defaultToppings.slice();
    if (mods.indexOf('no_powder_sugar') !== -1) {
      toppings = toppings.filter(function (t) { return t !== 'powder_sugar'; });
    }

    return {
      recipeId: recipe.id,
      recipeName: recipe.name,
      shortName: recipe.shortName,
      archetypeId: archetypeId || 'regular',
      modifiers: mods,
      container: container,
      baseId: recipe.id,
      creamLayers: creamLayers,
      toppings: toppings,
      price: getBasePrice(recipe.id, mods)
    };
  }

  function describeRecipeSteps(recipeId, modifierIds) {
    var recipe = RECIPES[recipeId];
    if (!recipe) return [];
    var order = buildOrder(recipeId, modifierIds, 'regular');
    var lines = [];
    lines.push(order.container === 'box' ? 'En caja' : 'En plato');
    if (order.creamLayers.length > 0) {
      var creamName = order.creamLayers[0] === 'cream_strawberry'
        ? 'C. Frutilla'
        : order.creamLayers[0] === 'cream_choco'
          ? 'Ganache'
          : 'Chantilly';
      lines.push(order.creamLayers.length > 1 ? 'x2 ' + creamName : creamName);
    }
    for (var i = 0; i < order.toppings.length; i++) {
      var t = order.toppings[i];
      if (t === 'powder_sugar') lines.push('Azúcar flor');
      else if (t === 'sprinkles') lines.push('Chispas');
      else if (t === 'strawberry_sliced') lines.push('Frutillas');
      else if (t === 'choco_shavings') lines.push('Virutas');
    }
    if (order.modifiers.indexOf('no_powder_sugar') !== -1) {
      lines.push('Sin az. flor');
    }
    return lines;
  }

  function countMap(arr) {
    var map = {};
    if (!arr) return map;
    for (var i = 0; i < arr.length; i++) {
      var key = arr[i];
      map[key] = (map[key] || 0) + 1;
    }
    return map;
  }

  function compareArrays(expected, actual) {
    var expMap = countMap(expected);
    var actMap = countMap(actual);
    var missing = [];
    var extra = [];
    var k;

    for (k in expMap) {
      if (Object.prototype.hasOwnProperty.call(expMap, k)) {
        var diff = expMap[k] - (actMap[k] || 0);
        for (var i = 0; i < diff; i++) missing.push(k);
      }
    }
    for (k in actMap) {
      if (Object.prototype.hasOwnProperty.call(actMap, k)) {
        var diffExtra = actMap[k] - (expMap[k] || 0);
        for (var j = 0; j < diffExtra; j++) extra.push(k);
      }
    }
    return { missing: missing, extra: extra };
  }

  // Evaluación estricta del postre entregado
  function evaluateDish(order, dishItem, archetypeCfg) {
    var arch = archetypeCfg || P.config.CUSTOMER_ARCHETYPES.regular;
    var isCritic = arch.id === 'critic';

    if (!dishItem || dishItem.type !== 'assembled_dish' || !dishItem.baseId) {
      return {
        accepted: false,
        grade: 'rejected',
        reason: '¡Eso no es un postre!',
        payout: 0,
        tip: 0,
        repDelta: -arch.repLoss,
        keepCombo: false,
        missingItems: [],
        extraItems: []
      };
    }

    if (dishItem.baseId !== order.baseId) {
      return {
        accepted: false,
        grade: 'rejected',
        reason: '¡Postre equivocado!',
        payout: 0,
        tip: 0,
        repDelta: -arch.repLoss,
        keepCombo: false,
        missingItems: [],
        extraItems: []
      };
    }

    if (dishItem.bakeQuality === 'burnt') {
      return {
        accepted: false,
        grade: 'rejected',
        reason: '¡Está quemado!',
        payout: 0,
        tip: 0,
        repDelta: -arch.repLoss,
        keepCombo: false,
        missingItems: [],
        extraItems: []
      };
    }

    if (dishItem.bakeQuality === 'raw') {
      return {
        accepted: false,
        grade: 'rejected',
        reason: '¡Está crudo!',
        payout: 0,
        tip: 0,
        repDelta: -arch.repLoss,
        keepCombo: false,
        missingItems: [],
        extraItems: []
      };
    }

    var wrongContainer = dishItem.container !== order.container;
    var creamDiff = compareArrays(order.creamLayers, dishItem.creamLayers);
    var toppingDiff = compareArrays(order.toppings, dishItem.toppings);
    var missingCount = creamDiff.missing.length + toppingDiff.missing.length;
    var extraCount = creamDiff.extra.length + toppingDiff.extra.length;
    var mistakeCount = missingCount + extraCount + (wrongContainer ? 1 : 0);

    var isBakePerfect = dishItem.bakeQuality === 'perfect';
    var isBakeOver = dishItem.bakeQuality === 'overcooked';
    var isBakeUnder = dishItem.bakeQuality === 'baking';

    // Exacto y dorado perfecto
    if (mistakeCount === 0 && isBakePerfect) {
      return {
        accepted: true,
        grade: 'perfect',
        reason: isCritic ? '¡Exquisito! ★' : '¡Perfecto!',
        payout: order.price,
        tip: 0, // calculado externamente según paciencia + racha + arquetipo
        repDelta: arch.repGain,
        keepCombo: true,
        missingItems: [],
        extraItems: []
      };
    }

    // Crítico / VIP y Celebrando son exigentes
    if (isCritic) {
      var criticReason = isBakeOver
        ? 'Crítico: ¡Sobrecocido!'
        : isBakeUnder
          ? 'Crítico: ¡Falta cocción!'
          : wrongContainer
            ? 'Crítico: ¡Empaque erróneo!'
            : 'Crítico: ¡Decoración inexacta!';
      return {
        accepted: false,
        grade: 'rejected',
        reason: criticReason,
        payout: 0,
        tip: 0,
        repDelta: -arch.repLoss,
        keepCombo: false,
        missingItems: creamDiff.missing.concat(toppingDiff.missing),
        extraItems: creamDiff.extra.concat(toppingDiff.extra)
      };
    }

    // Demasiados errores = rechazo
    if (mistakeCount >= 2 || (creamDiff.missing.length > 0 && order.creamLayers.length === 1 && creamDiff.extra.length > 0)) {
      return {
        accepted: false,
        grade: 'rejected',
        reason: 'Pedido incompleto o distinto',
        payout: 0,
        tip: 0,
        repDelta: -arch.repLoss,
        keepCombo: false,
        missingItems: creamDiff.missing.concat(toppingDiff.missing),
        extraItems: creamDiff.extra.concat(toppingDiff.extra)
      };
    }

    // Aceptado pero sobrecocido (sin otros errores)
    if (mistakeCount === 0 && isBakeOver) {
      return {
        accepted: true,
        grade: 'good',
        reason: 'Un poco pasado...',
        payout: Math.round(order.price * 0.72),
        tip: 0,
        repDelta: arch.acceptsImperfect ? 0 : -0.35,
        keepCombo: false,
        missingItems: [],
        extraItems: []
      };
    }

    // Aceptado con fallo menor (poca cocción, envase distinto o 1 ingrediente)
    var minorReason = wrongContainer
      ? (order.container === 'box' ? 'Lo pedí en caja' : 'Era en plato')
      : isBakeUnder
        ? 'Un poco blando'
        : extraCount > 0
          ? 'Sobra un detalle'
          : 'Falta un detalle';

    return {
      accepted: true,
      grade: 'imperfect',
      reason: minorReason,
      payout: Math.round(order.price * 0.48),
      tip: 0,
      repDelta: arch.acceptsImperfect ? -0.2 : -0.5,
      keepCombo: false,
      missingItems: creamDiff.missing.concat(toppingDiff.missing),
      extraItems: creamDiff.extra.concat(toppingDiff.extra)
    };
  }

  // Firma de combinación válida para batir en bowl
  function resolveMixRecipe(ingredients) {
    var counts = countMap(ingredients);
    var total = ingredients.length;
    var hasFlour = (counts.flour || 0) >= 1;
    var hasEggs = (counts.eggs || 0) >= 1;
    var hasBS = (counts.butter_sugar || 0) >= 1;
    var hasChoco = (counts.chocolate || 0) >= 1 || (counts.choco_shavings || 0) >= 1;
    var hasCream = (counts.cream || 0) >= 1;
    var hasStraw = (counts.strawberry || 0) >= 1 || (counts.strawberry_sliced || 0) >= 1;

    if (hasFlour && hasEggs && hasBS && hasChoco && total === 4) {
      return 'batter_choco';
    }
    if (hasFlour && hasEggs && hasBS && total === 3) {
      return 'batter_vanilla';
    }
    if (hasCream && hasStraw && total === 2) {
      return 'cream_strawberry';
    }
    if (hasCream && hasChoco && total === 2) {
      return 'cream_choco';
    }
    if (hasCream && total === 1) {
      return 'cream_vanilla';
    }
    return null;
  }

  P.recipes = {
    MODIFIERS: MODIFIERS,
    RECIPES: RECIPES,
    RECIPE_LIST: RECIPE_LIST,
    getUnlockedRecipes: getUnlockedRecipes,
    getBasePrice: getBasePrice,
    buildOrder: buildOrder,
    describeRecipeSteps: describeRecipeSteps,
    evaluateDish: evaluateDish,
    resolveMixRecipe: resolveMixRecipe
  };
})(window.Patisserie);