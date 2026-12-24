const ar = n => String(n).replace(/[0-9]/g, d => "٠١٢٣٤٥٦٧٨٩"[Number(d)]);

const state = {
  name: "",
  table: null,
  questionIndex: 0,
  total: 10,
  score: 0,
  correct: 0,
  stars: 0,
  locked: false,
  sound: true,
  questions: []
};

const $ = id => document.getElementById(id);

function showScreen(id) {
  document.querySelectorAll(".screen").forEach(s => s.classList.remove("active"));
  $(id).classList.add("active");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function buildTableButtons() {
  const grid = $("tableGrid");
  for (let n = 1; n <= 10; n++) {
    const btn = document.createElement("button");
    btn.className = "table-btn";
    btn.textContent = `جدول ${ar(n)}`;
    btn.addEventListener("click", () => startGame(n));
    grid.appendChild(btn);
  }
  const all = document.createElement("button");
  all.className = "table-btn all";
  all.textContent = "⚡ تحدي جميع الجداول";
  all.addEventListener("click", () => startGame("all"));
  grid.appendChild(all);
}

function speak(text) {
  if (!state.sound || !("speechSynthesis" in window)) return;
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "ar-SA";
  utterance.rate = 0.92;
  utterance.pitch = 1.12;
  const voices = speechSynthesis.getVoices();
  const arabic = voices.find(v => v.lang && v.lang.startsWith("ar"));
  if (arabic) utterance.voice = arabic;
  speechSynthesis.speak(utterance);
}

function applause() {
  if (!state.sound) return;
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const duration = 1.1;
  const buffer = ctx.createBuffer(1, ctx.sampleRate * duration, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 1.8);
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.connect(ctx.destination);
  source.start();
  setTimeout(() => ctx.close(), 1300);
}

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function generateQuestions() {
  const questions = [];
  const pairs = [];
  for (let i = 0; i < state.total; i++) {
    const a = state.table === "all" ? randomInt(1, 10) : state.table;
    const b = randomInt(1, 10);
    if (!pairs.includes(`${a}x${b}`)) pairs.push(`${a}x${b}`);
    else { i--; continue; }
    const answer = a * b;
    const choices = new Set([answer]);
    while (choices.size < 4) {
      const offset = randomInt(-12, 12);
      const candidate = answer + (offset === 0 ? randomInt(13, 24) : offset);
      if (candidate >= 1) choices.add(candidate);
    }
    questions.push({ a, b, answer, choices: [...choices].sort(() => Math.random() - .5) });
  }
  return questions;
}

function levelForScore(score) {
  if (score >= 850) return 5;
  if (score >= 650) return 4;
  if (score >= 450) return 3;
  if (score >= 250) return 2;
  return 1;
}

function startGame(table) {
  const name = $("studentName").value.trim();
  if (!name) {
    $("nameError").textContent = "من فضلك اكتب اسمك أولاً";
    $("studentName").focus();
    return;
  }
  state.name = name;
  state.table = table;
  state.questionIndex = 0;
  state.score = 0;
  state.correct = 0;
  state.stars = 0;
  state.locked = false;
  state.questions = generateQuestions();
  $("playerName").textContent = name;
  $("avatar").textContent = name ? name.charAt(0) : "ب";
  updateStats();
  showScreen("gameScreen");
  renderQuestion();
}

function updateStats() {
  $("scoreValue").textContent = ar(state.score);
  $("starsValue").textContent = `${ar(state.stars)} ★`;
  $("levelValue").textContent = ar(levelForScore(state.score));
  $("progressBar").style.width = `${((state.questionIndex + 1) / state.total) * 100}%`;
}

function renderQuestion() {
  state.locked = false;
  $("feedback").textContent = "";
  const q = state.questions[state.questionIndex];
  $("questionCounter").textContent = `السؤال ${ar(state.questionIndex + 1)} من ${ar(state.total)}`;
  $("questionLabel").textContent = state.table === "all" ? "تحدي جميع الجداول" : `جدول الضرب ${ar(state.table)}`;
  $("equation").textContent = `${ar(q.a)} × ${ar(q.b)} = ؟`;
  updateStats();
  const answers = $("answers");
  answers.innerHTML = "";
  q.choices.forEach(choice => {
    const btn = document.createElement("button");
    btn.className = "answer-btn";
    btn.textContent = ar(choice);
    btn.addEventListener("click", () => answer(choice, btn));
    answers.appendChild(btn);
  });
}

function answer(choice, btn) {
  if (state.locked) return;
  state.locked = true;
  const q = state.questions[state.questionIndex];
  const buttons = [...document.querySelectorAll(".answer-btn")];
  if (choice === q.answer) {
    btn.classList.add("correct");
    state.correct++;
    state.score += 100;
    state.stars++;
    $("feedback").textContent = ["أحسنت!", "رائع!", "إجابة صحيحة!"][randomInt(0, 2)];
    speak(["أحسنت", "رائع", "إجابة صحيحة"][randomInt(0, 2)]);
  } else {
    btn.classList.add("wrong");
    const correctBtn = buttons.find(b => Number(b.textContent.replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d))) === q.answer);
    if (correctBtn) correctBtn.classList.add("correct");
    state.score = Math.max(0, state.score - 10);
    $("feedback").textContent = "حاول مرة أخرى!";
    speak("حاول مرة أخرى");
  }
  updateStats();
  setTimeout(() => {
    state.questionIndex++;
    if (state.questionIndex < state.total) renderQuestion();
    else finishGame();
  }, 850);
}

async function saveResult() {
  try {
    const response = await fetch("https://rfjuytzehktkkhbqxwiz.supabase.co/rest/v1/scores", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "apikey": "sb_publishable_HccGpWLeKsU69Y6EI1o-tA_ALUys0w3",
        "Authorization": "Bearer sb_publishable_HccGpWLeKsU69Y6EI1o-tA_ALUys0w3",
        "Prefer": "return=minimal"
      },
      body: JSON.stringify({
        name: state.name,
        score: state.score,
        table_name: state.table === "all" ? "جميع الجداول" : `جدول ${state.table}`,
        stars: state.stars
      })
    });
    if (!response.ok) throw new Error("supabase-save");
  } catch {}
}

function finishGame() {
  saveResult();
  $("resultEyebrow").textContent = state.correct >= 8 ? "إنجاز بطولي!" : "تحدٍ رائع!";
  $("resultTitle").textContent = state.correct === 10 ? "مذهل يا بطل!" : "أحسنت يا بطل";
  $("resultMessage").textContent = state.correct >= 8
    ? "أثبت أنك بطل حقيقي في جدول الضرب!"
    : "أنت تتقدم بشكل رائع، استمر في التدريب!";
  $("finalScore").textContent = ar(state.score);
  $("finalCorrect").textContent = `${ar(state.correct)} من ${ar(10)}`;
  $("finalStars").textContent = `${ar(state.stars)} ★`;
  showScreen("resultScreen");
  applause();
  speak("أحسنت يا بطل، أكملت التحدي بنجاح");
  confetti();
}

function confetti() {
  const colors = ["#087b4e", "#f4bd33", "#70c89c", "#ffffff"];
  for (let i = 0; i < 38; i++) {
    const piece = document.createElement("i");
    piece.style.cssText = `position:fixed;z-index:30;top:-15px;left:${Math.random()*100}vw;width:9px;height:14px;background:${colors[i%colors.length]};border-radius:2px;transform:rotate(${Math.random()*180}deg);pointer-events:none;`;
    document.body.appendChild(piece);
    piece.animate([
      { transform: `translateY(0) rotate(0deg)`, opacity: 1 },
      { transform: `translateY(${window.innerHeight + 50}px) rotate(${720 + Math.random()*400}deg)`, opacity: .85 }
    ], { duration: 1800 + Math.random()*1300, easing:"cubic-bezier(.2,.7,.4,1)" }).finished.then(() => piece.remove());
  }
}

async function loadLeaderboard() {
  const list = $("leaderList");
  list.innerHTML = "<p>جارٍ تحميل النتائج...</p>";
  try {
    let scores = [];
    try {
      const response = await fetch(
        "https://rfjuytzehktkkhbqxwiz.supabase.co/rest/v1/scores?select=name,score,table_name,stars&order=score.desc&limit=10",
        {
          headers: {
            "apikey": "sb_publishable_HccGpWLeKsU69Y6EI1o-tA_ALUys0w3",
            "Authorization": "Bearer sb_publishable_HccGpWLeKsU69Y6EI1o-tA_ALUys0w3"
          }
        }
      );
      if (response.ok) scores = await response.json();
      else throw new Error("supabase-load");
    } catch {
      scores = await fetch("/api/scores").then(r => r.json()).catch(() => []);
    }
    if (!scores.length) {
      list.innerHTML = "<p>كن أول بطل على لوحة الشرف!</p>";
      return;
    }
    list.innerHTML = scores.map((entry, i) => `
      <div class="leader-row">
        <div class="rank">${ar(i + 1)}</div>
        <div class="leader-name"><strong>${escapeHtml(entry.name)}</strong><small>${escapeHtml(entry.table_name || entry.table)} • ${ar(entry.stars)} نجوم</small></div>
        <div class="leader-score">${ar(entry.score)} نقطة</div>
      </div>
    `).join("");
  } catch {
    list.innerHTML = "<p>تعذر تحميل لوحة الترتيب.</p>";
  }
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
}

$("studentName").value = localStorage.getItem("multiplicationHeroName") || "ميرنا الثبيتي";
$("studentName").addEventListener("input", e => localStorage.setItem("multiplicationHeroName", e.target.value));
$("focusTableBtn").addEventListener("click", () => {
  const name = $("studentName").value.trim();
  if (!name) {
    $("nameError").textContent = "من فضلك اكتب اسمك أولاً";
    $("studentName").focus();
  } else {
    $("nameError").textContent = "";
    $("tableGrid").scrollIntoView({ behavior:"smooth", block:"center" });
  }
});
$("exitBtn").addEventListener("click", () => showScreen("welcomeScreen"));
$("replayBtn").addEventListener("click", () => startGame(state.table));
$("homeBtn").addEventListener("click", () => showScreen("welcomeScreen"));
$("leaderBtn").addEventListener("click", () => {
  $("leaderModal").classList.add("open");
  $("leaderModal").setAttribute("aria-hidden", "false");
  loadLeaderboard();
});
$("closeLeader").addEventListener("click", () => {
  $("leaderModal").classList.remove("open");
  $("leaderModal").setAttribute("aria-hidden", "true");
});
$("leaderModal").addEventListener("click", e => {
  if (e.target === $("leaderModal")) $("closeLeader").click();
});
$("soundBtn").addEventListener("click", () => {
  state.sound = !state.sound;
  $("soundBtn").textContent = state.sound ? "🔊" : "🔇";
  if (state.sound) speak("الصوت مفعل");
});
buildTableButtons();
