(() => {
  "use strict";

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const scoreEl = document.getElementById("score");
  const waveEl = document.getElementById("wave");
  const livesEl = document.getElementById("lives");
  const overlay = document.getElementById("overlay");
  const overlayTitle = document.getElementById("overlayTitle");
  const overlayText = document.getElementById("overlayText");
  const startButton = document.getElementById("startButton");
  const soundButton = document.getElementById("soundButton");
  const pauseBadge = document.getElementById("pauseBadge");

  let width = 0, height = 0, dpr = 1, last = 0, running = false, paused = false;
  let score = 0, lives = 3, wave = 1, shake = 0, soundOn = true, audio = null;
  const keys = { left: false, right: false, fire: false };
  let player, invaders, bullets, enemyBullets, particles, stars, formations, fireCooldown, enemyTimer;

  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
  const rand = (min, max) => min + Math.random() * (max - min);

  function resize() {
    const box = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = box.width; height = box.height;
    canvas.width = Math.floor(width * dpr); canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (player) player.y = height - Math.max(55, height * .09);
    makeStars();
  }

  function makeStars() {
    const old = stars || [];
    stars = Array.from({ length: Math.floor((width * height) / 8500) }, (_, i) => old[i] || ({
      x: Math.random(), y: Math.random(), z: rand(.15, 1), twinkle: rand(0, 6.28)
    }));
  }

  function tone(freq, duration = .08, type = "square", volume = .035, slide = 0) {
    if (!soundOn) return;
    try {
      audio ||= new (window.AudioContext || window.webkitAudioContext)();
      const osc = audio.createOscillator(), gain = audio.createGain();
      osc.type = type; osc.frequency.setValueAtTime(freq, audio.currentTime);
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), audio.currentTime + duration);
      gain.gain.setValueAtTime(volume, audio.currentTime);
      gain.gain.exponentialRampToValueAtTime(.0001, audio.currentTime + duration);
      osc.connect(gain).connect(audio.destination); osc.start(); osc.stop(audio.currentTime + duration);
    } catch (_) { /* Audio is an enhancement. */ }
  }

  function reset() {
    score = 0; lives = 3; wave = 1; bullets = []; enemyBullets = []; particles = []; formations = [];
    player = { x: width / 2, y: height - Math.max(55, height * .09), w: 42, h: 26, speed: 360, invulnerable: 0 };
    spawnWave(); updateHud();
  }

  function spawnWave() {
    invaders = [];
    const cols = Math.min(10, Math.max(6, Math.floor(width / 82)));
    const rows = Math.min(5, 3 + Math.floor((wave - 1) / 2));
    const gapX = Math.min(68, width / (cols + 1));
    const startX = width / 2 - ((cols - 1) * gapX) / 2;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) invaders.push({
      x: startX + c * gapX, y: 76 + r * 47, baseX: startX + c * gapX, baseY: 76 + r * 47,
      w: 31, h: 22, row: r, col: c, phase: rand(0, Math.PI * 2), alive: true
    });
    formations = [{ dir: 1, speed: 18 + wave * 4, offset: 0, drop: 0 }];
    fireCooldown = 0; enemyTimer = Math.max(.35, 1.25 - wave * .07);
  }

  function updateHud() {
    scoreEl.textContent = String(score).padStart(6, "0");
    waveEl.textContent = String(wave).padStart(2, "0");
    livesEl.textContent = Array.from({ length: lives }, () => "◆").join(" ") || "—";
  }

  function start() {
    if (!running || lives <= 0) reset();
    running = true; paused = false; last = performance.now(); overlay.classList.add("hidden");
    pauseBadge.hidden = true; tone(110, .35, "sawtooth", .04, 260); requestAnimationFrame(loop);
  }

  function endGame() {
    running = false; overlayTitle.innerHTML = "RIFT<br><em>LOST</em>";
    overlayText.textContent = `Final score: ${String(score).padStart(6, "0")} · Wave ${wave}`;
    startButton.textContent = "RETRY MISSION"; overlay.classList.remove("hidden");
  }

  function burst(x, y, color, count = 14) {
    for (let i = 0; i < count; i++) particles.push({ x, y, vx: rand(-120,120), vy: rand(-130,90), life: rand(.3,.75), max: .75, color, size: rand(1.5,4) });
  }

  function shoot() {
    if (fireCooldown > 0) return;
    bullets.push({ x: player.x, y: player.y - 20, vy: -590 }); fireCooldown = .19;
    burst(player.x, player.y - 20, "#68f6ff", 3); tone(320, .07, "square", .028, 180);
  }

  function hitPlayer() {
    if (player.invulnerable > 0) return;
    lives--; player.invulnerable = 2.2; shake = 12; burst(player.x, player.y, "#ff477e", 32);
    tone(120, .4, "sawtooth", .06, -85); updateHud();
    if (lives <= 0) setTimeout(endGame, 450);
  }

  function update(dt) {
    fireCooldown -= dt; player.invulnerable -= dt; shake *= Math.pow(.04, dt);
    if (keys.left) player.x -= player.speed * dt;
    if (keys.right) player.x += player.speed * dt;
    player.x = clamp(player.x, 30, width - 30);
    if (keys.fire) shoot();

    const f = formations[0];
    f.offset += f.dir * f.speed * dt;
    const alive = invaders.filter(i => i.alive);
    if (alive.length) {
      const left = Math.min(...alive.map(i => i.baseX + f.offset));
      const right = Math.max(...alive.map(i => i.baseX + f.offset));
      if ((right > width - 30 && f.dir > 0) || (left < 30 && f.dir < 0)) { f.dir *= -1; f.drop += 18; f.speed += 2.2; tone(70, .05, "square", .012); }
    }
    alive.forEach(i => { i.x = i.baseX + f.offset; i.y = i.baseY + f.drop + Math.sin(performance.now() * .002 + i.phase) * 2; if (i.y > player.y - 24) hitPlayer(); });

    bullets.forEach(b => b.y += b.vy * dt); enemyBullets.forEach(b => { b.y += b.vy * dt; b.x += b.vx * dt; });
    bullets = bullets.filter(b => b.y > -20);
    enemyBullets = enemyBullets.filter(b => b.y < height + 20);

    for (const b of bullets) for (const i of alive) if (i.alive && Math.abs(b.x-i.x) < i.w*.6 && Math.abs(b.y-i.y) < i.h*.7) {
      i.alive = false; b.y = -100; score += (5 - Math.min(i.row, 4)) * 25; shake = 3;
      burst(i.x, i.y, i.row % 2 ? "#b36bff" : "#68f6ff", 18); tone(150 + i.row * 30, .11, "square", .025, -60); updateHud(); break;
    }

    for (const b of enemyBullets) if (Math.abs(b.x-player.x) < player.w*.48 && Math.abs(b.y-player.y) < player.h*.65) { b.y = height + 100; hitPlayer(); }

    enemyTimer -= dt;
    if (enemyTimer <= 0 && alive.length) {
      const bottomByCol = [...alive].sort((a,b) => b.row-a.row);
      const shooter = bottomByCol[Math.floor(Math.random() * Math.min(bottomByCol.length, 12))];
      enemyBullets.push({ x: shooter.x, y: shooter.y+12, vx: rand(-16,16), vy: 190 + wave*10 });
      enemyTimer = Math.max(.28, rand(.65, 1.35) - wave*.045);
    }

    particles.forEach(p => { p.x += p.vx*dt; p.y += p.vy*dt; p.vy += 90*dt; p.life -= dt; });
    particles = particles.filter(p => p.life > 0);

    if (alive.length === 0 && invaders.length) {
      invaders = []; wave++; score += 500; updateHud(); tone(220, .5, "triangle", .04, 440);
      setTimeout(() => { if (running) spawnWave(); }, 650);
    }
  }

  function drawBackground(t) {
    const g = ctx.createLinearGradient(0, 0, 0, height); g.addColorStop(0, "#030614"); g.addColorStop(.58, "#071020"); g.addColorStop(1, "#02040b"); ctx.fillStyle = g; ctx.fillRect(0,0,width,height);
    for (const s of stars) {
      const horizon = height * .38, sy = horizon + Math.pow(s.y, 1.7) * (height-horizon);
      const sx = width/2 + (s.x-.5)*width*(.4+s.y*.8); const a = .22 + Math.sin(t*.002+s.twinkle)*.14+s.z*.35;
      ctx.fillStyle = `rgba(150,225,255,${a})`; ctx.fillRect(sx, sy, s.z*1.7, s.z*1.7);
    }
    const horizon = height * .72; ctx.strokeStyle = "rgba(73,116,174,.16)"; ctx.lineWidth = 1;
    for (let i=-10;i<=10;i++) { ctx.beginPath(); ctx.moveTo(width/2, horizon); ctx.lineTo(width/2+i*width*.16, height); ctx.stroke(); }
    const scroll = (t*.025)%28;
    for (let y=horizon+scroll;y<height+40;y+=28) { const p=(y-horizon)/(height-horizon); const curve=horizon+(height-horizon)*p*p; ctx.beginPath(); ctx.moveTo(0,curve); ctx.lineTo(width,curve); ctx.stroke(); }
    const hg=ctx.createLinearGradient(0,horizon-50,0,horizon+30); hg.addColorStop(0,"rgba(104,246,255,0)"); hg.addColorStop(.5,"rgba(104,246,255,.08)"); hg.addColorStop(1,"rgba(104,246,255,0)"); ctx.fillStyle=hg;ctx.fillRect(0,horizon-50,width,80);
  }

  function drawInvader(i, t) {
    if (!i.alive) return;
    const bob=Math.sin(t*.004+i.phase)*2, x=i.x, y=i.y+bob, color=i.row%2?"#a96cff":"#68f6ff";
    ctx.save(); ctx.translate(x,y); ctx.shadowColor=color; ctx.shadowBlur=14;
    ctx.fillStyle="rgba(0,0,0,.35)"; ctx.beginPath(); ctx.ellipse(5,17,20,7,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle=color; ctx.beginPath(); ctx.moveTo(-14,-7);ctx.lineTo(-8,-13);ctx.lineTo(8,-13);ctx.lineTo(14,-7);ctx.lineTo(14,7);ctx.lineTo(8,12);ctx.lineTo(-8,12);ctx.lineTo(-14,7);ctx.closePath();ctx.fill();
    ctx.shadowBlur=0;ctx.fillStyle="#07101a";ctx.fillRect(-8,-3,5,5);ctx.fillRect(3,-3,5,5);
    ctx.fillStyle="rgba(255,255,255,.5)";ctx.fillRect(-8,-10,13,2);
    ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-9,11);ctx.lineTo(-13,17);ctx.moveTo(9,11);ctx.lineTo(13,17);ctx.stroke();ctx.restore();
  }

  function drawPlayer(t) {
    if (player.invulnerable > 0 && Math.floor(t/90)%2) return;
    ctx.save(); ctx.translate(player.x,player.y); ctx.shadowColor="#68f6ff";ctx.shadowBlur=22;
    const flame=10+Math.sin(t*.03)*5;ctx.fillStyle="#ff477e";ctx.beginPath();ctx.moveTo(-7,12);ctx.lineTo(0,12+flame);ctx.lineTo(7,12);ctx.fill();
    const grad=ctx.createLinearGradient(0,-18,0,15);grad.addColorStop(0,"#e9ffff");grad.addColorStop(.35,"#68f6ff");grad.addColorStop(1,"#12668a");ctx.fillStyle=grad;
    ctx.beginPath();ctx.moveTo(0,-20);ctx.lineTo(9,-2);ctx.lineTo(24,12);ctx.lineTo(7,9);ctx.lineTo(0,14);ctx.lineTo(-7,9);ctx.lineTo(-24,12);ctx.lineTo(-9,-2);ctx.closePath();ctx.fill();
    ctx.shadowBlur=0;ctx.fillStyle="#132541";ctx.beginPath();ctx.moveTo(0,-14);ctx.lineTo(6,2);ctx.lineTo(0,6);ctx.lineTo(-6,2);ctx.fill();ctx.restore();
  }

  function draw(t) {
    ctx.save(); if (shake>.2) ctx.translate(rand(-shake,shake),rand(-shake,shake)); drawBackground(t);
    invaders.forEach(i=>drawInvader(i,t));
    ctx.lineCap="round";
    bullets.forEach(b=>{ctx.shadowColor="#68f6ff";ctx.shadowBlur=12;ctx.strokeStyle="#dfffff";ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(b.x,b.y+11);ctx.lineTo(b.x,b.y-8);ctx.stroke();});
    enemyBullets.forEach(b=>{ctx.shadowColor="#ff477e";ctx.shadowBlur=12;ctx.strokeStyle="#ff477e";ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(b.x,b.y-8);ctx.lineTo(b.x,b.y+9);ctx.stroke();});
    ctx.shadowBlur=0;particles.forEach(p=>{ctx.globalAlpha=p.life/p.max;ctx.fillStyle=p.color;ctx.fillRect(p.x,p.y,p.size,p.size);});ctx.globalAlpha=1;
    drawPlayer(t);ctx.restore();
  }

  function loop(now) {
    if (!running || paused) return;
    const dt=Math.min((now-last)/1000,.034);last=now;update(dt);draw(now);if(running)requestAnimationFrame(loop);
  }

  function setKey(code, down) {
    if (["ArrowLeft","KeyA"].includes(code)) keys.left=down;
    if (["ArrowRight","KeyD"].includes(code)) keys.right=down;
    if (["Space","ArrowUp","KeyW"].includes(code)) keys.fire=down;
  }

  window.addEventListener("keydown", e=>{
    if (["ArrowLeft","ArrowRight","ArrowUp","Space"].includes(e.code)) e.preventDefault();
    setKey(e.code,true);
    if (e.code==="Enter" && !running) start();
    if (e.code==="KeyP" && running) { paused=!paused;pauseBadge.hidden=!paused;if(!paused){last=performance.now();requestAnimationFrame(loop);} }
  });
  window.addEventListener("keyup", e=>setKey(e.code,false));
  window.addEventListener("blur",()=>{keys.left=keys.right=keys.fire=false;if(running&&!paused){paused=true;pauseBadge.hidden=false;}});
  startButton.addEventListener("click",start);
  soundButton.addEventListener("click",()=>{soundOn=!soundOn;soundButton.textContent=soundOn?"SOUND ON":"SOUND OFF";if(soundOn)tone(440);});

  function bindHold(id,key){const el=document.getElementById(id);const on=e=>{e.preventDefault();keys[key]=true;};const off=e=>{e.preventDefault();keys[key]=false;};el.addEventListener("pointerdown",on);el.addEventListener("pointerup",off);el.addEventListener("pointercancel",off);el.addEventListener("pointerleave",off);}
  bindHold("leftButton","left");bindHold("rightButton","right");bindHold("fireButton","fire");
  window.addEventListener("resize",resize); resize(); reset(); draw(performance.now());
})();
