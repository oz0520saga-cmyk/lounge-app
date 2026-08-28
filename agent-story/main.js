// agent-story/main.js
// 表示ロジック本体。キャラ・小物の見た目は config.js の画像パスを差し替えるだけで変わる。
// 画像が見つからない間は色付きの仮ボックスで代替表示する。

(function () {
  'use strict';

  var canvas = document.getElementById('scene');
  var ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  canvas.width = CANVAS_SIZE.width;
  canvas.height = CANVAS_SIZE.height;
  var W = CANVAS_SIZE.width, H = CANVAS_SIZE.height;

  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------------- image loading (missing files fall back gracefully) ----------------
  var imageCache = {};
  function loadImage(src) {
    return new Promise(function (resolve) {
      var img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () { resolve(null); };
      img.src = src;
    });
  }

  function preload() {
    var jobs = [];
    Object.keys(CHARACTERS).forEach(function (key) {
      jobs.push(loadImage(CHARACTERS[key].src).then(function (img) { imageCache[CHARACTERS[key].src] = img; }));
    });
    Object.keys(PROPS).forEach(function (key) {
      jobs.push(loadImage(PROPS[key].src).then(function (img) { imageCache[PROPS[key].src] = img; }));
    });
    jobs.push(loadImage(FLOOR_TILE.src).then(function (img) { imageCache[FLOOR_TILE.src] = img; }));
    return Promise.all(jobs);
  }

  // ---------------- floor + props ----------------
  function drawFloor() {
    var tile = imageCache[FLOOR_TILE.src];
    var size = FLOOR_TILE.size;
    if (tile) {
      for (var y = 0; y < H; y += size) {
        for (var x = 0; x < W; x += size) ctx.drawImage(tile, x, y, size, size);
      }
    } else {
      ctx.fillStyle = FLOOR_TILE.placeholderColor;
      ctx.fillRect(0, 0, W, H);
    }
  }

  function drawProps() {
    Object.keys(PROPS).forEach(function (key) {
      var p = PROPS[key];
      var img = imageCache[p.src];
      if (img) {
        ctx.drawImage(img, p.x, p.y, p.w, p.h);
      } else {
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.fillRect(p.x - 1, p.y - 1, p.w + 2, p.h + 2);
        ctx.fillStyle = p.placeholderColor;
        ctx.fillRect(p.x, p.y, p.w, p.h);
        ctx.fillStyle = 'rgba(255,255,255,0.7)';
        ctx.font = '7px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(key, p.x + p.w / 2, p.y + p.h / 2 + 2);
      }
    });
  }

  // ---------------- particles (pure code, no art needed) ----------------
  var particles = [];
  function spawnSpark(x, y, color) {
    if (reduced) return;
    particles.push({ x: x, y: y, vx: (Math.random() - 0.5) * 0.3, vy: -0.25 - Math.random() * 0.3, life: 1, color: color });
  }
  function updateParticles(dt) {
    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt / 650;
      if (p.life <= 0) particles.splice(i, 1);
    }
  }
  function drawParticles() {
    particles.forEach(function (p) {
      ctx.globalAlpha = Math.max(p.life, 0);
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 2);
      ctx.globalAlpha = 1;
    });
  }

  // ---------------- actors ----------------
  function makeActor(charKey, home) {
    var def = CHARACTERS[charKey];
    return {
      def: def, home: home,
      x: home ? home.x : 0, y: home ? home.y : 0,
      tx: home ? home.x : 0, ty: home ? home.y : 0,
      anim: 'idle', frameIndex: 0, frameTimer: 0,
      workUntil: 0, despawn: false,
    };
  }

  var hero = makeActor('hero', ZONES.desk);
  var subagents = [];

  function sendTo(actor, zoneKey) {
    var z = ZONES[zoneKey];
    if (!z) return;
    actor.tx = z.x; actor.ty = z.y;
    actor.anim = 'walk';
  }

  function stepActor(actor, dt) {
    var speed = reduced ? 9999 : 0.06;
    var dx = actor.tx - actor.x, dy = actor.ty - actor.y;
    var dist = Math.hypot(dx, dy);

    if (actor.anim === 'walk') {
      if (dist < 1.5 || reduced) {
        actor.x = actor.tx; actor.y = actor.ty;
        actor.anim = 'work';
        actor.workUntil = performance.now() + 1100 + Math.random() * 900;
      } else {
        actor.x += dx * speed; actor.y += dy * speed;
      }
    } else if (actor.anim === 'work') {
      if (performance.now() > actor.workUntil) {
        if (actor.home) {
          actor.tx = actor.home.x; actor.ty = actor.home.y;
          actor.anim = 'walk';
          actor._returning = true;
        } else {
          actor.despawn = true;
        }
      } else if (Math.random() < 0.06) {
        spawnSpark(actor.x + 8, actor.y - 4, actor.def.placeholderColor);
      }
    }

    // animation frame stepping
    var animDef = actor.def.animations[actor.anim === 'work' ? 'work' : (actor.anim === 'walk' ? 'walk' : 'idle')];
    actor.frameTimer += dt;
    var frameDuration = 1000 / animDef.fps;
    if (actor.frameTimer > frameDuration) {
      actor.frameTimer = 0;
      actor.frameIndex = (actor.frameIndex + 1) % animDef.frames.length;
    }
  }

  // detect arrival back home to drop into idle
  function settleActor(actor) {
    if (actor.anim === 'walk' && actor._returning) {
      var dx = actor.tx - actor.x, dy = actor.ty - actor.y;
      if (Math.hypot(dx, dy) < 1.5) {
        actor.anim = 'idle';
        actor._returning = false;
      }
    }
  }

  function drawActor(actor) {
    var def = actor.def;
    var animDef = def.animations[actor.anim === 'work' ? 'work' : (actor.anim === 'walk' ? 'walk' : 'idle')];
    var frame = animDef.frames[actor.frameIndex % animDef.frames.length];
    var img = imageCache[def.src];
    var w = def.frameWidth, h = def.frameHeight;
    var drawX = Math.round(actor.x - w / 2);
    var drawY = Math.round(actor.y - h);
    if (img) {
      ctx.drawImage(img, frame * w, 0, w, h, drawX, drawY, w, h);
    } else {
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(drawX - 1, drawY - 1, w + 2, h + 2);
      ctx.fillStyle = def.placeholderColor;
      ctx.fillRect(drawX, drawY, w, h);
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.font = '7px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(actor.anim, actor.x, drawY + h / 2 + 2);
    }
  }

  // ---------------- HUD + ticker ----------------
  var counters = { files: 0, calls: 0, agents: 0 };
  var touchedFiles = {};
  var startTime = performance.now();
  var ticker = document.getElementById('ticker');

  function bumpStat(id, val) {
    document.getElementById('v-' + id).textContent = val;
    var box = document.getElementById('stat-' + id);
    box.classList.remove('pulse'); void box.offsetWidth; box.classList.add('pulse');
  }

  function logEvent(type, text) {
    var row = document.createElement('div');
    row.className = 'log-row type-' + type;
    var elapsed = Math.floor((performance.now() - startTime) / 1000);
    var mm = String(Math.floor(elapsed / 60)).padStart(2, '0');
    var ss = String(elapsed % 60).padStart(2, '0');
    row.innerHTML = '<span class="dot"></span><span class="t">' + mm + ':' + ss + '</span><span>' + text + '</span>';
    ticker.insertBefore(row, ticker.firstChild);
    while (ticker.children.length > 8) ticker.removeChild(ticker.lastChild);
  }

  function handleEvent(ev) {
    bumpStat('calls', ++counters.calls);
    logEvent(ev.type, ev.label);

    if (ev.file && !touchedFiles[ev.file]) {
      touchedFiles[ev.file] = 1;
      bumpStat('files', ++counters.files);
    }

    if (ev.type === 'task') {
      var sub = makeActor('subagent', null);
      sub.x = ZONES.desk.x; sub.y = ZONES.desk.y;
      subagents.push(sub);
      sendTo(sub, ev.zone || 'meeting');
      bumpStat('agents', ++counters.agents);
      return;
    }

    if (ev.type === 'error') { spawnSpark(hero.x + 8, hero.y - 8, '#d1546a'); return; }
    if (ev.type === 'done') { spawnSpark(hero.x + 8, hero.y - 8, '#7fae5e'); return; }

    if (ev.zone) sendTo(hero, ev.zone);
  }

  // ---------------- session timer ----------------
  setInterval(function () {
    var elapsed = Math.floor((performance.now() - startTime) / 1000);
    var mm = String(Math.floor(elapsed / 60)).padStart(2, '0');
    var ss = String(elapsed % 60).padStart(2, '0');
    document.getElementById('v-time').textContent = mm + ':' + ss;
  }, 1000);

  // ---------------- main loop ----------------
  var last = performance.now();
  function loop(now) {
    var dt = Math.min(now - last, 50); last = now;

    stepActor(hero, dt); settleActor(hero);
    subagents.forEach(function (a) { stepActor(a, dt); });
    subagents = subagents.filter(function (a) { return !a.despawn; });
    updateParticles(dt);

    ctx.clearRect(0, 0, W, H);
    drawFloor();
    drawProps();
    drawActor(hero);
    subagents.forEach(drawActor);
    drawParticles();

    requestAnimationFrame(loop);
  }

  preload().then(function () {
    requestAnimationFrame(loop);
    startSimulatedEvents(handleEvent, 2600);
  });
})();
