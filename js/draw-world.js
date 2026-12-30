window.Patisserie = window.Patisserie || {};

(function (P) {
  'use strict';

  var cfg = P.config;
  var di = P.drawItems;
  var dc = P.drawChars;
  var C = cfg.COLORS;

  var staticCanvas = null;
  var staticReady = false;

  // --- Utilidades determinísticas y de trazado ---

  function makeRng(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function rr(ctx, x, y, w, h, r) {
    di.roundRect(ctx, x, y, w, h, r);
  }

  function drawMarbleSurface(ctx, x, y, w, h, seed, radius) {
    var rng = makeRng(seed);
    ctx.save();
    rr(ctx, x, y, w, h, radius || 3);
    ctx.clip();

    var grad = ctx.createLinearGradient(x, y, x + w, y + h);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.55, C.marbleBase);
    grad.addColorStop(1, '#ede8de');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);

    // Vetas orgánicas suaves de mármol Carrara
    var veins = Math.max(3, Math.floor((w + h) / 48));
    for (var i = 0; i < veins; i++) {
      var sx = x + rng() * w;
      var sy = y - 6;
      ctx.strokeStyle = i % 2 === 0
        ? 'rgba(176, 184, 190, 0.34)'
        : 'rgba(146, 152, 158, 0.22)';
      ctx.lineWidth = 0.8 + rng() * 1.4;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      var c1x = sx + (rng() - 0.35) * 45;
      var c1y = y + h * (0.28 + rng() * 0.2);
      var c2x = sx + (rng() - 0.2) * 75;
      var c2y = y + h * (0.62 + rng() * 0.25);
      var ex = sx + (rng() - 0.25) * 90;
      var ey = y + h + 6;
      ctx.bezierCurveTo(c1x, c1y, c2x, c2y, ex, ey);
      ctx.stroke();

      if (rng() > 0.52) {
        ctx.lineWidth = 0.6;
        ctx.strokeStyle = 'rgba(182, 188, 194, 0.26)';
        ctx.beginPath();
        ctx.moveTo(c1x, c1y);
        ctx.quadraticCurveTo(c1x + (rng() - 0.5) * 32, c1y + 18, c1x + (rng() - 0.5) * 48, ey);
        ctx.stroke();
      }
    }

    // Borde superior iluminado y canto inferior
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.fillRect(x, y, w, 2);
    ctx.fillStyle = 'rgba(180, 168, 150, 0.32)';
    ctx.fillRect(x, y + h - 3, w, 3);
    ctx.restore();
  }

  function drawWoodPanel(ctx, x, y, w, h, baseA, baseB, seed) {
    var rng = makeRng(seed || 77);
    ctx.save();
    var grad = ctx.createLinearGradient(x, y, x, y + h);
    grad.addColorStop(0, baseA || C.woodMid);
    grad.addColorStop(1, baseB || C.woodBase);
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);

    // Molduras / tablas verticales suaves
    var slats = Math.max(2, Math.round(w / 24));
    var sw = w / slats;
    ctx.strokeStyle = 'rgba(54, 30, 16, 0.28)';
    ctx.lineWidth = 1;
    for (var i = 1; i < slats; i++) {
      ctx.beginPath();
      ctx.moveTo(x + i * sw, y + 2);
      ctx.lineTo(x + i * sw, y + h - 2);
      ctx.stroke();
    }

    // Vetas finas horizontales
    ctx.strokeStyle = 'rgba(255, 224, 184, 0.08)';
    for (var g = 0; g < 4; g++) {
      var gy = y + 4 + rng() * Math.max(4, h - 8);
      ctx.beginPath();
      ctx.moveTo(x, gy);
      ctx.lineTo(x + w, gy + (rng() - 0.5) * 2);
      ctx.stroke();
    }

    // Luz superior y sombra de zócalo
    ctx.fillStyle = 'rgba(255, 232, 194, 0.2)';
    ctx.fillRect(x, y, w, 2);
    ctx.fillStyle = 'rgba(32, 18, 10, 0.36)';
    ctx.fillRect(x, y + h - 4, w, 4);
    ctx.restore();
  }

  function drawBrassPlaque(ctx, cx, cy, text, width) {
    var w = width || Math.max(54, text.length * 6.4 + 14);
    var h = 15;
    ctx.save();
    rr(ctx, cx - w * 0.5, cy - h * 0.5, w, h, 3);
    var g = ctx.createLinearGradient(0, cy - h * 0.5, 0, cy + h * 0.5);
    g.addColorStop(0, '#f3d485');
    g.addColorStop(0.5, '#d59e40');
    g.addColorStop(1, '#9d6d22');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = '#6b4714';
    ctx.lineWidth = 0.9;
    ctx.stroke();

    ctx.fillStyle = '#331e0e';
    ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, cx, cy + 0.5);
    ctx.restore();
  }

  // --- Lienzo estático cacheado (paredes, baldosas, repisas, moldes, salón) ---

  function drawStaticFloor(ctx) {
    var rng = makeRng(2026);
    var W = cfg.CANVAS.width;
    var H = cfg.CANVAS.height;
    var kTop = cfg.WORLD.wallBottomY;
    var kBot = cfg.WORLD.kitchenBottomY;

    // Piso del obrador: ajedrez suave crema/arena con terrazo sutil
    var tile = 44;
    for (var ty = kTop; ty < kBot + tile; ty += tile) {
      for (var tx = 48; tx < W - 48; tx += tile) {
        var ix = Math.floor((tx - 48) / tile);
        var iy = Math.floor((ty - kTop) / tile);
        var isAlt = (ix + iy) % 2 === 1;
        var base = isAlt ? C.tileAlt : C.tileLight;
        ctx.fillStyle = base;
        ctx.fillRect(tx, ty, tile, tile);

        // Variación de tono por baldosa
        var tint = rng();
        if (tint < 0.35) {
          ctx.fillStyle = 'rgba(210, 182, 146, 0.14)';
          ctx.fillRect(tx, ty, tile, tile);
        } else if (tint > 0.72) {
          ctx.fillStyle = 'rgba(255, 252, 244, 0.25)';
          ctx.fillRect(tx, ty, tile, tile);
        }

        // Motitas de terrazo cálido
        for (var sp = 0; sp < 5; sp++) {
          ctx.fillStyle = sp % 2 === 0 ? C.tileSpeckA : C.tileSpeckB;
          ctx.beginPath();
          ctx.ellipse(
            tx + 4 + rng() * (tile - 8),
            ty + 4 + rng() * (tile - 8),
            1 + rng() * 1.8,
            0.8 + rng() * 1.2,
            rng() * Math.PI,
            0,
            Math.PI * 2
          );
          ctx.fill();
        }

        // Fragüe fino
        ctx.strokeStyle = C.tileGrout;
        ctx.lineWidth = 1;
        ctx.strokeRect(tx + 0.5, ty + 0.5, tile, tile);
      }
    }

    // Alfombrilla antideslizante sutil frente al horno
    rr(ctx, 720, 232, 234, 34, 8);
    ctx.fillStyle = 'rgba(92, 62, 46, 0.22)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(130, 92, 66, 0.32)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Piso del salón de clientes: tablas de roble miel
    var loungeY = cfg.WORLD.counterFrontY;
    var plankH = 26;
    for (var py = loungeY; py < H; py += plankH) {
      var row = Math.floor((py - loungeY) / plankH);
      var offset = (row % 2) * 58;
      for (var px = -offset; px < W; px += 148) {
        var pw = 148;
        var pTone = (row + Math.floor(px / 148)) % 3;
        ctx.fillStyle = pTone === 0 ? C.loungeWoodA : pTone === 1 ? C.loungeWoodB : C.loungeWoodC;
        ctx.fillRect(px, py, pw, plankH);

        // Veta de madera
        ctx.strokeStyle = 'rgba(255, 224, 178, 0.1)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(px + 6, py + 8 + rng() * 10);
        ctx.lineTo(px + pw - 8, py + 7 + rng() * 10);
        ctx.stroke();

        ctx.strokeStyle = C.loungeGrout;
        ctx.strokeRect(px + 0.5, py + 0.5, pw, plankH);
      }
    }

    // Sombra de contacto del mostrador sobre el suelo del salón
    var shGrad = ctx.createLinearGradient(0, loungeY, 0, loungeY + 28);
    shGrad.addColorStop(0, 'rgba(32, 18, 10, 0.36)');
    shGrad.addColorStop(1, 'rgba(32, 18, 10, 0)');
    ctx.fillStyle = shGrad;
    ctx.fillRect(48, loungeY, W - 96, 28);

    // Tapete elegante frente a la vitrina y área de espera
    ctx.save();
    rr(ctx, 412, 600, 476, 70, 14);
    ctx.fillStyle = 'rgba(111, 138, 115, 0.36)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(217, 163, 61, 0.58)';
    ctx.lineWidth = 2;
    ctx.stroke();
    rr(ctx, 420, 606, 460, 58, 10);
    ctx.strokeStyle = 'rgba(252, 245, 230, 0.32)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();

    // Tapete de bienvenida en la entrada derecha
    ctx.save();
    rr(ctx, 1110, 678, 112, 34, 6);
    ctx.fillStyle = '#5f4331';
    ctx.fill();
    ctx.strokeStyle = '#d39f49';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#f2e4c8';
    ctx.font = '800 9px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('BIENVENIDOS', 1166, 698);
    ctx.restore();

    // Mesita bistró decorativa en la esquina izquierda del salón
    ctx.save();
    ctx.fillStyle = 'rgba(32, 18, 10, 0.28)';
    ctx.beginPath();
    ctx.ellipse(210, 674, 42, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    // Base hierro forjado
    ctx.fillStyle = '#3c312e';
    ctx.fillRect(206, 640, 8, 30);
    ctx.beginPath();
    ctx.ellipse(210, 671, 20, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    // Cubierta mármol redonda con borde de latón
    ctx.fillStyle = '#c8953b';
    ctx.beginPath();
    ctx.ellipse(210, 636, 40, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fcf8f0';
    ctx.beginPath();
    ctx.ellipse(210, 634, 37, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    // Florero y vela diminuta en la mesita
    ctx.fillStyle = '#6f8a73';
    rr(ctx, 205, 622, 10, 11, 3);
    ctx.fill();
    ctx.fillStyle = '#f0b6c2';
    ctx.beginPath();
    ctx.arc(207, 619, 3.6, 0, Math.PI * 2);
    ctx.arc(213, 620, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff5cf';
    ctx.beginPath();
    ctx.arc(210, 616, 3.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Sombra bajo la pared trasera
    var wallSh = ctx.createLinearGradient(0, kTop, 0, kTop + 26);
    wallSh.addColorStop(0, 'rgba(32, 18, 10, 0.22)');
    wallSh.addColorStop(1, 'rgba(32, 18, 10, 0)');
    ctx.fillStyle = wallSh;
    ctx.fillRect(54, kTop, W - 108, 26);
  }

  function drawWallJar(ctx, x, y, w, h, fillCol, lidCol) {
    ctx.save();
    ctx.fillStyle = 'rgba(220, 236, 240, 0.45)';
    rr(ctx, x, y, w, h, 4);
    ctx.fill();
    ctx.fillStyle = fillCol;
    rr(ctx, x + 2, y + h * 0.32, w - 4, h * 0.62, 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(130, 152, 158, 0.6)';
    ctx.lineWidth = 1;
    rr(ctx, x, y, w, h, 4);
    ctx.stroke();
    // Tapa
    ctx.fillStyle = lidCol || '#a86e42';
    rr(ctx, x - 1, y - 4, w + 2, 5, 2);
    ctx.fill();
    // Etiqueta crema
    ctx.fillStyle = '#f8efd9';
    ctx.fillRect(x + 2, y + h * 0.46, w - 4, 6);
    // Reflejo
    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.fillRect(x + 2.5, y + 3, 2.2, h - 8);
    ctx.restore();
  }

  function drawHangingCopperMold(ctx, x, y, r, kind) {
    ctx.save();
    // Gancho
    ctx.strokeStyle = '#6d4b2b';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x, y - 10);
    ctx.lineTo(x, y);
    ctx.stroke();

    var cg = ctx.createRadialGradient(x - r * 0.3, y + r * 0.4, 2, x, y + r, r * 1.15);
    cg.addColorStop(0, '#f4bc8b');
    cg.addColorStop(0.55, C.copper);
    cg.addColorStop(1, C.copperDark);
    ctx.fillStyle = cg;
    ctx.strokeStyle = '#5c3116';
    ctx.lineWidth = 1.1;

    if (kind === 'tart') {
      ctx.beginPath();
      for (var i = 0; i < 12; i++) {
        var a = (Math.PI * 2 * i) / 12;
        var rad = i % 2 === 0 ? r : r * 0.86;
        var px = x + Math.cos(a) * rad;
        var py = y + r + Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(92, 49, 22, 0.45)';
      ctx.beginPath();
      ctx.arc(x, y + r, r * 0.55, 0, Math.PI * 2);
      ctx.stroke();
    } else if (kind === 'pan') {
      // Sartén de cobre con mango
      ctx.fillStyle = '#5a3822';
      rr(ctx, x - 2, y - 1, 4, 10, 1.5);
      ctx.fill();
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(x, y + r + 5, r * 0.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      // Molde bundt / flanera acanalada
      ctx.beginPath();
      ctx.arc(x, y + r, r * 0.92, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#6c3c1e';
      ctx.beginPath();
      ctx.arc(x, y + r, r * 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawShelf(ctx, x, y, w) {
    ctx.save();
    // Sombra bajo la repisa
    ctx.fillStyle = 'rgba(42, 26, 15, 0.22)';
    ctx.fillRect(x + 4, y + 8, w - 4, 9);
    // Soportes de hierro/latón
    ctx.fillStyle = '#8b622f';
    ctx.fillRect(x + 14, y + 7, 6, 12);
    ctx.fillRect(x + w - 20, y + 7, 6, 12);
    // Tablón de madera cálida
    var sg = ctx.createLinearGradient(0, y, 0, y + 9);
    sg.addColorStop(0, C.woodHighlight);
    sg.addColorStop(0.5, C.woodMid);
    sg.addColorStop(1, C.woodBase);
    ctx.fillStyle = sg;
    rr(ctx, x, y, w, 9, 2);
    ctx.fill();
    ctx.strokeStyle = '#523420';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  function drawStaticWalls(ctx) {
    var W = cfg.CANVAS.width;
    var H = cfg.CANVAS.height;
    var wb = cfg.WORLD.wallBottomY;

    // Fondo superior crema cálido con papel tapiz sutil a rayas
    var wg = ctx.createLinearGradient(0, 0, 0, wb);
    wg.addColorStop(0, '#efe2c7');
    wg.addColorStop(0.56, C.wallTop);
    wg.addColorStop(1, '#e6d6b8');
    ctx.fillStyle = wg;
    ctx.fillRect(0, 0, W, wb);

    ctx.fillStyle = 'rgba(204, 184, 148, 0.16)';
    for (var sx = 54; sx < W - 54; sx += 28) {
      ctx.fillRect(sx, 0, 12, 92);
    }

    // Panelado boiserie salvia en la mitad inferior de la pared
    ctx.fillStyle = C.wallSage;
    ctx.fillRect(48, 92, W - 96, wb - 92);
    for (var bx = 66; bx < W - 90; bx += 68) {
      ctx.fillStyle = 'rgba(255, 250, 238, 0.08)';
      rr(ctx, bx, 102, 54, 44, 3);
      ctx.fill();
      ctx.strokeStyle = C.wallSageDark;
      ctx.lineWidth = 1.4;
      rr(ctx, bx, 102, 54, 44, 3);
      ctx.stroke();
    }

    // Moldura de madera crema y ribete dorado
    ctx.fillStyle = '#d9b571';
    ctx.fillRect(48, 89, W - 96, 4);
    ctx.fillStyle = C.woodBase;
    ctx.fillRect(48, wb - 12, W - 96, 12);
    ctx.fillStyle = C.woodLight;
    ctx.fillRect(48, wb - 12, W - 96, 3);

    // Repisas boutique izquierda (frascos de harina, azúcar, cacao y cajas)
    drawShelf(ctx, 84, 68, 224);
    drawWallJar(ctx, 98, 36, 22, 32, '#f9f3e7', '#8b5e36');
    drawWallJar(ctx, 126, 42, 18, 26, '#fffdf9', '#6f8a73');
    drawWallJar(ctx, 150, 38, 20, 30, '#f3d497', '#a66b38');
    drawWallJar(ctx, 176, 44, 20, 24, '#6b3f28', '#c89242');
    // Cajas apiladas con lazo
    ctx.fillStyle = '#92ad93';
    rr(ctx, 210, 46, 40, 22, 3);
    ctx.fill();
    ctx.fillStyle = '#e5b34b';
    ctx.fillRect(228, 46, 4, 22);
    ctx.fillStyle = '#f3d7de';
    rr(ctx, 256, 50, 34, 18, 3);
    ctx.fill();
    ctx.fillStyle = '#c86c74';
    ctx.fillRect(271, 50, 4, 18);

    // Barra de cobre con moldes y rodillo colgando
    ctx.fillStyle = '#b4743e';
    rr(ctx, 326, 108, 134, 5, 2.5);
    ctx.fill();
    ctx.strokeStyle = '#6f421d';
    ctx.lineWidth = 1;
    ctx.stroke();
    drawHangingCopperMold(ctx, 348, 114, 11, 'tart');
    drawHangingCopperMold(ctx, 378, 114, 10, 'bundt');
    drawHangingCopperMold(ctx, 408, 114, 11, 'pan');
    drawHangingCopperMold(ctx, 438, 114, 10, 'tart');

    // Pequeña pizarra de menú artesanal (extremo izquierdo alto, visible en menú)
    ctx.save();
    rr(ctx, 84, 104, 98, 42, 4);
    ctx.fillStyle = '#332d2b';
    ctx.fill();
    ctx.strokeStyle = '#b88339';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = '#f8eed9';
    ctx.font = 'italic 700 10px "Georgia", serif';
    ctx.textAlign = 'center';
    ctx.fillText('Maison Dorée', 133, 120);
    ctx.fillStyle = '#e7c272';
    ctx.font = '700 8px "Trebuchet MS", sans-serif';
    ctx.fillText('BOULANGERIE · CAFÉ', 133, 134);
    ctx.restore();

    // Rodillo decorativo de pared sobre batidoras
    ctx.save();
    ctx.fillStyle = '#b8763e';
    rr(ctx, 496, 108, 168, 4, 2);
    ctx.fill();
    // Rodillo
    ctx.fillStyle = '#d3a16a';
    rr(ctx, 514, 118, 48, 10, 4);
    ctx.fill();
    ctx.strokeStyle = '#7e522d';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#9b5c34';
    rr(ctx, 504, 120.5, 11, 5, 2);
    rr(ctx, 561, 120.5, 11, 5, 2);
    ctx.fill();
    // Cuchara y batidor de cobre
    drawHangingCopperMold(ctx, 600, 114, 10, 'tart');
    drawHangingCopperMold(ctx, 634, 114, 10, 'bundt');
    ctx.restore();

    // Campana extractora boutique de cobre sobre el horno doble (x: 710..966)
    ctx.save();
    var hg = ctx.createLinearGradient(710, 0, 966, 0);
    hg.addColorStop(0, '#5a3a28');
    hg.addColorStop(0.28, '#87573a');
    hg.addColorStop(0.55, '#a87049');
    hg.addColorStop(1, '#4b2f20');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.moveTo(732, 0);
    ctx.lineTo(944, 0);
    ctx.lineTo(966, 112);
    ctx.lineTo(710, 112);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#382115';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Faldón de latón inferior
    var trimG = ctx.createLinearGradient(706, 106, 970, 126);
    trimG.addColorStop(0, '#a67428');
    trimG.addColorStop(0.5, '#f2cc6e');
    trimG.addColorStop(1, '#9c6c22');
    ctx.fillStyle = trimG;
    rr(ctx, 706, 108, 264, 14, 3);
    ctx.fill();
    ctx.strokeStyle = '#5f3f12';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    // Remaches de latón
    ctx.fillStyle = '#5f3f12';
    for (var rv = 720; rv <= 956; rv += 39) {
      ctx.beginPath();
      ctx.arc(rv, 115, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Repisa derecha (frascos, platos decorativos y cajas)
    drawShelf(ctx, 988, 68, 212);
    drawWallJar(ctx, 1002, 39, 20, 29, '#f6f8fa', '#7aa9bd');
    drawWallJar(ctx, 1028, 36, 20, 32, '#f5d2df', '#c66f86');
    drawWallJar(ctx, 1054, 42, 20, 26, '#e7c993', '#8b5e36');
    ctx.fillStyle = '#e7d6be';
    rr(ctx, 1088, 44, 44, 24, 3);
    ctx.fill();
    ctx.fillStyle = '#c87c4b';
    ctx.fillRect(1108, 44, 4, 24);
    ctx.fillStyle = '#a2bca3';
    rr(ctx, 1138, 48, 42, 20, 3);
    ctx.fill();
    ctx.fillStyle = '#d9a33d';
    ctx.fillRect(1157, 48, 4, 20);

    // Muros laterales enmarcando la cocina 2.5D
    ctx.fillStyle = C.wallSageDark;
    ctx.fillRect(0, 0, 56, H);
    ctx.fillRect(W - 56, 0, 56, H);
    ctx.fillStyle = C.woodBase;
    ctx.fillRect(48, 0, 12, H);
    ctx.fillRect(W - 60, 0, 12, H);
    ctx.fillStyle = C.woodHighlight;
    ctx.fillRect(58, 0, 3, H);
    ctx.fillRect(W - 61, 0, 3, H);

    // Marco superior sutil del ventanal de entrada en el salón
    ctx.fillStyle = '#d9b571';
    ctx.fillRect(1112, H - 10, 108, 10);
    ctx.fillStyle = 'rgba(255, 246, 205, 0.35)';
    ctx.beginPath();
    ctx.moveTo(1112, H);
    ctx.lineTo(1220, H);
    ctx.lineTo(1145, 595);
    ctx.lineTo(985, 608);
    ctx.closePath();
    ctx.fill();

    // Plantitas decorativas en maceta de terracota (esquinas inferiores del salón)
    drawPottedPlant(ctx, 98, 636, 1.0);
    drawPottedPlant(ctx, 1200, 616, 0.88);
  }

  function drawPottedPlant(ctx, x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.fillStyle = 'rgba(32, 18, 10, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 14, 20, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Maceta terracota
    var pg = ctx.createLinearGradient(-15, -10, 15, 14);
    pg.addColorStop(0, '#d8885e');
    pg.addColorStop(1, '#995331');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.moveTo(-16, -12);
    ctx.lineTo(16, -12);
    ctx.lineTo(12, 12);
    ctx.quadraticCurveTo(0, 16, -12, 12);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#6f361c';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#c9784f';
    rr(ctx, -18, -16, 36, 6, 2);
    ctx.fill();
    ctx.stroke();

    // Follaje verde oliva
    var leaves = [
      { x: -12, y: -26, r: 12, c: '#5c7c57' },
      { x: 11, y: -24, r: 11, c: '#52704e' },
      { x: -5, y: -36, r: 13, c: '#6f9368' },
      { x: 7, y: -35, r: 11, c: '#7ca374' },
      { x: 0, y: -26, r: 12, c: '#86ab7c' }
    ];
    for (var i = 0; i < leaves.length; i++) {
      var lf = leaves[i];
      ctx.fillStyle = lf.c;
      ctx.beginPath();
      ctx.arc(lf.x, lf.y, lf.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function ensureStaticCache() {
    if (staticReady && staticCanvas) return staticCanvas;
    staticCanvas = document.createElement('canvas');
    staticCanvas.width = cfg.CANVAS.width;
    staticCanvas.height = cfg.CANVAS.height;
    var sctx = staticCanvas.getContext('2d');
    drawStaticFloor(sctx);
    drawStaticWalls(sctx);
    staticReady = true;
    return staticCanvas;
  }

  // --- Pilares laterales que conectan vitrina con paredes ---

  function drawBarriers(ctx) {
    var bars = cfg.WORLD.barriers;
    for (var i = 0; i < bars.length; i++) {
      var b = bars[i];
      var topY = b.y - 8;
      var frontY = b.y + 18;
      ctx.save();
      // Sombra de contacto
      ctx.fillStyle = 'rgba(32, 18, 10, 0.25)';
      ctx.fillRect(b.x, b.y + b.h - 2, b.w, 8);
      // Frontal roble oscuro
      drawWoodPanel(ctx, b.x, frontY, b.w, b.h - 18, '#7a5236', '#4e3320', 40 + i);
      // Moldura superior crema-mármol
      drawMarbleSurface(ctx, b.x, topY, b.w, 26, 90 + i * 7, 3);
      ctx.strokeStyle = '#9c8364';
      ctx.lineWidth = 1.2;
      rr(ctx, b.x, topY, b.w, 26, 3);
      ctx.stroke();

      // Decoración boutique en cada extremo (lámpara de mesa / caja de regalo)
      if (i === 0) {
        // Caja de regalo atada con lazo dorado
        ctx.fillStyle = '#c97e8d';
        rr(ctx, b.x + 28, topY - 12, 34, 22, 3);
        ctx.fill();
        ctx.fillStyle = '#f3cc6b';
        ctx.fillRect(b.x + 43, topY - 12, 4, 22);
        ctx.fillRect(b.x + 28, topY - 3, 34, 4);
      } else {
        // Lámpara de latón con tulipa cálida
        ctx.fillStyle = '#b4802a';
        ctx.fillRect(b.x + 46, topY - 10, 12, 18);
        ctx.fillStyle = '#fff0be';
        ctx.beginPath();
        ctx.moveTo(b.x + 36, topY - 10);
        ctx.lineTo(b.x + 68, topY - 10);
        ctx.lineTo(b.x + 60, topY - 24);
        ctx.lineTo(b.x + 44, topY - 24);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#a07222';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // --- Dibujo individual de cada estación ---

  function drawCounterBase(ctx, st, topH, seed, isWoodTop, pulse) {
    var lift = pulse ? Math.sin(pulse * Math.PI) * 2.2 : 0;
    var topY = st.y - 8 - lift;
    var frontY = st.y + topH - 8 - lift;
    var frontH = (st.y + st.h) - frontY;

    // Sombra de contacto proyectada
    ctx.fillStyle = 'rgba(32, 18, 10, 0.25)';
    ctx.fillRect(st.x + 2, st.y + st.h - 2, st.w - 4, 9);

    // Frente 2.5D de madera cálida
    drawWoodPanel(ctx, st.x, frontY, st.w, Math.max(16, frontH), C.woodMid, C.woodBase, seed);
    ctx.strokeStyle = '#472c1a';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(st.x + 0.5, frontY + 0.5, st.w - 1, Math.max(16, frontH) - 1);

    // Cubierta superior (mármol blanco o madera clara)
    if (isWoodTop) {
      drawWoodPanel(ctx, st.x, topY, st.w, topH, C.woodHighlight, C.woodLight, seed + 5);
    } else {
      drawMarbleSurface(ctx, st.x, topY, st.w, topH, seed, 3);
    }
    ctx.strokeStyle = isWoodTop ? '#78502e' : '#b7b0a4';
    ctx.lineWidth = 1.2;
    rr(ctx, st.x, topY, st.w, topH, 3);
    ctx.stroke();

    return { topY: topY, topH: topH, frontY: frontY, frontH: frontH, cx: st.x + st.w * 0.5, cy: topY + topH * 0.5 };
  }

  function drawPantryStation(ctx, st, sState, time) {
    var b = drawCounterBase(ctx, st, 42, st.x + st.y, true, sState.pulse);
    // Cajón/bandeja de madera interior para contener el ingrediente
    ctx.save();
    rr(ctx, st.x + 9, b.topY + 6, st.w - 18, 30, 5);
    ctx.fillStyle = '#754d30';
    ctx.fill();
    ctx.fillStyle = '#e7d6ba';
    rr(ctx, st.x + 12, b.topY + 9, st.w - 24, 24, 4);
    ctx.fill();

    // Ítem real ilustrado
    var bob = sState.pulse ? -Math.sin(sState.pulse * Math.PI) * 5 : Math.sin(time * 2 + st.x * 0.02) * 0.8;
    di.drawItem(ctx, b.cx, b.cy + 1 + bob, st.yields, 0.94, {});

    // Etiqueta de latón en el frente
    drawBrassPlaque(ctx, b.cx, b.frontY + Math.min(13, b.frontH * 0.5), st.label, Math.min(st.w - 10, 74));
    ctx.restore();
  }

  function drawMixerStation(ctx, st, sState, time) {
    var b = drawCounterBase(ctx, st, 42, st.x + 31, false, sState.pulse);
    ctx.save();
    // Base metálica pastelera donde encaja el bowl
    ctx.fillStyle = '#708774';
    ctx.beginPath();
    ctx.ellipse(b.cx, b.cy + 7, 24, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3f5243';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Pequeño emblema de batidora al fondo
    ctx.fillStyle = '#9bb09e';
    rr(ctx, b.cx - 8, b.topY - 8, 16, 12, 4);
    ctx.fill();
    ctx.strokeStyle = '#4e6352';
    ctx.stroke();

    if (sState.hasBowl && sState.bowl) {
      var wob = sState.working ? Math.sin(time * 28) * 1.6 : 0;
      di.drawBowl(ctx, b.cx + wob, b.cy + 1, sState.bowl, 1.05, {
        working: sState.working,
        mixingProgress: sState.progress,
        mixAngle: time * 14
      });
    } else {
      ctx.strokeStyle = 'rgba(92, 68, 48, 0.35)';
      ctx.setLineDash([4, 3]);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(b.cx, b.cy + 4, 17, 7, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    drawBrassPlaque(ctx, b.cx, b.frontY + 14, st.label, 68);
    ctx.restore();
  }

  function mapRawToRecipeId(itemType) {
    if (itemType === 'croissant_raw' || itemType === 'baked_croissant') return 'croissant';
    if (itemType === 'batter_vanilla' || itemType === 'baked_cupcake') return 'cupcake';
    if (itemType === 'tart_base_raw' || itemType === 'baked_tart_base') return 'tartlet';
    if (itemType === 'batter_choco' || itemType === 'baked_cake') return 'choco_cake';
    return 'croissant';
  }

  function drawOvenStation(ctx, st, sState, time) {
    var x = st.x;
    var y = st.y - 24;
    var w = st.w;
    var h = st.h + 24;
    var cx = x + w * 0.5;
    var quality = sState.item ? P.state.getBakeQuality(sState.heat) : 'raw';
    var hasItem = !!sState.item;
    var flicker = 0.88 + Math.sin(time * 13 + st.slotIndex * 2.1) * 0.12;

    ctx.save();
    // Sombra base
    ctx.fillStyle = 'rgba(30, 14, 8, 0.35)';
    ctx.fillRect(x, st.y + st.h - 2, w, 10);

    // Chasis profesional acero cepillado + cobre
    var bodyG = ctx.createLinearGradient(x, y, x + w, y + h);
    bodyG.addColorStop(0, '#4f5157');
    bodyG.addColorStop(0.55, '#3b3d42');
    bodyG.addColorStop(1, '#26272b');
    ctx.fillStyle = bodyG;
    rr(ctx, x, y, w, h, 5);
    ctx.fill();
    ctx.strokeStyle = '#1b1c1f';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Tapa superior de latón / cobre
    ctx.fillStyle = '#5c4132';
    rr(ctx, x + 2, y + 2, w - 4, 15, 3);
    ctx.fill();
    ctx.fillStyle = '#d9a441';
    ctx.fillRect(x + 2, y + 15, w - 4, 3);

    // Perillas de control de temperatura
    var knobCol = hasItem ? '#f29f46' : '#a99e90';
    for (var k = 0; k < 3; k++) {
      var kx = x + 26 + k * 33;
      ctx.fillStyle = '#202124';
      ctx.beginPath();
      ctx.arc(kx, y + 9.5, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = knobCol;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(kx, y + 9.5);
      ctx.lineTo(kx + (hasItem ? 3 : -2), y + 6.5);
      ctx.stroke();
    }

    // Cavidad refractaria con vidrio
    var winX = x + 11;
    var winY = y + 26;
    var winW = w - 22;
    var winH = h - 38;

    var glowStrength = hasItem ? (quality === 'burnt' ? 0.35 : 0.92 * flicker) : 0.42 * flicker;
    var cavG = ctx.createRadialGradient(cx, winY + winH * 0.65, 6, cx, winY + winH * 0.5, winW * 0.68);
    if (quality === 'burnt' && hasItem) {
      cavG.addColorStop(0, '#4d2b1c');
      cavG.addColorStop(0.55, '#2b1812');
      cavG.addColorStop(1, '#140c0a');
    } else {
      cavG.addColorStop(0, 'rgba(255, 224, 154, ' + glowStrength + ')');
      cavG.addColorStop(0.55, 'rgba(255, 138, 46, ' + (glowStrength * 0.78) + ')');
      cavG.addColorStop(1, 'rgba(130, 42, 16, 0.96)');
    }
    ctx.fillStyle = cavG;
    rr(ctx, winX, winY, winW, winH, 4);
    ctx.fill();

    // Bandeja metálica interior
    ctx.fillStyle = '#5c4b42';
    ctx.fillRect(winX + 5, winY + winH - 12, winW - 10, 5);

    // Producto horneándose en tiempo real dentro del vidrio
    if (hasItem) {
      var rId = mapRawToRecipeId(sState.item.type);
      di.drawBakedBase(ctx, cx, winY + winH - 16, rId, quality, sState.heat, 1.08, {
        inOven: true,
        noShadow: true
      });
    } else {
      // Silueta discreta de rejilla
      ctx.strokeStyle = 'rgba(255, 220, 170, 0.16)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(winX + 8, winY + winH - 15);
      ctx.lineTo(winX + winW - 8, winY + winH - 15);
      ctx.stroke();
    }

    // Cristal frontal con reflejo diagonal
    ctx.fillStyle = 'rgba(255, 240, 210, 0.12)';
    ctx.beginPath();
    ctx.moveTo(winX + 6, winY + winH);
    ctx.lineTo(winX + 26, winY);
    ctx.lineTo(winX + 42, winY);
    ctx.lineTo(winX + 22, winY + winH);
    ctx.closePath();
    ctx.fill();

    // Marco metálico y manija de latón
    ctx.strokeStyle = hasItem && quality === 'perfect' ? '#f7d56a' : '#8b8e94';
    ctx.lineWidth = hasItem && quality === 'perfect' ? 2.4 : 1.6;
    rr(ctx, winX, winY, winW, winH, 4);
    ctx.stroke();

    // Manija
    var mg = ctx.createLinearGradient(winX + 8, winY - 4, winX + winW - 8, winY + 2);
    mg.addColorStop(0, '#a6732a');
    mg.addColorStop(0.5, '#f4d27d');
    mg.addColorStop(1, '#996821');
    ctx.fillStyle = mg;
    rr(ctx, winX + 10, winY - 5, winW - 20, 5, 2.5);
    ctx.fill();

    // Resplandor cálido en el piso frente al horno
    var floorG = ctx.createRadialGradient(cx, st.y + st.h + 4, 8, cx, st.y + st.h + 18, 68);
    floorG.addColorStop(0, 'rgba(255, 166, 72, ' + (0.28 * glowStrength) + ')');
    floorG.addColorStop(1, 'rgba(255, 140, 48, 0)');
    ctx.fillStyle = floorG;
    ctx.beginPath();
    ctx.ellipse(cx, st.y + st.h + 16, 68, 30, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawSinkStation(ctx, st, sState, time) {
    var b = drawCounterBase(ctx, st, 42, st.x + 19, false, sState.pulse);
    ctx.save();
    // Fregadero acero inoxidable cepillado
    var basinG = ctx.createLinearGradient(st.x + 14, b.topY + 6, st.x + 14, b.topY + 34);
    basinG.addColorStop(0, '#c6d1d6');
    basinG.addColorStop(0.5, '#9ab0ba');
    basinG.addColorStop(1, '#6f8791');
    ctx.fillStyle = basinG;
    rr(ctx, st.x + 12, b.topY + 5, st.w - 24, 30, 5);
    ctx.fill();
    ctx.strokeStyle = '#4e636b';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Agua brillante
    ctx.fillStyle = 'rgba(130, 206, 232, 0.58)';
    rr(ctx, st.x + 16, b.topY + 10, st.w - 32, 22, 4);
    ctx.fill();

    // Grifo cuello de cisne dorado
    ctx.strokeStyle = '#d49d3b';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(b.cx, b.topY - 6);
    ctx.quadraticCurveTo(b.cx, b.topY - 17, b.cx + 12, b.topY - 11);
    ctx.quadraticCurveTo(b.cx + 18, b.topY - 6, b.cx + 12, b.topY + 5);
    ctx.stroke();
    ctx.strokeStyle = '#f5d98a';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Chorro de agua al lavar
    if (sState.working) {
      ctx.fillStyle = 'rgba(205, 244, 255, 0.85)';
      var jw = 3 + Math.sin(time * 24) * 1;
      ctx.fillRect(b.cx + 10 - jw * 0.5, b.topY + 5, jw, 16);
      // Espuma blanca
      for (var f = 0; f < 5; f++) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
        ctx.beginPath();
        ctx.arc(b.cx - 12 + f * 9, b.cy + 2 + Math.sin(time * 8 + f) * 2, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Bowls limpios / sucios visibles
    if (sState.cleanBowls > 0) {
      di.drawBowl(ctx, st.x + 26, b.cy + 2, { type: 'bowl', state: 'empty' }, 0.62, {});
    }
    if (sState.washingItem) {
      di.drawItem(ctx, b.cx + 6, b.cy + 4, sState.washingItem, 0.72, {});
    } else if (sState.dirtyQueue.length > 0) {
      di.drawItem(ctx, b.cx + 18, b.cy + 2, sState.dirtyQueue[0], 0.72, {});
    }

    // Contadores discretos de cola sucia y bowls limpios
    var tag = 'Limpios: ' + sState.cleanBowls;
    if (sState.dirtyQueue.length > 0 || sState.washingItem) {
      var totalDirty = sState.dirtyQueue.length + (sState.washingItem ? 1 : 0);
      tag = 'Sucia: ' + totalDirty + ' · B:' + sState.cleanBowls;
    }
    drawBrassPlaque(ctx, b.cx, b.frontY + 14, tag, 96);
    ctx.restore();
  }

  function drawTrashStation(ctx, st, sState) {
    var lift = sState.pulse ? Math.sin(sState.pulse * Math.PI) * 2 : 0;
    var cx = st.x + st.w * 0.5;
    var cy = st.y + 22 - lift;
    var open = sState.lidOpen || 0;

    ctx.save();
    // Sombra de contacto
    ctx.fillStyle = 'rgba(30, 16, 8, 0.28)';
    ctx.beginPath();
    ctx.ellipse(cx, st.y + st.h - 2, 27, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Base gabinete de madera
    drawWoodPanel(ctx, st.x + 6, st.y + 18, st.w - 12, st.h - 18, '#85583a', '#533521', 55);
    ctx.strokeStyle = '#3a2213';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(st.x + 6.5, st.y + 18.5, st.w - 13, st.h - 19);

    // Boca oscura del cubo de cobre
    ctx.fillStyle = '#2c201b';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 24, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    // Objeto cayendo
    if (sState.dropAnim > 0) {
      var t = 1 - sState.dropAnim;
      ctx.fillStyle = sState.dropColor || '#d9c5a0';
      ctx.beginPath();
      ctx.arc(cx, cy - 18 + t * 24, 6 * (1 - t * 0.4), 0, Math.PI * 2);
      ctx.fill();
    }

    // Tapa basculante de latón/cobre
    ctx.save();
    ctx.translate(cx, cy - open * 14);
    ctx.rotate(-open * 0.42);
    var lg = ctx.createLinearGradient(cx - 26, 0, cx + 26, 0);
    lg.addColorStop(0, '#965831');
    lg.addColorStop(0.5, '#de9c63');
    lg.addColorStop(1, '#7a4221');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.ellipse(0, 0, 26, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#4e2912';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    // Asa superior
    ctx.fillStyle = '#f2ca70';
    rr(ctx, -7, -4, 14, 4.5, 2);
    ctx.fill();
    ctx.restore();

    drawBrassPlaque(ctx, cx, st.y + st.h - 13, 'Basura', 56);
    ctx.restore();
  }

  function drawMarbleStation(ctx, st, sState, time) {
    var b = drawCounterBase(ctx, st, 40, st.x + st.y * 2, false, sState.pulse);
    ctx.save();
    // Tabla de madera para picar / moldear en la esquina
    ctx.fillStyle = '#c89b6b';
    rr(ctx, st.x + 10, b.topY + 6, 36, 28, 4);
    ctx.fill();
    ctx.strokeStyle = '#8b5e36';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Silueta tenue de estación
    if (st.mode === 'croissant') {
      ctx.fillStyle = '#d3a26e';
      rr(ctx, st.x + st.w - 40, b.topY + 8, 28, 7, 3);
      ctx.fill();
      ctx.fillStyle = '#995b34';
      rr(ctx, st.x + st.w - 46, b.topY + 9.5, 7, 4, 1.5);
      rr(ctx, st.x + st.w - 13, b.topY + 9.5, 7, 4, 1.5);
      ctx.fill();
    } else {
      // Molde acanalado de tartaleta
      ctx.strokeStyle = '#c27b48';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(st.x + st.w - 28, b.topY + 14, 12, 6, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (sState.item) {
      var sx = sState.working ? Math.sin(time * 24) * 2 : 0;
      di.drawItem(ctx, b.cx + sx, b.cy + 1, sState.item, 0.98, {});
    }

    drawBrassPlaque(
      ctx,
      b.cx,
      b.frontY + 13,
      st.mode === 'croissant' ? 'Croissant / Picar' : 'Tartaleta / Picar',
      98
    );
    ctx.restore();
  }

  function drawDecorateStation(ctx, st, sState, time) {
    var b = drawCounterBase(ctx, st, 40, st.x + 123, false, sState.pulse);
    ctx.save();
    // Base giratoria / tapete encaje de pastelería
    ctx.fillStyle = 'rgba(202, 160, 172, 0.35)';
    ctx.beginPath();
    ctx.ellipse(b.cx, b.cy + 2, 27, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.setLineDash([3, 3]);
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.setLineDash([]);

    // Manga pastelera apoyada al costado
    ctx.save();
    ctx.translate(st.x + 18, b.topY + 12);
    ctx.rotate(-0.6);
    ctx.fillStyle = '#fff9ee';
    ctx.strokeStyle = '#b4a18d';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-4, -9);
    ctx.lineTo(4, -9);
    ctx.lineTo(1.2, 6);
    ctx.lineTo(-1.2, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    if (sState.item) {
      var sc = sState.working ? 1.0 + Math.sin(time * 18) * 0.04 : 1.0;
      di.drawItem(ctx, b.cx + 2, b.cy + 1, sState.item, sc, {});
    }

    drawBrassPlaque(ctx, b.cx, b.frontY + 13, st.label, 74);
    ctx.restore();
  }

  function drawPlatesStation(ctx, st, sState) {
    var b = drawCounterBase(ctx, st, 42, st.x + 41, true, sState.pulse);
    ctx.save();
    var show = Math.min(6, Math.max(0, sState.count));
    for (var i = 0; i < show; i++) {
      di.drawPlate(ctx, b.cx, b.cy + 6 - i * 3.8, false, 0.84);
    }
    if (show === 0) {
      ctx.fillStyle = 'rgba(180, 62, 54, 0.82)';
      ctx.font = '800 10px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('¡LAVAR!', b.cx, b.cy + 4);
    }
    drawBrassPlaque(ctx, b.cx, b.frontY + 14, 'Platos (' + sState.count + ')', 74);
    ctx.restore();
  }

  function drawBoxesStation(ctx, st, sState) {
    var b = drawCounterBase(ctx, st, 40, st.x + 71, true, sState.pulse);
    ctx.save();
    di.drawEmptyBox(ctx, b.cx, b.cy + 6, 0.82);
    di.drawEmptyBox(ctx, b.cx, b.cy - 2, 0.82);
    drawBrassPlaque(ctx, b.cx, b.frontY + 13, 'Cajas ∞', 68);
    ctx.restore();
  }

  function drawDirtyRackStation(ctx, st, sState) {
    var b = drawCounterBase(ctx, st, 24, st.x + 15, true, sState.pulse);
    ctx.save();
    // Bandeja receptora gris-bronce
    ctx.fillStyle = '#5c4b42';
    rr(ctx, st.x + 14, b.topY + 4, st.w - 28, 18, 4);
    ctx.fill();
    var n = Math.min(5, sState.items.length);
    for (var i = 0; i < n; i++) {
      di.drawPlate(ctx, b.cx, b.topY + 12 - i * 4, true, 0.78);
    }
    drawBrassPlaque(ctx, b.cx, b.frontY + 20, sState.items.length > 0 ? 'Sucio (' + sState.items.length + ')' : 'Loza Sucia', 86);
    ctx.restore();
  }

  function drawServeStation(ctx, st, sState, time) {
    var b = drawCounterBase(ctx, st, 24, st.x + 101, false, sState.pulse);
    ctx.save();
    // Tapete verde salvia de entrega con borde dorado
    ctx.fillStyle = '#6f8a73';
    rr(ctx, st.x + 14, b.topY + 4, st.w - 28, 16, 4);
    ctx.fill();
    ctx.strokeStyle = '#e5b84b';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Campanilla dorada de vitrina
    var bellX = st.id === 'serve_1' ? st.x + st.w - 26 : st.x + 26;
    var bellY = b.topY + 10;
    var ring = (sState.bellTimer || 0) > 0 ? Math.sin(time * 36) * 2.5 : 0;
    ctx.save();
    ctx.translate(bellX + ring, bellY);
    ctx.fillStyle = '#4f3b2e';
    ctx.beginPath();
    ctx.ellipse(0, 4, 10, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    var bg = ctx.createRadialGradient(-3, -3, 1, 0, 0, 9);
    bg.addColorStop(0, '#fff3b8');
    bg.addColorStop(0.55, '#e0a93f');
    bg.addColorStop(1, '#9c6b1c');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(0, 2, 8.2, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff5cf';
    ctx.beginPath();
    ctx.arc(0, -6.5, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Postre recién entregado brevemente sobre el mostrador
    if (sState.displayItem) {
      di.drawItem(ctx, b.cx, b.topY + 8, sState.displayItem, 0.88, {});
    }

    drawBrassPlaque(ctx, b.cx, b.frontY + 21, 'ENTREGA', 82);
    ctx.restore();
  }

  function drawDisplayCase(ctx, st, time) {
    var topY = st.y - 8;
    var frontY = st.y + 16;
    var glassH = 26;
    var baseY = frontY + glassH;
    var baseH = (st.y + st.h) - baseY;

    ctx.save();
    // Base madera boutique iluminada
    ctx.fillStyle = 'rgba(32, 18, 10, 0.25)';
    ctx.fillRect(st.x + 2, st.y + st.h - 2, st.w - 4, 9);
    drawWoodPanel(ctx, st.x, baseY, st.w, Math.max(18, baseH), '#8a5d3d', '#543723', st.x);

    // Interior oscuro cálido de la vitrina iluminada con LED
    var inG = ctx.createLinearGradient(0, topY + 6, 0, baseY);
    inG.addColorStop(0, '#fff3d4');
    inG.addColorStop(0.45, '#ead8b8');
    inG.addColorStop(1, '#b89b72');
    ctx.fillStyle = inG;
    ctx.fillRect(st.x + 6, topY + 6, st.w - 12, baseY - topY - 6);

    // Fila de postres artesanales en exhibición
    var showcase = st.id === 'display_left'
      ? [
          { type: 'assembled_dish', container: 'plate', baseId: 'croissant', bakeQuality: 'perfect', creamLayers: [], toppings: ['powder_sugar'] },
          { type: 'assembled_dish', container: 'plate', baseId: 'cupcake', bakeQuality: 'perfect', creamLayers: ['cream_strawberry'], toppings: ['sprinkles'] },
          { type: 'assembled_dish', container: 'plate', baseId: 'tartlet', bakeQuality: 'perfect', creamLayers: ['cream_vanilla'], toppings: ['strawberry_sliced'] },
          { type: 'assembled_dish', container: 'plate', baseId: 'choco_cake', bakeQuality: 'perfect', creamLayers: ['cream_choco'], toppings: ['choco_shavings', 'strawberry_sliced'] }
        ]
      : [
          { type: 'assembled_dish', container: 'plate', baseId: 'cupcake', bakeQuality: 'perfect', creamLayers: ['cream_vanilla'], toppings: ['sprinkles'] },
          { type: 'assembled_dish', container: 'plate', baseId: 'croissant', bakeQuality: 'perfect', creamLayers: [], toppings: ['powder_sugar'] },
          { type: 'assembled_dish', container: 'plate', baseId: 'tartlet', bakeQuality: 'perfect', creamLayers: ['cream_vanilla'], toppings: ['strawberry_sliced'] }
        ];

    var count = showcase.length;
    var step = (st.w - 30) / count;
    for (var i = 0; i < count; i++) {
      var px = st.x + 15 + step * (i + 0.5);
      var py = frontY + 12;
      di.drawDish(ctx, px, py, showcase[i], 0.72, {});
    }

    // Cristal frontal translúcido con reflejos diagonales animados
    ctx.fillStyle = 'rgba(220, 242, 250, 0.24)';
    ctx.fillRect(st.x + 4, topY + 2, st.w - 8, baseY - topY - 2);
    var sweep = ((time * 24) % (st.w + 90)) - 45;
    ctx.save();
    ctx.beginPath();
    ctx.rect(st.x + 4, topY + 2, st.w - 8, baseY - topY - 2);
    ctx.clip();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.beginPath();
    ctx.moveTo(st.x + sweep, topY);
    ctx.lineTo(st.x + sweep + 22, topY);
    ctx.lineTo(st.x + sweep - 12, baseY);
    ctx.lineTo(st.x + sweep - 34, baseY);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Perfiles de latón de la vitrina
    ctx.strokeStyle = '#d9a441';
    ctx.lineWidth = 2.2;
    ctx.strokeRect(st.x + 3, topY + 1, st.w - 6, baseY - topY - 1);
    ctx.fillStyle = '#fff5cf';
    ctx.fillRect(st.x + 8, topY + 3, st.w - 16, 2.5);

    ctx.restore();
  }

  function drawStation(ctx, st, sState, time) {
    if (st.type === 'pantry') drawPantryStation(ctx, st, sState, time);
    else if (st.type === 'mixer') drawMixerStation(ctx, st, sState, time);
    else if (st.type === 'oven') drawOvenStation(ctx, st, sState, time);
    else if (st.type === 'sink') drawSinkStation(ctx, st, sState, time);
    else if (st.type === 'trash') drawTrashStation(ctx, st, sState);
    else if (st.type === 'marble') drawMarbleStation(ctx, st, sState, time);
    else if (st.type === 'decorate') drawDecorateStation(ctx, st, sState, time);
    else if (st.type === 'plates') drawPlatesStation(ctx, st, sState);
    else if (st.type === 'boxes') drawBoxesStation(ctx, st, sState);
    else if (st.type === 'dirty_rack') drawDirtyRackStation(ctx, st, sState);
    else if (st.type === 'serve') drawServeStation(ctx, st, sState, time);
    else if (st.type === 'display') drawDisplayCase(ctx, st, time);
  }

  // --- Superposición diegética (barras de progreso, alertas del horno y resaltado [E]) ---

  function drawProgressBar(ctx, cx, y, w, ratio, color, label) {
    var h = 9;
    var r = Math.max(0, Math.min(1, ratio));
    ctx.save();
    rr(ctx, cx - w * 0.5, y - h * 0.5, w, h, 4.5);
    ctx.fillStyle = 'rgba(34, 20, 12, 0.85)';
    ctx.fill();
    if (r > 0.01) {
      rr(ctx, cx - w * 0.5 + 1.5, y - h * 0.5 + 1.5, (w - 3) * r, h - 3, 3.5);
      ctx.fillStyle = color || '#8bd17c';
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255, 244, 212, 0.72)';
    ctx.lineWidth = 1;
    rr(ctx, cx - w * 0.5, y - h * 0.5, w, h, 4.5);
    ctx.stroke();

    if (label) {
      ctx.font = '800 9px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff9eb';
      ctx.strokeStyle = '#2a1810';
      ctx.lineWidth = 2.6;
      ctx.strokeText(label, cx, y - 9);
      ctx.fillText(label, cx, y - 9);
    }
    ctx.restore();
  }

  function drawOvenGaugeAndAlerts(ctx, st, sState, time) {
    if (!sState.item) return;
    var cx = st.x + st.w * 0.5;
    var th = cfg.BALANCE.bakeThresholds;
    var maxH = cfg.BALANCE.ovenMaxHeatProgress;
    var ratio = Math.max(0, Math.min(1, sState.heat / maxH));
    var quality = P.state.getBakeQuality(sState.heat);

    // Barra térmica tricolor justo debajo de la repisa del horno
    var gw = 84;
    var gh = 9;
    var gy = st.y + st.h - 2;
    ctx.save();
    rr(ctx, cx - gw * 0.5, gy, gw, gh, 4);
    ctx.fillStyle = '#2c1b13';
    ctx.fill();

    // Zonas de color: crudo/horneando -> dorado perfecto -> quemado
    var pxPerfStart = (th.baking / maxH) * (gw - 4);
    var pxPerfEnd = (th.perfect / maxH) * (gw - 4);
    var pxBurn = (th.overcooked / maxH) * (gw - 4);

    ctx.fillStyle = '#e6c278';
    ctx.fillRect(cx - gw * 0.5 + 2, gy + 2, pxPerfStart, gh - 4);
    ctx.fillStyle = '#6ec26b';
    ctx.fillRect(cx - gw * 0.5 + 2 + pxPerfStart, gy + 2, pxPerfEnd - pxPerfStart, gh - 4);
    ctx.fillStyle = '#e08938';
    ctx.fillRect(cx - gw * 0.5 + 2 + pxPerfEnd, gy + 2, pxBurn - pxPerfEnd, gh - 4);
    ctx.fillStyle = '#cf3f34';
    ctx.fillRect(cx - gw * 0.5 + 2 + pxBurn, gy + 2, (gw - 4) - pxBurn, gh - 4);

    // Marcador móvil
    var mx = cx - gw * 0.5 + 2 + ratio * (gw - 4);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#1f120b';
    ctx.lineWidth = 1.4;
    rr(ctx, mx - 2.5, gy - 2, 5, gh + 4, 2);
    ctx.fill();
    ctx.stroke();

    // Insignia flotante llamativa si está listo o quemándose
    if (quality === 'perfect' || quality === 'overcooked' || quality === 'burnt') {
      var bob = Math.sin(time * (quality === 'burnt' ? 18 : 10)) * 3;
      var by = st.y - 38 + bob;
      var bgCol = quality === 'perfect' ? '#3d8f44' : quality === 'overcooked' ? '#cf7629' : '#b8322a';
      var txt = quality === 'perfect' ? '¡LISTO! ★' : quality === 'overcooked' ? '¡PASADO!' : '¡QUEMADO!';

      rr(ctx, cx - 38, by - 10, 76, 19, 9);
      ctx.fillStyle = bgCol;
      ctx.fill();
      ctx.strokeStyle = '#fff5d4';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = '#fffdf8';
      ctx.font = '800 10px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(txt, cx, by - 0.5);
    }

    ctx.restore();
  }

  function drawHighlightAndPrompt(ctx, st, prompt, time) {
    if (!st || st.nonInteractive) return;
    var pulse = 0.72 + Math.sin(time * 7) * 0.25;
    var topY = st.type === 'oven' ? st.y - 24 : st.y - 8;
    var h = st.type === 'oven' ? st.h + 24 : st.h + 8;

    ctx.save();
    ctx.strokeStyle = 'rgba(247, 206, 104, ' + pulse + ')';
    ctx.lineWidth = 3;
    rr(ctx, st.x - 2, topY - 2, st.w + 4, h + 4, 6);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 250, 224, ' + (pulse * 0.85) + ')';
    ctx.lineWidth = 1.2;
    rr(ctx, st.x - 4, topY - 4, st.w + 8, h + 8, 8);
    ctx.stroke();

    if (prompt) {
      var label = '[E] ' + prompt;
      ctx.font = '800 11.5px "Trebuchet MS", "Segoe UI", sans-serif';
      var tw = Math.max(66, ctx.measureText(label).width + 20);
      var px = Math.max(tw * 0.5 + 12, Math.min(cfg.CANVAS.width - tw * 0.5 - 12, st.x + st.w * 0.5));
      var py = topY - 18 + Math.sin(time * 5) * 1.5;

      rr(ctx, px - tw * 0.5, py - 11, tw, 22, 11);
      ctx.fillStyle = 'rgba(42, 26, 18, 0.92)';
      ctx.fill();
      ctx.strokeStyle = C.highlightGold;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.fillStyle = '#fff8e2';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, px, py + 0.5);
    }
    ctx.restore();
  }

  function drawDashIndicator(ctx, player) {
    if ((player.dashCooldown || 0) <= 0.02) return;
    var maxCd = cfg.BALANCE.dashCooldown;
    var ratio = 1 - Math.max(0, Math.min(1, player.dashCooldown / maxCd));
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 240, 196, 0.72)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(player.x, player.y + 4, 18, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * ratio);
    ctx.stroke();
    ctx.restore();
  }

  // --- Iluminación ambiental / motas de polvo dorado ---

  function drawAmbientLighting(ctx, state, time) {
    var W = cfg.CANVAS.width;
    var H = cfg.CANVAS.height;
    var dayFrac = state.dayDuration > 0 ? Math.min(1, state.timeElapsed / state.dayDuration) : 0;

    // Motas flotantes en la luz cálida de la pastelería
    ctx.save();
    for (var i = 0; i < 16; i++) {
      var mx = ((i * 97 + time * (8 + (i % 4) * 3)) % (W - 140)) + 70;
      var my = 160 + ((i * 53 + Math.sin(time * 0.8 + i) * 18) % 390);
      var ma = 0.16 + Math.sin(time * 2.1 + i * 1.7) * 0.12;
      ctx.fillStyle = 'rgba(255, 238, 190, ' + Math.max(0.04, ma) + ')';
      ctx.beginPath();
      ctx.arc(mx, my, 1.4 + (i % 2), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Variación sutil mañana -> atardecer
    if (state.phase === 'playing' || state.phase === 'paused') {
      var sunsetAlpha = dayFrac > 0.58 ? ((dayFrac - 0.58) / 0.42) * 0.16 : 0;
      if (sunsetAlpha > 0.005) {
        ctx.save();
        ctx.fillStyle = 'rgba(214, 118, 48, ' + sunsetAlpha + ')';
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
      }
    }

    // Viñeta cálida periférica suave
    var vig = ctx.createRadialGradient(W * 0.5, H * 0.5, H * 0.42, W * 0.5, H * 0.5, W * 0.64);
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(26, 15, 9, 0.28)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);
  }

  // --- Renderizado completo de un frame ---

  function render(ctx, state, time) {
    var t = time || state.worldTime || 0;
    var W = cfg.CANVAS.width;
    var H = cfg.CANVAS.height;

    ctx.save();
    ctx.clearRect(0, 0, W, H);

    // Micro screen shake
    if ((state.shakeTime || 0) > 0 && state.shakeIntensity > 0) {
      var decay = state.shakeTime / Math.max(0.01, state.shakeDuration);
      var mag = state.shakeIntensity * decay;
      ctx.translate((Math.random() * 2 - 1) * mag, (Math.random() * 2 - 1) * mag);
    }

    // 1. Escenario base cacheado
    var bg = ensureStaticCache();
    ctx.drawImage(bg, 0, 0);

    // 2. Pilares laterales del mostrador y partículas bajo los pies
    drawBarriers(ctx);
    P.particles.drawUnder(ctx);

    // 3. Cola de render Y-sorting (estaciones + chef + clientes)
    var drawables = [];
    var stations = cfg.STATIONS;
    for (var i = 0; i < stations.length; i++) {
      var st = stations[i];
      drawables.push({
        sortY: st.y + st.h,
        kind: 'station',
        st: st,
        sState: state.stationStates[st.id] || {}
      });
    }

    drawables.push({
      sortY: state.player.y,
      kind: 'player'
    });

    for (var c = 0; c < state.customers.length; c++) {
      drawables.push({
        sortY: state.customers[c].y,
        kind: 'customer',
        customer: state.customers[c]
      });
    }

    drawables.sort(function (a, b) {
      return a.sortY - b.sortY;
    });

    for (var d = 0; d < drawables.length; d++) {
      var entry = drawables[d];
      if (entry.kind === 'station') {
        drawStation(ctx, entry.st, entry.sState, t);
      } else if (entry.kind === 'player') {
        drawDashIndicator(ctx, state.player);
        dc.drawChef(ctx, state.player, t);
      } else if (entry.kind === 'customer') {
        dc.drawCustomer(ctx, entry.customer, t);
      }
    }

    // 4. Indicadores diegéticos y alertas (siempre legibles sobre el escenario)
    for (var j = 0; j < stations.length; j++) {
      var st2 = stations[j];
      var ss = state.stationStates[st2.id];
      if (!ss) continue;
      if (st2.type === 'oven') {
        drawOvenGaugeAndAlerts(ctx, st2, ss, t);
      } else if (st2.type === 'mixer' && ss.working) {
        drawProgressBar(ctx, st2.x + st2.w * 0.5, st2.y - 18, 72, ss.progress, '#83c27a', 'Batiendo…');
      } else if (st2.type === 'marble' && ss.working) {
        drawProgressBar(ctx, st2.x + st2.w * 0.5, st2.y - 18, 74, ss.progress, '#e5b84b', 'Preparando…');
      } else if (st2.type === 'decorate' && ss.working) {
        drawProgressBar(ctx, st2.x + st2.w * 0.5, st2.y - 18, 72, ss.progress, '#e392ab', 'Decorando…');
      } else if (st2.type === 'sink' && ss.working) {
        drawProgressBar(ctx, st2.x + st2.w * 0.5, st2.y - 18, 76, ss.progress, '#68b9de', 'Lavando…');
      }
    }

    // 5. Resaltado dorado y etiqueta contextual sobre estación cercana
    if (state.phase === 'playing' && state.nearestStationId) {
      var nSt = cfg.STATION_MAP[state.nearestStationId];
      if (nSt) {
        drawHighlightAndPrompt(ctx, nSt, state.interactPrompt, t);
      }
    }

    // 6. Partículas y textos flotantes encima del mundo
    P.particles.draw(ctx);

    // 7. Motas doradas y grading de hora del día
    drawAmbientLighting(ctx, state, t);

    ctx.restore();
  }

  function invalidateCache() {
    staticReady = false;
    staticCanvas = null;
  }

  P.drawWorld = {
    render: render,
    invalidateCache: invalidateCache
  };
})(window.Patisserie);