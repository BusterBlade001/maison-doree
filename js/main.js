window.Patisserie = window.Patisserie || {};

(function (P) {
  'use strict';

  var canvas = null;
  var ctx = null;
  var container = null;
  var state = null;
  var keys = {};
  var lastTime = 0;
  var currentDpr = 1;
  var stepPuffTimer = 0;
  var pausedByRecipes = false;
  var started = false;

  // --- Validación de módulos cargados ---

  function findMissingModules() {
    var req = ['config', 'drawItems', 'drawChars', 'drawWorld', 'stations', 'customers', 'ui'];
    var missing = [];
    for (var i = 0; i < req.length; i++) {
      if (!P[req[i]]) missing.push(req[i]);
    }
    return missing;
  }

  function showLoadError(missing) {
    var target = document.getElementById('game-container') || document.body;
    var box = document.createElement('div');
    box.style.cssText = [
      'position:absolute', 'inset:0', 'display:flex', 'align-items:center',
      'justify-content:center', 'background:rgba(42,24,14,.92)', 'color:#fff6e2',
      'font-family:"Trebuchet MS",sans-serif', 'padding:24px', 'text-align:center',
      'z-index:99'
    ].join(';');
    var inner = document.createElement('div');
    inner.style.cssText = 'max-width:520px;background:#3d2518;border:2px solid #d9a441;border-radius:16px;padding:20px 24px';
    var h = document.createElement('h2');
    h.textContent = 'Faltan módulos por cargar';
    h.style.margin = '0 0 8px';
    var p = document.createElement('p');
    p.textContent = 'Revisa los nombres de archivo en index.html (<script src="js/...">). Faltan: ' + missing.join(', ');
    p.style.cssText = 'margin:0;font-size:14px;line-height:1.45;color:#f4dfba';
    inner.appendChild(h);
    inner.appendChild(p);
    box.appendChild(inner);
    target.appendChild(box);
  }

  // --- Puentes seguros hacia audio y partículas ---

  function unlockAudio() {
    if (!P.audio) return;
    if (typeof P.audio.unlock === 'function') P.audio.unlock();
    else if (typeof P.audio.init === 'function') P.audio.init();
  }

  function playSfx(name, arg) {
    if (!P.audio) return;
    if (typeof P.audio.play === 'function') P.audio.play(name, arg);
    else if (typeof P.audio[name] === 'function') P.audio[name](arg);
  }

  function getMuted() {
    if (!P.audio) return false;
    if (typeof P.audio.isMuted === 'function') return !!P.audio.isMuted();
    return !!P.audio.muted;
  }

  function toggleMuteAudio() {
    if (!P.audio) return false;
    if (typeof P.audio.toggleMute === 'function') {
      P.audio.toggleMute();
    } else if (typeof P.audio.setMuted === 'function') {
      P.audio.setMuted(!getMuted());
    } else {
      P.audio.muted = !getMuted();
    }
    var muted = getMuted();
    // Refrescar etiqueta del botón de audio si se usó la tecla M
    var buttons = document.querySelectorAll('#game-container .pat-icon-btn');
    for (var i = 0; i < buttons.length; i++) {
      var txt = buttons[i].textContent || '';
      if (txt.indexOf('Audio') !== -1 || txt.indexOf('Silencio') !== -1) {
        buttons[i].textContent = muted ? '🔇 Silencio' : '🔊 Audio';
      }
    }
    return muted;
  }

  function emitParticles(method, x, y, a, b, c) {
    var pt = P.particles;
    if (!pt) return;
    if (typeof pt[method] === 'function') {
      pt[method](x, y, a, b, c);
    } else if (method === 'burst' && typeof pt.spawnBurst === 'function') {
      pt.spawnBurst(x, y, a, b, c);
    } else if (method === 'dust' && typeof pt.spawnBurst === 'function') {
      pt.spawnBurst(x, y, a || '#f0e2c6', b || 4, c || 34);
    }
  }

  function clearParticles() {
    if (!P.particles) return;
    if (typeof P.particles.clear === 'function') P.particles.clear();
    else if (typeof P.particles.reset === 'function') P.particles.reset();
  }

  function updateParticles(dt) {
    if (P.particles && typeof P.particles.update === 'function') {
      P.particles.update(dt);
    }
  }

  // --- Utilidades de configuración y dimensiones ---

  function getBalance(key, fallback) {
    var cfg = P.config;
    if (cfg && cfg.BALANCE && cfg.BALANCE[key] != null) return cfg.BALANCE[key];
    return fallback;
  }

  function getCanvasSize() {
    var cfg = P.config;
    return {
      width: (cfg && cfg.CANVAS && cfg.CANVAS.width) || 1280,
      height: (cfg && cfg.CANVAS && cfg.CANVAS.height) || 720
    };
  }

  function syncCanvasResolution() {
    var size = getCanvasSize();
    var dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
    if (canvas.width !== Math.round(size.width * dpr) || canvas.height !== Math.round(size.height * dpr) || currentDpr !== dpr) {
      currentDpr = dpr;
      canvas.width = Math.round(size.width * dpr);
      canvas.height = Math.round(size.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  // --- Geometría de colisión del obrador ---

  function getWalkBounds() {
    var cfg = P.config;
    var size = getCanvasSize();
    var w = (cfg && cfg.WORLD) || {};
    var wb = w.walkBounds || {};
    var wallBot = w.wallBottomY != null ? w.wallBottomY : 156;
    var kBot = w.kitchenBottomY != null ? w.kitchenBottomY : 512;
    return {
      minX: wb.minX != null ? wb.minX : 76,
      maxX: wb.maxX != null ? wb.maxX : size.width - 76,
      minY: wb.minY != null ? wb.minY : wallBot + 16,
      maxY: wb.maxY != null ? wb.maxY : kBot - 4
    };
  }

  function getSolidRects() {
    var cfg = P.config;
    var rects = [];
    var stations = (cfg && cfg.STATIONS) || [];
    for (var i = 0; i < stations.length; i++) {
      var st = stations[i];
      if (!st || st.solid === false) continue;
      rects.push(st);
    }
    var barriers = (cfg && cfg.WORLD && cfg.WORLD.barriers) || [];
    for (var b = 0; b < barriers.length; b++) {
      if (barriers[b]) rects.push(barriers[b]);
    }
    return rects;
  }

  function circleHitsRect(cx, cy, r, rect) {
    var nearX = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
    var nearY = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
    var dx = cx - nearX;
    var dy = cy - nearY;
    return (dx * dx + dy * dy) < (r * r);
  }

  function resolvePlayerCollision(x, y) {
    var r = getBalance('playerRadius', 16);
    var bounds = getWalkBounds();
    var rects = getSolidRects();
    var cx = Math.max(bounds.minX, Math.min(bounds.maxX, x));
    var cy = Math.max(bounds.minY, Math.min(bounds.maxY, y));

    // Dos pasadas para deslizarse suavemente en esquinas
    for (var pass = 0; pass < 2; pass++) {
      for (var i = 0; i < rects.length; i++) {
        var rect = rects[i];
        var nearX = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
        var nearY = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
        var dx = cx - nearX;
        var dy = cy - nearY;
        var d2 = dx * dx + dy * dy;
        if (d2 >= r * r) continue;

        if (d2 > 0.0001) {
          var d = Math.sqrt(d2);
          var push = r - d;
          cx += (dx / d) * push;
          cy += (dy / d) * push;
        } else {
          // Centro dentro del rectángulo: expulsar por el lado más cercano
          var penLeft = cx - rect.x;
          var penRight = (rect.x + rect.w) - cx;
          var penTop = cy - rect.y;
          var penBot = (rect.y + rect.h) - cy;
          var minPen = Math.min(penLeft, penRight, penTop, penBot);
          if (minPen === penLeft) cx = rect.x - r;
          else if (minPen === penRight) cx = rect.x + rect.w + r;
          else if (minPen === penTop) cy = rect.y - r;
          else cy = rect.y + rect.h + r;
        }
      }
      cx = Math.max(bounds.minX, Math.min(bounds.maxX, cx));
      cy = Math.max(bounds.minY, Math.min(bounds.maxY, cy));
    }

    return { x: cx, y: cy };
  }

  function findSafeSpawn() {
    var cfg = P.config;
    var size = getCanvasSize();
    var bounds = getWalkBounds();
    var rawSpawn = (cfg && cfg.PLAYER_SPAWN) || (cfg && cfg.WORLD && cfg.WORLD.playerSpawn) || {
      x: size.width * 0.5,
      y: Math.round((bounds.minY + bounds.maxY) * 0.52)
    };
    var r = getBalance('playerRadius', 16);
    var rects = getSolidRects();

    function isClear(px, py) {
      if (px < bounds.minX || px > bounds.maxX || py < bounds.minY || py > bounds.maxY) return false;
      for (var i = 0; i < rects.length; i++) {
        if (circleHitsRect(px, py, r + 2, rects[i])) return false;
      }
      return true;
    }

    if (isClear(rawSpawn.x, rawSpawn.y)) return { x: rawSpawn.x, y: rawSpawn.y };

    var radii = [24, 48, 76, 108, 144, 184];
    for (var ri = 0; ri < radii.length; ri++) {
      var dist = radii[ri];
      for (var a = 0; a < 16; a++) {
        var ang = (Math.PI * 2 * a) / 16;
        var tx = Math.round(rawSpawn.x + Math.cos(ang) * dist);
        var ty = Math.round(rawSpawn.y + Math.sin(ang) * dist);
        if (isClear(tx, ty)) return { x: tx, y: ty };
      }
    }
    return resolvePlayerCollision(rawSpawn.x, rawSpawn.y);
  }

  // --- Creación y reinicio del estado global ---

  function ensurePlayerShape(target) {
    var spawn = findSafeSpawn();
    if (!target.player) target.player = {};
    var p = target.player;
    p.x = spawn.x;
    p.y = spawn.y;
    p.facing = 'down';
    p.moving = false;
    p.dirX = 0;
    p.dirY = 0;
    p.walkPhase = 0;
    p.dashTimer = 0;
    p.dashCooldown = 0;
    p.dashDirX = 0;
    p.dashDirY = 0;
    p.squashX = 1;
    p.squashY = 1;
    p.blinking = false;
    p.blinkTimer = 2.6;
    p.stress = 0;
    p.actionAnim = null;
    p.heldItem = null;
    p.ovenMittTimer = 0;
  }

  function createInitialState() {
    var st = null;
    if (P.state && typeof P.state.createState === 'function') {
      st = P.state.createState();
    } else if (P.state && typeof P.state.createInitialState === 'function') {
      st = P.state.createInitialState();
    } else {
      st = {};
    }

    st.phase = 'menu';
    st.worldTime = 0;
    st.timeElapsed = 0;
    st.day = 1;
    st.coins = 0;
    st.score = 0;
    st.combo = 0;
    st.tipsTotal = 0;
    st.servedCount = 0;
    st.lostCount = 0;
    st.perfectCount = 0;
    st.shakeTime = 0;
    st.shakeDuration = 0.2;
    st.shakeIntensity = 0;
    st.nearestStationId = null;
    st.interactPrompt = '';
    st.stress = 0;
    st.customers = [];

    ensurePlayerShape(st);
    P.stations.resetStations(st);
    P.customers.resetDay(st, 1);
    st.phase = 'menu';
    return st;
  }

  function clearKeys() {
    keys = {};
  }

  // --- Transiciones de flujo de juego ---

  function startDay(dayNum) {
    unlockAudio();
    if (P.audio && typeof P.audio.setAmbient === 'function') P.audio.setAmbient(true);
    clearKeys();
    clearParticles();
    pausedByRecipes = false;
    if (P.ui.isRecipeOpen()) P.ui.toggleRecipes(false);

    var targetDay = Math.max(1, Math.min(P.customers.getDayCount(), dayNum || 1));
    ensurePlayerShape(state);
    P.stations.resetStations(state);
    P.customers.resetDay(state, targetDay);
    state.nearestStationId = null;
    state.interactPrompt = '';
    state.shakeTime = 0;
    state.shakeIntensity = 0;
    state.phase = 'playing';

    // Primer cliente entra de inmediato para arrancar con ritmo
    P.customers.spawnCustomer(state, 'regular');
    state.spawnTimer = targetDay === 1 ? 8.5 : 6.5;

    var dCfg = P.customers.getDayConfig(targetDay);
    P.ui.showToast('Día ' + targetDay + ' · ' + dCfg.title, 'gold');
    P.ui.sync(state);
  }

  function startNewGame() {
    state.coins = 0;
    state.score = 0;
    state.tipsTotal = 0;
    state.servedCount = 0;
    state.lostCount = 0;
    state.perfectCount = 0;
    startDay(1);
  }

  function retryDay() {
    startDay(state.day || 1);
  }

  function nextDay() {
    startDay((state.day || 1) + 1);
  }

  function goToMenu() {
    clearKeys();
    clearParticles();
    pausedByRecipes = false;
    if (P.ui.isRecipeOpen()) P.ui.toggleRecipes(false);
    ensurePlayerShape(state);
    P.stations.resetStations(state);
    P.customers.resetDay(state, 1);
    state.nearestStationId = null;
    state.interactPrompt = '';
    state.phase = 'menu';
    P.ui.sync(state);
  }

  function togglePause() {
    if (state.phase === 'playing') {
      state.phase = 'paused';
      pausedByRecipes = false;
      clearKeys();
    } else if (state.phase === 'paused') {
      if (P.ui.isRecipeOpen()) P.ui.toggleRecipes(false);
      pausedByRecipes = false;
      state.phase = 'playing';
      clearKeys();
    }
    P.ui.sync(state);
  }

  function handleRecipeToggle(isOpen) {
    if (isOpen && state.phase === 'playing') {
      state.phase = 'paused';
      pausedByRecipes = true;
      clearKeys();
    } else if (!isOpen && pausedByRecipes && state.phase === 'paused') {
      pausedByRecipes = false;
      state.phase = 'playing';
      clearKeys();
    }
  }

  // --- Acciones del chef ---

  function getInputVector() {
    var ix = 0;
    var iy = 0;
    if (keys.KeyA || keys.ArrowLeft) ix -= 1;
    if (keys.KeyD || keys.ArrowRight) ix += 1;
    if (keys.KeyW || keys.ArrowUp) iy -= 1;
    if (keys.KeyS || keys.ArrowDown) iy += 1;
    var len = Math.sqrt(ix * ix + iy * iy);
    if (len > 0) {
      ix /= len;
      iy /= len;
    }
    return { x: ix, y: iy, active: len > 0 };
  }

  function getFacingVector(facing) {
    if (facing === 'up') return { x: 0, y: -1 };
    if (facing === 'left') return { x: -1, y: 0 };
    if (facing === 'right') return { x: 1, y: 0 };
    return { x: 0, y: 1 };
  }

  function performInteract() {
    if (!state || state.phase !== 'playing') return;
    unlockAudio();
    var ok = P.stations.interact(state);
    if (ok) {
      state.player.squashX = 1.13;
      state.player.squashY = 0.89;
    }
  }

  function performDash() {
    if (!state || state.phase !== 'playing') return;
    var p = state.player;
    if ((p.dashCooldown || 0) > 0 || (p.dashTimer || 0) > 0) return;

    unlockAudio();
    var inp = getInputVector();
    var dir = inp.active ? inp : getFacingVector(p.facing);
    p.dashDirX = dir.x;
    p.dashDirY = dir.y;
    p.dashTimer = getBalance('dashDuration', 0.16);
    p.dashCooldown = getBalance('dashCooldown', 1.1);
    p.squashX = Math.abs(dir.x) > Math.abs(dir.y) ? 1.24 : 0.84;
    p.squashY = Math.abs(dir.x) > Math.abs(dir.y) ? 0.84 : 1.22;

    if (Math.abs(dir.x) > Math.abs(dir.y)) {
      p.facing = dir.x > 0 ? 'right' : 'left';
    } else {
      p.facing = dir.y > 0 ? 'down' : 'up';
    }

    playSfx('dash');
    emitParticles('burst', p.x, p.y - 4, '#fff4db', 7, 58);
  }

  // --- Actualización física del chef ---

  function updateBlink(p, dt) {
    p.blinkTimer -= dt;
    if (p.blinkTimer <= 0) {
      p.blinking = !p.blinking;
      p.blinkTimer = p.blinking ? 0.12 : (2.4 + Math.random() * 3.0);
    }
  }

  function updatePlayer(dt) {
    var p = state.player;
    updateBlink(p, dt);

    // Recuperación suave de squash & stretch y cooldown del dash
    p.squashX += (1 - p.squashX) * Math.min(1, dt * 14);
    p.squashY += (1 - p.squashY) * Math.min(1, dt * 14);
    if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - dt);

    var inp = getInputVector();
    var moveX = 0;
    var moveY = 0;
    var speed = getBalance('playerSpeed', 238);

    if (p.dashTimer > 0) {
      p.dashTimer = Math.max(0, p.dashTimer - dt);
      var dashSpd = getBalance('dashSpeed', 560);
      moveX = p.dashDirX * dashSpd * dt;
      moveY = p.dashDirY * dashSpd * dt;
      p.dirX = p.dashDirX;
      p.dirY = p.dashDirY;
    } else if (inp.active) {
      moveX = inp.x * speed * dt;
      moveY = inp.y * speed * dt;
      p.dirX = inp.x;
      p.dirY = inp.y;
      if (Math.abs(inp.x) > Math.abs(inp.y)) {
        p.facing = inp.x > 0 ? 'right' : 'left';
      } else {
        p.facing = inp.y > 0 ? 'down' : 'up';
      }
    } else {
      p.dirX = 0;
      p.dirY = 0;
    }

    var oldX = p.x;
    var oldY = p.y;
    var next = resolvePlayerCollision(p.x + moveX, p.y + moveY);
    p.x = next.x;
    p.y = next.y;

    var movedDist = Math.sqrt((p.x - oldX) * (p.x - oldX) + (p.y - oldY) * (p.y - oldY));
    p.moving = movedDist > 0.25;
    if (p.moving) {
      p.walkPhase += dt * (p.dashTimer > 0 ? 1.8 : 1.0);
      stepPuffTimer -= dt;
      if (stepPuffTimer <= 0 && p.dashTimer <= 0) {
        stepPuffTimer = 0.26;
        emitParticles('burst', p.x, p.y - 2, 'rgba(245, 236, 218, 0.65)', 2, 20);
      }
    } else {
      stepPuffTimer = 0.08;
    }
  }

  // --- Eventos de teclado y ventana ---

  function isGameKey(code) {
    return (
      code === 'ArrowUp' || code === 'ArrowDown' ||
      code === 'ArrowLeft' || code === 'ArrowRight' ||
      code === 'Space'
    );
  }

  function onKeyDown(e) {
    var code = e.code;
    if (isGameKey(code)) e.preventDefault();
    unlockAudio();

    if (e.repeat) {
      keys[code] = true;
      return;
    }

    if (code === 'KeyM') {
      var muted = toggleMuteAudio();
      P.ui.showToast(muted ? 'Audio silenciado' : 'Audio activado');
      return;
    }

    if (code === 'KeyR') {
      if (state.phase === 'playing' || state.phase === 'paused' || state.phase === 'menu') {
        P.ui.toggleRecipes();
      }
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (P.ui.isRecipeOpen()) {
        P.ui.toggleRecipes(false);
        return;
      }
      if (state.phase === 'playing' || state.phase === 'paused') {
        togglePause();
      }
      return;
    }

    keys[code] = true;

    if (state.phase !== 'playing') return;

    if (code === 'KeyE') {
      performInteract();
    } else if (code === 'Space') {
      performDash();
    }
  }

  function onKeyUp(e) {
    keys[e.code] = false;
  }

  function onWindowBlur() {
    clearKeys();
    if (state && state.phase === 'playing') {
      state.phase = 'paused';
      P.ui.sync(state);
    }
  }

  function onVisibilityChange() {
    if (document.hidden) onWindowBlur();
  }

  // --- Bucle principal ---

  function tick(now) {
    if (!lastTime) lastTime = now;
    var dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    state.worldTime += dt;

    if ((state.shakeTime || 0) > 0) {
      state.shakeTime = Math.max(0, state.shakeTime - dt);
    }

    if (state.phase === 'playing') {
      state.timeElapsed += dt;
      updatePlayer(dt);
      P.stations.update(state, dt);
      P.customers.update(state, dt);
      updateParticles(dt);
    } else if (state.phase === 'menu') {
      updateBlink(state.player, dt);
      updateParticles(dt);
    } else if (state.phase !== 'paused') {
      // Permitir que las partículas de cierre terminen suavemente
      updateParticles(dt);
    }

    syncCanvasResolution();
    P.drawWorld.render(ctx, state, state.worldTime);
    P.ui.sync(state);

    window.requestAnimationFrame(tick);
  }

  // --- Arranque ---

  function boot() {
    if (started) return;
    started = true;

    var missing = findMissingModules();
    if (missing.length > 0) {
      showLoadError(missing);
      return;
    }

    container = document.getElementById('game-container');
    canvas = document.getElementById('game-canvas');
    if (!canvas || !container) {
      showLoadError(['#game-container / #game-canvas']);
      return;
    }
    ctx = canvas.getContext('2d');
    syncCanvasResolution();

    state = createInitialState();

    P.ui.mount(container, {
      onStart: startNewGame,
      onRestartGame: startNewGame,
      onResume: togglePause,
      onTogglePause: togglePause,
      onRetryDay: retryDay,
      onNextDay: nextDay,
      onMenu: goToMenu,
      onToggleMute: toggleMuteAudio,
      onRecipeToggle: handleRecipeToggle
    });

    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onWindowBlur);
    window.addEventListener('resize', syncCanvasResolution);
    document.addEventListener('visibilitychange', onVisibilityChange);

    P.ui.sync(state);
    lastTime = 0;
    window.requestAnimationFrame(tick);
  }

  P.main = {
    boot: boot,
    getState: function () { return state; },
    startDay: startDay,
    startNewGame: startNewGame
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window.Patisserie);