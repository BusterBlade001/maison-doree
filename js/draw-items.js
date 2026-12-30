window.Patisserie = window.Patisserie || {};

(function (P) {
  'use strict';

  var cfg = P.config;

  // --- Utilidades de color y geometría ---

  function hexToRgb(hex) {
    var h = hex.replace('#', '');
    if (h.length === 3) {
      h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    }
    var n = parseInt(h, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  function lerpColor(a, b, t) {
    var k = Math.max(0, Math.min(1, t));
    var ca = hexToRgb(a);
    var cb = hexToRgb(b);
    var r = Math.round(ca.r + (cb.r - ca.r) * k);
    var g = Math.round(ca.g + (cb.g - ca.g) * k);
    var bl = Math.round(ca.b + (cb.b - ca.b) * k);
    return 'rgb(' + r + ',' + g + ',' + bl + ')';
  }

  function roundRect(ctx, x, y, w, h, r) {
    var rad = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  function drawShadow(ctx, x, y, rx, ry, alpha) {
    ctx.save();
    ctx.fillStyle = 'rgba(38, 22, 12, ' + (alpha == null ? 0.24 : alpha) + ')';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // --- Curva de color y volumen según horneado ---

  function qualityToHeat(quality) {
    if (quality === 'raw') return 0.14;
    if (quality === 'baking') return 0.62;
    if (quality === 'perfect') return 1.05;
    if (quality === 'overcooked') return 1.44;
    if (quality === 'burnt') return 1.78;
    return 1.05;
  }

  function getBakePalette(recipeId, bakeQuality, heatRatio) {
    var th = cfg.BALANCE.bakeThresholds;
    var h = typeof heatRatio === 'number' ? heatRatio : qualityToHeat(bakeQuality);
    var isChoco = recipeId === 'choco_cake';

    var stops = isChoco
      ? [
          { h: 0.0, top: '#9c7155', mid: '#7d543c', dark: '#5e3b27', rim: '#472a1a' },
          { h: th.raw, top: '#8e6248', mid: '#6e4731', dark: '#523221', rim: '#3f2416' },
          { h: th.baking, top: '#78482f', mid: '#5d3420', dark: '#432315', rim: '#31180d' },
          { h: 1.06, top: '#6d3c24', mid: '#512a17', dark: '#381b0e', rim: '#261108' },
          { h: th.perfect, top: '#5a311e', mid: '#422214', dark: '#2c150c', rim: '#1d0d07' },
          { h: th.overcooked, top: '#3c251d', mid: '#2b1a14', dark: '#1e110d', rim: '#120907' },
          { h: 1.85, top: '#2b2422', mid: '#1f1918', dark: '#151110', rim: '#0d0a0a' }
        ]
      : [
          { h: 0.0, top: '#fbf2db', mid: '#f0dfbb', dark: '#d6bf93', rim: '#b89f72' },
          { h: th.raw, top: '#f7e6bd', mid: '#e8cc92', dark: '#caa86c', rim: '#ab8a51' },
          { h: th.baking, top: '#f2cd7a', mid: '#dfa94c', dark: '#bf842d', rim: '#99641f' },
          { h: 1.06, top: '#f0b857', mid: '#d6892f', dark: '#ad631b', rim: '#824411' },
          { h: th.perfect, top: '#dfa043', mid: '#bf7325', dark: '#944f17', rim: '#6c360e' },
          { h: th.overcooked, top: '#945a2f', mid: '#6f3e1d', dark: '#4e2911', rim: '#361a0a' },
          { h: 1.85, top: '#3a302d', mid: '#28211f', dark: '#1c1615', rim: '#120e0d' }
        ];

    var lo = stops[0];
    var hi = stops[stops.length - 1];
    for (var i = 0; i < stops.length - 1; i++) {
      if (h >= stops[i].h && h <= stops[i + 1].h) {
        lo = stops[i];
        hi = stops[i + 1];
        break;
      }
    }
    var span = Math.max(0.001, hi.h - lo.h);
    var t = Math.max(0, Math.min(1, (h - lo.h) / span));

    // Crecimiento de volumen progresivo en el horno
    var rise = Math.max(0, Math.min(1.08, h / 1.05));
    var puff = 0.86 + rise * 0.24;
    if (h > th.perfect) {
      puff = Math.max(0.95, puff - (h - th.perfect) * 0.12);
    }

    return {
      top: lerpColor(lo.top, hi.top, t),
      mid: lerpColor(lo.mid, hi.mid, t),
      dark: lerpColor(lo.dark, hi.dark, t),
      rim: lerpColor(lo.rim, hi.rim, t),
      heat: h,
      puff: puff,
      isBurnt: h >= th.overcooked,
      isOver: h >= th.perfect && h < th.overcooked
    };
  }

  function getCreamPalette(creamId) {
    if (creamId === 'cream_strawberry') {
      return { light: '#ffd4df', mid: '#f29eb3', dark: '#cb6f88', stroke: '#9f4e65', drip: '#ec89a2' };
    }
    if (creamId === 'cream_choco') {
      return { light: '#8b573c', mid: '#5f3521', dark: '#3e2013', stroke: '#29130a', drip: '#4f2b1a' };
    }
    return { light: '#fffef8', mid: '#f6ebd5', dark: '#dec8a2', stroke: '#b89f79', drip: '#f1e3c7' };
  }

  // --- Contenedores (Plato, Caja, Bowl) ---

  function drawPlate(ctx, x, y, dirty, scale) {
    var s = scale || 1;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);

    drawShadow(ctx, 0, 7, 23, 8.5, 0.26);

    // Base exterior cerámica
    var rimGrad = ctx.createLinearGradient(-22, -6, 22, 10);
    rimGrad.addColorStop(0, dirty ? '#d8ccbc' : '#ffffff');
    rimGrad.addColorStop(0.55, dirty ? '#c2b3a1' : '#e8ecee');
    rimGrad.addColorStop(1, dirty ? '#9f8e7b' : '#c6cfd4');
    ctx.fillStyle = rimGrad;
    ctx.beginPath();
    ctx.ellipse(0, 2, 23, 10.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = dirty ? '#7d6c5d' : '#9aa6ad';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Superficie superior con filete dorado
    var topGrad = ctx.createRadialGradient(-5, -3, 2, 0, 0, 22);
    topGrad.addColorStop(0, dirty ? '#d6c6b1' : '#ffffff');
    topGrad.addColorStop(0.75, dirty ? '#c4b19b' : '#f1f4f5');
    topGrad.addColorStop(1, dirty ? '#b19c85' : '#dce3e6');
    ctx.fillStyle = topGrad;
    ctx.beginPath();
    ctx.ellipse(0, -1, 22, 9.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Anillo interior y filete dorado boutique
    ctx.strokeStyle = dirty ? 'rgba(130, 98, 70, 0.45)' : 'rgba(205, 162, 74, 0.65)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(0, -1, 17.5, 7.6, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = dirty ? 'rgba(166, 140, 112, 0.25)' : 'rgba(210, 220, 226, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, -0.5, 14.2, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    if (dirty) {
      // Manchas de crema/chocolate y migas secas
      ctx.fillStyle = 'rgba(104, 58, 34, 0.56)';
      ctx.beginPath();
      ctx.ellipse(-5, -1.5, 7, 2.8, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(206, 128, 138, 0.48)';
      ctx.beginPath();
      ctx.ellipse(6, 0.5, 5.5, 2.2, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#754e2e';
      ctx.beginPath();
      ctx.arc(-9, 1.5, 1.4, 0, Math.PI * 2);
      ctx.arc(2, -3.5, 1.2, 0, Math.PI * 2);
      ctx.arc(9, -1.5, 1.1, 0, Math.PI * 2);
      ctx.arc(-1, 3.2, 1.3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Brillo de porcelana
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, -1, 19.5, 8.2, 0, Math.PI * 1.08, Math.PI * 1.62);
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawBoxBack(ctx, scale) {
    ctx.save();
    ctx.scale(scale, scale);

    drawShadow(ctx, 0, 10, 24, 9.5, 0.28);

    // Tapa abierta inclinada atrás (color salvia pastel boutique)
    var lidGrad = ctx.createLinearGradient(-20, -24, 20, -4);
    lidGrad.addColorStop(0, '#9cb69c');
    lidGrad.addColorStop(1, '#6f8970');
    ctx.fillStyle = lidGrad;
    ctx.beginPath();
    ctx.moveTo(-21, -8);
    ctx.lineTo(-17, -23);
    ctx.lineTo(17, -23);
    ctx.lineTo(21, -8);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#4c614d';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Interior de la tapa con franja dorada
    ctx.fillStyle = '#f5ead6';
    ctx.beginPath();
    ctx.moveTo(-18, -9);
    ctx.lineTo(-14.5, -20.5);
    ctx.lineTo(14.5, -20.5);
    ctx.lineTo(18, -9);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(209, 165, 76, 0.65)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-14, -15);
    ctx.lineTo(14, -15);
    ctx.stroke();

    // Fondo de la caja con papel manteca
    ctx.fillStyle = '#d7c2a3';
    ctx.beginPath();
    ctx.moveTo(-21, -8);
    ctx.lineTo(21, -8);
    ctx.lineTo(23, 5);
    ctx.lineTo(-23, 5);
    ctx.closePath();
    ctx.fill();

    // Papel encerado crema dentro
    ctx.fillStyle = '#fbf5e6';
    ctx.beginPath();
    ctx.moveTo(-18, -6);
    ctx.lineTo(18, -6);
    ctx.lineTo(19.5, 4);
    ctx.lineTo(-19.5, 4);
    ctx.closePath();
    ctx.fill();

    // Laterales oscuros interiores
    ctx.fillStyle = '#c4ab87';
    ctx.beginPath();
    ctx.moveTo(-21, -8);
    ctx.lineTo(-18, -6);
    ctx.lineTo(-19.5, 4);
    ctx.lineTo(-23, 5);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(21, -8);
    ctx.lineTo(18, -6);
    ctx.lineTo(19.5, 4);
    ctx.lineTo(23, 5);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  function drawBoxFront(ctx, scale) {
    ctx.save();
    ctx.scale(scale, scale);

    // Pared frontal baja (permite ver el postre claramente)
    var frontGrad = ctx.createLinearGradient(0, 1, 0, 11);
    frontGrad.addColorStop(0, '#8ba68b');
    frontGrad.addColorStop(1, '#5d755e');
    ctx.fillStyle = frontGrad;
    ctx.beginPath();
    ctx.moveTo(-23, 1.5);
    ctx.lineTo(23, 1.5);
    ctx.lineTo(22.5, 10.5);
    ctx.lineTo(-22.5, 10.5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#435744';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Borde superior de cartón claro
    ctx.strokeStyle = '#e8dfc9';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-22.2, 2.2);
    ctx.lineTo(22.2, 2.2);
    ctx.stroke();

    // Lazo satinado dorado al frente
    ctx.fillStyle = '#d9a43f';
    ctx.fillRect(-3.2, 1.6, 6.4, 8.9);
    ctx.fillStyle = '#f3cd70';
    ctx.beginPath();
    ctx.ellipse(-4.5, 5.5, 4.4, 2.4, -0.35, 0, Math.PI * 2);
    ctx.ellipse(4.5, 5.5, 4.4, 2.4, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#9c6d1b';
    ctx.lineWidth = 0.85;
    ctx.stroke();
    ctx.fillStyle = '#fff0be';
    ctx.beginPath();
    ctx.arc(0, 5.7, 2.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawEmptyBox(ctx, x, y, scale) {
    var s = scale || 1;
    ctx.save();
    ctx.translate(x, y);
    drawBoxBack(ctx, s);
    drawBoxFront(ctx, s);
    ctx.restore();
  }

  function drawBowl(ctx, x, y, bowl, scale, opts) {
    var s = scale || 1;
    var o = opts || {};
    var isDirty = !!(bowl && (bowl.dirty || bowl.type === 'bowl_dirty' || bowl.state === 'dirty'));
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);

    drawShadow(ctx, 0, 10, 18.5, 7, 0.28);

    // Cuerpo cerámico exterior 2.5D
    var bodyGrad = ctx.createLinearGradient(-18, -6, 18, 12);
    if (isDirty) {
      bodyGrad.addColorStop(0, '#c9bbab');
      bodyGrad.addColorStop(0.5, '#a89683');
      bodyGrad.addColorStop(1, '#7e6c5a');
    } else {
      bodyGrad.addColorStop(0, '#eef5f1');
      bodyGrad.addColorStop(0.32, '#c8dbd1');
      bodyGrad.addColorStop(0.75, '#7f9e8d');
      bodyGrad.addColorStop(1, '#587465');
    }
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(-18.5, -5);
    ctx.bezierCurveTo(-18.5, 11, -9, 13.5, 0, 13.5);
    ctx.bezierCurveTo(9, 13.5, 18.5, 11, 18.5, -5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = isDirty ? '#605042' : '#40564a';
    ctx.lineWidth = 1.3;
    ctx.stroke();

    // Franja decorativa horizontal
    if (!isDirty) {
      ctx.strokeStyle = 'rgba(219, 174, 88, 0.8)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, -1, 16.5, Math.PI * 0.16, Math.PI * 0.84);
      ctx.stroke();
    }

    // Interior oscuro/crema
    var innerGrad = ctx.createRadialGradient(-3, -7, 2, 0, -5, 17);
    innerGrad.addColorStop(0, isDirty ? '#c5b4a1' : '#fcf8f0');
    innerGrad.addColorStop(1, isDirty ? '#99826b' : '#d2cbbd');
    ctx.fillStyle = innerGrad;
    ctx.beginPath();
    ctx.ellipse(0, -5, 17.5, 7.6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Contenido del bowl
    if (isDirty) {
      ctx.fillStyle = 'rgba(104, 62, 36, 0.52)';
      ctx.beginPath();
      ctx.ellipse(-3, -4, 11, 4.4, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(235, 212, 175, 0.55)';
      ctx.beginPath();
      ctx.ellipse(6, -6, 6, 2.5, 0.35, 0, Math.PI * 2);
      ctx.fill();
    } else if (bowl && bowl.state === 'ingredients' && bowl.ingredients && bowl.ingredients.length) {
      var list = bowl.ingredients;
      var mixProg = o.mixingProgress || 0;
      if (mixProg > 0.12) {
        // Mezcla grumosa en transición
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(0, -4.5, 14.5, 6.2, 0, 0, Math.PI * 2);
        ctx.clip();
        var colBase = list.indexOf('chocolate') !== -1 || list.indexOf('choco_shavings') !== -1
          ? '#75482e'
          : list.indexOf('strawberry') !== -1 || list.indexOf('strawberry_sliced') !== -1
            ? '#f0a6b7'
            : '#f3dfb4';
        ctx.fillStyle = colBase;
        ctx.fillRect(-16, -12, 32, 16);
        var swirlA = o.mixAngle || 0;
        ctx.strokeStyle = 'rgba(255,250,240,0.68)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(Math.cos(swirlA) * 3, -4.5 + Math.sin(swirlA) * 1.4, 7.5, swirlA, swirlA + Math.PI * 1.25);
        ctx.stroke();
        ctx.restore();
      } else {
        // Ingredientes identificables apilados
        var offsets = [
          { x: -6, y: -5.5 },
          { x: 5.5, y: -5 },
          { x: 0, y: -8 },
          { x: -1, y: -3 }
        ];
        for (var i = 0; i < Math.min(list.length, 4); i++) {
          var ing = list[i];
          var pos = offsets[i];
          var def = cfg.ITEM_DEFS[ing];
          if (ing === 'flour') {
            ctx.fillStyle = '#faf4e8';
            ctx.beginPath();
            ctx.ellipse(pos.x, pos.y, 7, 4.2, 0, 0, Math.PI * 2);
            ctx.fill();
          } else if (ing === 'eggs') {
            ctx.fillStyle = '#f8df8f';
            ctx.beginPath();
            ctx.ellipse(pos.x, pos.y, 5.5, 3.6, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#f2a428';
            ctx.beginPath();
            ctx.arc(pos.x, pos.y - 0.5, 2.3, 0, Math.PI * 2);
            ctx.fill();
          } else if (ing === 'strawberry' || ing === 'strawberry_sliced') {
            ctx.fillStyle = '#d94b5d';
            ctx.beginPath();
            ctx.arc(pos.x, pos.y, 4.1, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#6da155';
            ctx.beginPath();
            ctx.arc(pos.x, pos.y - 3, 2, 0, Math.PI * 2);
            ctx.fill();
          } else if (ing === 'chocolate' || ing === 'choco_shavings') {
            ctx.fillStyle = '#5a321f';
            roundRect(ctx, pos.x - 4.5, pos.y - 3, 9, 5.5, 1.4);
            ctx.fill();
          } else {
            ctx.fillStyle = def ? def.color : '#f2dfc0';
            ctx.beginPath();
            ctx.ellipse(pos.x, pos.y, 6, 3.8, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    } else if (bowl && bowl.state === 'mixed' && bowl.output) {
      var out = bowl.output;
      var fillCol, hiCol, swirlCol;
      if (out === 'batter_choco' || out === 'cream_choco') {
        fillCol = out === 'cream_choco' ? '#512b19' : '#6c3f28';
        hiCol = '#8f5a3e';
        swirlCol = '#3b1e10';
      } else if (out === 'cream_strawberry') {
        fillCol = '#f2a1b4';
        hiCol = '#ffd8e2';
        swirlCol = '#cf6f87';
      } else if (out === 'cream_vanilla') {
        fillCol = '#fdf6e6';
        hiCol = '#ffffff';
        swirlCol = '#e2cfa8';
      } else {
        fillCol = '#f5e1b0';
        hiCol = '#fff6dc';
        swirlCol = '#d8b778';
      }

      var ratio = bowl.maxServings > 1 ? (bowl.servings / bowl.maxServings) : 1;
      var rx = 13.5 + ratio * 2;
      var ry = 5.4 + ratio * 1.1;
      var mGrad = ctx.createRadialGradient(-4, -7, 1.5, 0, -5, 16);
      mGrad.addColorStop(0, hiCol);
      mGrad.addColorStop(0.75, fillCol);
      mGrad.addColorStop(1, swirlCol);
      ctx.fillStyle = mGrad;
      ctx.beginPath();
      ctx.ellipse(0, ratio < 0.8 ? -3.8 : -5.5, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();

      // Espiral suave / copete de crema montada
      ctx.strokeStyle = hiCol;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, ratio < 0.8 ? -4.2 : -6, 7.5, 0.3, Math.PI * 1.55);
      ctx.stroke();

      if (out.indexOf('cream_') === 0) {
        ctx.fillStyle = hiCol;
        ctx.beginPath();
        ctx.moveTo(-4, ratio < 0.8 ? -4 : -5.5);
        ctx.quadraticCurveTo(0, ratio < 0.8 ? -11 : -14, 4, ratio < 0.8 ? -4 : -5.5);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Labio superior del bowl
    ctx.strokeStyle = isDirty ? '#d7c8b7' : '#ffffff';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.ellipse(0, -5, 17.8, 7.8, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Brillo lateral en cerámica
    ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.beginPath();
    ctx.ellipse(-10.5, 2, 3.2, 5.2, -0.35, 0, Math.PI * 2);
    ctx.fill();

    // Varilla batiendo en animación
    if (o.working) {
      var ang = o.mixAngle || 0;
      var wx = Math.cos(ang) * 6;
      var wy = -7 + Math.sin(ang) * 2.5;
      ctx.strokeStyle = '#9aa4ad';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.lineTo(wx + 4, wy - 19);
      ctx.stroke();
      ctx.strokeStyle = '#d4dbe0';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.ellipse(wx, wy + 1.5, 4, 6, 0.25, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#c87e4b';
      ctx.beginPath();
      ctx.roundRect ? null : null;
      roundRect(ctx, wx + 2, wy - 26, 4.5, 9, 2);
      ctx.fill();
    }

    // Indicador discreto de porciones restantes si es crema (x2)
    if (!isDirty && bowl && bowl.state === 'mixed' && bowl.maxServings > 1 && o.showServings !== false) {
      for (var sv = 0; sv < bowl.maxServings; sv++) {
        ctx.fillStyle = sv < bowl.servings ? '#e5aa3e' : 'rgba(90, 62, 42, 0.28)';
        ctx.strokeStyle = '#2d1c12';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.arc(8 + sv * 7, -14, 2.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  // --- Bases horneables (crudo -> horneando -> perfecto -> sobrecocido -> quemado) ---

  function drawCroissantBase(ctx, pal, opts) {
    var puff = (opts && opts.inOven) ? pal.puff : 1.0;
    ctx.save();
    ctx.scale(1, 0.92 + (puff - 0.86) * 0.6);

    // Sombras de los cuernos laterales
    var bodyGrad = ctx.createLinearGradient(0, -14, 0, 10);
    bodyGrad.addColorStop(0, pal.top);
    bodyGrad.addColorStop(0.58, pal.mid);
    bodyGrad.addColorStop(1, pal.dark);

    // Arco principal de medialuna hojaldrada
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(-21, 5);
    ctx.quadraticCurveTo(-19, -11, 0, -13);
    ctx.quadraticCurveTo(19, -11, 21, 5);
    ctx.quadraticCurveTo(16, 10, 10, 7);
    ctx.quadraticCurveTo(5, 3, 0, 3);
    ctx.quadraticCurveTo(-5, 3, -10, 7);
    ctx.quadraticCurveTo(-16, 10, -21, 5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = pal.rim;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Segmentos enrollados (pliegues del hojaldre)
    ctx.fillStyle = pal.top;
    ctx.beginPath();
    ctx.ellipse(0, -5, 8.2, 6.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = pal.rim;
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Costuras laterales curvas
    ctx.strokeStyle = pal.dark;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-8, -10.5);
    ctx.quadraticCurveTo(-12, -2, -10.5, 6);
    ctx.moveTo(8, -10.5);
    ctx.quadraticCurveTo(12, -2, 10.5, 6);
    ctx.moveTo(-14.5, -5.5);
    ctx.quadraticCurveTo(-17, 1, -16.5, 7);
    ctx.moveTo(14.5, -5.5);
    ctx.quadraticCurveTo(17, 1, 16.5, 7);
    ctx.stroke();

    // Brillo de huevo batido si no está quemado
    if (!pal.isBurnt) {
      ctx.strokeStyle = 'rgba(255, 246, 222, 0.56)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(-1, -7.2, 5.2, 2.1, -0.1, Math.PI * 1.05, Math.PI * 1.88);
      ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(20, 15, 14, 0.55)';
      ctx.beginPath();
      ctx.ellipse(-6, -3, 5, 3, 0.3, 0, Math.PI * 2);
      ctx.ellipse(7, -1, 4.5, 2.5, -0.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawCupcakeBase(ctx, pal, opts) {
    var puff = (opts && opts.inOven) ? pal.puff : 1.02;
    var domeH = 8 + (puff - 0.86) * 14;

    ctx.save();
    // Cápsula plisada (pirotín)
    var linerGrad = ctx.createLinearGradient(-13, 0, 13, 12);
    linerGrad.addColorStop(0, '#f7e6e9');
    linerGrad.addColorStop(0.5, '#e8c4cc');
    linerGrad.addColorStop(1, '#c993a0');
    ctx.fillStyle = linerGrad;
    ctx.beginPath();
    ctx.moveTo(-13.5, -1);
    ctx.lineTo(13.5, -1);
    ctx.lineTo(10.5, 11.5);
    ctx.quadraticCurveTo(0, 13.5, -10.5, 11.5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#9c6a77';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Pliegues verticales del pirotín
    ctx.strokeStyle = 'rgba(148, 84, 100, 0.42)';
    ctx.lineWidth = 1;
    for (var f = -9; f <= 9; f += 4.5) {
      ctx.beginPath();
      ctx.moveTo(f * 1.15, -0.5);
      ctx.lineTo(f * 0.85, 11.5);
      ctx.stroke();
    }

    // Bizcocho esponjoso abombado
    var cakeGrad = ctx.createRadialGradient(-4, -domeH * 0.7, 2, 0, -2, 16);
    cakeGrad.addColorStop(0, pal.top);
    cakeGrad.addColorStop(0.65, pal.mid);
    cakeGrad.addColorStop(1, pal.dark);
    ctx.fillStyle = cakeGrad;
    ctx.beginPath();
    ctx.moveTo(-14.5, -1);
    ctx.bezierCurveTo(-15.5, -domeH - 2, 15.5, -domeH - 2, 14.5, -1);
    ctx.quadraticCurveTo(0, 2.2, -14.5, -1);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = pal.rim;
    ctx.lineWidth = 1.3;
    ctx.stroke();

    // Textura porosa / miga sutil
    ctx.fillStyle = pal.isBurnt ? 'rgba(90,78,72,0.4)' : 'rgba(120, 72, 24, 0.2)';
    ctx.beginPath();
    ctx.arc(-5, -domeH * 0.48, 1.1, 0, Math.PI * 2);
    ctx.arc(4, -domeH * 0.56, 1.2, 0, Math.PI * 2);
    ctx.arc(0, -domeH * 0.3, 1.0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawTartBase(ctx, pal, opts) {
    var puff = (opts && opts.inOven) ? pal.puff : 1.0;
    ctx.save();
    ctx.scale(1, 0.94 + (puff - 0.86) * 0.25);

    // Pared exterior acanalada
    var wallGrad = ctx.createLinearGradient(-19, 0, 19, 10);
    wallGrad.addColorStop(0, pal.mid);
    wallGrad.addColorStop(0.55, pal.dark);
    wallGrad.addColorStop(1, pal.rim);
    ctx.fillStyle = wallGrad;
    ctx.beginPath();
    ctx.moveTo(-19.5, -2);
    ctx.lineTo(19.5, -2);
    ctx.lineTo(16.5, 9);
    ctx.quadraticCurveTo(0, 12.8, -16.5, 9);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = pal.rim;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Estrías del molde tartaleta
    ctx.strokeStyle = 'rgba(255, 232, 188, 0.28)';
    ctx.lineWidth = 1.1;
    for (var i = -14; i <= 14; i += 4.6) {
      ctx.beginPath();
      ctx.moveTo(i, -1);
      ctx.lineTo(i * 0.86, 9);
      ctx.stroke();
    }

    // Borde superior festoneado
    var rimGrad = ctx.createRadialGradient(-4, -5, 2, 0, -2, 20);
    rimGrad.addColorStop(0, pal.top);
    rimGrad.addColorStop(1, pal.mid);
    ctx.fillStyle = rimGrad;
    ctx.beginPath();
    ctx.ellipse(0, -2.5, 19.5, 8.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = pal.rim;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Cavidad central más profunda
    ctx.fillStyle = pal.dark;
    ctx.beginPath();
    ctx.ellipse(0, -2, 14.8, 6.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Puntos de tenedor (horneado artesanal)
    ctx.fillStyle = pal.rim;
    ctx.beginPath();
    ctx.arc(-5, -2, 0.9, 0, Math.PI * 2);
    ctx.arc(0, -1, 0.9, 0, Math.PI * 2);
    ctx.arc(5, -2.5, 0.9, 0, Math.PI * 2);
    ctx.arc(0, -3.5, 0.9, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawCakeBase(ctx, pal, opts) {
    var puff = (opts && opts.inOven) ? pal.puff : 1.04;
    var h = 11 + (puff - 0.86) * 20;

    ctx.save();
    // Cilindro lateral del bizcocho de chocolate
    var sideGrad = ctx.createLinearGradient(-19, -h, 19, 8);
    sideGrad.addColorStop(0, pal.mid);
    sideGrad.addColorStop(0.45, pal.dark);
    sideGrad.addColorStop(1, pal.rim);
    ctx.fillStyle = sideGrad;
    ctx.beginPath();
    ctx.moveTo(-19, -h + 4);
    ctx.lineTo(-19, 4);
    ctx.quadraticCurveTo(0, 13, 19, 4);
    ctx.lineTo(19, -h + 4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = pal.rim;
    ctx.lineWidth = 1.3;
    ctx.stroke();

    // Línea de relleno interior sutil (torta de 2 capas)
    if (!pal.isBurnt) {
      ctx.strokeStyle = 'rgba(218, 174, 132, 0.42)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-18.5, -h * 0.35 + 4);
      ctx.quadraticCurveTo(0, -h * 0.35 + 11.5, 18.5, -h * 0.35 + 4);
      ctx.stroke();
    }

    // Superficie superior abombada
    var topGrad = ctx.createRadialGradient(-5, -h + 2, 2, 0, -h + 4, 20);
    topGrad.addColorStop(0, pal.top);
    topGrad.addColorStop(0.75, pal.mid);
    topGrad.addColorStop(1, pal.dark);
    ctx.fillStyle = topGrad;
    ctx.beginPath();
    ctx.ellipse(0, -h + 4, 19, 8.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = pal.rim;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Brillo suave superior
    if (!pal.isBurnt) {
      ctx.fillStyle = 'rgba(255, 224, 196, 0.2)';
      ctx.beginPath();
      ctx.ellipse(-6, -h + 2.5, 6.5, 2.5, -0.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawBakedBase(ctx, x, y, recipeId, bakeQuality, heatRatio, scale, opts) {
    var s = scale || 1;
    var o = opts || {};
    var pal = getBakePalette(recipeId, bakeQuality, heatRatio);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    if (!o.noShadow) {
      drawShadow(ctx, 0, 9.5, 18, 6.5, 0.24);
    }
    if (recipeId === 'croissant') {
      drawCroissantBase(ctx, pal, o);
    } else if (recipeId === 'cupcake') {
      drawCupcakeBase(ctx, pal, o);
    } else if (recipeId === 'tartlet') {
      drawTartBase(ctx, pal, o);
    } else if (recipeId === 'choco_cake') {
      drawCakeBase(ctx, pal, o);
    }
    ctx.restore();
  }

  // --- Capas de crema y decoración con manga pastelera ---

  function drawPipedSwirl(ctx, x, y, rx, ry, pal, doubleLayer) {
    ctx.save();
    ctx.translate(x, y);
    var tiers = doubleLayer ? 4 : 3;
    for (var i = 0; i < tiers; i++) {
      var frac = i / tiers;
      var w = rx * (1 - frac * 0.27);
      var h = ry * (1 - frac * 0.14);
      var yy = -i * (doubleLayer ? 5.6 : 4.6);

      var g = ctx.createLinearGradient(-w, yy - h, w, yy + h);
      g.addColorStop(0, pal.light);
      g.addColorStop(0.55, pal.mid);
      g.addColorStop(1, pal.dark);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(0, yy, w, h, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = pal.stroke;
      ctx.lineWidth = 0.9;
      ctx.stroke();

      // Ondas de boquilla rizada
      ctx.fillStyle = pal.light;
      ctx.beginPath();
      ctx.ellipse(-w * 0.3, yy - h * 0.28, w * 0.32, h * 0.3, -0.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Copete final puntiagudo de manga pastelera
    var peakY = -tiers * (doubleLayer ? 5.6 : 4.6);
    ctx.fillStyle = pal.light;
    ctx.beginPath();
    ctx.moveTo(-4.5, peakY + 4);
    ctx.quadraticCurveTo(0, peakY - 8.5, 4.5, peakY + 4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = pal.stroke;
    ctx.lineWidth = 0.85;
    ctx.stroke();
    ctx.restore();
  }

  function drawCreamLayer(ctx, baseId, creamLayers) {
    if (!creamLayers || !creamLayers.length) return;
    var primary = creamLayers[0];
    var isDouble = creamLayers.length >= 2;
    var pal = getCreamPalette(primary);

    if (baseId === 'cupcake') {
      drawPipedSwirl(ctx, 0, -10.5, isDouble ? 15.5 : 14, isDouble ? 6.6 : 5.8, pal, isDouble);
      return;
    }

    if (baseId === 'tartlet') {
      // Relleno de crema dentro del molde festoneado
      var fGrad = ctx.createRadialGradient(-4, -5, 2, 0, -2.5, 16);
      fGrad.addColorStop(0, pal.light);
      fGrad.addColorStop(0.75, pal.mid);
      fGrad.addColorStop(1, pal.dark);
      ctx.fillStyle = fGrad;
      ctx.beginPath();
      ctx.ellipse(0, -3.5, 15.4, 6.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = pal.stroke;
      ctx.lineWidth = 0.9;
      ctx.stroke();

      // Rosetones alrededor
      var count = isDouble ? 8 : 6;
      for (var i = 0; i < count; i++) {
        var a = (Math.PI * 2 * i) / count;
        var rx = Math.cos(a) * (isDouble ? 9.8 : 9.2);
        var ry = -4 + Math.sin(a) * 3.8;
        ctx.fillStyle = pal.light;
        ctx.beginPath();
        ctx.arc(rx, ry, isDouble ? 4.2 : 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = pal.stroke;
        ctx.lineWidth = 0.65;
        ctx.stroke();
      }
      if (isDouble) {
        drawPipedSwirl(ctx, 0, -6.5, 10, 4.4, pal, false);
      }
      return;
    }

    if (baseId === 'choco_cake') {
      var topY = -12.8;
      // Ganache cayendo con gotas suaves (drip cake)
      ctx.fillStyle = pal.drip;
      ctx.beginPath();
      ctx.moveTo(-19.5, topY + 2);
      var dripX = [-17, -12, -7, -2, 3, 8, 13, 17];
      var dripH = isDouble ? [12, 7, 14, 9, 15, 8, 13, 9] : [8, 5, 10, 6, 11, 6, 9, 5];
      for (var d = 0; d < dripX.length; d++) {
        ctx.lineTo(dripX[d], topY + 2 + dripH[d]);
        ctx.quadraticCurveTo(dripX[d] + 2.2, topY + 5 + dripH[d], dripX[d] + 3.2, topY + 2);
      }
      ctx.lineTo(19.5, topY + 2);
      ctx.closePath();
      ctx.fill();

      // Espejo brillante superior
      var gGrad = ctx.createRadialGradient(-6, topY - 2, 2, 0, topY, 20);
      gGrad.addColorStop(0, pal.light);
      gGrad.addColorStop(0.6, pal.mid);
      gGrad.addColorStop(1, pal.dark);
      ctx.fillStyle = gGrad;
      ctx.beginPath();
      ctx.ellipse(0, topY, 19.6, 8.9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = pal.stroke;
      ctx.lineWidth = 1;
      ctx.stroke();

      // Brillo de ganache templada
      ctx.fillStyle = 'rgba(255, 240, 224, 0.34)';
      ctx.beginPath();
      ctx.ellipse(-6.5, topY - 2.4, 7.5, 2.6, -0.18, 0, Math.PI * 2);
      ctx.fill();

      // Rosetones si lleva doble crema
      if (isDouble) {
        var rCount = 6;
        for (var r = 0; r < rCount; r++) {
          var ra = (Math.PI * 2 * r) / rCount;
          var px = Math.cos(ra) * 11.5;
          var py = topY - 2 + Math.sin(ra) * 4.5;
          ctx.fillStyle = pal.light;
          ctx.beginPath();
          ctx.arc(px, py, 4.1, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = pal.stroke;
          ctx.lineWidth = 0.7;
          ctx.stroke();
        }
      }
      return;
    }

    // Respaldo (ej. crema en croissant)
    drawPipedSwirl(ctx, 0, -6.5, isDouble ? 11 : 9, 4.2, pal, isDouble);
  }

  // --- Toppings por capas ---

  function drawToppingLayer(ctx, baseId, toppingId, creamCount) {
    var topY = baseId === 'choco_cake'
      ? (creamCount >= 2 ? -17.5 : -13)
      : baseId === 'cupcake'
        ? (creamCount >= 2 ? -25 : creamCount === 1 ? -19 : -11)
        : baseId === 'tartlet'
          ? (creamCount >= 2 ? -9.5 : -4.5)
          : -6;

    if (toppingId === 'choco_shavings') {
      var curls = [
        { x: -7, y: topY - 1, r: -0.4 },
        { x: 2, y: topY - 3, r: 0.3 },
        { x: 9, y: topY + 0.5, r: -0.25 },
        { x: -2, y: topY + 2, r: 0.6 },
        { x: 5, y: topY + 2.5, r: -0.7 }
      ];
      for (var c = 0; c < curls.length; c++) {
        var cv = curls[c];
        ctx.save();
        ctx.translate(cv.x, cv.y);
        ctx.rotate(cv.r);
        ctx.fillStyle = c % 2 === 0 ? '#3f2213' : '#693c23';
        roundRect(ctx, -4.5, -1.6, 9, 3.2, 1.4);
        ctx.fill();
        ctx.fillStyle = 'rgba(205, 152, 114, 0.4)';
        ctx.fillRect(-3.2, -1, 6, 0.9);
        ctx.restore();
      }
      return;
    }

    if (toppingId === 'strawberry_sliced') {
      var slices = baseId === 'choco_cake'
        ? [
            { x: -5.5, y: topY - 1.5, a: -0.4, s: 0.85 },
            { x: 5.5, y: topY - 1, a: 0.35, s: 0.85 },
            { x: 0, y: topY + 1.5, a: 0.05, s: 0.92 }
          ]
        : [
            { x: -7.5, y: topY + 0.2, a: -0.45, s: 0.95 },
            { x: 7.5, y: topY + 0.2, a: 0.45, s: 0.95 },
            { x: -3.2, y: topY - 2.2, a: -0.18, s: 0.92 },
            { x: 3.2, y: topY - 2.2, a: 0.18, s: 0.92 },
            { x: 0, y: topY + 1.6, a: 0.02, s: 1.0 }
          ];
      for (var i = 0; i < slices.length; i++) {
        var sl = slices[i];
        ctx.save();
        ctx.translate(sl.x, sl.y);
        ctx.rotate(sl.a);
        ctx.scale(sl.s, sl.s);
        ctx.fillStyle = '#da3f54';
        ctx.beginPath();
        ctx.moveTo(0, 5.2);
        ctx.bezierCurveTo(-6, 1.5, -5.8, -5.2, 0, -4.4);
        ctx.bezierCurveTo(5.8, -5.2, 6, 1.5, 0, 5.2);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#9c2033';
        ctx.lineWidth = 0.7;
        ctx.stroke();

        // Pulpa clara interior
        ctx.fillStyle = '#ffc7cf';
        ctx.beginPath();
        ctx.ellipse(0, 0, 2.5, 2.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffe59c';
        ctx.fillRect(-2.8, -2, 0.9, 1.4);
        ctx.fillRect(2, -1.6, 0.9, 1.4);
        ctx.restore();
      }
      return;
    }

    if (toppingId === 'sprinkles') {
      var spCols = ['#f06595', '#ffd43b', '#51cf66', '#5c9df5', '#b197fc', '#ffffff'];
      var pts = [
        [-8, -1, 0.3], [-4, 2, -0.5], [1, -3, 0.9], [6, -1, -0.2], [9, 2, 0.6],
        [-2, -6, -0.8], [4, -5, 0.4], [-6, -4, 1.1], [2, 3, -0.4], [-1, 0, 0.2]
      ];
      for (var p = 0; p < pts.length; p++) {
        ctx.save();
        ctx.translate(pts[p][0], topY + pts[p][1] * 0.75);
        ctx.rotate(pts[p][2]);
        ctx.fillStyle = spCols[p % spCols.length];
        roundRect(ctx, -2.5, -0.95, 5, 1.9, 0.9);
        ctx.fill();
        ctx.restore();
      }
      return;
    }

    if (toppingId === 'powder_sugar') {
      // Halo suave translúcido + motitas nítidas de azúcar flor
      var cloud = ctx.createRadialGradient(0, topY, 1, 0, topY, 16);
      cloud.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
      cloud.addColorStop(0.55, 'rgba(252, 250, 246, 0.35)');
      cloud.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = cloud;
      ctx.beginPath();
      ctx.ellipse(0, topY, 16.5, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
      var dots = [
        [-9, -2], [-5, 1.5], [-1, -3], [4, 1], [8, -2], [11, 2],
        [-7, 3], [2, 3.2], [-3, 0], [6, -3.5], [0, -0.8]
      ];
      for (var k = 0; k < dots.length; k++) {
        ctx.beginPath();
        ctx.arc(dots[k][0], topY + dots[k][1], k % 3 === 0 ? 1.35 : 0.95, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // --- Postre armado completo (plato o caja + base + crema + toppings) ---

  function drawDish(ctx, x, y, dish, scale, opts) {
    var s = scale || 1;
    var o = opts || {};
    var isBox = dish && dish.container === 'box';

    ctx.save();
    ctx.translate(x, y);

    if (isBox) {
      drawBoxBack(ctx, s);
    } else {
      drawPlate(ctx, 0, 0, false, s);
    }

    if (dish && dish.baseId) {
      ctx.save();
      ctx.scale(s, s);
      var offsetY = isBox ? -2 : (dish.baseId === 'choco_cake' ? 1 : -1);
      ctx.translate(0, offsetY);

      var pal = getBakePalette(dish.baseId, dish.bakeQuality || 'perfect', o.heatRatio);
      if (dish.baseId === 'croissant') {
        drawCroissantBase(ctx, pal, {});
      } else if (dish.baseId === 'cupcake') {
        drawCupcakeBase(ctx, pal, {});
      } else if (dish.baseId === 'tartlet') {
        drawTartBase(ctx, pal, {});
      } else if (dish.baseId === 'choco_cake') {
        drawCakeBase(ctx, pal, {});
      }

      // Capas de crema
      if (dish.creamLayers && dish.creamLayers.length) {
        drawCreamLayer(ctx, dish.baseId, dish.creamLayers);
      }

      // Toppings en orden de lectura (virutas -> frutillas -> chispas -> azúcar flor)
      var order = ['choco_shavings', 'strawberry_sliced', 'sprinkles', 'powder_sugar'];
      var tops = dish.toppings || [];
      var creamCnt = dish.creamLayers ? dish.creamLayers.length : 0;
      for (var t = 0; t < order.length; t++) {
        if (tops.indexOf(order[t]) !== -1) {
          drawToppingLayer(ctx, dish.baseId, order[t], creamCnt);
        }
      }
      ctx.restore();
    }

    if (isBox) {
      drawBoxFront(ctx, s);
    }

    ctx.restore();
  }

  // --- Ingredientes y preparados individuales ---

  function drawRawIngredient(ctx, type) {
    if (type === 'flour') {
      drawShadow(ctx, 0, 10, 13, 5, 0.24);
      var bg = ctx.createLinearGradient(-12, -10, 12, 10);
      bg.addColorStop(0, '#fcf7ec');
      bg.addColorStop(1, '#deccb0');
      ctx.fillStyle = bg;
      roundRect(ctx, -11, -11, 22, 22, 5);
      ctx.fill();
      ctx.strokeStyle = '#9c8364';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      // Pliegue superior del saco
      ctx.fillStyle = '#e7d6ba';
      ctx.beginPath();
      ctx.moveTo(-11, -8);
      ctx.lineTo(-8, -14);
      ctx.lineTo(8, -14);
      ctx.lineTo(11, -8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Etiqueta de trigo
      ctx.fillStyle = '#6f8a73';
      roundRect(ctx, -7, -4, 14, 9, 2);
      ctx.fill();
      ctx.fillStyle = '#f5d27b';
      ctx.beginPath();
      ctx.ellipse(0, 0.5, 4, 2, -0.35, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    if (type === 'eggs') {
      drawShadow(ctx, 0, 9, 15, 5.5, 0.24);
      ctx.fillStyle = '#c8aa83';
      roundRect(ctx, -14, -1, 28, 11, 4);
      ctx.fill();
      ctx.strokeStyle = '#8b6d4a';
      ctx.lineWidth = 1.1;
      ctx.stroke();

      var ex = [-8, 0, 8];
      var ey = [-3.5, -5.5, -3.5];
      for (var i = 0; i < 3; i++) {
        var eg = ctx.createRadialGradient(ex[i] - 1.5, ey[i] - 3, 1, ex[i], ey[i], 7);
        eg.addColorStop(0, '#fffdf8');
        eg.addColorStop(0.7, '#f1dfc2');
        eg.addColorStop(1, '#d3b68c');
        ctx.fillStyle = eg;
        ctx.beginPath();
        ctx.ellipse(ex[i], ey[i], 5.1, 6.8, i === 0 ? -0.15 : i === 2 ? 0.15 : 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ab8e68';
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }
      return;
    }

    if (type === 'butter_sugar') {
      drawShadow(ctx, 0, 9, 15, 5.5, 0.24);
      // Tabla pequeña + bloque de mantequilla
      ctx.fillStyle = '#c79968';
      roundRect(ctx, -14, 1, 28, 8, 3);
      ctx.fill();
      ctx.fillStyle = '#ffe68c';
      ctx.beginPath();
      ctx.moveTo(-11, -6);
      ctx.lineTo(1, -6);
      ctx.lineTo(4, 2);
      ctx.lineTo(-10, 2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#b9953a';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#f2c95c';
      ctx.fillRect(-10, 2, 13, 3.5);
      // Tarrito de azúcar al lado
      ctx.fillStyle = '#e7f1f6';
      roundRect(ctx, 3, -10, 10, 14, 3);
      ctx.fill();
      ctx.strokeStyle = '#8aa2ae';
      ctx.stroke();
      ctx.fillStyle = '#fffdf8';
      ctx.fillRect(4.5, -5, 7, 7.5);
      ctx.fillStyle = '#b87643';
      roundRect(ctx, 2, -12, 12, 3.5, 1.5);
      ctx.fill();
      return;
    }

    if (type === 'dough') {
      drawShadow(ctx, 0, 8, 14, 5.5, 0.24);
      var dg = ctx.createRadialGradient(-4, -5, 2, 0, 0, 15);
      dg.addColorStop(0, '#fcf2db');
      dg.addColorStop(0.7, '#e6ca96');
      dg.addColorStop(1, '#c4a26d');
      ctx.fillStyle = dg;
      ctx.beginPath();
      ctx.ellipse(0, 0, 14.5, 10.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#a07e4e';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 250, 240, 0.65)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(-2, -1.5, 7, Math.PI * 1.1, Math.PI * 1.72);
      ctx.stroke();
      return;
    }

    if (type === 'dough_sheet') {
      drawShadow(ctx, 0, 6, 18, 6.5, 0.18);
      ctx.fillStyle = '#f2deb6';
      ctx.beginPath();
      ctx.ellipse(0, 1, 18.5, 8.2, -0.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#b89b6a';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 252, 244, 0.72)';
      ctx.beginPath();
      ctx.ellipse(-4, -0.5, 9, 3.2, -0.1, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    if (type === 'strawberry') {
      drawShadow(ctx, 0, 9, 10.5, 4.5, 0.24);
      var sg = ctx.createRadialGradient(-3, -4, 1.5, 0, 0, 12);
      sg.addColorStop(0, '#f46c7c');
      sg.addColorStop(0.65, '#d5364d');
      sg.addColorStop(1, '#9b1f32');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.moveTo(0, 10);
      ctx.bezierCurveTo(-12.5, 3.5, -12, -8, 0, -6.5);
      ctx.bezierCurveTo(12, -8, 12.5, 3.5, 0, 10);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#7c1828';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      // Semillas
      ctx.fillStyle = '#ffe596';
      var sd = [[-4.5, -1], [0, 0], [4.5, -1.5], [-2.5, 4], [2.5, 4], [0, -3.5]];
      for (var s = 0; s < sd.length; s++) {
        ctx.beginPath();
        ctx.ellipse(sd[s][0], sd[s][1], 0.9, 1.3, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // Hojas verdes
      ctx.fillStyle = '#539447';
      ctx.beginPath();
      ctx.moveTo(0, -5);
      ctx.lineTo(-7, -9);
      ctx.lineTo(-2.5, -7);
      ctx.lineTo(0, -11.5);
      ctx.lineTo(2.5, -7);
      ctx.lineTo(7, -9);
      ctx.closePath();
      ctx.fill();
      return;
    }

    if (type === 'strawberry_sliced') {
      drawShadow(ctx, 0, 8, 15, 5, 0.2);
      var pos = [
        { x: -7, y: 1, r: -0.35 },
        { x: 7, y: 1, r: 0.35 },
        { x: 0, y: -3, r: 0.02 }
      ];
      for (var j = 0; j < pos.length; j++) {
        ctx.save();
        ctx.translate(pos[j].x, pos[j].y);
        ctx.rotate(pos[j].r);
        ctx.fillStyle = '#d9384e';
        ctx.beginPath();
        ctx.moveTo(0, 7);
        ctx.bezierCurveTo(-8, 2, -7.8, -6.8, 0, -5.8);
        ctx.bezierCurveTo(7.8, -6.8, 8, 2, 0, 7);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#8b1b2d';
        ctx.lineWidth = 0.85;
        ctx.stroke();
        ctx.fillStyle = '#ffccd3';
        ctx.beginPath();
        ctx.ellipse(0, 0, 3.6, 3.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      return;
    }

    if (type === 'chocolate') {
      drawShadow(ctx, 0, 9, 14, 5, 0.24);
      ctx.save();
      ctx.rotate(-0.18);
      ctx.fillStyle = '#5c3320';
      roundRect(ctx, -13, -8, 26, 16, 2.5);
      ctx.fill();
      ctx.strokeStyle = '#33190d';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      // Cuadros biselados
      for (var r = 0; r < 2; r++) {
        for (var c = 0; c < 3; c++) {
          ctx.fillStyle = '#73422a';
          roundRect(ctx, -10.5 + c * 7.5, -5.8 + r * 6, 6, 4.6, 1);
          ctx.fill();
        }
      }
      // Envoltorio de papel aluminio y rojo
      ctx.fillStyle = '#c8cfd6';
      ctx.fillRect(3, -8, 4, 16);
      ctx.fillStyle = '#9c3a3a';
      ctx.fillRect(5.5, -8, 7.5, 16);
      ctx.restore();
      return;
    }

    if (type === 'choco_shavings') {
      drawShadow(ctx, 0, 8, 15, 5, 0.2);
      var sh = [
        [-8, 2, -0.45], [-2, -2, 0.3], [6, 1, -0.25], [0, 3.5, 0.65], [-5, -3.5, -0.1], [7, -3.5, 0.45]
      ];
      for (var k = 0; k < sh.length; k++) {
        ctx.save();
        ctx.translate(sh[k][0], sh[k][1]);
        ctx.rotate(sh[k][2]);
        ctx.fillStyle = k % 2 === 0 ? '#4c2918' : '#714027';
        roundRect(ctx, -6, -2.2, 12, 4.4, 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(218, 172, 134, 0.45)';
        ctx.fillRect(-4, -1.2, 7.5, 1.1);
        ctx.restore();
      }
      return;
    }

    if (type === 'cream') {
      drawShadow(ctx, 0, 10, 10.5, 4.5, 0.24);
      // Botella de crema líquida
      var bgC = ctx.createLinearGradient(-9, 0, 9, 0);
      bgC.addColorStop(0, '#eef4f6');
      bgC.addColorStop(0.5, '#fffdf7');
      bgC.addColorStop(1, '#d3dfe5');
      ctx.fillStyle = bgC;
      ctx.beginPath();
      ctx.moveTo(-8, -4);
      ctx.lineTo(-4.5, -13);
      ctx.lineTo(4.5, -13);
      ctx.lineTo(8, -4);
      ctx.lineTo(8, 8.5);
      ctx.quadraticCurveTo(0, 11, -8, 8.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#7e939e';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.fillStyle = '#5c7c8e';
      roundRect(ctx, -8, -1, 16, 6, 1.5);
      ctx.fill();
      ctx.fillStyle = '#d49d43';
      roundRect(ctx, -5, -16, 10, 4, 1.5);
      ctx.fill();
      return;
    }

    if (type === 'powder_sugar') {
      drawShadow(ctx, 0, 10, 10, 4.5, 0.24);
      var sg2 = ctx.createLinearGradient(-9, 0, 9, 0);
      sg2.addColorStop(0, '#cfd6db');
      sg2.addColorStop(0.45, '#f6f9fb');
      sg2.addColorStop(1, '#9ea9b0');
      ctx.fillStyle = sg2;
      roundRect(ctx, -8.5, -7, 17, 17, 3.5);
      ctx.fill();
      ctx.strokeStyle = '#6f7c84';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      // Cúpula perforada
      ctx.fillStyle = '#dce4e8';
      ctx.beginPath();
      ctx.arc(0, -7, 8.5, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#627078';
      ctx.fillRect(-4, -12, 1.6, 1.6);
      ctx.fillRect(-0.8, -13.2, 1.6, 1.6);
      ctx.fillRect(2.4, -12, 1.6, 1.6);
      // Banda celeste sutil
      ctx.fillStyle = '#a2c6db';
      ctx.fillRect(-8, -1, 16, 4);
      return;
    }

    if (type === 'sprinkles') {
      drawShadow(ctx, 0, 10, 10, 4.5, 0.24);
      ctx.fillStyle = '#f8f2e9';
      roundRect(ctx, -9, -9, 18, 19, 4);
      ctx.fill();
      ctx.strokeStyle = '#8b9396';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      // Lleno de chispas de colores
      var spC = ['#ef6594', '#ffd166', '#56c596', '#5d9cec', '#b197fc', '#f783ac'];
      for (var m = 0; m < 16; m++) {
        ctx.fillStyle = spC[m % spC.length];
        ctx.fillRect(-6.5 + (m % 4) * 3.8, -5 + Math.floor(m / 4) * 3.4, 2.7, 1.9);
      }
      // Tapa de latón
      ctx.fillStyle = '#d49a3a';
      roundRect(ctx, -9.5, -13, 19, 5, 2);
      ctx.fill();
      ctx.strokeStyle = '#8b5e18';
      ctx.stroke();
    }
  }

  // --- Despachador universal ---

  function drawItem(ctx, x, y, item, scale, opts) {
    if (!item) return;
    var s = scale || 1;
    var o = opts || {};
    var type = typeof item === 'string' ? item : item.type;

    if (type === 'assembled_dish') {
      drawDish(ctx, x, y, item, s, o);
      return;
    }
    if (type === 'bowl' || type === 'bowl_clean' || type === 'bowl_dirty') {
      drawBowl(ctx, x, y, typeof item === 'string' ? { type: type, state: type === 'bowl_dirty' ? 'dirty' : 'empty', dirty: type === 'bowl_dirty' } : item, s, o);
      return;
    }
    if (type === 'plate_clean' || type === 'plate_dirty') {
      drawPlate(ctx, x, y, type === 'plate_dirty', s);
      return;
    }
    if (type === 'box_clean') {
      drawEmptyBox(ctx, x, y, s);
      return;
    }
    if (type === 'croissant_raw') {
      drawBakedBase(ctx, x, y, 'croissant', 'raw', o.heatRatio, s, o);
      return;
    }
    if (type === 'tart_base_raw') {
      drawBakedBase(ctx, x, y, 'tartlet', 'raw', o.heatRatio, s, o);
      return;
    }
    if (type === 'baked_croissant') {
      drawBakedBase(ctx, x, y, 'croissant', (item && item.bakeQuality) || 'perfect', o.heatRatio, s, o);
      return;
    }
    if (type === 'baked_cupcake') {
      drawBakedBase(ctx, x, y, 'cupcake', (item && item.bakeQuality) || 'perfect', o.heatRatio, s, o);
      return;
    }
    if (type === 'baked_tart_base') {
      drawBakedBase(ctx, x, y, 'tartlet', (item && item.bakeQuality) || 'perfect', o.heatRatio, s, o);
      return;
    }
    if (type === 'baked_cake') {
      drawBakedBase(ctx, x, y, 'choco_cake', (item && item.bakeQuality) || 'perfect', o.heatRatio, s, o);
      return;
    }

    // Mezclas sueltas (ej. vistas previas / íconos)
    if (type === 'batter_vanilla' || type === 'batter_choco' || type === 'cream_vanilla' || type === 'cream_strawberry' || type === 'cream_choco') {
      drawBowl(ctx, x, y, { type: 'bowl', state: 'mixed', output: type, servings: 1, maxServings: 1, dirty: false }, s, { showServings: false });
      return;
    }

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    drawRawIngredient(ctx, type);
    ctx.restore();
  }

  // Vista previa compacta para tickets y tarjetas del recetario
  function drawOrderPreview(ctx, order, cx, cy, scale) {
    if (!order) return;
    var dish = {
      type: 'assembled_dish',
      container: order.container || 'plate',
      baseId: order.baseId || order.recipeId,
      bakeQuality: 'perfect',
      creamLayers: order.creamLayers || [],
      toppings: order.toppings || []
    };
    drawDish(ctx, cx, cy, dish, scale || 0.88, {});
  }

  // Icono pequeño para modificadores
  function drawModifierIcon(ctx, x, y, modId, scale) {
    var s = scale || 1;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    if (modId === 'no_powder_sugar') {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#b43e38';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.moveTo(-5, -5);
      ctx.lineTo(5, 5);
      ctx.stroke();
    } else if (modId === 'box') {
      ctx.fillStyle = '#7c9a7b';
      roundRect(ctx, -6.5, -5.5, 13, 11, 2);
      ctx.fill();
      ctx.fillStyle = '#e4b34b';
      ctx.fillRect(-1.5, -5.5, 3, 11);
      ctx.fillRect(-6.5, -1.5, 13, 3);
    } else if (modId === 'strawberry_cream') {
      ctx.fillStyle = '#f29eb3';
      ctx.beginPath();
      ctx.arc(0, 1, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d9384e';
      ctx.beginPath();
      ctx.arc(0, -4, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (modId === 'double_cream') {
      drawPipedSwirl(ctx, 0, 4, 6.5, 2.8, getCreamPalette('cream_vanilla'), true);
    }
    ctx.restore();
  }

  P.drawItems = {
    drawItem: drawItem,
    drawBowl: drawBowl,
    drawPlate: drawPlate,
    drawEmptyBox: drawEmptyBox,
    drawBakedBase: drawBakedBase,
    drawDish: drawDish,
    drawOrderPreview: drawOrderPreview,
    drawModifierIcon: drawModifierIcon,
    getBakePalette: getBakePalette,
    getCreamPalette: getCreamPalette,
    roundRect: roundRect
  };
})(window.Patisserie);