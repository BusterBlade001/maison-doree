window.Patisserie = window.Patisserie || {};

(function (P) {
  'use strict';

  var rootEl = null;
  var overlayEl = null;
  var handlers = {};
  var ticketMap = {};
  var els = {};
  var lastHeldKey = '__init__';
  var lastPhase = null;
  var recipeOpen = false;
  var toastTimer = null;

  var CREAM_META = {
    cream_vanilla: { label: 'Vainilla', color: '#fff2cf', border: '#c4ab77' },
    cream_strawberry: { label: 'Fresa', color: '#f4a4ba', border: '#b85c75' },
    cream_choco: { label: 'Choco', color: '#6e422b', border: '#3d2113' }
  };

  var TOP_META = {
    powder_sugar: { label: 'Glas', color: '#ffffff', border: '#b5afa4' },
    sprinkles: { label: 'Chispas', color: '#f29bc1', border: '#a84f76' },
    strawberry_sliced: { label: 'Fresa', color: '#dc4f5b', border: '#8c2832' },
    choco_shavings: { label: 'Viruta', color: '#5c331e', border: '#2e160a' }
  };

  var ITEM_NAMES = {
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
    dough_croissant: 'Masa croissant',
    dough_tart: 'Masa tartaleta',
    croissant_raw: 'Croissant crudo',
    tart_base_raw: 'Base tartaleta',
    batter_vanilla: 'Mezcla vainilla',
    batter_choco: 'Mezcla choco',
    baked_croissant: 'Croissant',
    baked_cupcake: 'Cupcake',
    baked_tart_base: 'Tartaleta',
    baked_cake: 'Torta Choco',
    plate: 'Plato',
    dirty_plate: 'Plato sucio',
    box: 'Caja',
    dirty_bowl: 'Bowl sucio',
    bowl: 'Bowl'
  };

  var ARCH_META = {
    regular: { label: 'Habitual', bg: '#6f8a73' },
    hurried: { label: 'Apurado', bg: '#c9783e' },
    celebrating: { label: 'Fiesta', bg: '#c96b88' },
    critic: { label: 'Crítico ★', bg: '#b88628' }
  };

  // --- Estilos embebidos boutique crema/salvia/latón ---

  function injectStyles() {
    if (document.getElementById('patisserie-ui-style')) return;
    var css = [
      '.pat-ui{position:absolute;inset:0;pointer-events:none;font-family:"Trebuchet MS","Segoe UI",sans-serif;color:#3a261a;user-select:none;overflow:hidden;z-index:20}',
      '.pat-ui button{pointer-events:auto;cursor:pointer;font-family:inherit;transition:transform .12s ease,filter .12s ease}',
      '.pat-ui button:hover{filter:brightness(1.06);transform:translateY(-1px)}',
      '.pat-ui button:active{transform:translateY(1px)}',
      '.pat-topbar{position:absolute;top:8px;left:12px;right:12px;display:flex;align-items:center;justify-content:space-between;gap:8px;pointer-events:none}',
      '.pat-hud-group{display:flex;align-items:center;gap:6px;background:rgba(251,243,227,.94);border:2px solid #c6963d;border-radius:14px;padding:4px 10px;box-shadow:0 4px 12px rgba(42,24,14,.28)}',
      '.pat-pill{display:flex;align-items:center;gap:5px;padding:2px 8px;border-radius:10px;background:rgba(111,138,115,.13);font-size:13px;font-weight:800;white-space:nowrap}',
      '.pat-pill.gold{background:rgba(217,164,65,.24);color:#6e470e}',
      '.pat-pill.combo{background:#c96b88;color:#fff8ee;display:none}',
      '.pat-hearts{font-size:14px;letter-spacing:1px;color:#c94c5b}',
      '.pat-clock{min-width:46px;text-align:center;font-variant-numeric:tabular-nums}',
      '.pat-icon-btn{border:1.5px solid #9d7530;background:#fff8ea;color:#3a261a;border-radius:9px;padding:4px 9px;font-size:12px;font-weight:800;box-shadow:0 2px 4px rgba(0,0,0,.14)}',
      '.pat-icon-btn.sage{background:#6f8a73;color:#fffaf0;border-color:#49614c}',
      '.pat-tickets{position:absolute;top:54px;left:14px;right:14px;display:flex;gap:8px;align-items:flex-start;flex-wrap:nowrap;pointer-events:none}',
      '.pat-ticket{width:142px;background:#fcf5e6;border:2px solid #d1a95e;border-radius:12px;box-shadow:0 5px 14px rgba(36,20,10,.30);overflow:hidden;pointer-events:auto;animation:patPop .2s ease-out}',
      '.pat-ticket.urgent{border-color:#cf463d;box-shadow:0 0 0 2px rgba(207,70,61,.35),0 6px 14px rgba(36,20,10,.35)}',
      '@keyframes patPop{from{opacity:0;transform:translateY(-8px) scale(.94)}to{opacity:1;transform:translateY(0) scale(1)}}',
      '.pat-t-head{display:flex;justify-content:space-between;align-items:center;padding:2px 7px;font-size:10px;font-weight:800;color:#fffaf0;letter-spacing:.3px}',
      '.pat-t-body{display:flex;align-items:center;justify-content:space-between;padding:2px 5px 0}',
      '.pat-t-portrait{width:40px;height:40px;border-radius:50%;background:#efe3c9;border:1.5px solid #c9a15a}',
      '.pat-t-dish{width:68px;height:52px}',
      '.pat-t-name{font-size:11px;font-weight:900;text-align:center;line-height:1.1;color:#3d2618;padding:0 4px}',
      '.pat-t-chips{display:flex;flex-wrap:wrap;justify-content:center;gap:3px;padding:3px 5px 4px;min-height:18px}',
      '.pat-chip{display:inline-flex;align-items:center;gap:2px;font-size:9.5px;font-weight:800;padding:1px 5px;border-radius:999px;background:#efe4ce;border:1px solid #bca277;color:#3d2618}',
      '.pat-chip.box{background:#d9c097;border-color:#8a6034;color:#412612}',
      '.pat-chip.plate{background:#e7f0f2;border-color:#8aa7ae;color:#28464d}',
      '.pat-dot{width:7px;height:7px;border-radius:50%;display:inline-block;border:1px solid rgba(0,0,0,.28)}',
      '.pat-t-bar{height:6px;background:#dfd1b7;margin:0 6px 5px;border-radius:99px;overflow:hidden}',
      '.pat-t-fill{height:100%;width:100%;background:#67b56b;transition:width .12s linear,background-color .2s}',
      '.pat-held{position:absolute;bottom:10px;left:12px;display:flex;align-items:center;gap:8px;background:rgba(251,243,227,.94);border:2px solid #c6963d;border-radius:14px;padding:4px 12px 4px 6px;box-shadow:0 4px 10px rgba(32,18,10,.28)}',
      '.pat-held canvas{width:42px;height:42px;background:rgba(220,202,168,.38);border-radius:10px}',
      '.pat-held-title{font-size:9.5px;text-transform:uppercase;letter-spacing:.5px;color:#826243;font-weight:800}',
      '.pat-held-name{font-size:12.5px;font-weight:900;color:#3a261a;max-width:190px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.pat-keys{position:absolute;bottom:10px;right:12px;background:rgba(46,29,19,.84);color:#fbf1dc;border:1.5px solid #c6963d;border-radius:11px;padding:5px 10px;font-size:11px;font-weight:700;letter-spacing:.2px}',
      '.pat-keys kbd{background:#fbf3e3;color:#3a261a;border-radius:4px;padding:1px 5px;font-size:10px;font-weight:900;margin:0 2px}',
      '.pat-toast{position:absolute;top:174px;left:50%;transform:translateX(-50%);background:#3a261a;color:#fff7e2;border:2px solid #d9a441;border-radius:999px;padding:6px 16px;font-size:13px;font-weight:900;box-shadow:0 5px 14px rgba(0,0,0,.35);opacity:0;transition:opacity .2s,transform .2s;pointer-events:none}',
      '.pat-toast.show{opacity:1;transform:translateX(-50%) translateY(2px)}',
      '.pat-toast.gold{background:#7d5613;border-color:#f6d475}',
      '.pat-modal-bg{position:absolute;inset:0;background:rgba(36,20,12,.54);backdrop-filter:blur(2px);display:none;align-items:center;justify-content:center;pointer-events:auto;z-index:30}',
      '.pat-modal-bg.open{display:flex}',
      '.pat-card{background:#fcf4e3;border:3px solid #c9963d;border-radius:20px;padding:22px 26px;max-width:520px;width:90%;box-shadow:0 16px 40px rgba(24,12,6,.52);text-align:center;color:#3a261a}',
      '.pat-card.wide{max-width:740px;text-align:left}',
      '.pat-brand{font-family:Georgia,serif;font-style:italic;font-size:36px;color:#4f311e;margin:0;line-height:1.05}',
      '.pat-sub{font-size:12px;font-weight:800;letter-spacing:2.4px;color:#6f8a73;text-transform:uppercase;margin:4px 0 14px}',
      '.pat-btn{background:#6f8a73;color:#fffaf0;border:2px solid #48614b;border-radius:12px;padding:9px 20px;font-size:14px;font-weight:900;margin:4px;box-shadow:0 3px 0 #3a4f3d}',
      '.pat-btn.primary{background:#d4993a;border-color:#946418;color:#2f1c0e;box-shadow:0 3px 0 #7b5212}',
      '.pat-btn.soft{background:#f3e6cc;color:#3a261a;border-color:#bfa068;box-shadow:0 3px 0 #a3854d}',
      '.pat-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:14px 0}',
      '.pat-stat{background:#f3e7cf;border:1.5px solid #d4b67a;border-radius:10px;padding:8px 6px}',
      '.pat-stat b{display:block;font-size:18px;color:#3a261a}',
      '.pat-stat span{font-size:10.5px;color:#74583f;font-weight:800;text-transform:uppercase}',
      '.pat-stars{font-size:30px;letter-spacing:6px;margin:4px 0 8px;color:#d9a43f;text-shadow:0 2px 0 #7d5613}',
      '.pat-rec-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:10px;margin:10px 0}',
      '.pat-rec-item{display:flex;gap:10px;align-items:center;background:#f4e9d3;border:1.5px solid #d4b67a;border-radius:12px;padding:8px 10px}',
      '.pat-rec-item canvas{width:64px;height:52px;flex-shrink:0;background:rgba(255,252,244,.7);border-radius:8px;border:1px solid #d4b67a}',
      '.pat-rec-item h4{margin:0 0 2px;font-size:13.5px;color:#3a261a}',
      '.pat-rec-item p{margin:0;font-size:11.5px;line-height:1.35;color:#5c4230}',
      '.pat-rec-extra{background:#efe2c8;border:1.5px dashed #b9965c;border-radius:10px;padding:8px 12px;font-size:11.5px;line-height:1.45;color:#4a3322}',
      '.pat-hidden{display:none!important}'
    ].join('\n');
    var style = document.createElement('style');
    style.id = 'patisserie-ui-style';
    style.textContent = css;
    document.head.appendChild(style);
  }

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function formatTime(sec) {
    var s = Math.max(0, Math.ceil(sec));
    var m = Math.floor(s / 60);
    var r = s % 60;
    return m + ':' + (r < 10 ? '0' : '') + r;
  }

  function blurAndCall(btn, fn) {
    if (btn && btn.blur) btn.blur();
    if (typeof fn === 'function') fn();
  }

  // --- Creación del árbol DOM ---

  function buildUI() {
    overlayEl = el('div', 'pat-ui');

    // 1. Barra superior
    var topbar = el('div', 'pat-topbar');
    var leftHud = el('div', 'pat-hud-group');
    els.day = el('div', 'pat-pill', 'Día 1');
    els.clock = el('div', 'pat-pill pat-clock', '1:55');
    els.coins = el('div', 'pat-pill gold', '$0 / $110');
    els.hearts = el('div', 'pat-pill pat-hearts', '♥♥♥♥♥');
    els.combo = el('div', 'pat-pill combo', 'x2');
    leftHud.appendChild(els.day);
    leftHud.appendChild(els.clock);
    leftHud.appendChild(els.coins);
    leftHud.appendChild(els.hearts);
    leftHud.appendChild(els.combo);

    var rightHud = el('div', 'pat-hud-group');
    els.btnRecipes = el('button', 'pat-icon-btn sage', 'Recetas [R]');
    els.btnMute = el('button', 'pat-icon-btn', '🔊 Audio');
    els.btnPause = el('button', 'pat-icon-btn', '⏸ Pausa');
    els.btnRecipes.addEventListener('click', function () {
      blurAndCall(els.btnRecipes, function () { toggleRecipes(); });
    });
    els.btnMute.addEventListener('click', function () {
      blurAndCall(els.btnMute, function () {
        if (handlers.onToggleMute) handlers.onToggleMute();
        refreshMuteButton();
      });
    });
    els.btnPause.addEventListener('click', function () {
      blurAndCall(els.btnPause, function () {
        if (handlers.onTogglePause) handlers.onTogglePause();
      });
    });
    rightHud.appendChild(els.btnRecipes);
    rightHud.appendChild(els.btnMute);
    rightHud.appendChild(els.btnPause);

    topbar.appendChild(leftHud);
    topbar.appendChild(rightHud);
    els.topbar = topbar;
    overlayEl.appendChild(topbar);

    // 2. Tira de comandas crema
    els.tickets = el('div', 'pat-tickets');
    overlayEl.appendChild(els.tickets);

    // 3. Indicador de mano (abajo izquierda)
    els.heldBox = el('div', 'pat-held');
    els.heldCanvas = el('canvas');
    els.heldCanvas.width = 42;
    els.heldCanvas.height = 42;
    var heldMeta = el('div');
    heldMeta.appendChild(el('div', 'pat-held-title', 'En mano'));
    els.heldName = el('div', 'pat-held-name', 'Manos libres');
    heldMeta.appendChild(els.heldName);
    els.heldBox.appendChild(els.heldCanvas);
    els.heldBox.appendChild(heldMeta);
    overlayEl.appendChild(els.heldBox);

    // 4. Ayuda compacta de controles (abajo derecha)
    els.keys = el('div', 'pat-keys');
    els.keys.appendChild(el('kbd', '', 'WASD'));
    els.keys.appendChild(document.createTextNode(' Mover  '));
    els.keys.appendChild(el('kbd', '', 'E'));
    els.keys.appendChild(document.createTextNode(' Usar  '));
    els.keys.appendChild(el('kbd', '', 'Espacio'));
    els.keys.appendChild(document.createTextNode(' Dash  '));
    els.keys.appendChild(el('kbd', '', 'R'));
    els.keys.appendChild(document.createTextNode(' Recetas'));
    overlayEl.appendChild(els.keys);

    // 5. Toast central
    els.toast = el('div', 'pat-toast');
    overlayEl.appendChild(els.toast);

    // 6. Modal Menú Principal
    els.menuModal = el('div', 'pat-modal-bg');
    var menuCard = el('div', 'pat-card');
    menuCard.appendChild(el('h1', 'pat-brand', 'Maison Dorée'));
    menuCard.appendChild(el('div', 'pat-sub', 'Pastelería Artesanal · 5 Jornadas'));
    menuCard.appendChild(el('p', '', 'Mezcla, amasa, hornea al punto dorado, decora por capas y sirve en plato o caja antes de que se enfríe la fila.'));
    var mBtns = el('div');
    var btnStart = el('button', 'pat-btn primary', 'Comenzar Servicio');
    btnStart.addEventListener('click', function () {
      blurAndCall(btnStart, handlers.onStart);
    });
    var btnMenuRec = el('button', 'pat-btn soft', 'Ver Recetario');
    btnMenuRec.addEventListener('click', function () {
      blurAndCall(btnMenuRec, function () { toggleRecipes(true); });
    });
    mBtns.appendChild(btnStart);
    mBtns.appendChild(btnMenuRec);
    menuCard.appendChild(mBtns);
    els.menuModal.appendChild(menuCard);
    overlayEl.appendChild(els.menuModal);

    // 7. Modal Pausa
    els.pauseModal = el('div', 'pat-modal-bg');
    var pCard = el('div', 'pat-card');
    pCard.appendChild(el('h2', 'pat-brand', 'En pausa'));
    pCard.appendChild(el('div', 'pat-sub', 'Horno y clientes detenidos'));
    var pBtns = el('div');
    var btnResume = el('button', 'pat-btn primary', 'Reanudar');
    btnResume.addEventListener('click', function () {
      blurAndCall(btnResume, handlers.onResume || handlers.onTogglePause);
    });
    var btnPRec = el('button', 'pat-btn soft', 'Recetario');
    btnPRec.addEventListener('click', function () {
      blurAndCall(btnPRec, function () { toggleRecipes(true); });
    });
    var btnRetryDay = el('button', 'pat-btn', 'Reiniciar día');
    btnRetryDay.addEventListener('click', function () {
      blurAndCall(btnRetryDay, handlers.onRetryDay);
    });
    var btnToMenu = el('button', 'pat-btn soft', 'Menú');
    btnToMenu.addEventListener('click', function () {
      blurAndCall(btnToMenu, handlers.onMenu);
    });
    pBtns.appendChild(btnResume);
    pBtns.appendChild(btnPRec);
    pBtns.appendChild(btnRetryDay);
    pBtns.appendChild(btnToMenu);
    pCard.appendChild(pBtns);
    els.pauseModal.appendChild(pCard);
    overlayEl.appendChild(els.pauseModal);

    // 8. Modal Resumen / Victoria / Derrota
    els.resultModal = el('div', 'pat-modal-bg');
    els.resultCard = el('div', 'pat-card');
    els.resultModal.appendChild(els.resultCard);
    overlayEl.appendChild(els.resultModal);

    // 9. Modal Recetario Ilustrado
    els.recipeModal = el('div', 'pat-modal-bg');
    var rCard = el('div', 'pat-card wide');
    var rHead = el('div');
    rHead.style.display = 'flex';
    rHead.style.justifyContent = 'space-between';
    rHead.style.alignItems = 'center';
    var rTitle = el('h3', '', 'Recetario de Maison Dorée');
    rTitle.style.margin = '0';
    rTitle.style.fontFamily = 'Georgia,serif';
    rTitle.style.fontSize = '22px';
    var btnCloseRec = el('button', 'pat-icon-btn', 'Cerrar [R]');
    btnCloseRec.addEventListener('click', function () {
      blurAndCall(btnCloseRec, function () { toggleRecipes(false); });
    });
    rHead.appendChild(rTitle);
    rHead.appendChild(btnCloseRec);
    rCard.appendChild(rHead);

    var rGrid = el('div', 'pat-rec-grid');
    var specs = [
      {
        name: 'Croissant',
        desc: 'Batidora: Harina + Mantequilla → Mármol Croissant → Horno dorado.',
        dish: { type: 'assembled_dish', container: 'plate', baseId: 'croissant', bakeQuality: 'perfect', creamLayers: [], toppings: ['powder_sugar'] }
      },
      {
        name: 'Cupcake Vainilla',
        desc: 'Batidora: Harina + Azúcar + Huevo → Horno → Decorar con crema/topping.',
        dish: { type: 'assembled_dish', container: 'plate', baseId: 'cupcake', bakeQuality: 'perfect', creamLayers: ['cream_strawberry'], toppings: ['sprinkles'] }
      },
      {
        name: 'Tartaleta',
        desc: 'Batidora: Harina + Mantequilla + Azúcar → Mármol Tartaleta → Horno → Decorar.',
        dish: { type: 'assembled_dish', container: 'plate', baseId: 'tartlet', bakeQuality: 'perfect', creamLayers: ['cream_vanilla'], toppings: ['strawberry_sliced'] }
      },
      {
        name: 'Torta de Chocolate',
        desc: 'Batidora: Harina + Cacao/Choco + Huevo → Horno → Decorar en capas.',
        dish: { type: 'assembled_dish', container: 'plate', baseId: 'choco_cake', bakeQuality: 'perfect', creamLayers: ['cream_choco'], toppings: ['choco_shavings', 'strawberry_sliced'] }
      }
    ];
    for (var i = 0; i < specs.length; i++) {
      var sp = specs[i];
      var item = el('div', 'pat-rec-item');
      var cv = el('canvas');
      cv.width = 64;
      cv.height = 52;
      item.appendChild(cv);
      var txt = el('div');
      txt.appendChild(el('h4', '', sp.name));
      txt.appendChild(el('p', '', sp.desc));
      item.appendChild(txt);
      rGrid.appendChild(item);
      sp.canvas = cv;
    }
    els.recipeSpecs = specs;
    rCard.appendChild(rGrid);

    var extra = el('div', 'pat-rec-extra');
    extra.innerHTML = '';
    extra.appendChild(el('b', '', 'Cremas (Batidora): '));
    extra.appendChild(document.createTextNode('Crema (+ Azúcar) = Vainilla · Crema + Fresa = Fresa · Crema + Cacao/Choco = Choco.'));
    extra.appendChild(document.createElement('br'));
    extra.appendChild(el('b', '', 'Mármol (picar): '));
    extra.appendChild(document.createTextNode('Fresa entera → Fresa picada · Chocolate/Cacao → Viruta de choco.'));
    extra.appendChild(document.createElement('br'));
    extra.appendChild(el('b', '', 'Servicio: '));
    extra.appendChild(document.createTextNode('Plato (vuelve sucio al escurridor) · Caja para llevar (no ensucia loza). Máx. 3 capas de crema por postre.'));
    rCard.appendChild(extra);

    els.recipeModal.appendChild(rCard);
    overlayEl.appendChild(els.recipeModal);

    rootEl.appendChild(overlayEl);
  }

  function paintRecipeCanvases() {
    if (!els.recipeSpecs || !P.drawItems || !P.drawItems.drawDish) return;
    for (var i = 0; i < els.recipeSpecs.length; i++) {
      var sp = els.recipeSpecs[i];
      var ctx = sp.canvas.getContext('2d');
      ctx.clearRect(0, 0, sp.canvas.width, sp.canvas.height);
      P.drawItems.drawDish(ctx, 32, 34, sp.dish, 0.78, {});
    }
  }

  function refreshMuteButton() {
    if (!els.btnMute) return;
    var muted = false;
    if (P.audio) {
      if (typeof P.audio.isMuted === 'function') muted = P.audio.isMuted();
      else if (P.audio.muted != null) muted = !!P.audio.muted;
    }
    els.btnMute.textContent = muted ? '🔇 Silencio' : '🔊 Audio';
  }

  function renderResultCard(state) {
    var r = state.dayResult;
    if (!r) return;
    var card = els.resultCard;
    card.innerHTML = '';

    var title = state.phase === 'victory'
      ? '¡Maison Dorée Triunfa!'
      : state.phase === 'gameover'
        ? 'Jornada Cerrada'
        : 'Fin del Día ' + r.day;
    card.appendChild(el('h2', 'pat-brand', title));
    card.appendChild(el('div', 'pat-sub', r.title || 'Resumen de servicio'));

    var starStr = '';
    for (var s = 0; s < 3; s++) starStr += s < r.stars ? '★' : '☆';
    card.appendChild(el('div', 'pat-stars', starStr));

    var grid = el('div', 'pat-stats');
    var items = [
      { v: '$' + r.earned + ' / $' + r.goal, k: 'Ingresos / Meta' },
      { v: '$' + r.tips, k: 'Propinas' },
      { v: String(r.served), k: 'Atendidos' },
      { v: String(r.perfect), k: 'Perfectos' },
      { v: String(r.lost), k: 'Perdidos' },
      { v: 'x' + r.bestCombo, k: 'Mejor Combo' }
    ];
    for (var i = 0; i < items.length; i++) {
      var box = el('div', 'pat-stat');
      box.appendChild(el('b', '', items[i].v));
      box.appendChild(el('span', '', items[i].k));
      grid.appendChild(box);
    }
    card.appendChild(grid);

    var btns = el('div');
    if (state.phase === 'day_end' && r.passed && !r.isLastDay) {
      var btnNext = el('button', 'pat-btn primary', 'Día ' + (r.day + 1) + ' →');
      btnNext.addEventListener('click', function () {
        blurAndCall(btnNext, handlers.onNextDay);
      });
      btns.appendChild(btnNext);
    } else if (state.phase === 'victory') {
      var btnReplay = el('button', 'pat-btn primary', 'Jugar de nuevo');
      btnReplay.addEventListener('click', function () {
        blurAndCall(btnReplay, handlers.onRestartGame || handlers.onStart);
      });
      btns.appendChild(btnReplay);
    } else {
      var btnRetry = el('button', 'pat-btn primary', 'Reintentar Día ' + r.day);
      btnRetry.addEventListener('click', function () {
        blurAndCall(btnRetry, handlers.onRetryDay);
      });
      btns.appendChild(btnRetry);
    }

    var btnMenu = el('button', 'pat-btn soft', 'Menú Principal');
    btnMenu.addEventListener('click', function () {
      blurAndCall(btnMenu, handlers.onMenu);
    });
    btns.appendChild(btnMenu);
    card.appendChild(btns);
  }

  // --- Tickets individuales con retrato y vista previa del postre ---

  function makeChip(label, colorDot, extraCls) {
    var ch = el('span', 'pat-chip' + (extraCls ? ' ' + extraCls : ''));
    if (colorDot) {
      var dot = el('span', 'pat-dot');
      dot.style.backgroundColor = colorDot;
      ch.appendChild(dot);
    }
    ch.appendChild(document.createTextNode(label));
    return ch;
  }

  function createTicket(customer) {
    var ord = customer.order;
    var am = ARCH_META[customer.archetypeId] || ARCH_META.regular;
    var wrap = el('div', 'pat-ticket');

    var head = el('div', 'pat-t-head');
    head.style.backgroundColor = am.bg;
    head.appendChild(el('span', '', am.label));
    head.appendChild(el('span', '', '$' + ord.basePrice));
    wrap.appendChild(head);

    var body = el('div', 'pat-t-body');
    var pCv = el('canvas', 'pat-t-portrait');
    pCv.width = 40;
    pCv.height = 40;
    var dCv = el('canvas', 'pat-t-dish');
    dCv.width = 68;
    dCv.height = 52;
    body.appendChild(pCv);
    body.appendChild(dCv);
    wrap.appendChild(body);

    wrap.appendChild(el('div', 'pat-t-name', ord.baseName || 'Postre'));

    var chips = el('div', 'pat-t-chips');
    chips.appendChild(makeChip(ord.container === 'box' ? 'Caja' : 'Plato', null, ord.container));
    var creams = ord.creamLayers || [];
    for (var c = 0; c < creams.length; c++) {
      var cm = CREAM_META[creams[c]] || { label: 'Crema', color: '#fff3d6' };
      chips.appendChild(makeChip(cm.label, cm.color));
    }
    var tops = ord.toppings || [];
    for (var t = 0; t < tops.length; t++) {
      var tm = TOP_META[tops[t]] || { label: 'Top', color: '#d94f5b' };
      chips.appendChild(makeChip(tm.label, tm.color));
    }
    wrap.appendChild(chips);

    var bar = el('div', 'pat-t-bar');
    var fill = el('div', 'pat-t-fill');
    bar.appendChild(fill);
    wrap.appendChild(bar);

    // Pintar postre una vez
    if (P.drawItems && P.drawItems.drawDish) {
      var dCtx = dCv.getContext('2d');
      dCtx.clearRect(0, 0, dCv.width, dCv.height);
      P.drawItems.drawDish(dCtx, 34, 35, ord, 0.80, {});
    }

    var rec = {
      el: wrap,
      pCv: pCv,
      fill: fill,
      lastTier: -1
    };
    updateTicketPortrait(rec, customer);
    return rec;
  }

  function updateTicketPortrait(rec, customer) {
    var ratio = customer.maxPatience > 0 ? (customer.patience / customer.maxPatience) : 1;
    var tier = ratio > 0.62 ? 2 : ratio > 0.3 ? 1 : 0;
    if (tier === rec.lastTier) return;
    rec.lastTier = tier;
    if (P.drawChars && P.drawChars.drawCustomerPortrait) {
      var pCtx = rec.pCv.getContext('2d');
      pCtx.clearRect(0, 0, rec.pCv.width, rec.pCv.height);
      P.drawChars.drawCustomerPortrait(pCtx, customer, 20, 20, 32);
    }
  }

  function syncTickets(state) {
    var activeIds = {};
    var waiting = [];
    for (var i = 0; i < (state.customers || []).length; i++) {
      var c = state.customers[i];
      if (c && c.state === 'waiting' && c.order) {
        waiting.push(c);
        activeIds[c.id] = true;
      }
    }

    // Ordenar de más antiguo/urgente a más nuevo
    waiting.sort(function (a, b) { return (a.patience / Math.max(1, a.maxPatience)) - (b.patience / Math.max(1, b.maxPatience)); });

    // Eliminar tickets de clientes que ya se fueron
    var existing = Object.keys(ticketMap);
    for (var k = 0; k < existing.length; k++) {
      var id = existing[k];
      if (!activeIds[id]) {
        var old = ticketMap[id];
        if (old.el.parentNode) old.el.parentNode.removeChild(old.el);
        delete ticketMap[id];
      }
    }

    for (var w = 0; w < waiting.length; w++) {
      var cu = waiting[w];
      var rec = ticketMap[cu.id];
      if (!rec) {
        rec = createTicket(cu);
        ticketMap[cu.id] = rec;
        els.tickets.appendChild(rec.el);
      }
      var ratio = Math.max(0, Math.min(1, cu.maxPatience > 0 ? (cu.patience / cu.maxPatience) : 1));
      rec.fill.style.width = (ratio * 100).toFixed(1) + '%';
      rec.fill.style.backgroundColor = ratio > 0.56 ? '#67b56b' : ratio > 0.28 ? '#e3a83d' : '#cf463d';
      if (ratio < 0.28) rec.el.classList.add('urgent');
      else rec.el.classList.remove('urgent');
      updateTicketPortrait(rec, cu);
    }
  }

  // --- Indicador de ítem en mano ---

  function describeHeldItem(item) {
    if (!item) return 'Manos libres';
    if (item.type === 'bowl') {
      if (item.state === 'mixed' && item.result) {
        return 'Bowl: ' + (ITEM_NAMES[item.result] || item.result);
      }
      if (!item.ingredients || item.ingredients.length === 0) return 'Bowl vacío';
      var names = [];
      for (var i = 0; i < item.ingredients.length; i++) {
        names.push(ITEM_NAMES[item.ingredients[i]] || item.ingredients[i]);
      }
      return 'Bowl: ' + names.join(' + ');
    }
    if (item.type === 'assembled_dish') {
      var base = ITEM_NAMES['baked_' + item.baseId] || item.baseId;
      if (item.baseId === 'choco_cake') base = 'Torta Choco';
      var env = item.container === 'box' ? 'Caja' : 'Plato';
      var cr = (item.creamLayers || []).length;
      var tp = (item.toppings || []).length;
      var parts = [base + ' (' + env + ')'];
      if (cr > 0) parts.push(cr + ' cr.');
      if (tp > 0) parts.push(tp + ' top.');
      return parts.join(' · ');
    }
    var n = ITEM_NAMES[item.type] || item.type;
    if (item.bakeQuality === 'burnt') return n + ' (quemado)';
    if (item.bakeQuality === 'overcooked') return n + ' (pasado)';
    if (item.bakeQuality === 'baking') return n + ' (poco hecho)';
    return n;
  }

  function syncHeldItem(item) {
    var key = item ? JSON.stringify(item) : 'none';
    if (key === lastHeldKey) return;
    lastHeldKey = key;
    els.heldName.textContent = describeHeldItem(item);
    var ctx = els.heldCanvas.getContext('2d');
    ctx.clearRect(0, 0, 42, 42);
    if (item && P.drawItems && P.drawItems.drawItem) {
      P.drawItems.drawItem(ctx, 21, 25, item, 0.72, {});
    }
  }

  // --- API pública ---

  function mount(container, h) {
    injectStyles();
    handlers = h || {};
    if (typeof container === 'string') {
      rootEl = document.getElementById(container);
    } else {
      rootEl = container;
    }
    if (!rootEl) {
      rootEl = document.getElementById('game-container') || document.body;
    }
    if (getComputedStyle(rootEl).position === 'static') {
      rootEl.style.position = 'relative';
    }
    if (overlayEl && overlayEl.parentNode) {
      overlayEl.parentNode.removeChild(overlayEl);
    }
    ticketMap = {};
    lastHeldKey = '__init__';
    lastPhase = null;
    recipeOpen = false;
    buildUI();
    refreshMuteButton();
  }

  function toggleRecipes(force) {
    recipeOpen = typeof force === 'boolean' ? force : !recipeOpen;
    if (!els.recipeModal) return;
    if (recipeOpen) {
      paintRecipeCanvases();
      els.recipeModal.classList.add('open');
    } else {
      els.recipeModal.classList.remove('open');
    }
    if (handlers.onRecipeToggle) handlers.onRecipeToggle(recipeOpen);
  }

  function showToast(msg, kind) {
    if (!els.toast) return;
    els.toast.textContent = msg;
    els.toast.className = 'pat-toast show' + (kind === 'gold' ? ' gold' : '');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      els.toast.className = 'pat-toast';
    }, 2600);
  }

  function clearTickets() {
    ticketMap = {};
    if (els.tickets) els.tickets.innerHTML = '';
  }

  function sync(state) {
    if (!overlayEl || !state) return;

    var phase = state.phase || 'menu';
    var inRun = phase === 'playing' || phase === 'paused';
    els.topbar.classList.toggle('pat-hidden', !inRun);
    els.tickets.classList.toggle('pat-hidden', !inRun);
    els.heldBox.classList.toggle('pat-hidden', !inRun);
    els.keys.classList.toggle('pat-hidden', !inRun);

    if (phase !== lastPhase) {
      els.menuModal.classList.toggle('open', phase === 'menu');
      els.pauseModal.classList.toggle('open', phase === 'paused');
      var showRes = phase === 'day_end' || phase === 'victory' || phase === 'gameover';
      els.resultModal.classList.toggle('open', showRes);
      if (showRes) renderResultCard(state);
      lastPhase = phase;
    }

    if (!inRun) return;

    var earned = (state.dayStats ? (state.dayStats.revenue + state.dayStats.tips) : (state.coins || 0));
    var left = Math.max(0, (state.dayDuration || 120) - (state.timeElapsed || 0));
    els.day.textContent = 'Día ' + (state.day || 1);
    els.clock.textContent = formatTime(left);
    els.clock.style.color = left <= 15 ? '#c43b31' : '#3a261a';
    els.coins.textContent = '$' + earned + ' / $' + (state.dayGoal || 100);

    var maxRep = state.maxReputation || 5;
    var curRep = state.reputation != null ? state.reputation : maxRep;
    var hearts = maxRep > 10 ? Math.round((curRep / maxRep) * 5) : Math.round(curRep);
    var hStr = '';
    for (var i = 0; i < 5; i++) hStr += i < hearts ? '♥' : '♡';
    els.hearts.textContent = hStr;

    var combo = state.combo || 0;
    if (combo >= 2) {
      els.combo.style.display = 'flex';
      els.combo.textContent = 'Combo x' + combo;
    } else {
      els.combo.style.display = 'none';
    }

    syncTickets(state);
    syncHeldItem(state.player ? state.player.heldItem : null);
  }

  P.ui = {
    mount: mount,
    sync: sync,
    toggleRecipes: toggleRecipes,
    isRecipeOpen: function () { return recipeOpen; },
    showToast: showToast,
    clearTickets: clearTickets
  };
})(window.Patisserie);