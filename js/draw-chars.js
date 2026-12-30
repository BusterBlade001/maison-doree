window.Patisserie = window.Patisserie || {};

(function (P) {
  'use strict';

  var cfg = P.config;
  var di = P.drawItems;

  // --- Utilidades de color y formas ---

  function hexToRgb(hex) {
    if (!hex || hex[0] !== '#') return { r: 200, g: 160, b: 130 };
    var h = hex.slice(1);
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  function shadeColor(hex, factor) {
    var c = hexToRgb(hex);
    var r = Math.max(0, Math.min(255, Math.round(c.r * factor)));
    var g = Math.max(0, Math.min(255, Math.round(c.g * factor)));
    var b = Math.max(0, Math.min(255, Math.round(c.b * factor)));
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }

  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function roundRect(ctx, x, y, w, h, r) {
    if (di && di.roundRect) {
      di.roundRect(ctx, x, y, w, h, r);
      return;
    }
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

  function drawContactShadow(ctx, x, y, rx, ry, alpha) {
    ctx.save();
    var grad = ctx.createRadialGradient(x, y, rx * 0.15, x, y, rx);
    grad.addColorStop(0, 'rgba(34, 20, 11, ' + (alpha == null ? 0.34 : alpha) + ')');
    grad.addColorStop(0.72, 'rgba(34, 20, 11, ' + ((alpha == null ? 0.34 : alpha) * 0.48) + ')');
    grad.addColorStop(1, 'rgba(34, 20, 11, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function isHotHeldItem(item) {
    if (!item) return false;
    var def = cfg.ITEM_DEFS[item.type];
    if (def && def.isHot) return true;
    return false;
  }

  // --- Generador de apariencia para clientes ---

  var HAIR_STYLES = ['short', 'bob', 'bun', 'curly', 'swept', 'wavy'];
  var BALLOON_COLORS = ['#f08ba3', '#f4c85d', '#86c5b3', '#b395e0', '#f49c6e'];

  function randomAppearance(archetypeId) {
    var arch = archetypeId || 'regular';
    var outfits = cfg.PALETTE_OUTFITS[arch] || cfg.PALETTE_OUTFITS.regular;
    var hairStyles = arch === 'critic' ? ['swept', 'short', 'bun'] : HAIR_STYLES;
    var skin = pick(cfg.PALETTE_SKIN);
    var hair = pick(cfg.PALETTE_HAIR);
    var outfit = pick(outfits);
    return {
      skin: skin,
      hair: hair,
      hairStyle: pick(hairStyles),
      outfit: outfit,
      pants: arch === 'critic' ? '#241f24' : arch === 'hurried' ? '#2e343d' : pick(['#3a4650', '#4f433b', '#566258', '#3e3d49']),
      shoes: arch === 'critic' ? '#1c1514' : '#3a261c',
      accent: arch === 'critic' ? '#d9a43f' : arch === 'celebrating' ? pick(['#f7e29a', '#ffd4e0', '#cdeee2']) : pick(['#ede3d0', '#d8a552', '#c86c74']),
      glasses: arch === 'critic' ? true : (Math.random() < 0.24),
      hat: arch === 'critic' ? (Math.random() < 0.65 ? 'beret' : 'fedora') : (arch === 'celebrating' && Math.random() < 0.35 ? 'party' : 'none'),
      balloonColor: pick(BALLOON_COLORS),
      scarf: arch === 'regular' && Math.random() < 0.35,
      blush: arch === 'celebrating' ? 0.55 : 0.32
    };
  }

  // --- Cabello compartido por capas ---

  function drawHairBack(ctx, style, color, headY) {
    var dark = shadeColor(color, 0.72);
    ctx.fillStyle = dark;
    if (style === 'bob') {
      ctx.beginPath();
      ctx.ellipse(0, headY + 2, 13.5, 11.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-13, headY + 1, 26, 9);
    } else if (style === 'wavy') {
      ctx.beginPath();
      ctx.ellipse(0, headY + 4, 14, 12.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(-9, headY + 11, 5.2, 0, Math.PI * 2);
      ctx.arc(9, headY + 11, 5.2, 0, Math.PI * 2);
      ctx.arc(0, headY + 12, 5.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (style === 'bun') {
      ctx.beginPath();
      ctx.arc(0, headY - 12.5, 6.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(220, 178, 92, 0.85)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, headY - 8.2, 5.4, 2, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (style === 'curly') {
      var puffs = [[-9, -6], [9, -6], [-11, 1], [11, 1], [-6, -10], [6, -10], [0, -11]];
      for (var i = 0; i < puffs.length; i++) {
        ctx.beginPath();
        ctx.arc(puffs[i][0], headY + puffs[i][1], 5.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawHairFront(ctx, style, color, headY, facing) {
    var hi = shadeColor(color, 1.24);
    var dark = shadeColor(color, 0.78);
    ctx.fillStyle = color;

    if (facing === 'up') {
      // Cabello visto desde atrás cubriendo nuca y coronilla
      ctx.beginPath();
      ctx.arc(0, headY - 1, 12.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = hi;
      ctx.beginPath();
      ctx.ellipse(-3, headY - 6, 6, 2.6, -0.2, 0, Math.PI * 2);
      ctx.fill();
      if (style === 'bun') {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(0, headY - 6, 6.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = dark;
        ctx.lineWidth = 1.1;
        ctx.stroke();
      } else if (style === 'bob' || style === 'wavy') {
        ctx.fillStyle = color;
        roundRect(ctx, -12.5, headY - 2, 25, style === 'wavy' ? 14 : 10, 5);
        ctx.fill();
      }
      return;
    }

    if (facing === 'left' || facing === 'right') {
      var dir = facing === 'right' ? 1 : -1;
      ctx.beginPath();
      ctx.arc(-dir * 1.5, headY - 2.5, 11.8, Math.PI * 0.75, Math.PI * 2.15);
      ctx.quadraticCurveTo(-dir * 12, headY + 4, -dir * 8, headY + 7);
      ctx.quadraticCurveTo(-dir * 4, headY - 4, dir * 10, headY - 4.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = hi;
      ctx.beginPath();
      ctx.ellipse(-dir * 2.5, headY - 8.5, 5.4, 2, dir * 0.2, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    // Frente
    if (style === 'short' || style === 'bun') {
      ctx.beginPath();
      ctx.arc(0, headY - 3, 12.1, Math.PI * 0.94, Math.PI * 2.06);
      ctx.quadraticCurveTo(6, headY - 5, 0, headY - 6.5);
      ctx.quadraticCurveTo(-6, headY - 5, -12, headY - 2);
      ctx.closePath();
      ctx.fill();
    } else if (style === 'swept') {
      ctx.beginPath();
      ctx.arc(0, headY - 3, 12.2, Math.PI * 0.95, Math.PI * 2.05);
      ctx.quadraticCurveTo(8, headY - 8, 2, headY - 4);
      ctx.quadraticCurveTo(-5, headY - 2, -12, headY - 1);
      ctx.closePath();
      ctx.fill();
    } else if (style === 'bob' || style === 'wavy') {
      ctx.beginPath();
      ctx.arc(0, headY - 3, 12.4, Math.PI * 0.88, Math.PI * 2.12);
      ctx.lineTo(12.2, headY + 4);
      ctx.quadraticCurveTo(9, headY - 3, 3, headY - 6);
      ctx.quadraticCurveTo(-2, headY - 2, -9, headY - 4);
      ctx.lineTo(-12.2, headY + 4);
      ctx.closePath();
      ctx.fill();
    } else if (style === 'curly') {
      var cps = [[-8.5, -8], [-3, -10.5], [3, -10.5], [8.5, -8], [-10.5, -3], [10.5, -3]];
      for (var j = 0; j < cps.length; j++) {
        ctx.beginPath();
        ctx.arc(cps[j][0], headY + cps[j][1], 4.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.fillStyle = hi;
    ctx.beginPath();
    ctx.ellipse(-3.2, headY - 9, 4.8, 1.8, -0.25, 0, Math.PI * 2);
    ctx.fill();
  }

  // --- Expresiones faciales dinámicas ---

  function drawFace(ctx, headY, facing, opts) {
    if (facing === 'up') return;
    var blink = !!opts.blink;
    var mood = opts.mood || 'neutral'; // 'happy' | 'neutral' | 'focus' | 'impatient' | 'angry' | 'stressed'
    var stress = opts.stress || 0;
    var shiftX = facing === 'left' ? -4.2 : facing === 'right' ? 4.2 : 0;
    var side = facing === 'left' || facing === 'right';
    var eyeSpread = side ? 2.4 : 4.6;
    var leftEyeX = shiftX - (side ? 0.5 : eyeSpread);
    var rightEyeX = shiftX + (side ? 3.5 : eyeSpread);
    var eyeY = headY + 0.5;

    // Mejillas sonrojadas
    if (opts.blush && opts.blush > 0) {
      ctx.fillStyle = 'rgba(229, 120, 126, ' + opts.blush + ')';
      if (!side) {
        ctx.beginPath();
        ctx.ellipse(-6.8, headY + 4, 2.7, 1.5, 0, 0, Math.PI * 2);
        ctx.ellipse(6.8, headY + 4, 2.7, 1.5, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.ellipse(shiftX + (facing === 'right' ? 2.4 : -2.4), headY + 4, 2.4, 1.4, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Ojos
    var eyes = side ? [shiftX + (facing === 'right' ? 1.8 : -1.8)] : [leftEyeX, rightEyeX];
    for (var i = 0; i < eyes.length; i++) {
      var ex = eyes[i];
      if (blink) {
        ctx.strokeStyle = '#2d1c15';
        ctx.lineWidth = 1.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ex - 2.1, eyeY);
        ctx.lineTo(ex + 2.1, eyeY);
        ctx.stroke();
      } else if (mood === 'happy') {
        ctx.strokeStyle = '#2d1c15';
        ctx.lineWidth = 1.7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(ex, eyeY + 1.2, 2.2, Math.PI * 1.12, Math.PI * 1.88);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#261710';
        ctx.beginPath();
        ctx.ellipse(ex, eyeY, 1.75, mood === 'angry' ? 1.5 : 2.1, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex - 0.5, eyeY - 0.7, 0.7, 0, Math.PI * 2);
        ctx.fill();
      }

      // Cejas dinámicas
      var isLeft = i === 0;
      ctx.strokeStyle = shadeColor(opts.hairColor || '#3c2418', 0.85);
      ctx.lineWidth = 1.45;
      ctx.lineCap = 'round';
      ctx.beginPath();
      if (mood === 'angry' || (mood === 'impatient' && !side)) {
        var tilt = mood === 'angry' ? 2.1 : 1.1;
        if (!side) {
          ctx.moveTo(ex - 2.5, eyeY - 4.2 + (isLeft ? -tilt * 0.6 : tilt * 0.6));
          ctx.lineTo(ex + 2.5, eyeY - 4.2 + (isLeft ? tilt * 0.6 : -tilt * 0.6));
        } else {
          ctx.moveTo(ex - 2.5, eyeY - 4.4);
          ctx.lineTo(ex + 2.5, eyeY - 3.3);
        }
      } else if (mood === 'stressed' || stress > 0.55) {
        var st = Math.min(1, Math.max(0.5, stress)) * 1.5;
        if (!side) {
          ctx.moveTo(ex - 2.3, eyeY - 4.2 + (isLeft ? st * 0.6 : -st * 0.6));
          ctx.lineTo(ex + 2.3, eyeY - 4.2 + (isLeft ? -st * 0.6 : st * 0.6));
        } else {
          ctx.moveTo(ex - 2.2, eyeY - 4.1);
          ctx.lineTo(ex + 2.2, eyeY - 4.9);
        }
      } else if (mood === 'focus') {
        ctx.moveTo(ex - 2.3, eyeY - 4.0);
        ctx.lineTo(ex + 2.3, eyeY - 3.6);
      } else {
        ctx.moveTo(ex - 2.2, eyeY - 4.4);
        ctx.quadraticCurveTo(ex, eyeY - 5.2, ex + 2.2, eyeY - 4.3);
      }
      ctx.stroke();
    }

    // Lentes (Crítico VIP o variación)
    if (opts.glasses) {
      ctx.strokeStyle = opts.glassesColor || '#c69334';
      ctx.lineWidth = 1.35;
      ctx.fillStyle = 'rgba(220, 240, 250, 0.25)';
      if (!side) {
        roundRect(ctx, leftEyeX - 3.3, eyeY - 2.9, 6.6, 5.4, 2);
        ctx.fill();
        ctx.stroke();
        roundRect(ctx, rightEyeX - 3.3, eyeY - 2.9, 6.6, 5.4, 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(leftEyeX + 3.3, eyeY - 0.5);
        ctx.lineTo(rightEyeX - 3.3, eyeY - 0.5);
        ctx.stroke();
      } else {
        var gx = eyes[0];
        roundRect(ctx, gx - 3.2, eyeY - 2.8, 6.4, 5.2, 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Boca cambiante
    var mx = side ? shiftX + (facing === 'right' ? 1.5 : -1.5) : 0;
    var my = headY + 5.6;
    ctx.strokeStyle = '#6e3a2e';
    ctx.lineWidth = 1.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (mood === 'happy') {
      ctx.fillStyle = '#d46c74';
      ctx.arc(mx, my - 0.6, side ? 2.1 : 3.2, 0.08, Math.PI - 0.08);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (mood === 'angry') {
      ctx.moveTo(mx - 2.8, my + 1.4);
      ctx.quadraticCurveTo(mx, my - 1.6, mx + 2.8, my + 1.4);
      ctx.stroke();
    } else if (mood === 'impatient' || mood === 'stressed' || stress > 0.65) {
      ctx.moveTo(mx - 2.4, my + 0.3);
      ctx.quadraticCurveTo(mx, my - 0.9, mx + 2.4, my + 0.4);
      ctx.stroke();
    } else if (mood === 'focus') {
      ctx.fillStyle = '#8b4642';
      ctx.ellipse(mx, my, 1.5, 1.1, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.moveTo(mx - 2.5, my - 0.2);
      ctx.quadraticCurveTo(mx, my + 1.6, mx + 2.5, my - 0.2);
      ctx.stroke();
    }
  }

  // --- Gorro de chef (toque) con volumen ---

  function drawChefToque(ctx, headY, swayX, facing) {
    ctx.save();
    ctx.translate(swayX * 0.45, headY - 9);

    // Banda rígida con ribete dorado
    var bandGrad = ctx.createLinearGradient(-12, 0, 12, 0);
    bandGrad.addColorStop(0, '#dad3c7');
    bandGrad.addColorStop(0.5, '#fffef9');
    bandGrad.addColorStop(1, '#cfc6b8');
    ctx.fillStyle = bandGrad;
    roundRect(ctx, -11.5, -5.5, 23, 7.5, 2);
    ctx.fill();
    ctx.strokeStyle = '#998d7c';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Ribete dorado y lazo salvia
    ctx.fillStyle = '#6f8a73';
    ctx.fillRect(-11.2, 0, 22.4, 2.2);
    ctx.fillStyle = '#dfb04b';
    ctx.fillRect(-11.2, -0.8, 22.4, 1);

    // Nubes voluminosas plisadas del toque
    var topGrad = ctx.createRadialGradient(-4, -18, 2, 0, -13, 18);
    topGrad.addColorStop(0, '#ffffff');
    topGrad.addColorStop(0.7, '#f7f3eb');
    topGrad.addColorStop(1, '#ddd5c8');
    ctx.fillStyle = topGrad;
    ctx.strokeStyle = '#9e9281';
    ctx.lineWidth = 1.15;

    ctx.beginPath();
    ctx.moveTo(-10.5, -5);
    ctx.bezierCurveTo(-17, -9, -17, -21, -7, -20.5);
    ctx.bezierCurveTo(-4, -27.5, 4, -27.5, 7, -20.5);
    ctx.bezierCurveTo(17, -21, 17, -9, 10.5, -5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Pliegues verticales suaves
    ctx.strokeStyle = 'rgba(155, 142, 126, 0.45)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-6, -5.8);
    ctx.quadraticCurveTo(-8, -14, -5.5, -20);
    ctx.moveTo(0, -5.8);
    ctx.quadraticCurveTo(0, -16, 0, -23);
    ctx.moveTo(6, -5.8);
    ctx.quadraticCurveTo(8, -14, 5.5, -20);
    ctx.stroke();

    if (facing === 'up') {
      // Pequeña cinta salvia trasera
      ctx.fillStyle = '#6f8a73';
      ctx.beginPath();
      ctx.moveTo(0, 1);
      ctx.lineTo(-4, 7);
      ctx.lineTo(-1, 6.2);
      ctx.lineTo(0, 1);
      ctx.lineTo(4, 7);
      ctx.lineTo(1, 6.2);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  // --- Herramienta en mano según acción del chef ---

  function drawActionProp(ctx, anim, handX, handY, time) {
    if (!anim || !anim.type) return;
    if (anim.type === 'mix') {
      var a = time * 18;
      var wx = handX + Math.cos(a) * 5;
      var wy = handY + Math.sin(a) * 2.4;
      ctx.save();
      ctx.strokeStyle = '#c87c4b';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(handX, handY + 2);
      ctx.lineTo(wx, wy - 8);
      ctx.stroke();
      ctx.strokeStyle = '#cfd8dc';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.ellipse(wx, wy - 12, 3.5, 5.5, 0.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (anim.type === 'roll') {
      var push = Math.sin(time * 16) * 4;
      ctx.save();
      ctx.translate(handX, handY + push);
      ctx.fillStyle = '#d3a26e';
      roundRect(ctx, -11, -3, 22, 6, 2.5);
      ctx.fill();
      ctx.strokeStyle = '#8b5e34';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#9e5d38';
      roundRect(ctx, -15, -1.8, 4.5, 3.6, 1);
      roundRect(ctx, 10.5, -1.8, 4.5, 3.6, 1);
      ctx.fill();
      ctx.restore();
    } else if (anim.type === 'chop') {
      var chopA = Math.sin(time * 24) * 0.45 - 0.1;
      ctx.save();
      ctx.translate(handX + 3, handY);
      ctx.rotate(chopA);
      ctx.fillStyle = '#dce4e8';
      ctx.beginPath();
      ctx.moveTo(-2, -1);
      ctx.lineTo(11, -1);
      ctx.quadraticCurveTo(9, 5, -2, 3.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#75828a';
      ctx.lineWidth = 0.9;
      ctx.stroke();
      ctx.fillStyle = '#4e3326';
      roundRect(ctx, -8, -2, 7, 4, 1.5);
      ctx.fill();
      ctx.restore();
    } else if (anim.type === 'pipe') {
      var wig = Math.sin(time * 20) * 3.5;
      ctx.save();
      ctx.translate(handX + wig, handY - 3);
      ctx.rotate(0.45);
      ctx.fillStyle = '#faf6ee';
      ctx.strokeStyle = '#b4a591';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-5, -10);
      ctx.lineTo(5, -10);
      ctx.lineTo(1.5, 6);
      ctx.lineTo(-1.5, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Punta de crema saliendo
      ctx.fillStyle = anim.color || '#fff3d6';
      ctx.beginPath();
      ctx.arc(0, 7.5, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (anim.type === 'wash') {
      var scrub = Math.sin(time * 20) * 4;
      ctx.save();
      ctx.translate(handX + scrub, handY);
      ctx.fillStyle = '#f2cf66';
      roundRect(ctx, -6, -4, 12, 8, 2.5);
      ctx.fill();
      ctx.fillStyle = '#5fa176';
      ctx.fillRect(-6, -4, 12, 2.8);
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.arc(-4, -5, 2.5, 0, Math.PI * 2);
      ctx.arc(3, -5.5, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // --- Mano / Guante de horno ---

  function drawHand(ctx, x, y, skin, useMitt) {
    if (useMitt) {
      ctx.fillStyle = '#c45b4c';
      ctx.strokeStyle = '#7c2f24';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(x, y, 5.2, 4.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Textura acolchada del guante
      ctx.strokeStyle = 'rgba(255, 224, 210, 0.55)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(x - 3, y - 1);
      ctx.lineTo(x + 3, y + 1);
      ctx.moveTo(x - 2, y + 2);
      ctx.lineTo(x + 2, y - 2);
      ctx.stroke();
    } else {
      ctx.fillStyle = skin;
      ctx.strokeStyle = shadeColor(skin, 0.72);
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.arc(x, y, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // --- Chef Pastelero/a ---

  function drawChef(ctx, player, time) {
    var t = time || 0;
    var facing = player.facing || 'down';
    var skin = '#f2c39d';
    var hair = '#4d2f20';
    var moving = !!player.moving;
    var dashing = (player.dashTimer || 0) > 0;
    var anim = player.actionAnim && player.actionAnim.type ? player.actionAnim : null;
    var held = player.heldItem;
    var useMitts = (player.ovenMittTimer || 0) > 0 || isHotHeldItem(held);

    var walk = moving ? Math.sin(player.walkPhase * 11) : 0;
    var bounce = moving ? Math.abs(Math.cos(player.walkPhase * 11)) * 3.8 : Math.sin(t * 2.8) * 1.1;
    var tilt = moving ? (player.dirX || 0) * (dashing ? 0.16 : 0.06) : 0;
    var breathScaleY = moving ? 1 : 1 + Math.sin(t * 2.8) * 0.018;

    ctx.save();
    ctx.translate(player.x, player.y);

    // Aura sutil de dash
    if (dashing) {
      ctx.fillStyle = 'rgba(255, 232, 168, 0.28)';
      ctx.beginPath();
      ctx.ellipse(-player.dashDirX * 10, -24 - player.dashDirY * 6, 20, 26, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Sombra de contacto elíptica
    drawContactShadow(ctx, 0, 2, 19 - bounce * 0.5, 8.2, 0.34);

    // Squash & stretch + rebote vertical
    ctx.scale(player.squashX || 1, (player.squashY || 1) * breathScaleY);
    ctx.translate(0, -bounce);
    ctx.rotate(tilt);

    var side = facing === 'left' || facing === 'right';
    var dir = facing === 'right' ? 1 : facing === 'left' ? -1 : 0;

    // 1. Si mira arriba y carga algo, dibujar ítem delante (es decir detrás en Y)
    var itemOffsetX = side ? dir * 18 : 0;
    var itemOffsetY = facing === 'up' ? -44 : facing === 'down' ? -27 : -31;
    if (held && facing === 'up') {
      di.drawItem(ctx, itemOffsetX, itemOffsetY, held, 0.88, { showServings: true });
    }

    // 2. Zapatos y piernas articuladas
    var legL = walk * 4.8;
    var legR = -walk * 4.8;
    var footLX = side ? legL * 0.9 - 1 : -5.8;
    var footRX = side ? legR * 0.9 + 1 : 5.8;
    var footLY = side ? -4 + Math.max(0, -legL * 0.3) : -3.5 + (legL > 0 ? -legL * 0.55 : legL * 0.1);
    var footRY = side ? -4 + Math.max(0, -legR * 0.3) : -3.5 + (legR > 0 ? -legR * 0.55 : legR * 0.1);

    // Piernas de pantalón gris marengo pastelero
    ctx.fillStyle = '#3f454f';
    roundRect(ctx, footLX - 3.6, -15, 7.2, 11.5 + (footLY + 3.5) * 0.5, 3);
    ctx.fill();
    roundRect(ctx, footRX - 3.6, -15, 7.2, 11.5 + (footRY + 3.5) * 0.5, 3);
    ctx.fill();
    // Zapatos marrones oscuros con brillo
    ctx.fillStyle = '#3d261a';
    ctx.beginPath();
    ctx.ellipse(footLX + dir * 2, footLY + 2, 5.2, 3.1, 0, 0, Math.PI * 2);
    ctx.ellipse(footRX + dir * 2, footRY + 2, 5.2, 3.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.ellipse(footLX - 1 + dir * 2, footLY + 1, 2.2, 1, 0, 0, Math.PI * 2);
    ctx.ellipse(footRX - 1 + dir * 2, footRY + 1, 2.2, 1, 0, 0, Math.PI * 2);
    ctx.fill();

    // 3. Torso (filipina blanca doble botonadura con sombra suave)
    var coatGrad = ctx.createLinearGradient(-13, -34, 13, -13);
    coatGrad.addColorStop(0, '#ffffff');
    coatGrad.addColorStop(0.65, '#f6efe2');
    coatGrad.addColorStop(1, '#dfd2be');
    ctx.fillStyle = coatGrad;
    roundRect(ctx, side ? -10 : -12.5, -34, side ? 20 : 25, 22, 7.5);
    ctx.fill();
    ctx.strokeStyle = '#a89984';
    ctx.lineWidth = 1.25;
    ctx.stroke();

    // Cuello mao con ribete salvia
    ctx.fillStyle = '#6f8a73';
    roundRect(ctx, -6.5, -35.5, 13, 4.5, 2);
    ctx.fill();

    if (facing === 'down') {
      // Doble botonadura dorada
      ctx.fillStyle = '#d9a441';
      ctx.beginPath();
      ctx.arc(-3.5, -28.5, 1.25, 0, Math.PI * 2);
      ctx.arc(3.5, -28.5, 1.25, 0, Math.PI * 2);
      ctx.arc(-3.5, -24.5, 1.25, 0, Math.PI * 2);
      ctx.arc(3.5, -24.5, 1.25, 0, Math.PI * 2);
      ctx.fill();
      // Delantal crema/salvia enharinado con pliegues
      var apGrad = ctx.createLinearGradient(-9, -22, 9, -8);
      apGrad.addColorStop(0, '#faf5ea');
      apGrad.addColorStop(0.55, '#ede2cc');
      apGrad.addColorStop(1, '#d7c8ae');
      ctx.fillStyle = apGrad;
      roundRect(ctx, -9.8, -22.5, 19.6, 15.5, 3.5);
      ctx.fill();
      ctx.strokeStyle = '#9c8b75';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      // Cinturón delantal
      ctx.fillStyle = '#6f8a73';
      ctx.fillRect(-10.5, -23.2, 21, 3.2);
      // Pliegues verticales y bolsillo
      ctx.strokeStyle = 'rgba(138, 120, 96, 0.42)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(-4, -19.5);
      ctx.lineTo(-4.5, -7.8);
      ctx.moveTo(4, -19.5);
      ctx.lineTo(4.5, -7.8);
      ctx.stroke();
      // Mancha sutil de harina artesanal
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.beginPath();
      ctx.ellipse(-3.5, -13, 3.4, 2.1, -0.3, 0, Math.PI * 2);
      ctx.ellipse(4.8, -11, 2.3, 1.6, 0.4, 0, Math.PI * 2);
      ctx.fill();
      // Tira salvia asomando del bolsillo
      ctx.fillStyle = '#c87c4b';
      ctx.fillRect(2.8, -18.5, 4.2, 1.5);
    } else if (facing === 'up') {
      // Espalda del delantal con lazo trasero grande y bonito
      ctx.fillStyle = '#e7dcc8';
      ctx.fillRect(-10, -23, 20, 14);
      ctx.fillStyle = '#6f8a73';
      ctx.fillRect(-11.2, -23.5, 22.4, 3.3);
      // Lazo trasero
      ctx.fillStyle = '#85a289';
      ctx.strokeStyle = '#4c634f';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(-4.6, -21.5, 4.5, 2.7, -0.3, 0, Math.PI * 2);
      ctx.ellipse(4.6, -21.5, 4.5, 2.7, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Cintas colgando del lazo
      ctx.beginPath();
      ctx.moveTo(-1, -20);
      ctx.lineTo(-4.5, -12);
      ctx.lineTo(-1.5, -12.8);
      ctx.lineTo(0, -19.5);
      ctx.lineTo(1.5, -12.8);
      ctx.lineTo(4.5, -12);
      ctx.lineTo(1, -20);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Harina suave en el dobladillo
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.beginPath();
      ctx.ellipse(5, -12, 2.8, 1.7, 0.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Perfil del delantal y cinturón
      ctx.fillStyle = '#6f8a73';
      ctx.fillRect(-9.5, -23.2, 19, 3.1);
      ctx.fillStyle = '#efe5d1';
      ctx.beginPath();
      ctx.moveTo(dir * 2, -20.5);
      ctx.lineTo(dir * 9.5, -20.5);
      ctx.lineTo(dir * 10.5, -8);
      ctx.lineTo(dir * 2, -8);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#9c8b75';
      ctx.lineWidth = 1;
      ctx.stroke();
      // Medio lazo atrás
      ctx.fillStyle = '#6f8a73';
      ctx.beginPath();
      ctx.ellipse(-dir * 10, -21.5, 3.6, 2.5, dir * 0.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. Brazos y manos articuladas
    var armSwing = held ? 0 : -walk * 4.2;
    var animLX = 0;
    var animLY = 0;
    var animRX = 0;
    var animRY = 0;
    if (anim) {
      if (anim.type === 'mix') {
        animRX = Math.cos(t * 18) * 4;
        animRY = Math.sin(t * 18) * 2.5 - 5;
        animLY = -4;
      } else if (anim.type === 'roll') {
        var rPush = Math.sin(t * 16) * 4;
        animLY = -5 + rPush;
        animRY = -5 + rPush;
      } else if (anim.type === 'chop') {
        animRY = -5 + Math.sin(t * 24) * 4.5;
        animLY = -3;
      } else if (anim.type === 'pipe') {
        animRX = Math.sin(t * 20) * 3;
        animRY = -6;
        animLY = -4;
      } else if (anim.type === 'wash') {
        animLX = Math.sin(t * 18) * 3;
        animRX = Math.cos(t * 18) * 3;
        animLY = -5;
        animRY = -5;
      }
    }

    var handLX = side ? dir * (held ? 14 : 6) + animLX : (held ? -13 : -14.5) + animLX;
    var handLY = (held ? -25 : -19 + armSwing) + animLY;
    var handRX = side ? dir * (held ? 16 : 9) + animRX : (held ? 13 : 14.5) + animRX;
    var handRY = (held ? -25 : -19 - armSwing) + animRY;

    ctx.strokeStyle = '#f5efe4';
    ctx.lineWidth = 6.2;
    ctx.lineCap = 'round';
    if (!side || dir < 0) {
      ctx.beginPath();
      ctx.moveTo(side ? -2 : -11.5, -29.5);
      ctx.lineTo(handLX, handLY);
      ctx.stroke();
      drawHand(ctx, handLX, handLY, skin, useMitts);
    }
    if (!side || dir > 0) {
      ctx.beginPath();
      ctx.moveTo(side ? 2 : 11.5, -29.5);
      ctx.lineTo(handRX, handRY);
      ctx.stroke();
      drawHand(ctx, handRX, handRY, skin, useMitts);
    }
    if (side) {
      // Brazo frontal visible sobre el cuerpo
      var frontX = held ? dir * 15 : dir * (4 + armSwing * 0.7);
      var frontY = (held ? -25 : -18.5) + (dir > 0 ? animRY : animLY);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 6.2;
      ctx.beginPath();
      ctx.moveTo(0, -29.5);
      ctx.lineTo(frontX, frontY);
      ctx.stroke();
      drawHand(ctx, frontX, frontY, skin, useMitts);
    }

    // 5. Herramienta de acción (cuando trabaja en mesón)
    if (anim && !held) {
      var propX = side ? dir * 16 : 6;
      var propY = -24;
      drawActionProp(ctx, anim, propX, propY, t);
    }

    // 6. Cabeza, orejas, cabello, rostro y toque
    var headY = -44;
    if (facing !== 'up') {
      drawHairBack(ctx, 'bun', hair, headY);
    }

    // Orejas
    if (!side) {
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.ellipse(-11.8, headY + 1, 2.7, 3.6, 0, 0, Math.PI * 2);
      ctx.ellipse(11.8, headY + 1, 2.7, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Rostro / cabeza con sombreado 2.5D cálido
    var headGrad = ctx.createRadialGradient(-3.5, headY - 3, 2, 0, headY, 13.5);
    headGrad.addColorStop(0, shadeColor(skin, 1.07));
    headGrad.addColorStop(0.75, skin);
    headGrad.addColorStop(1, shadeColor(skin, 0.87));
    ctx.fillStyle = headGrad;
    ctx.beginPath();
    ctx.ellipse(0, headY, 11.8, 11.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = shadeColor(skin, 0.72);
    ctx.lineWidth = 1.1;
    ctx.stroke();

    drawHairFront(ctx, 'bun', hair, headY, facing);

    var chefMood = anim ? 'focus' : (player.stress > 0.55 ? 'stressed' : 'happy');
    if (held && held.bakeQuality === 'burnt') chefMood = 'stressed';
    drawFace(ctx, headY, facing, {
      blink: player.blinking,
      mood: chefMood,
      stress: player.stress,
      hairColor: hair,
      blush: 0.38,
      glasses: false
    });

    // Gorro de chef con balanceo
    var hatSway = moving ? -dir * 3.5 + walk * 1.4 : Math.sin(t * 2.1) * 0.8;
    drawChefToque(ctx, headY, hatSway, facing);

    // 7. Si no mira arriba y carga ítem, dibujarlo delante (al frente de las manos)
    if (held && facing !== 'up') {
      di.drawItem(ctx, itemOffsetX, itemOffsetY, held, 0.9, { showServings: true });
      // Redibujar yemas de guantes/manos agarrando los bordes del bowl/plato
      if (facing === 'down') {
        drawHand(ctx, -13.5, itemOffsetY + 2, skin, useMitts);
        drawHand(ctx, 13.5, itemOffsetY + 2, skin, useMitts);
      }
    }

    ctx.restore();
  }

  // --- Sombreros y accesorios de clientes ---

  function drawCustomerHat(ctx, app, headY, facing) {
    if (!app.hat || app.hat === 'none') return;

    if (app.hat === 'beret') {
      ctx.save();
      ctx.translate(facing === 'left' ? -2 : 2, headY - 9.5);
      ctx.rotate(facing === 'left' ? -0.18 : 0.16);
      ctx.fillStyle = '#5e2736';
      ctx.strokeStyle = '#33121b';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(0, 0, 12.6, 5.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#d9a43f';
      ctx.beginPath();
      ctx.arc(0, -4.5, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (app.hat === 'fedora') {
      ctx.save();
      ctx.translate(0, headY - 9.5);
      ctx.fillStyle = '#2d282e';
      ctx.beginPath();
      ctx.ellipse(0, 1.5, 16.5, 4.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#181418';
      ctx.lineWidth = 1;
      ctx.stroke();
      roundRect(ctx, -9.5, -9, 19, 10, 4);
      ctx.fill();
      ctx.stroke();
      // Cinta dorada
      ctx.fillStyle = '#d49d3b';
      ctx.fillRect(-9.2, -1.5, 18.4, 2.5);
      ctx.restore();
    } else if (app.hat === 'party') {
      ctx.save();
      ctx.translate(2, headY - 10);
      ctx.rotate(0.18);
      ctx.fillStyle = '#d96c87';
      ctx.strokeStyle = '#8b354b';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-6, 1);
      ctx.lineTo(0, -14);
      ctx.lineTo(6, 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f8d771';
      ctx.beginPath();
      ctx.arc(0, -14.5, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawCustomerProp(ctx, archId, app, handX, handY, time) {
    if (archId === 'hurried') {
      // Maletín ejecutivo
      ctx.save();
      ctx.translate(handX + 2, handY + 7);
      ctx.fillStyle = '#5c3c27';
      ctx.strokeStyle = '#331e12';
      ctx.lineWidth = 1.1;
      roundRect(ctx, -8.5, -5.5, 17, 12, 2.2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#d49e40';
      ctx.lineWidth = 1.3;
      ctx.fillStyle = '#d49e40';
      ctx.fillRect(-2, -1, 4, 2.5);
      ctx.beginPath();
      ctx.arc(0, -5.5, 3, Math.PI, 0);
      ctx.stroke();
      ctx.restore();
    } else if (archId === 'celebrating') {
      // Globo festivo flotando suavemente
      var sway = Math.sin(time * 2.4 + (app.balloonSeed || 0)) * 4;
      var bx = handX + 10 + sway;
      var by = handY - 38;
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 248, 232, 0.85)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(handX, handY);
      ctx.quadraticCurveTo(handX + 8, handY - 20, bx, by + 10);
      ctx.stroke();
      var bGrad = ctx.createRadialGradient(bx - 3, by - 4, 1.5, bx, by, 12);
      bGrad.addColorStop(0, '#ffffff');
      bGrad.addColorStop(0.28, app.balloonColor || '#f08ba3');
      bGrad.addColorStop(1, shadeColor(app.balloonColor || '#f08ba3', 0.74));
      ctx.fillStyle = bGrad;
      ctx.beginPath();
      ctx.ellipse(bx, by, 9.5, 11.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = shadeColor(app.balloonColor || '#f08ba3', 0.75);
      ctx.beginPath();
      ctx.moveTo(bx - 2, by + 11);
      ctx.lineTo(bx + 2, by + 11);
      ctx.lineTo(bx, by + 13.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (archId === 'critic') {
      // Libreta de cuero y pluma dorada
      ctx.save();
      ctx.translate(handX + 2, handY - 1);
      ctx.rotate(-0.18);
      ctx.fillStyle = '#4a212a';
      ctx.strokeStyle = '#250d13';
      ctx.lineWidth = 1;
      roundRect(ctx, -6, -7, 12, 14, 1.8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f8f0dc';
      ctx.fillRect(-4, -5, 8.5, 10);
      // Líneas escritas
      ctx.strokeStyle = 'rgba(72, 46, 36, 0.5)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(-2.5, -2.5);
      ctx.lineTo(3, -2.5);
      ctx.moveTo(-2.5, 0);
      ctx.lineTo(2.2, 0);
      ctx.moveTo(-2.5, 2.5);
      ctx.lineTo(3.2, 2.5);
      ctx.stroke();
      // Pluma dorada
      ctx.strokeStyle = '#e5b343';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(2, 2);
      ctx.lineTo(8, -7);
      ctx.stroke();
      ctx.restore();
    }
  }

  // --- Cliente completo en salón ---

  function drawCustomer(ctx, customer, time) {
    var t = time || 0;
    var app = customer.appearance || randomAppearance(customer.archetypeId);
    var archId = customer.archetypeId || 'regular';
    var facing = customer.facing || 'up';
    var ratio = customer.maxPatience > 0 ? (customer.patience / customer.maxPatience) : 1;
    var moving = customer.state === 'entering' || customer.state === 'leaving';

    var mood = customer.moodOverride || (ratio > 0.62 ? 'neutral' : ratio > 0.3 ? 'impatient' : 'angry');
    var tapFreq = ratio < 0.3 ? 16 : 9;
    var isWaiting = customer.state === 'waiting';
    var footTap = isWaiting && ratio < 0.52 ? Math.abs(Math.sin(t * tapFreq)) * 3 : 0;
    var walk = moving ? Math.sin((customer.walkPhase || t) * 10) : 0;
    var bounce = moving
      ? Math.abs(Math.cos((customer.walkPhase || t) * 10)) * 3.2
      : mood === 'happy'
        ? Math.abs(Math.sin(t * 11)) * 7.5
        : Math.sin(t * 2.5 + (customer.id || 0)) * 1.0;

    var side = facing === 'left' || facing === 'right';
    var dir = facing === 'right' ? 1 : facing === 'left' ? -1 : 0;

    ctx.save();
    ctx.translate(customer.x, customer.y);

    // Sombra elíptica
    drawContactShadow(ctx, 0, 2, 17 - bounce * 0.4, 7.6, 0.32);

    ctx.translate(0, -bounce);
    if (isWaiting && ratio < 0.25) {
      ctx.translate(Math.sin(t * 28) * 1.2, 0);
    }

    // Piernas y zapatos
    var lOff = moving ? walk * 4.5 : 0;
    var rOff = moving ? -walk * 4.5 : -footTap;
    ctx.fillStyle = app.pants;
    roundRect(ctx, -8.5, -15, 6.8, 12, 3);
    ctx.fill();
    roundRect(ctx, 1.7, -15, 6.8, 12, 3);
    ctx.fill();
    ctx.fillStyle = app.shoes;
    ctx.beginPath();
    ctx.ellipse(-5.2 + (side ? lOff : 0), -2 + (side ? 0 : -Math.max(0, lOff * 0.5)), 4.6, 2.8, 0, 0, Math.PI * 2);
    ctx.ellipse(5.2 + (side ? rOff : 0), -2 + (side ? 0 : -footTap), 4.6, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Torso según arquetipo
    var coatGrad = ctx.createLinearGradient(-12, -34, 12, -13);
    coatGrad.addColorStop(0, shadeColor(app.outfit, 1.12));
    coatGrad.addColorStop(0.6, app.outfit);
    coatGrad.addColorStop(1, shadeColor(app.outfit, 0.78));
    ctx.fillStyle = coatGrad;
    roundRect(ctx, side ? -9.5 : -12, -34, side ? 19 : 24, 21.5, 7);
    ctx.fill();
    ctx.strokeStyle = shadeColor(app.outfit, 0.58);
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Detalles de vestuario
    if (facing === 'down' || facing === 'up') {
      if (archId === 'hurried' && facing === 'down') {
        // Camisa blanca y corbata
        ctx.fillStyle = '#faf7f0';
        ctx.beginPath();
        ctx.moveTo(-4, -33.5);
        ctx.lineTo(4, -33.5);
        ctx.lineTo(0, -22);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#b44842';
        ctx.beginPath();
        ctx.moveTo(-1.3, -32);
        ctx.lineTo(1.3, -32);
        ctx.lineTo(2, -23.5);
        ctx.lineTo(0, -21);
        ctx.lineTo(-2, -23.5);
        ctx.closePath();
        ctx.fill();
      } else if (archId === 'critic' && facing === 'down') {
        // Solapas de traje, pañuelo dorado y cuello alto
        ctx.fillStyle = '#f4ead6';
        ctx.fillRect(-3.8, -33.5, 7.6, 5.5);
        ctx.fillStyle = '#d9a43f';
        ctx.beginPath();
        ctx.moveTo(4.2, -25);
        ctx.lineTo(8.2, -26);
        ctx.lineTo(6.8, -22.5);
        ctx.closePath();
        ctx.fill();
      } else if (archId === 'celebrating') {
        // Lazo o cuello festivo
        ctx.fillStyle = app.accent;
        ctx.beginPath();
        ctx.ellipse(0, -33.2, 6, 2.8, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (app.scarf) {
        ctx.fillStyle = app.accent;
        roundRect(ctx, -9.2, -34.5, 18.4, 4.6, 2.2);
        ctx.fill();
      }
    }

    // Brazos y accesorios
    var armSwing = moving ? -walk * 3.8 : 0;
    var leftArmX = side ? dir * 7 : -13.5;
    var rightArmX = side ? dir * 9 : 13.5;
    var leftArmY = -19 + armSwing;
    var rightArmY = -19 - armSwing;

    ctx.strokeStyle = shadeColor(app.outfit, 0.92);
    ctx.lineWidth = 5.6;
    ctx.lineCap = 'round';
    if (!side || dir < 0) {
      ctx.beginPath();
      ctx.moveTo(side ? -2 : -11, -29);
      ctx.lineTo(leftArmX, leftArmY);
      ctx.stroke();
      drawHand(ctx, leftArmX, leftArmY, app.skin, false);
    }
    if (!side || dir > 0) {
      ctx.beginPath();
      ctx.moveTo(side ? 2 : 11, -29);
      ctx.lineTo(rightArmX, rightArmY);
      ctx.stroke();
      drawHand(ctx, rightArmX, rightArmY, app.skin, false);
    }

    // Prop del arquetipo (maletín, globo o libreta)
    drawCustomerProp(ctx, archId, app, rightArmX, rightArmY, t);

    // Cabeza
    var headY = -43.5;
    if (facing !== 'up') {
      drawHairBack(ctx, app.hairStyle, app.hair, headY);
    }

    if (!side) {
      ctx.fillStyle = app.skin;
      ctx.beginPath();
      ctx.ellipse(-11, headY + 1, 2.4, 3.2, 0, 0, Math.PI * 2);
      ctx.ellipse(11, headY + 1, 2.4, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    var hGrad = ctx.createRadialGradient(-3, headY - 3, 2, 0, headY, 12);
    hGrad.addColorStop(0, shadeColor(app.skin, 1.07));
    hGrad.addColorStop(0.75, app.skin);
    hGrad.addColorStop(1, shadeColor(app.skin, 0.87));
    ctx.fillStyle = hGrad;
    ctx.beginPath();
    ctx.ellipse(0, headY, 11.2, 10.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = shadeColor(app.skin, 0.72);
    ctx.lineWidth = 1.05;
    ctx.stroke();

    drawHairFront(ctx, app.hairStyle, app.hair, headY, facing);
    drawFace(ctx, headY, facing, {
      blink: !!customer.blinking,
      mood: mood,
      stress: 1 - ratio,
      hairColor: app.hair,
      blush: app.blush,
      glasses: app.glasses,
      glassesColor: archId === 'critic' ? '#d9a43f' : '#564b46'
    });
    drawCustomerHat(ctx, app, headY, facing);

    // Gota de sudor / nube de impaciencia en el salón
    if (isWaiting && ratio < 0.34) {
      ctx.save();
      ctx.fillStyle = '#73c0f0';
      var dy = Math.sin(t * 9) * 2;
      ctx.beginPath();
      ctx.moveTo(13, headY - 11 + dy);
      ctx.quadraticCurveTo(17.5, headY - 4 + dy, 13, headY - 2 + dy);
      ctx.quadraticCurveTo(8.5, headY - 4 + dy, 13, headY - 11 + dy);
      ctx.fill();
      ctx.restore();
    }

    // Icono de enojo al marcharse molesto
    if (mood === 'angry' && customer.state === 'leaving') {
      ctx.save();
      ctx.strokeStyle = '#d1433a';
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(9, headY - 13);
      ctx.quadraticCurveTo(12, headY - 10, 15, headY - 13);
      ctx.moveTo(9, headY - 7);
      ctx.quadraticCurveTo(12, headY - 10, 15, headY - 7);
      ctx.stroke();
      ctx.restore();
    }

    // Pequeña burbuja de postre entregado feliz
    if (customer.carriedDish && customer.state === 'leaving' && mood === 'happy') {
      di.drawItem(ctx, side ? dir * 15 : 0, -25, customer.carriedDish, 0.78, {});
    }

    ctx.restore();
  }

  // --- Retrato frontal compacto para los tickets de comanda ---

  function drawCustomerPortrait(ctx, customer, cx, cy, size) {
    var app = (customer && customer.appearance) || randomAppearance(customer ? customer.archetypeId : 'regular');
    var s = (size || 28) / 28;
    var ratio = customer && customer.maxPatience > 0 ? (customer.patience / customer.maxPatience) : 1;
    var mood = ratio > 0.62 ? 'happy' : ratio > 0.3 ? 'neutral' : 'impatient';

    ctx.save();
    ctx.translate(cx, cy + 4 * s);
    ctx.scale(s * 0.92, s * 0.92);

    // Hombros
    ctx.fillStyle = app.outfit;
    ctx.beginPath();
    ctx.ellipse(0, 9.5, 11.5, 6.5, 0, Math.PI, 0);
    ctx.fill();

    // Cabeza
    drawHairBack(ctx, app.hairStyle, app.hair, -2);
    ctx.fillStyle = app.skin;
    ctx.beginPath();
    ctx.ellipse(0, -2, 10, 9.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = shadeColor(app.skin, 0.72);
    ctx.lineWidth = 0.9;
    ctx.stroke();
    drawHairFront(ctx, app.hairStyle, app.hair, -2, 'down');
    drawFace(ctx, -2, 'down', {
      blink: false,
      mood: mood,
      stress: 1 - ratio,
      hairColor: app.hair,
      blush: app.blush,
      glasses: app.glasses,
      glassesColor: customer && customer.archetypeId === 'critic' ? '#d9a43f' : '#564b46'
    });
    drawCustomerHat(ctx, app, -2, 'down');

    ctx.restore();
  }

  P.drawChars = {
    randomAppearance: randomAppearance,
    drawChef: drawChef,
    drawCustomer: drawCustomer,
    drawCustomerPortrait: drawCustomerPortrait
  };
})(window.Patisserie);