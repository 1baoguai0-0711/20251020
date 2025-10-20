// --- 圓的設定 ---
let circles = [];
let particles = []; // 爆破粒子陣列
const COLORS = ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#6a4c93'];
const NUM_CIRCLES = 20;
const GRAVITY = 0.15;
const POP_CHANCE_PER_FRAME = 0.003; // (已停用，改為點擊觸發)

// 分數
let score = 0;

// ---------- 新增：WebAudio 即時產生 pop 音效 ----------
let audioCtx = null;
function initAudio() {
  if (audioCtx) return;
  try {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  } catch (e) {
    console.warn('Web Audio API not supported:', e);
    audioCtx = null;
  }
}

// 產生短暫 noise + 濾波器與包絡，聽起來像 pop/burst
function playPop() {
  if (!audioCtx) return;
  const duration = 0.12; // 秒
  const sampleRate = audioCtx.sampleRate;
  const frameCount = Math.floor(sampleRate * duration);
  // 建立白噪 buffer
  const buffer = audioCtx.createBuffer(1, frameCount, sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frameCount; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / frameCount);
  }
  const src = audioCtx.createBufferSource();
  src.buffer = buffer;

  const filter = audioCtx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 1500 + Math.random() * 1000;
  filter.Q.value = 0.8;

  const gain = audioCtx.createGain();
  gain.gain.setValueAtTime(0.0001, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.8 + Math.random() * 0.6, audioCtx.currentTime + 0.001);
  gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(audioCtx.destination);

  src.start();
  src.stop(audioCtx.currentTime + duration + 0.02);
  src.onended = () => {
    try { src.disconnect(); filter.disconnect(); gain.disconnect(); } catch(e) {}
  };
}

// 因為瀏覽器通常要求使用者互動才允許發聲
function resumeAudioOnInteraction() {
  if (!audioCtx) return;
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(()=>{});
  }
}
// ---------- 新增結束 ----------

function setup() {
  createCanvas(windowWidth, windowHeight);
  initAudio(); // 嘗試建立 AudioContext（仍需互動解除靜音）
  // 初始化圓
  circles = [];
  for (let i = 0; i < NUM_CIRCLES; i++) {
    const hex = random(COLORS);
    circles.push({
      x: random(width),
      y: random(height),
      r: random(50, 200),
      color: color(hex),
      colorHex: hex, // 存原始 hex 以便比對
      alpha: random(80, 255),
      speed: random(1, 5)
    });
  }
  particles = [];
}

function spawnBurst(c) {
  // 播放爆破音效
  playPop();

  // 以圓的顏色為粒子顏色
  const baseR = red(c.color);
  const baseG = green(c.color);
  const baseB = blue(c.color);
  const count = floor(random(15, 40));
  for (let i = 0; i < count; i++) {
    const angle = random(TWO_PI);
    const speed = random(1, 6);
    const vx = cos(angle) * speed;
    const vy = sin(angle) * speed * 0.8 - random(0, 3);
    const life = floor(random(40, 90));
    particles.push({
      x: c.x,
      y: c.y,
      vx,
      vy,
      life,
      life0: life,
      size: random(2, 8),
      col: color(baseR + random(-20,20), baseG + random(-20,20), baseB + random(-20,20))
    });
  }
}

function draw() {
  background('#fcf6bd');
  noStroke();

  // 左上角固定文字
  push();
  textSize(32);
  fill('#0d1321');
  textAlign(LEFT, TOP);
  text('414730720', 10, 10);
  pop();

  // 右上角顯示分數
  push();
  textSize(32);
  fill('#0d1321');
  textAlign(RIGHT, TOP);
  text(String(score), width - 10, 10);
  pop();

  // 更新與繪製圓（不再隨機爆破，改為點擊觸發）
  for (let c of circles) {
    c.y -= c.speed;
    if (c.y + c.r / 2 < 0) { // 如果圓完全移出畫面頂端
      c.y = height + c.r / 2;  // 從底部重新出現
      c.x = random(width);
      c.r = random(50, 200);
      const hex = random(COLORS);
      c.color = color(hex);
      c.colorHex = hex;
      c.alpha = random(80, 255);
      c.speed = random(1, 5);
    }
    c.color.setAlpha(c.alpha);
    fill(c.color);
    circle(c.x, c.y, c.r);

    // 在圓的右上方1/4圓的中間產生方形
    let squareSize = c.r / 6;
    let angle = -PI / 4; // 右上45度
    let distance = c.r / 2 * 0.65;
    let squareCenterX = c.x + cos(angle) * distance;
    let squareCenterY = c.y + sin(angle) * distance;
    fill(255, 255, 255, 120);
    noStroke();
    rectMode(CENTER);
    rect(squareCenterX, squareCenterY, squareSize, squareSize);
  }

  // 更新與繪製粒子（爆破效果）
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.vy += GRAVITY * 0.5; // 重力影響
    p.x += p.vx;
    p.y += p.vy;
    p.life--;
    const alpha = map(p.life, 0, p.life0, 0, 255);
    fill(red(p.col), green(p.col), blue(p.col), alpha);
    noStroke();
    ellipse(p.x, p.y, p.size);

    if (p.life <= 0) {
      particles.splice(i, 1);
    }
  }
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  // 重新分布圓的位置
  for (let c of circles) {
    c.x = random(width);
    c.y = random(height);
  }
}

// 點擊 / 觸控檢查：若點擊到氣球則觸發爆破，並更新分數
function checkPopAt(x, y) {
  for (let i = circles.length - 1; i >= 0; i--) { // 從上層開始檢查
    const c = circles[i];
    const d = dist(x, y, c.x, c.y);
    if (d <= c.r / 2) {
      // 點擊到此氣球
      spawnBurst(c);
      // 分數規則：若是 #6a4c93 加 1，否則扣 1
      if ((c.colorHex || '').toLowerCase() === '#6a4c93') score += 1;
      else score -= 1;

      // 重設圓（被爆破後從底部重新出現）
      c.y = height + c.r / 2;
      c.x = random(width);
      c.r = random(50, 200);
      const hex = random(COLORS);
      c.color = color(hex);
      c.colorHex = hex;
      c.alpha = random(80, 255);
      c.speed = random(1, 5);
      break;
    }
  }
}

// 合併互動：resume Audio 並檢查是否點擊到氣球
function mousePressed() {
  resumeAudioOnInteraction();
  checkPopAt(mouseX, mouseY);
}
function touchStarted() {
  resumeAudioOnInteraction();
  // 取第一個觸控點（若有）
  if (touches && touches.length > 0) {
    checkPopAt(touches[0].x, touches[0].y);
  } else {
    checkPopAt(mouseX, mouseY);
  }
  // 必要時回傳 false 防止瀏覽器預設行為
  return false;
}