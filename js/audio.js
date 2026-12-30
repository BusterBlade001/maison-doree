window.Patisserie = window.Patisserie || {};

(function (P) {
  'use strict';

  var ctx = null;
  var masterGain = null;
  var sfxGain = null;
  var ambientGain = null;
  var noiseBuffer = null;

  var muted = false;
  var ambientOn = false;
  var ambientInterval = null;
  var ambientStep = 0;
  var ovenHumNode = null;
  var ovenHumGain = null;
  var lastAlarmAt = 0;
  var lastMixAt = 0;
  var lastBubbleAt = 0;
  var lastChopAt = 0;

  function ensureContext() {
    if (ctx) return ctx;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : 0.72;
      masterGain.connect(ctx.destination);

      sfxGain = ctx.createGain();
      sfxGain.gain.value = 0.9;
      sfxGain.connect(masterGain);

      ambientGain = ctx.createGain();
      ambientGain.gain.value = 0.0;
      ambientGain.connect(masterGain);

      // Buffer de ruido blanco suave compartido
      var len = Math.floor(ctx.sampleRate * 1.5);
      noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
      var data = noiseBuffer.getChannelData(0);
      var last = 0;
      for (var i = 0; i < len; i++) {
        var white = Math.random() * 2 - 1;
        last = (last + 0.06 * white) / 1.06;
        data[i] = last * 2.4;
      }
      return ctx;
    } catch (err) {
      ctx = null;
      return null;
    }
  }

  function unlock() {
    var c = ensureContext();
    if (!c) return;
    if (c.state === 'suspended') {
      c.resume().catch(function () {});
    }
  }

  function canPlay() {
    if (muted) return false;
    var c = ensureContext();
    if (!c) return false;
    if (c.state === 'suspended') {
      c.resume().catch(function () {});
    }
    return true;
  }

  function envGain(target, startTime, attack, peak, decay) {
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, startTime);
    g.gain.linearRampToValueAtTime(peak, startTime + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, startTime + attack + decay);
    g.connect(target);
    return g;
  }

  function playTone(freq, startOffset, duration, type, peak, targetFreq, bus) {
    if (!ctx) return;
    var t = ctx.currentTime + (startOffset || 0);
    var osc = ctx.createOscillator();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (targetFreq) {
      osc.frequency.exponentialRampToValueAtTime(targetFreq, t + duration);
    }
    var g = envGain(bus || sfxGain, t, Math.min(0.015, duration * 0.2), peak || 0.16, duration);
    osc.connect(g);
    osc.start(t);
    osc.stop(t + duration + 0.03);
  }

  function playNoise(startOffset, duration, filterFreq, filterType, q, peak, sweepTo, bus) {
    if (!ctx || !noiseBuffer) return;
    var t = ctx.currentTime + (startOffset || 0);
    var src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;

    var filter = ctx.createBiquadFilter();
    filter.type = filterType || 'bandpass';
    filter.frequency.setValueAtTime(filterFreq || 1200, t);
    if (sweepTo) {
      filter.frequency.exponentialRampToValueAtTime(sweepTo, t + duration);
    }
    filter.Q.value = q || 1.2;

    var g = envGain(bus || sfxGain, t, Math.min(0.02, duration * 0.2), peak || 0.12, duration);
    src.connect(filter);
    filter.connect(g);
    src.start(t, Math.random() * 0.5);
    src.stop(t + duration + 0.04);
  }

  // --- Efectos de pastelería ---

  function playButton() {
    if (!canPlay()) return;
    playTone(540, 0, 0.07, 'triangle', 0.12, 680);
  }

  function playPickup() {
    if (!canPlay()) return;
    playTone(340, 0, 0.09, 'sine', 0.16, 540);
    playTone(620, 0.025, 0.07, 'triangle', 0.07, 740);
  }

  function playPlace() {
    if (!canPlay()) return;
    playTone(210, 0, 0.09, 'triangle', 0.18, 115);
    playNoise(0, 0.05, 700, 'lowpass', 0.8, 0.09);
  }

  function playDash() {
    if (!canPlay()) return;
    playNoise(0, 0.18, 950, 'bandpass', 1.4, 0.22, 320);
    playTone(280, 0, 0.12, 'sine', 0.06, 170);
  }

  function playMixTick() {
    if (!canPlay()) return;
    var now = ctx.currentTime;
    if (now - lastMixAt < 0.17) return;
    lastMixAt = now;
    playNoise(0, 0.13, 1050 + Math.random() * 320, 'bandpass', 2.2, 0.18, 680);
    playTone(460 + Math.random() * 80, 0.02, 0.05, 'triangle', 0.04, 340);
  }

  function playRoll() {
    if (!canPlay()) return;
    var now = ctx.currentTime;
    if (now - lastChopAt < 0.18) return;
    lastChopAt = now;
    playNoise(0, 0.16, 420, 'lowpass', 0.9, 0.18, 260);
    playTone(140, 0, 0.12, 'sine', 0.07, 108);
  }

  function playChop() {
    if (!canPlay()) return;
    var now = ctx.currentTime;
    if (now - lastChopAt < 0.16) return;
    lastChopAt = now;
    // Toc-toc de cuchillo sobre tabla
    playTone(320 + Math.random() * 45, 0, 0.055, 'triangle', 0.22, 110);
    playNoise(0, 0.04, 1800, 'highpass', 1.1, 0.12);
    playTone(290 + Math.random() * 40, 0.085, 0.05, 'triangle', 0.16, 98);
  }

  function playPipe() {
    if (!canPlay()) return;
    // Pssh cremoso de manga pastelera
    playNoise(0, 0.24, 1900, 'bandpass', 1.8, 0.24, 820);
    playTone(520, 0.01, 0.12, 'sine', 0.05, 760);
  }

  function playSparkle() {
    if (!canPlay()) return;
    var notes = [1046, 1318, 1568, 2093];
    for (var i = 0; i < notes.length; i++) {
      playTone(notes[i], i * 0.045, 0.18, 'sine', 0.075);
    }
  }

  function playOvenOpen() {
    if (!canPlay()) return;
    playTone(190, 0, 0.12, 'square', 0.06, 120);
    playNoise(0, 0.11, 1300, 'bandpass', 2.4, 0.14, 520);
  }

  function playOvenClose() {
    if (!canPlay()) return;
    playTone(150, 0, 0.11, 'triangle', 0.24, 62);
    playNoise(0, 0.07, 650, 'lowpass', 1.2, 0.18);
  }

  function playOvenDing() {
    if (!canPlay()) return;
    // Campanita dorada de horno en punto perfecto
    playTone(1568, 0, 0.85, 'sine', 0.22);
    playTone(3136, 0, 0.55, 'sine', 0.08);
    playTone(2349, 0.01, 0.42, 'triangle', 0.05);
  }

  function playOvenBurnAlarm() {
    if (!canPlay()) return;
    var now = ctx.currentTime;
    if (now - lastAlarmAt < 0.72) return;
    lastAlarmAt = now;
    playTone(760, 0, 0.12, 'sawtooth', 0.09, 690);
    playTone(540, 0.14, 0.12, 'sawtooth', 0.08, 490);
  }

  function playWashBubble() {
    if (!canPlay()) return;
    var now = ctx.currentTime;
    if (now - lastBubbleAt < 0.15) return;
    lastBubbleAt = now;
    var base = 420 + Math.random() * 260;
    playTone(base, 0, 0.09, 'sine', 0.12, base * 1.9);
    playNoise(0, 0.09, 1450, 'bandpass', 1.5, 0.11, 2100);
  }

  function playTrash() {
    if (!canPlay()) return;
    playTone(185, 0, 0.11, 'triangle', 0.2, 82);
    playNoise(0.02, 0.12, 820, 'lowpass', 1.0, 0.16, 260);
  }

  function playServiceBell() {
    if (!canPlay()) return;
    playTone(2093, 0, 0.75, 'sine', 0.22);
    playTone(4186, 0, 0.35, 'sine', 0.06);
    playTone(3136, 0.005, 0.48, 'sine', 0.07);
  }

  function playCashRegister() {
    if (!canPlay()) return;
    playServiceBell();
    playTone(1318, 0.05, 0.26, 'triangle', 0.13);
    playTone(1760, 0.12, 0.34, 'triangle', 0.14);
    playNoise(0.04, 0.07, 4200, 'highpass', 1.2, 0.08);
  }

  function playError() {
    if (!canPlay()) return;
    playTone(210, 0, 0.12, 'sawtooth', 0.08, 165);
    playTone(155, 0.09, 0.15, 'sawtooth', 0.07, 120);
  }

  function playCustomerEnter() {
    if (!canPlay()) return;
    playTone(1046, 0, 0.35, 'sine', 0.08);
    playTone(1318, 0.08, 0.42, 'sine', 0.07);
  }

  function playCustomerAngry() {
    if (!canPlay()) return;
    playTone(280, 0, 0.16, 'sawtooth', 0.09, 190);
    playTone(190, 0.14, 0.24, 'triangle', 0.1, 130);
  }

  function playDayEnd() {
    if (!canPlay()) return;
    var chord = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    for (var i = 0; i < chord.length; i++) {
      playTone(chord[i], i * 0.09, 0.65, 'triangle', 0.11);
    }
  }

  function playGameOver() {
    if (!canPlay()) return;
    var notes = [392.0, 349.23, 311.13, 261.63];
    for (var i = 0; i < notes.length; i++) {
      playTone(notes[i], i * 0.18, 0.6, 'triangle', 0.12);
    }
  }

  // --- Ambiente suave de pastelería francesa (acordes acústicos + zumbido tenue de horno) ---

  var AMBIENT_CHORDS = [
    [261.63, 329.63, 392.0, 493.88], // Cmaj7
    [220.0, 261.63, 329.63, 392.0],  // Am7
    [174.61, 220.0, 261.63, 329.63], // Fmaj7
    [196.0, 246.94, 293.66, 392.0]   // G6
  ];

  function scheduleAmbientBar() {
    if (!ambientOn || muted || !ctx || ctx.state !== 'running') return;
    var chord = AMBIENT_CHORDS[ambientStep % AMBIENT_CHORDS.length];
    ambientStep += 1;
    // Vals cálido en 3/4 con timbre tipo caja musical / celesta suave
    for (var i = 0; i < chord.length; i++) {
      var delay = i * 0.24;
      playTone(chord[i] * (i === 3 ? 2 : 1), delay, 1.85, 'sine', 0.036, null, ambientGain);
    }
    playTone(chord[0] * 0.5, 0, 2.2, 'triangle', 0.032, null, ambientGain);
  }

  function startAmbientLoop() {
    var c = ensureContext();
    if (!c) return;
    unlock();
    if (!ovenHumNode && noiseBuffer) {
      ovenHumNode = c.createBufferSource();
      ovenHumNode.buffer = noiseBuffer;
      ovenHumNode.loop = true;
      var lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 180;
      ovenHumGain = c.createGain();
      ovenHumGain.gain.value = 0.05;
      ovenHumNode.connect(lp);
      lp.connect(ovenHumGain);
      ovenHumGain.connect(ambientGain);
      ovenHumNode.start();
    }
    if (ambientGain) {
      ambientGain.gain.setTargetAtTime(muted ? 0 : 0.42, c.currentTime, 0.25);
    }
    if (!ambientInterval) {
      scheduleAmbientBar();
      ambientInterval = setInterval(scheduleAmbientBar, 2400);
    }
  }

  function stopAmbientLoop() {
    if (ambientInterval) {
      clearInterval(ambientInterval);
      ambientInterval = null;
    }
    if (ambientGain && ctx) {
      ambientGain.gain.setTargetAtTime(0.0, ctx.currentTime, 0.2);
    }
  }

  function setMuted(value) {
    muted = !!value;
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, ctx.currentTime, 0.04);
    }
    if (ambientGain && ctx) {
      ambientGain.gain.setTargetAtTime(!muted && ambientOn ? 0.42 : 0, ctx.currentTime, 0.12);
    }
    return muted;
  }

  function toggleMute() {
    unlock();
    return setMuted(!muted);
  }

  function setAmbient(value) {
    ambientOn = !!value;
    if (ambientOn) {
      startAmbientLoop();
    } else {
      stopAmbientLoop();
    }
    return ambientOn;
  }

  function toggleAmbient() {
    unlock();
    return setAmbient(!ambientOn);
  }

  function isMuted() {
    return muted;
  }

  function isAmbientOn() {
    return ambientOn;
  }

var SFX_MAP = {
    button: playButton,
    pickup: playPickup,
    place: playPlace,
    dash: playDash,
    mix: playMixTick,
    roll: playRoll,
    chop: playChop,
    pipe: playPipe,
    sparkle: playSparkle,
    oven_open: playOvenOpen,
    oven_start: playOvenClose,
    oven_ready: playOvenDing,
    oven_warn: playOvenBurnAlarm,
    oven_burn: playOvenBurnAlarm,
    wash: playWashBubble,
    trash: playTrash,
    bell: playCashRegister,
    ding: playSparkle,
    error: playError,
    door: playCustomerEnter,
    angry: playCustomerAngry,
    day_end: playDayEnd,
    victory: function () {
      playDayEnd();
      playSparkle();
    },
    gameover: playGameOver
  };

  function play(name) {
    var fn = SFX_MAP[name];
    if (fn) fn();
  }

  P.audio = {
    unlock: unlock,
    play: play,
    setMuted: setMuted,
    toggleMute: toggleMute,
    isMuted: isMuted,
    setAmbient: setAmbient,
    toggleAmbient: toggleAmbient,
    isAmbientOn: isAmbientOn,
    playButton: playButton,
    playPickup: playPickup,
    playPlace: playPlace,
    playDash: playDash,
    playMixTick: playMixTick,
    playRoll: playRoll,
    playChop: playChop,
    playPipe: playPipe,
    playSparkle: playSparkle,
    playOvenOpen: playOvenOpen,
    playOvenClose: playOvenClose,
    playOvenDing: playOvenDing,
    playOvenBurnAlarm: playOvenBurnAlarm,
    playWashBubble: playWashBubble,
    playTrash: playTrash,
    playServiceBell: playServiceBell,
    playCashRegister: playCashRegister,
    playError: playError,
    playCustomerEnter: playCustomerEnter,
    playCustomerAngry: playCustomerAngry,
    playDayEnd: playDayEnd,
    playGameOver: playGameOver
  };
})(window.Patisserie);

