window.Patisserie = window.Patisserie || {};

(function (P) {
  'use strict';

  var MAX_PARTICLES = 260;
  var MAX_TEXTS = 24;
  var MAX_RINGS = 16;

  var particles = [];
  var floorPuffs = [];
  var texts = [];
  var rings = [];

  var SPRINKLE_COLORS = ['#f06c9b', '#ffd166', '#69c2a3', '#6ca9f2', '#fff7e8', '#c68cf2'];

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function pushParticle(p) {
    if (particles.length >= MAX_PARTICLES) {
      particles.shift();
    }
    particles.push(p);
  }

  function clear() {
    particles.length = 0;
    floorPuffs.length = 0;
    texts.length = 0;
    rings.length = 0;
  }

  // --- Emisores ---

  function spawnFlour(x, y, count) {
    var n = count || 8;
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2;
      var spd = rand(18, 70);
      pushParticle({
        kind: 'puff',
        x: x + rand(-8, 8),
        y: y + rand(-6, 6),
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - rand(10, 26),
        gravity: 22,
        drag: 0.92,
        size: rand(5, 11),
        grow: rand(6, 12),
        life: rand(0.42, 0.78),
        maxLife: 0.78,
        color: Math.random() > 0.35 ? '#fffaf0' : '#f1e4cc',
        alpha: 0.85
      });
    }
  }

  function spawnSugarSparkle(x, y, count) {
    var n = count || 12;
    for (var i = 0; i < n; i++) {
      var isStar = i % 3 === 0;
      pushParticle({
        kind: isStar ? 'star' : 'dot',
        x: x + rand(-18, 18),
        y: y + rand(-16, 4),
        vx: rand(-26, 26),
        vy: rand(16, 48) * (isStar ? -0.4 : 1),
        gravity: isStar ? 18 : 42,
        drag: 0.96,
        size: isStar ? rand(4.5, 7.5) : rand(1.8, 3.2),
        rot: rand(0, Math.PI),
        vrot: rand(-4, 4),
        life: rand(0.45, 0.85),
        maxLife: 0.85,
        color: isStar ? '#fffef6' : '#f3f7fa',
        alpha: 0.95
      });
    }
  }

  function spawnSprinkles(x, y, count) {
    var n = count || 14;
    for (var i = 0; i < n; i++) {
      var a = rand(-Math.PI * 0.9, -Math.PI * 0.1);
      var spd = rand(38, 95);
      pushParticle({
        kind: 'sprinkle',
        x: x + rand(-6, 6),
        y: y + rand(-6, 4),
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        gravity: 210,
        drag: 0.97,
        size: rand(3.5, 5.5),
        rot: rand(0, Math.PI),
        vrot: rand(-9, 9),
        life: rand(0.5, 0.82),
        maxLife: 0.82,
        color: SPRINKLE_COLORS[Math.floor(Math.random() * SPRINKLE_COLORS.length)],
        alpha: 1
      });
    }
  }

  function spawnStrawberryBits(x, y, count) {
    var n = count || 10;
    for (var i = 0; i < n; i++) {
      var a = rand(-Math.PI, 0);
      var spd = rand(36, 98);
      pushParticle({
        kind: 'crumb',
        x: x + rand(-5, 5),
        y: y + rand(-4, 4),
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 16,
        gravity: 250,
        drag: 0.96,
        size: rand(2.5, 4.8),
        rot: rand(0, Math.PI),
        vrot: rand(-6, 6),
        life: rand(0.38, 0.65),
        maxLife: 0.65,
        color: Math.random() > 0.35 ? '#d94558' : '#f28b97',
        alpha: 1
      });
    }
  }

  function spawnChocoBits(x, y, count) {
    var n = count || 10;
    for (var i = 0; i < n; i++) {
      var a = rand(-Math.PI, 0);
      var spd = rand(30, 82);
      pushParticle({
        kind: 'sprinkle',
        x: x + rand(-6, 6),
        y: y + rand(-4, 4),
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 10,
        gravity: 230,
        drag: 0.96,
        size: rand(3.2, 5.2),
        rot: rand(0, Math.PI),
        vrot: rand(-8, 8),
        life: rand(0.4, 0.72),
        maxLife: 0.72,
        color: Math.random() > 0.4 ? '#5a3320' : '#855033',
        alpha: 1
      });
    }
  }

  function spawnCreamPuff(x, y, color, count) {
    var n = count || 8;
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2;
      var spd = rand(18, 52);
      pushParticle({
        kind: 'puff',
        x: x + rand(-6, 6),
        y: y + rand(-4, 4),
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 12,
        gravity: 35,
        drag: 0.9,
        size: rand(3.5, 6.5),
        grow: 3.5,
        life: rand(0.32, 0.55),
        maxLife: 0.55,
        color: color || '#fff8ea',
        alpha: 0.95
      });
    }
  }

  function spawnSteam(x, y, count) {
    var n = count || 2;
    for (var i = 0; i < n; i++) {
      pushParticle({
        kind: 'puff',
        x: x + rand(-14, 14),
        y: y + rand(-4, 4),
        vx: rand(-10, 10),
        vy: rand(-42, -22),
        gravity: -12,
        drag: 0.97,
        size: rand(6, 11),
        grow: 10,
        life: rand(0.8, 1.3),
        maxLife: 1.3,
        color: '#fff8ec',
        alpha: 0.46
      });
    }
  }

  function spawnSmoke(x, y, dark, count) {
    var n = count || 3;
    for (var i = 0; i < n; i++) {
      pushParticle({
        kind: 'puff',
        x: x + rand(-14, 14),
        y: y + rand(-6, 4),
        vx: rand(-18, 18),
        vy: rand(-58, -28),
        gravity: -18,
        drag: 0.96,
        size: rand(8, 14),
        grow: 15,
        life: rand(0.75, 1.25),
        maxLife: 1.25,
        color: dark ? (Math.random() > 0.35 ? '#2b2624' : '#4a423e') : '#9c928c',
        alpha: dark ? 0.72 : 0.48
      });
    }
  }

  function spawnEmbers(x, y, count) {
    var n = count || 3;
    for (var i = 0; i < n; i++) {
      pushParticle({
        kind: 'dot',
        x: x + rand(-16, 16),
        y: y + rand(-6, 4),
        vx: rand(-26, 26),
        vy: rand(-78, -36),
        gravity: 35,
        drag: 0.97,
        size: rand(2, 3.6),
        life: rand(0.4, 0.78),
        maxLife: 0.78,
        color: Math.random() > 0.4 ? '#ff5733' : '#ffbd4a',
        alpha: 1
      });
    }
  }

  function spawnGoldenBurst(x, y, count) {
    var n = count || 14;
    spawnRing(x, y, '#f8d36b', 42);
    for (var i = 0; i < n; i++) {
      var a = (Math.PI * 2 * i) / n + rand(-0.2, 0.2);
      var spd = rand(48, 118);
      pushParticle({
        kind: i % 2 === 0 ? 'star' : 'dot',
        x: x,
        y: y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        gravity: 22,
        drag: 0.93,
        size: i % 2 === 0 ? rand(5, 8.5) : rand(2.5, 4),
        rot: rand(0, Math.PI),
        vrot: rand(-5, 5),
        life: rand(0.45, 0.85),
        maxLife: 0.85,
        color: Math.random() > 0.3 ? '#ffe078' : '#fffdf0',
        alpha: 1
      });
    }
  }

  function spawnHearts(x, y, count) {
    var n = count || 4;
    for (var i = 0; i < n; i++) {
      pushParticle({
        kind: 'heart',
        x: x + rand(-14, 14),
        y: y + rand(-10, 4),
        vx: rand(-22, 22),
        vy: rand(-62, -36),
        gravity: -8,
        drag: 0.96,
        size: rand(6, 9.5),
        life: rand(0.85, 1.25),
        maxLife: 1.25,
        color: Math.random() > 0.35 ? '#e0576b' : '#f490a1',
        alpha: 1
      });
    }
  }

  function spawnBubbles(x, y, count) {
    var n = count || 4;
    for (var i = 0; i < n; i++) {
      pushParticle({
        kind: 'bubble',
        x: x + rand(-18, 18),
        y: y + rand(-6, 6),
        vx: rand(-14, 14),
        vy: rand(-46, -20),
        gravity: -10,
        drag: 0.98,
        size: rand(4, 8.5),
        grow: 2.2,
        life: rand(0.6, 1.15),
        maxLife: 1.15,
        color: '#dff6ff',
        alpha: 0.9
      });
    }
  }

  function spawnSweat(x, y) {
    pushParticle({
      kind: 'drop',
      x: x + rand(-4, 4),
      y: y,
      vx: rand(12, 24),
      vy: -24,
      gravity: 135,
      drag: 0.98,
      size: 4.5,
      life: 0.52,
      maxLife: 0.52,
      color: '#6bb8e8',
      alpha: 0.95
    });
  }

  function spawnDashTrail(x, y, dirX, dirY) {
    for (var i = 0; i < 4; i++) {
      if (floorPuffs.length >= 42) floorPuffs.shift();
      floorPuffs.push({
        x: x + rand(-10, 10) - dirX * 8,
        y: y + rand(-5, 5) - dirY * 6,
        vx: -dirX * rand(18, 42) + rand(-12, 12),
        vy: -dirY * rand(10, 22) + rand(-8, 8),
        size: rand(6, 12),
        grow: 14,
        life: rand(0.32, 0.52),
        maxLife: 0.52,
        color: '#fff6e5',
        alpha: 0.55
      });
    }
  }

  function spawnFootPuff(x, y) {
    if (floorPuffs.length >= 42) floorPuffs.shift();
    floorPuffs.push({
      x: x + rand(-6, 6),
      y: y + rand(-2, 3),
      vx: rand(-10, 10),
      vy: rand(-6, 2),
      size: rand(3.5, 6),
      grow: 7,
      life: rand(0.28, 0.44),
      maxLife: 0.44,
      color: '#f7eedb',
      alpha: 0.42
    });
  }

  function spawnTrashDrop(x, y, color) {
    pushParticle({
      kind: 'crumb',
      x: x,
      y: y - 16,
      vx: rand(-10, 10),
      vy: -65,
      gravity: 340,
      drag: 0.98,
      size: 9,
      rot: 0,
      vrot: 10,
      life: 0.42,
      maxLife: 0.42,
      color: color || '#d6c1a3',
      alpha: 1
    });
  }

  function spawnRing(x, y, color, maxRadius) {
    if (rings.length >= MAX_RINGS) rings.shift();
    rings.push({
      x: x,
      y: y,
      radius: 6,
      maxRadius: maxRadius || 38,
      color: color || '#f7d16c',
      life: 0.42,
      maxLife: 0.42
    });
  }

  function spawnText(x, y, text, color, opts) {
    if (texts.length >= MAX_TEXTS) texts.shift();
    var o = opts || {};
    texts.push({
      x: x,
      y: y,
      vy: o.vy || -46,
      text: String(text || ''),
      color: color || '#fff7df',
      stroke: o.stroke || '#2d1a11',
      size: o.size || 16,
      life: o.life || 1.15,
      maxLife: o.life || 1.15
    });
  }

  // --- Actualización ---

  function update(dt) {
    var i, p;

    for (i = particles.length - 1; i >= 0; i--) {
      p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.vx *= Math.pow(p.drag || 1, dt * 60);
      p.vy *= Math.pow(p.drag || 1, dt * 60);
      p.vy += (p.gravity || 0) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.grow) p.size += p.grow * dt;
      if (p.vrot) p.rot += p.vrot * dt;
    }

    for (i = floorPuffs.length - 1; i >= 0; i--) {
      p = floorPuffs[i];
      p.life -= dt;
      if (p.life <= 0) {
        floorPuffs.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.pow(0.92, dt * 60);
      p.vy *= Math.pow(0.92, dt * 60);
      p.size += p.grow * dt;
    }

    for (i = rings.length - 1; i >= 0; i--) {
      var r = rings[i];
      r.life -= dt;
      if (r.life <= 0) {
        rings.splice(i, 1);
        continue;
      }
      var t = 1 - (r.life / r.maxLife);
      r.radius = 6 + (r.maxRadius - 6) * (1 - Math.pow(1 - t, 2));
    }

    for (i = texts.length - 1; i >= 0; i--) {
      var tx = texts[i];
      tx.life -= dt;
      if (tx.life <= 0) {
        texts.splice(i, 1);
        continue;
      }
      tx.y += tx.vy * dt;
      tx.vy *= Math.pow(0.94, dt * 60);
    }
  }

  // --- Dibujo ---

  function drawStar(ctx, x, y, r, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot || 0);
    ctx.beginPath();
    for (var i = 0; i < 4; i++) {
      var a = (i * Math.PI) / 2;
      var a2 = a + Math.PI / 4;
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      ctx.lineTo(Math.cos(a2) * (r * 0.28), Math.sin(a2) * (r * 0.28));
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawHeart(ctx, x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.moveTo(0, s * 0.35);
    ctx.bezierCurveTo(-s, -s * 0.25, -s * 0.85, -s * 0.95, 0, -s * 0.32);
    ctx.bezierCurveTo(s * 0.85, -s * 0.95, s, -s * 0.25, 0, s * 0.35);
    ctx.fill();
    ctx.restore();
  }

  function drawUnder(ctx) {
    if (!floorPuffs.length) return;
    ctx.save();
    for (var i = 0; i < floorPuffs.length; i++) {
      var p = floorPuffs[i];
      var t = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = p.alpha * t;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.size, p.size * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function draw(ctx) {
    var i, p, t;
    ctx.save();

    // Ondas de impacto / campanilla
    for (i = 0; i < rings.length; i++) {
      var r = rings[i];
      t = Math.max(0, r.life / r.maxLife);
      ctx.globalAlpha = t * 0.85;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 2.5 * t + 1;
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, r.radius, r.radius * 0.68, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Partículas principales
    for (i = 0; i < particles.length; i++) {
      p = particles[i];
      t = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = (p.alpha || 1) * t;
      ctx.fillStyle = p.color;

      if (p.kind === 'puff') {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'dot') {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'star') {
        drawStar(ctx, p.x, p.y, p.size, p.rot);
      } else if (p.kind === 'sprinkle') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot || 0);
        ctx.fillRect(-p.size * 0.65, -p.size * 0.28, p.size * 1.3, p.size * 0.56);
        ctx.restore();
      } else if (p.kind === 'crumb') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot || 0);
        ctx.beginPath();
        ctx.roundRect(-p.size * 0.5, -p.size * 0.5, p.size, p.size, 2);
        ctx.fill();
        ctx.restore();
      } else if (p.kind === 'heart') {
        drawHeart(ctx, p.x, p.y, p.size);
      } else if (p.kind === 'bubble') {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.fillStyle = 'rgba(182, 232, 252, 0.35)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
        ctx.beginPath();
        ctx.arc(p.x - p.size * 0.3, p.y - p.size * 0.3, p.size * 0.24, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'drop') {
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - p.size * 1.1);
        ctx.quadraticCurveTo(p.x + p.size, p.y + p.size * 0.4, p.x, p.y + p.size);
        ctx.quadraticCurveTo(p.x - p.size, p.y + p.size * 0.4, p.x, p.y - p.size * 1.1);
        ctx.fill();
      }
    }

    // Textos flotantes
    for (i = 0; i < texts.length; i++) {
      var tx = texts[i];
      var progress = 1 - Math.max(0, tx.life / tx.maxLife);
      var pop = progress < 0.14 ? 0.7 + (progress / 0.14) * 0.42 : progress < 0.24 ? 1.12 - ((progress - 0.14) / 0.1) * 0.12 : 1;
      var alpha = progress > 0.65 ? 1 - (progress - 0.65) / 0.35 : 1;

      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.translate(tx.x, tx.y);
      ctx.scale(pop, pop);
      ctx.font = '800 ' + tx.size + 'px "Trebuchet MS", "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = tx.stroke;
      ctx.strokeText(tx.text, 0, 0);
      ctx.fillStyle = tx.color;
      ctx.fillText(tx.text, 0, 0);
      ctx.restore();
    }

    ctx.restore();
  }

  P.particles = {
    clear: clear,
    update: update,
    drawUnder: drawUnder,
    draw: draw,
    spawnFlour: spawnFlour,
    spawnSugarSparkle: spawnSugarSparkle,
    spawnSprinkles: spawnSprinkles,
    spawnStrawberryBits: spawnStrawberryBits,
    spawnChocoBits: spawnChocoBits,
    spawnCreamPuff: spawnCreamPuff,
    spawnSteam: spawnSteam,
    spawnSmoke: spawnSmoke,
    spawnEmbers: spawnEmbers,
    spawnGoldenBurst: spawnGoldenBurst,
    spawnHearts: spawnHearts,
    spawnBubbles: spawnBubbles,
    spawnSweat: spawnSweat,
    spawnDashTrail: spawnDashTrail,
    spawnFootPuff: spawnFootPuff,
    spawnTrashDrop: spawnTrashDrop,
    spawnRing: spawnRing,
    spawnText: spawnText
  };
})(window.Patisserie);