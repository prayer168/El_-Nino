/* ============================================
   聖嬰現象互動教材 — 互動邏輯
   ============================================ */

/* ---------- 分頁切換 (SPA Tab) ---------- */
function go(tab) {
  document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
  const panel = document.getElementById('tab-' + tab);
  if (panel) panel.classList.add('active');
  document.querySelectorAll('.nav-tab').forEach(t => t.classList.remove('active'));
  const navBtn = document.querySelector(`.nav-tab[data-tab="${tab}"]`);
  if (navBtn) navBtn.classList.add('active');
  history.replaceState(null, '', '#' + tab);
  window.scrollTo({ top: 0, behavior: 'smooth' });
  if (tab === 'quiz' && !quizState.started) initQuiz();
}

/* ============================================
   海洋實驗室:太平洋剖面模擬器
   wind: 0(最弱=強聖嬰) ~ 100(最強=強反聖嬰), 50=正常
   ============================================ */
const canvas = document.getElementById('oceanCanvas');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;
const SEA_TOP = 170;            // 海面高度
let wind = 50;                  // 目前信風強度
let shownWind = 50;             // 動畫平滑用的顯示值
let t = 0;                      // 動畫時間

const slider = document.getElementById('windSlider');
slider.addEventListener('input', () => { wind = +slider.value; updateUI(); });

function setWind(v) {
  wind = v;
  slider.value = v;
  updateUI();
}

/* 依風力回傳目前模式 */
function getMode(w) {
  if (w < 35) return 'elnino';
  if (w > 65) return 'lanina';
  return 'normal';
}

/* ---------- 側欄數據與文字更新 ---------- */
const MODE_INFO = {
  elnino: {
    name: '😴 聖嬰現象', cls: 'mode-elnino',
    desc: '信風變弱了!溫暖海水流回東邊,雲和雨也跟著搬家。',
    hint: '💡 看!紅橘色的溫水跑到東邊,秘魯外海的魚變少了。'
  },
  normal: {
    name: '🙂 正常年', cls: 'mode-normal',
    desc: '信風穩定地把溫水推向西邊,一切正常運作。',
    hint: '💡 試試看:慢慢把滑桿往左拉,觀察溫水怎麼「流回」東邊。'
  },
  lanina: {
    name: '💪 反聖嬰現象', cls: 'mode-lanina',
    desc: '信風超級強!溫水更集中在西邊,東邊的冷水湧得更多。',
    hint: '💡 風越強,東邊湧上的冷水越多,魚群大豐收!'
  }
};

function updateUI() {
  document.getElementById('windVal').textContent = wind + '%';
  const mode = getMode(wind);
  const info = MODE_INFO[mode];
  const nameEl = document.getElementById('modeName');
  nameEl.textContent = info.name;
  nameEl.className = info.cls;
  document.getElementById('modeDesc').textContent = info.desc;
  document.getElementById('labHint').textContent = info.hint;

  // 數據:風越弱 → 東邊越暖、西邊略降;風越強 → 相反
  const eastT = Math.round(28 - wind * 0.09);          // 0→28°C, 50→23.5, 100→19
  const westT = Math.round(27 + wind * 0.025);         // 0→27,  100→29.5
  document.getElementById('dEast').textContent = eastT + '°C';
  document.getElementById('dWest').textContent = westT + '°C';
  document.getElementById('dRain').textContent =
    mode === 'elnino' ? '中、東太平洋' : mode === 'lanina' ? '西太平洋(更多)' : '西太平洋';
  document.getElementById('dFish').textContent =
    mode === 'elnino' ? '變少 😢' : mode === 'lanina' ? '大豐收 🎉' : '豐收';

  // 模式快速按鈕高亮
  document.getElementById('btnElnino').classList.toggle('active-mode', mode === 'elnino');
  document.getElementById('btnNormal').classList.toggle('active-mode', mode === 'normal');
  document.getElementById('btnLanina').classList.toggle('active-mode', mode === 'lanina');

  // 立即重繪一張,即使動畫迴圈被瀏覽器暫停(背景分頁)畫面也不會空白
  if (document.hidden) shownWind = wind;   // 迴圈暫停時直接跳到目標值
  drawFrame();
}

/* ---------- Canvas 繪圖 ---------- */
function drawFrame() {
  const w01 = shownWind / 100;          // 0~1
  ctx.clearRect(0, 0, W, H);
  drawSky();
  drawSea(w01);
  drawWindArrows(w01);
  drawCloudsAndRain(w01);
  drawUpwellingAndFish(w01);
  drawLabels();
}

function loop() {
  t += 0.016;
  // 顯示值朝目標平滑移動,海水變化才不會跳動
  shownWind += (wind - shownWind) * 0.06;
  drawFrame();
  requestAnimationFrame(loop);
}

function drawSky() {
  const g = ctx.createLinearGradient(0, 0, 0, SEA_TOP);
  g.addColorStop(0, '#0a1730');
  g.addColorStop(1, '#13325c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, SEA_TOP);
  // 太陽
  ctx.beginPath();
  ctx.arc(W / 2, 38, 17, 0, Math.PI * 2);
  ctx.fillStyle = '#ffd166';
  ctx.shadowColor = '#ffd166';
  ctx.shadowBlur = 25;
  ctx.fill();
  ctx.shadowBlur = 0;
}

/* 海水:冷水底 + 溫水層。溫水層厚度依風力左右傾斜 */
function drawSea(w01) {
  // 冷水(整片海)
  const gCold = ctx.createLinearGradient(0, SEA_TOP, 0, H);
  gCold.addColorStop(0, '#0e4d7a');
  gCold.addColorStop(1, '#062038');
  ctx.fillStyle = gCold;
  ctx.fillRect(0, SEA_TOP, W, H - SEA_TOP);

  // 溫水層:用多段曲線畫出「楔形」。
  // 風強(w01→1):西邊(左)厚、東邊(右)薄;風弱(w01→0):接近水平、甚至東邊較厚
  const westDepth = 55 + 75 * w01;          // 左端溫水厚度 55~130
  const eastDepth = 95 - 88 * w01;          // 右端溫水厚度 95~7
  ctx.beginPath();
  ctx.moveTo(0, SEA_TOP);
  ctx.lineTo(W, SEA_TOP);
  ctx.lineTo(W, SEA_TOP + eastDepth + Math.sin(t * 1.3) * 3);
  // 底部用 bezier 畫平滑的斜溫層
  ctx.bezierCurveTo(
    W * 0.66, SEA_TOP + eastDepth + (westDepth - eastDepth) * 0.25,
    W * 0.33, SEA_TOP + westDepth - (westDepth - eastDepth) * 0.15,
    0, SEA_TOP + westDepth + Math.sin(t * 1.1 + 2) * 3
  );
  ctx.closePath();
  const gWarm = ctx.createLinearGradient(0, SEA_TOP, 0, SEA_TOP + 130);
  gWarm.addColorStop(0, 'rgba(255, 120, 60, 0.85)');
  gWarm.addColorStop(1, 'rgba(230, 70, 40, 0.25)');
  ctx.fillStyle = gWarm;
  ctx.fill();

  // 海面波浪線
  ctx.beginPath();
  for (let x = 0; x <= W; x += 6) {
    const y = SEA_TOP + Math.sin(x * 0.045 + t * 2.2) * 3;
    x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.strokeStyle = 'rgba(120, 220, 255, 0.7)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

/* 信風箭頭:由東(右)往西(左)飄,長度與數量依風力 */
function drawWindArrows(w01) {
  const n = 3;
  const len = 26 + 60 * w01;       // 箭頭長度
  const speed = 30 + 160 * w01;    // 移動速度
  ctx.strokeStyle = 'rgba(0, 242, 254, 0.85)';
  ctx.fillStyle = 'rgba(0, 242, 254, 0.85)';
  ctx.lineWidth = 3;
  for (let i = 0; i < n; i++) {
    const y = 86 + i * 26;
    // 往左移動,循環
    let x = W - ((t * speed + i * 170) % (W + 120)) + 60;
    drawArrow(x + len, y, x, y);
  }
  // 風力文字
  ctx.font = "bold 15px 'Noto Sans TC', sans-serif";
  ctx.fillStyle = 'rgba(0, 242, 254, 0.9)';
  ctx.textAlign = 'center';
  const label = w01 < 0.35 ? '💨 信風好弱…' : w01 > 0.65 ? '💨💨💨 信風超強!' : '💨💨 信風吹拂';
  ctx.fillText(label, W / 2, 72);
}

function drawArrow(x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  const ang = Math.atan2(y2 - y1, x2 - x1);
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - 10 * Math.cos(ang - 0.45), y2 - 10 * Math.sin(ang - 0.45));
  ctx.lineTo(x2 - 10 * Math.cos(ang + 0.45), y2 - 10 * Math.sin(ang + 0.45));
  ctx.closePath();
  ctx.fill();
}

/* 雲和雨:位置跟著溫水跑。風強→雲在西(左);風弱→雲移到中東(右) */
function drawCloudsAndRain(w01) {
  const cx = W * (0.78 - 0.62 * w01);   // 雲中心 x:w01=1 → 0.16W(西), w01=0 → 0.78W(東)
  const cy = 118;
  // 三朵雲
  for (let i = -1; i <= 1; i++) {
    drawCloud(cx + i * 52 + Math.sin(t + i) * 4, cy + (i === 0 ? -8 : 4), i === 0 ? 1.15 : 0.85);
  }
  // 雨滴
  ctx.strokeStyle = 'rgba(110, 200, 255, 0.8)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 14; i++) {
    const rx = cx - 70 + (i * 37 + Math.sin(i * 7) * 9) % 140;
    const ry = cy + 22 + ((t * 130 + i * 31) % 28);
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - 2, ry + 8);
    ctx.stroke();
  }
}

function drawCloud(x, y, s) {
  ctx.fillStyle = 'rgba(225, 235, 250, 0.92)';
  ctx.beginPath();
  ctx.arc(x, y, 16 * s, 0, Math.PI * 2);
  ctx.arc(x - 18 * s, y + 5 * s, 12 * s, 0, Math.PI * 2);
  ctx.arc(x + 18 * s, y + 5 * s, 12 * s, 0, Math.PI * 2);
  ctx.fill();
}

/* 東岸湧升流箭頭 + 魚群:風越強,冷水湧升越旺、魚越多 */
function drawUpwellingAndFish(w01) {
  // 湧升流箭頭(右側)
  const upStrength = w01;               // 0~1
  const nUp = Math.round(1 + upStrength * 2);
  ctx.strokeStyle = `rgba(120, 215, 255, ${0.25 + upStrength * 0.6})`;
  ctx.fillStyle = ctx.strokeStyle;
  ctx.lineWidth = 3;
  for (let i = 0; i < nUp; i++) {
    const x = W - 46 - i * 26;
    const yBase = H - 28;
    const rise = 56 + upStrength * 60;
    const phase = ((t * (22 + upStrength * 50) + i * 33) % rise);
    drawArrow(x, yBase, x, yBase - phase);
  }
  // 魚群數量:聖嬰 1 隻、正常 4、反聖嬰 7
  const nFish = w01 < 0.35 ? 1 : w01 > 0.65 ? 7 : 4;
  ctx.font = '20px sans-serif';
  ctx.textAlign = 'center';
  for (let i = 0; i < nFish; i++) {
    const fx = W - 60 - (i % 3) * 42 + Math.sin(t * 2 + i * 1.7) * 7;
    const fy = SEA_TOP + 95 + Math.floor(i / 3) * 34 + Math.cos(t * 1.6 + i) * 5;
    ctx.fillText('🐟', fx, fy);
  }
  if (nFish <= 1) {
    ctx.font = "bold 14px 'Noto Sans TC', sans-serif";
    ctx.fillStyle = 'rgba(255, 94, 126, 0.95)';
    ctx.fillText('魚都游走了…', W - 90, SEA_TOP + 150);
  }
}

/* 兩岸地名與標示 */
function drawLabels() {
  ctx.font = "bold 15px 'Noto Sans TC', sans-serif";
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f1f5f9';
  ctx.fillText('🇹🇼 西太平洋', 12, SEA_TOP - 12);
  ctx.font = "12px 'Noto Sans TC', sans-serif";
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('(台灣、印尼)', 12, SEA_TOP + 18);

  ctx.font = "bold 15px 'Noto Sans TC', sans-serif";
  ctx.textAlign = 'right';
  ctx.fillStyle = '#f1f5f9';
  ctx.fillText('東太平洋 🎣', W - 12, SEA_TOP - 12);
  ctx.font = "12px 'Noto Sans TC', sans-serif";
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('(南美洲秘魯)', W - 12, SEA_TOP + 18);

  // 圖例
  ctx.textAlign = 'left';
  ctx.font = "12px 'Noto Sans TC', sans-serif";
  ctx.fillStyle = '#ff9468';
  ctx.fillText('■ 溫暖海水', 12, H - 30);
  ctx.fillStyle = '#5ab4e8';
  ctx.fillText('■ 冰冷海水(有養分)', 12, H - 12);
}

/* ============================================
   影響大搜查
   ============================================ */
const LIFE_DATA = [
  {
    emoji: '🇹🇼', title: '台灣', menu: '🇹🇼 台灣',
    html: `<p>台灣在西太平洋邊邊,也會被聖嬰現象影響喔!</p>
      <p>😴 <b>聖嬰年:</b>冬天通常<span class="hl-orange">比較暖</span>,隔年春天雨水常常<span class="hl-cyan">偏多</span>。</p>
      <p>💪 <b>反聖嬰年:</b>冬天容易<span class="hl-cyan">比較冷</span>,寒流可能更有感!</p>
      <p>📌 不過台灣離現象中心比較遠,影響不是每次都一樣,所以氣象署都會持續觀測、提早預報。</p>`
  },
  {
    emoji: '🎣', title: '秘魯漁夫', menu: '🎣 秘魯漁夫',
    html: `<p>秘魯外海是世界有名的大漁場,靠的就是海底湧上來的<span class="hl-cyan">營養冷水</span>。</p>
      <p>😴 <b>聖嬰年:</b>冷水上不來,魚群<span class="hl-red">大量減少</span>,漁夫收入大受影響。</p>
      <p>🌧️ 同時,本來乾燥的秘魯沿岸還可能下起<span class="hl-cyan">大豪雨</span>,引發水災。</p>
      <p>📌 最早發現聖嬰現象的,就是這群細心觀察大海的漁夫!</p>`
  },
  {
    emoji: '🦘', title: '澳洲與印尼', menu: '🦘 澳洲與印尼',
    html: `<p>澳洲和印尼在<span class="hl-teal">西太平洋</span>,平常溫暖海水就堆在家門口,雨水充足。</p>
      <p>😴 <b>聖嬰年:</b>雲和雨搬家到東邊,這裡變得<span class="hl-orange">乾旱缺水</span>,森林大火更容易發生。</p>
      <p>💪 <b>反聖嬰年:</b>雨下得<span class="hl-cyan">更多</span>,要小心淹水。</p>
      <p>📌 同一個現象,在地球兩邊造成完全相反的天氣!</p>`
  },
  {
    emoji: '🌾', title: '全世界', menu: '🌾 全世界',
    html: `<p>太平洋超級大,海水變暖或變冷,會牽動<span class="hl-cyan">全球的大氣</span>,就像推骨牌一樣。</p>
      <p>🌡️ 強聖嬰年,全球平均氣溫常常<span class="hl-red">創新高</span>。</p>
      <p>🌾 有些地方乾旱、有些地方水災,農作物收成受影響,菜價可能變貴。</p>
      <p>📌 所以全世界的科學家用<span class="hl-teal">衛星和海上浮標</span>監測太平洋,提早幾個月發出預測,幫大家做好準備!</p>`
  }
];

function initLife() {
  const menu = document.getElementById('lifeMenu');
  LIFE_DATA.forEach((d, i) => {
    const b = document.createElement('button');
    b.className = 'life-item' + (i === 0 ? ' active' : '');
    b.textContent = d.menu;
    b.onclick = () => {
      document.querySelectorAll('.life-item').forEach(x => x.classList.remove('active'));
      b.classList.add('active');
      showLife(i);
    };
    menu.appendChild(b);
  });
  showLife(0);
}

function showLife(i) {
  const d = LIFE_DATA[i];
  document.getElementById('lifeDetail').innerHTML =
    `<span class="life-emoji">${d.emoji}</span><h3>${d.title}</h3>${d.html}`;
}

/* ============================================
   闖關大挑戰
   ============================================ */
const QUIZ = [
  {
    q: '「聖嬰」這個名字是誰先取的?',
    options: ['台灣的氣象主播', '秘魯的漁夫', '太空人', '澳洲的農夫'],
    answer: 1,
    explain: '秘魯漁夫發現聖誕節前後海水變暖、魚變少,用西班牙文取名 El Niño(聖嬰)。'
  },
  {
    q: '正常年的信風,會把溫暖的海水推向哪裡?',
    options: ['東太平洋(秘魯那邊)', '北極', '西太平洋(台灣、印尼那邊)', '推到天空上'],
    answer: 2,
    explain: '信風由東向西吹,把太陽曬暖的表面海水一路推向西太平洋。'
  },
  {
    q: '聖嬰現象發生時,信風發生了什麼變化?',
    options: ['變得超級強', '變弱了', '改成由西往東吹然後消失', '完全沒變'],
    answer: 1,
    explain: '聖嬰現象的關鍵就是信風變弱,推不動海水,溫水流回東太平洋。'
  },
  {
    q: '聖嬰年時,秘魯外海的魚為什麼變少?',
    options: ['魚都被漁夫抓光了', '海水太冷,魚凍僵了', '營養的冷水湧不上來,食物變少', '魚去參加聖誕節派對'],
    answer: 2,
    explain: '東邊海水變暖後,海底帶養分的冷水上不來,魚的食物變少,魚群就游走了。'
  },
  {
    q: '聖嬰年時,雲和大雨會怎麼移動?',
    options: ['跟著溫暖海水移到中、東太平洋', '留在西太平洋不動', '全部消失,全世界都乾旱', '集中到南極'],
    answer: 0,
    explain: '溫暖海水在哪裡,空氣就在哪裡上升成雲下雨。溫水東移,雨也跟著搬家。'
  },
  {
    q: '反聖嬰(La Niña)年,東太平洋的海水會怎樣?',
    options: ['變得更暖', '變成果汁', '跟正常年一樣', '變得更冷'],
    answer: 3,
    explain: '反聖嬰是信風變超強,東邊冷水湧升更旺盛,海水比平常更冷。'
  },
  {
    q: '「La Niña(反聖嬰)」這個西班牙文名字,原本的意思是什麼?',
    options: ['小女孩', '大海怪', '冷氣機', '聖誕老人'],
    answer: 0,
    explain: 'El Niño 是「小男孩」,相反的現象就取名 La Niña「小女孩」,像一對性格相反的雙胞胎。'
  },
  {
    q: '聖嬰現象大約多久發生一次?',
    options: ['每天都發生', '每年聖誕節準時報到', '大約 2 到 7 年不定期來一次', '一百年才一次'],
    answer: 2,
    explain: '聖嬰現象不是每年都有,大約 2 到 7 年不定期發生一次,一次可能持續好幾個月到一年多。'
  },
  {
    q: '聖嬰年時,台灣的冬天通常會怎樣?',
    options: ['通常比較暖', '一定會下雪', '完全沒有影響', '變成夏天'],
    answer: 0,
    explain: '聖嬰年台灣冬天「通常」較暖、隔年春雨偏多;反聖嬰年冬天則容易較冷。但台灣離現象中心較遠,影響不是每次都一樣。'
  },
  {
    q: '聖嬰年時,西太平洋的印尼和澳洲容易發生什麼事?',
    options: ['下更多雨,到處淹水', '變得乾旱,森林大火更容易發生', '海水結冰', '魚多到滿出來'],
    answer: 1,
    explain: '雲和雨跟著溫暖海水搬家到東邊,原本多雨的印尼、澳洲反而變得乾旱缺水。'
  }
];

const quizState = { started: false, idx: 0, score: 0 };

function initQuiz() {
  quizState.started = true;
  quizState.idx = 0;
  quizState.score = 0;
  renderQuestion();
}

function renderQuestion() {
  const card = document.getElementById('quizCard');
  const i = quizState.idx;
  document.getElementById('quizBar').style.width = (i / QUIZ.length * 100) + '%';

  if (i >= QUIZ.length) { renderResult(); return; }
  const item = QUIZ[i];
  card.innerHTML = `
    <div class="quiz-qnum">第 ${i + 1} 題 / 共 ${QUIZ.length} 題</div>
    <div class="quiz-question">${item.q}</div>
    ${item.options.map((o, k) =>
      `<button class="option-btn" onclick="answer(${k})">${'ABCD'[k]}. ${o}</button>`).join('')}
    <div class="quiz-explain" id="quizExplain">💡 ${item.explain}</div>
    <div style="text-align:right;">
      <button class="btn btn-primary" id="nextBtn" style="display:none;" onclick="nextQuestion()">下一題 ➜</button>
    </div>`;
}

function answer(k) {
  const item = QUIZ[quizState.idx];
  const btns = document.querySelectorAll('#quizCard .option-btn');
  btns.forEach(b => b.disabled = true);
  btns[item.answer].classList.add('correct');
  if (k === item.answer) {
    quizState.score++;
  } else {
    btns[k].classList.add('wrong');
  }
  document.getElementById('quizExplain').classList.add('show');
  const nextBtn = document.getElementById('nextBtn');
  nextBtn.style.display = 'inline-block';
  nextBtn.textContent = quizState.idx === QUIZ.length - 1 ? '看成績 🏆' : '下一題 ➜';
}

function nextQuestion() {
  quizState.idx++;
  renderQuestion();
}

function renderResult() {
  document.getElementById('quizBar').style.width = '100%';
  const s = quizState.score, n = QUIZ.length;
  const pct = Math.round(s / n * 100);
  let emoji, title, msg;
  if (pct === 100)     { emoji = '🏅'; title = '金牌海洋氣候偵探!'; msg = '全部答對!你已經完全掌握聖嬰現象的祕密!'; }
  else if (pct >= 80)  { emoji = '🥈'; title = '銀牌海洋氣候偵探!'; msg = '太厲害了!只差一點點就滿分!'; }
  else if (pct >= 60)  { emoji = '🥉'; title = '銅牌海洋氣候偵探!'; msg = '不錯喔!回實驗室再玩一次,你會更強!'; }
  else                 { emoji = '🌱'; title = '見習偵探'; msg = '沒關係!回到「認識聖嬰」和「海洋實驗室」複習,再來挑戰!'; }

  document.getElementById('quizCard').innerHTML = `
    <div class="result-card">
      <span class="result-emoji">${emoji}</span>
      <h3>${title}</h3>
      <div class="result-score">${s} / ${n}</div>
      <p class="result-msg">${msg}</p>
      <div class="cert-name-row">
        <input type="text" id="certName" placeholder="輸入你的名字" maxlength="12">
        <button class="btn btn-primary" onclick="openCert()">領取偵探證書 📜</button>
      </div>
      <button class="btn" onclick="initQuiz()">🔄 再挑戰一次</button>
      <button class="btn" onclick="go('lab')">回實驗室複習 🎚️</button>
    </div>`;
}

/* 結業證書:開新視窗,可列印 */
function openCert() {
  const name = (document.getElementById('certName').value || '海洋小偵探').trim() || '海洋小偵探';
  const s = quizState.score, n = QUIZ.length;
  const today = new Date();
  const dateStr = `${today.getFullYear()} 年 ${today.getMonth() + 1} 月 ${today.getDate()} 日`;
  const w = window.open('', '_blank');
  if (!w) { alert('請允許開啟新視窗,才能顯示證書喔!'); return; }
  w.document.write(`<!DOCTYPE html><html lang="zh-Hant"><head><meta charset="UTF-8">
  <title>海洋氣候偵探證書</title>
  <style>
    body{font-family:'Noto Sans TC','Microsoft JhengHei',sans-serif;background:#f5f0e6;
      display:flex;justify-content:center;align-items:center;min-height:100vh;margin:0;}
    .cert{background:#fffdf5;border:10px double #c9a227;border-radius:14px;max-width:640px;
      padding:48px 56px;text-align:center;box-shadow:0 10px 40px rgba(0,0,0,0.15);}
    h1{color:#b8860b;letter-spacing:6px;margin:0 0 6px;}
    .sub{color:#888;letter-spacing:3px;margin-bottom:28px;}
    .name{font-size:2rem;font-weight:900;color:#1a3c5e;border-bottom:3px solid #c9a227;
      display:inline-block;padding:0 28px 6px;margin-bottom:22px;}
    p{font-size:1.05rem;color:#444;line-height:2;}
    .score{font-size:1.4rem;color:#b8860b;font-weight:900;}
    .date{margin-top:30px;color:#777;}
    .print-btn{margin-top:24px;font-size:1rem;padding:10px 30px;border:none;border-radius:999px;
      background:#1a3c5e;color:#fff;cursor:pointer;}
    @media print{.print-btn{display:none;}body{background:#fff;}}
  </style></head><body>
  <div class="cert">
    <h1>🌊 海洋氣候偵探證書</h1>
    <div class="sub">EL NIÑO EXPLORER CERTIFICATE</div>
    <div class="name">${name}</div>
    <p>完成「聖嬰現象探險隊」全部課程,<br>
    通過闖關大挑戰,成績 <span class="score">${s} / ${n}</span>。<br>
    特頒此證書,以茲鼓勵!</p>
    <div class="date">${dateStr}</div>
    <button class="print-btn" onclick="window.print()">🖨️ 列印 / 儲存證書</button>
  </div></body></html>`);
  w.document.close();
}

/* ============================================
   初始化
   ============================================ */
document.addEventListener('DOMContentLoaded', () => {
  initLife();
  updateUI();          // 內含 drawFrame(),保證一開始就有畫面
  requestAnimationFrame(loop);
  // hash 深層連結
  const hash = location.hash.replace('#', '');
  if (hash && document.getElementById('tab-' + hash)) go(hash);
});
