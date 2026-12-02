/* ============================================================================
   KONNEN MWEN — app.js
   ----------------------------------------------------------------------------
   CONTRAT SUPABASE (les tables sont créées par Boss, avec un guide, dans
   le dashboard Supabase — le code ne fait que lire/écrire avec la clé
   publique « anon » de config.js ; JAMAIS la clé service_role) :

   Table `quizzes` :
     id            text        PRIMARY KEY   (code court généré côté client)
     creator_name  text        NOT NULL
     questions     jsonb       NOT NULL      (tableau de 10 objets
                                              { q: string,
                                                options: [string x4],
                                                correct: number (0-3) })
     created_at    timestamptz NOT NULL DEFAULT now()

   Table `scores` :
     id            bigint      PRIMARY KEY GENERATED ALWAYS AS IDENTITY
     quiz_id       text        NOT NULL      (référence quizzes.id)
     player_name   text        NOT NULL
     score         int         NOT NULL      (0 à 10)
     created_at    timestamptz NOT NULL DEFAULT now()

   Politiques RLS publiques (à créer dans Supabase) :
     - SELECT + INSERT publics sur `quizzes` et sur `scores`.
   ========================================================================== */
"use strict";

/* ---------- Helpers ---------- */
const $ = id => document.getElementById(id);
const qs = (sel, root) => (root || document).querySelector(sel);
const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
function escapeHtml(s){ return String(s).replace(/[&<>"']/g, m => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m])); }
function showToast(text){
  const t = $("toast");
  t.textContent = text;
  t.hidden = false;
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => { t.hidden = true; }, 2600);
}
async function copyText(text, okMsg){
  try {
    await navigator.clipboard.writeText(text);
    showToast(okMsg || "Copié !");
    return true;
  } catch (e) {
    const ta = document.createElement("textarea");
    ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch (e2) {}
    document.body.removeChild(ta);
    showToast(ok ? (okMsg || "Copié !") : "Copie impossible — copie le lien à la main.");
    return ok;
  }
}

/* ---------- Supabase (pattern copié de SWIFTT FOLDER) ---------- */
let sb = null, SB_MODE = false;
if (typeof CONFIG !== "undefined" && CONFIG.SUPABASE_URL && CONFIG.SUPABASE_ANON_KEY && window.supabase) {
  try {
    sb = window.supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY);
    SB_MODE = true;
  } catch (e) { sb = null; SB_MODE = false; }
}

/* ---------- Mode démo (localStorage) ---------- */
const LS_Q = "konnen_mwen_quizzes_v1";
const LS_S = "konnen_mwen_scores_v1";
function lsGet(k){ try { return JSON.parse(localStorage.getItem(k) || "[]"); } catch (e) { return []; } }
function lsSet(k, v){ try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

/* ---------- Questions par défaut (modifiables, génériques) ---------- */
const DEFAULT_QUESTIONS = [
  { q: "À quel moment de la journée es-tu le plus actif ?", options: ["Le matin", "L'après-midi", "Le soir", "La nuit"], correct: 0 },
  { q: "Ta soirée idéale, c'est…", options: ["Un film à la maison", "Une sortie entre amis", "Un dîner au restaurant", "Une fête"], correct: 0 },
  { q: "Quel super-pouvoir aimerais-tu avoir ?", options: ["Voler", "Lire dans les pensées", "Être invisible", "Voyager dans le temps"], correct: 0 },
  { q: "Où aimerais-tu voyager ?", options: ["Paris", "New York", "Dubaï", "Les Caraïbes"], correct: 0 },
  { q: "Quand tu es très content, tu…", options: ["Tu danses", "Tu cries de joie", "Tu souris sans rien dire", "Tu appelles tes amis"], correct: 0 },
  { q: "Qu'est-ce qui te fait le plus rire ?", options: ["Une bonne blague", "Une vidéo drôle", "Un ami", "Un souvenir"], correct: 0 },
  { q: "Ton plus grand rêve, c'est…", options: ["Devenir célèbre", "Voyager dans le monde", "Avoir une grande maison", "Créer ton entreprise"], correct: 0 },
  { q: "Si ta maison prenait feu, tu sauverais d'abord…", options: ["Ton téléphone", "Tes photos", "Ton animal", "Ton ordinateur"], correct: 0 },
  { q: "Quelle musique tu écoutes quand tu es triste ?", options: ["Kompa", "Rap", "R&B", "Gospel"], correct: 0 },
  { q: "Ce que tes amis disent le plus souvent de toi…", options: ["Tu es drôle", "Tu es généreux", "Tu es têtu", "Tu es calme"], correct: 0 }
];

/* ---------- Vues ---------- */
const VIEWS = ["home", "create", "play"];
function showView(name){
  VIEWS.forEach(v => { $("view-" + v).hidden = (v !== name); });
  window.scrollTo(0, 0);
}
function goHome(){
  try { history.replaceState({}, "", location.pathname); } catch (e) {}
  showView("home");
}

/* ---------- Stockage : Supabase ou démo ---------- */
async function saveQuiz(quiz){
  if (SB_MODE) {
    const { error } = await sb.from("quizzes").insert([{ id: quiz.id, creator_name: quiz.creator_name, questions: quiz.questions }]);
    if (error) throw error;
  } else {
    const all = lsGet(LS_Q);
    all.push({ id: quiz.id, creator_name: quiz.creator_name, questions: quiz.questions, created_at: new Date().toISOString() });
    lsSet(LS_Q, all);
  }
}
async function loadQuiz(id){
  if (SB_MODE) {
    const { data, error } = await sb.from("quizzes").select("*").eq("id", id).limit(1);
    if (error) throw error;
    return (data && data[0]) || null;
  }
  return lsGet(LS_Q).find(x => x.id === id) || null;
}
async function saveScore(row){
  if (SB_MODE) {
    const { error } = await sb.from("scores").insert([{ quiz_id: row.quiz_id, player_name: row.player_name, score: row.score }]);
    if (error) throw error;
  } else {
    const all = lsGet(LS_S);
    all.push({ quiz_id: row.quiz_id, player_name: row.player_name, score: row.score, created_at: new Date().toISOString() });
    lsSet(LS_S, all);
  }
}
async function loadScores(quizId){
  if (SB_MODE) {
    const { data, error } = await sb.from("scores").select("*").eq("quiz_id", quizId).order("score", { ascending: false }).order("created_at", { ascending: true }).limit(10);
    if (error) throw error;
    return data || [];
  }
  return lsGet(LS_S)
    .filter(s => s.quiz_id === quizId)
    .sort((a, b) => (b.score - a.score) || (new Date(a.created_at) - new Date(b.created_at)))
    .slice(0, 10);
}

/* ---------- Divers ---------- */
function makeId(len){
  const chars = "abcdefghjkmnpqrstuvwxyz23456789"; // sans caractères ambigus (pas de 0/O, 1/l)
  let out = "";
  if (window.crypto && crypto.getRandomValues) {
    const buf = new Uint32Array(len);
    crypto.getRandomValues(buf);
    for (let i = 0; i < len; i++) out += chars[buf[i] % chars.length];
    return out;
  }
  for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}
function quizUrl(id){
  const base = location.href.split("?")[0].split("#")[0];
  return base + "?q=" + id;
}
function parseQuizCode(input){
  const v = (input || "").trim();
  if (!v) return "";
  const m = v.match(/[?&]q=([A-Za-z0-9]+)/);
  if (m) return m[1].toLowerCase();
  return v.replace(/[^A-Za-z0-9]/g, "").toLowerCase();
}
function validQuiz(quiz){
  if (!quiz || typeof quiz.creator_name !== "string" || !quiz.creator_name.trim()) return false;
  if (!Array.isArray(quiz.questions) || quiz.questions.length === 0) return false;
  return quiz.questions.every(q =>
    q && typeof q.q === "string" && q.q.trim() &&
    Array.isArray(q.options) && q.options.length === 4 && q.options.every(o => typeof o === "string" && o.trim()) &&
    Number.isInteger(q.correct) && q.correct >= 0 && q.correct <= 3
  );
}

/* ---------- CRÉER : formulaire des 10 questions ---------- */
function buildCreateForm(){
  const list = $("questionList");
  list.innerHTML = "";
  DEFAULT_QUESTIONS.forEach((item, qi) => {
    const card = document.createElement("div");
    card.className = "qcard";
    card.innerHTML =
      '<div class="qhead"><span class="qnum">Question ' + (qi + 1) + '</span></div>' +
      '<input type="text" class="q-text" maxlength="140" value="' + escapeHtml(item.q) + '" placeholder="Ta question…">' +
      item.options.map((opt, oi) =>
        '<label class="opt-row">' +
          '<input type="radio" name="correct-' + qi + '"' + (oi === item.correct ? " checked" : "") + '>' +
          '<span class="opt-tag">Bonne réponse</span>' +
          '<input type="text" class="q-opt" maxlength="60" value="' + escapeHtml(opt) + '" placeholder="Réponse ' + (oi + 1) + '">' +
        '</label>'
      ).join("");
    list.appendChild(card);
  });
}
function collectQuiz(){
  const creator = $("creatorName").value.trim();
  const questions = [];
  $$(".qcard", $("questionList")).forEach(card => {
    const q = qs(".q-text", card).value.trim();
    const options = $$(".q-opt", card).map(i => i.value.trim());
    let correct = 0;
    $$('input[type="radio"]', card).forEach((r, i) => { if (r.checked) correct = i; });
    questions.push({ q, options, correct });
  });
  return { creator, questions };
}

/* ---------- JOUER : état ---------- */
let play = null; // { quiz, player, idx, picked, score }

function startPlay(quiz){
  play = { quiz, player: "", idx: 0, picked: -1, score: 0 };
  $("playTitle").textContent = "Tu connais vraiment " + quiz.creator_name + " ?";
  $("playDesc").textContent = "Devine les réponses de " + quiz.creator_name + " à " + quiz.questions.length + " questions et découvre ton score.";
  $("playLoading").hidden = true;
  $("playError").hidden = true;
  $("playStart").hidden = false;
  $("playQuiz").hidden = true;
  $("playResult").hidden = true;
  $("playerName").value = "";
  $("btnStartQuiz").disabled = true;
  showView("play");
}
function renderQuestion(){
  const q = play.quiz.questions[play.idx];
  const total = play.quiz.questions.length;
  $("qCounter").textContent = "Question " + (play.idx + 1) + " sur " + total;
  $("qScore").textContent = "Score : " + play.score;
  $("qBar").style.width = (play.idx / total * 100) + "%";
  $("qText").textContent = q.q;
  const box = $("qOptions");
  box.innerHTML = "";
  q.options.forEach((opt, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "opt";
    b.textContent = opt;
    b.addEventListener("click", () => {
      play.picked = i;
      $$(".opt", box).forEach(x => x.classList.remove("sel"));
      b.classList.add("sel");
      $("btnNext").disabled = false;
    });
    box.appendChild(b);
  });
  play.picked = -1;
  const next = $("btnNext");
  next.disabled = true;
  next.textContent = play.idx === total - 1 ? "Voir mon résultat" : "Question suivante";
}
async function finishPlay(){
  const total = play.quiz.questions.length;
  const name = play.quiz.creator_name;
  $("finalScore").textContent = play.score + "/" + total;
  let m, s;
  if (play.score <= 3)      { m = "Tu ne connais pas encore " + name + "…"; s = "Rejoue et apprends à mieux le connaître !"; }
  else if (play.score <= 6) { m = "Sur la bonne voie"; s = "Tu en sais un peu sur " + name + ", mais pas les détails."; }
  else if (play.score <= 8) { m = "Tu connais bien " + name + " !"; s = "Bravo, il ne te manque que quelques détails."; }
  else                      { m = "Tu connais " + name + " par cœur !"; s = "Personne ne connaît " + name + " mieux que toi."; }
  $("finalMsg").textContent = m;
  $("finalSub").textContent = s;
  $("playQuiz").hidden = true;
  $("playResult").hidden = false;
  $("topQuizName").textContent = name;
  window.scrollTo(0, 0);
  try { await saveScore({ quiz_id: play.quiz.id, player_name: play.player, score: play.score }); }
  catch (e) { console.warn("Score non enregistré :", e && e.message); }
  let scores = [];
  try { scores = await loadScores(play.quiz.id); }
  catch (e) { console.warn("Classement indisponible :", e && e.message); }
  renderTop(scores);
  buildShareButtons();
}
function renderTop(scores){
  const box = $("topList");
  if (!scores.length) {
    box.innerHTML = '<p class="empty">Aucun score pour le moment. Sois le premier à jouer !</p>';
    return;
  }
  box.innerHTML = scores.map((r, i) =>
    '<div class="rank"><span class="rank-num">' + (i + 1) + '</span>' +
    '<span class="rank-name">' + escapeHtml(r.player_name) + '</span>' +
    '<b class="rank-score">' + r.score + '/10</b></div>'
  ).join("");
}

/* ---------- Partage : icônes SVG des réseaux ---------- */
const ICONS = {
  whatsapp: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg>',
  instagram: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 0C8.74 0 8.333.015 7.053.072 5.775.132 4.905.333 4.14.63c-.789.306-1.459.717-2.126 1.384S.935 3.35.63 4.14C.333 4.905.131 5.775.072 7.053.012 8.333 0 8.74 0 12s.015 3.667.072 4.947c.06 1.277.261 2.148.558 2.913.306.788.717 1.459 1.384 2.126.667.666 1.336 1.079 2.126 1.384.766.296 1.636.499 2.913.558C8.333 23.988 8.74 24 12 24s3.667-.015 4.947-.072c1.277-.06 2.148-.262 2.913-.558.788-.306 1.459-.718 2.126-1.384.666-.667 1.079-1.335 1.384-2.126.296-.765.499-1.636.558-2.913.06-1.28.072-1.687.072-4.947s-.015-3.667-.072-4.947c-.06-1.277-.262-2.149-.558-2.913-.306-.789-.718-1.459-1.384-2.126C21.319 1.347 20.651.935 19.86.63c-.765-.297-1.636-.499-2.913-.558C15.667.012 15.26 0 12 0zm0 2.16c3.203 0 3.585.016 4.85.071 1.17.055 1.805.249 2.227.415.562.217.96.477 1.382.896.419.42.679.819.896 1.381.164.422.36 1.057.413 2.227.057 1.266.07 1.646.07 4.85s-.015 3.585-.074 4.85c-.061 1.17-.256 1.805-.421 2.227-.224.562-.479.96-.899 1.382-.419.419-.824.679-1.38.896-.42.164-1.065.36-2.235.413-1.274.057-1.649.07-4.859.07-3.211 0-3.586-.015-4.859-.074-1.171-.061-1.816-.256-2.236-.421-.569-.224-.96-.479-1.379-.899-.421-.419-.69-.824-.9-1.38-.165-.42-.359-1.065-.42-2.235-.045-1.26-.061-1.649-.061-4.844 0-3.196.016-3.586.061-4.861.061-1.17.255-1.814.42-2.234.21-.57.479-.96.9-1.381.419-.419.81-.689 1.379-.898.42-.166 1.051-.361 2.221-.421 1.275-.045 1.65-.06 4.859-.06l.045.03zm0 3.678c-3.405 0-6.162 2.76-6.162 6.162 0 3.405 2.76 6.162 6.162 6.162 3.405 0 6.162-2.76 6.162-6.162 0-3.405-2.76-6.162-6.162-6.162zM12 16c-2.21 0-4-1.79-4-4s1.79-4 4-4 4 1.79 4 4-1.79 4-4 4zm7.846-10.405c0 .795-.646 1.44-1.44 1.44-.795 0-1.44-.646-1.44-1.44 0-.794.646-1.439 1.44-1.439.793-.001 1.44.645 1.44 1.439z"/></svg>',
  snapchat: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.5C8.1 2.5 5.5 5.5 5.5 9.5v8.3l2.2-1.4 1.8 1.5 2.5-1.6 2.5 1.6 1.8-1.5 2.2 1.4V9.5c0-4-2.6-7-6.5-7Z"/><circle cx="9.3" cy="10.6" r="1.05" fill="#0c0c0e"/><circle cx="14.7" cy="10.6" r="1.05" fill="#0c0c0e"/><path d="M9.4 14.2c.7.6 1.6.9 2.6.9s1.9-.3 2.6-.9" fill="none" stroke="#0c0c0e" stroke-width="1.1" stroke-linecap="round"/></svg>',
  facebook: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>',
  messenger: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2C6.5 2 2 5.9 2 10.8c0 2.8 1.5 5.2 3.8 6.7-.2 1.2-.9 2.6-1.9 3.5 0 0 2.5.4 4.5-1.4.8.2 1.7.3 2.6.3h1c5.5 0 10-3.9 10-8.8S17.5 2 12 2Z"/><path d="M13.6 6.5 10 12h2.4l-1.2 5 4.1-5.8h-2.5l.8-4.7Z" fill="#0c0c0e"/></svg>',
  telegram: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z"/></svg>'
};
function buildShareButtons(){
  const url = quizUrl(play.quiz.id);
  const text = "J'ai fait " + play.score + "/10 au quiz « Tu connais vraiment " + play.quiz.creator_name + " ? » sur Konnen Mwen ! Et toi ? " + url;
  const encText = encodeURIComponent(text);
  const encUrl = encodeURIComponent(url);
  const items = [
    { id: "whatsapp", label: "WhatsApp", cls: "wa", href: "https://wa.me/?text=" + encText },
    { id: "instagram", label: "Instagram", cls: "ig", copy: true },
    { id: "snapchat", label: "Snapchat", cls: "sc", copy: true },
    { id: "facebook", label: "Facebook", cls: "fb", href: "https://www.facebook.com/sharer/sharer.php?u=" + encUrl },
    { id: "messenger", label: "Messenger", cls: "ms", copy: true },
    { id: "telegram", label: "Telegram", cls: "tg", href: "https://t.me/share/url?url=" + encUrl + "&text=" + encText },
    { id: "x", label: "X", cls: "x", href: "https://twitter.com/intent/tweet?text=" + encText }
  ];
  const grid = $("shareGrid");
  grid.innerHTML = "";
  items.forEach(it => {
    const el = document.createElement(it.href ? "a" : "button");
    el.className = "share " + it.cls;
    if (it.href) { el.href = it.href; el.target = "_blank"; el.rel = "noopener"; }
    else {
      el.type = "button";
      el.addEventListener("click", () => copyText(url, "Lien copié — colle-le dans " + it.label + " !"));
    }
    el.innerHTML = ICONS[it.id] + "<span>" + it.label + "</span>";
    grid.appendChild(el);
  });
}

/* ---------- Événements ---------- */
$("btnGoCreate").addEventListener("click", () => showView("create"));
$("btnGoPlay").addEventListener("click", () => {
  const msg = $("homeMsg"); msg.className = "msg"; msg.textContent = "";
  const code = parseQuizCode($("playCode").value);
  if (!code) { msg.classList.add("err"); msg.textContent = "Colle le lien ou le code d'un quiz."; return; }
  location.href = quizUrl(code);
});
$("playCode").addEventListener("keydown", e => { if (e.key === "Enter") $("btnGoPlay").click(); });
$("creatorName").addEventListener("input", () => {
  $("creatorPreview").textContent = $("creatorName").value.trim() || "…";
});
$("playerName").addEventListener("input", () => {
  $("btnStartQuiz").disabled = $("playerName").value.trim().length < 2;
});
$("btnStartQuiz").addEventListener("click", () => {
  play.player = $("playerName").value.trim();
  $("playStart").hidden = true;
  $("playQuiz").hidden = false;
  renderQuestion();
});
$("btnNext").addEventListener("click", () => {
  if (!play || play.picked < 0) return;
  if (play.picked === play.quiz.questions[play.idx].correct) play.score++;
  if (play.idx < play.quiz.questions.length - 1) {
    play.idx++;
    renderQuestion();
  } else {
    finishPlay();
  }
});
$("btnPublish").addEventListener("click", async () => {
  const msg = $("createMsg"); msg.className = "msg"; msg.textContent = "";
  const { creator, questions } = collectQuiz();
  if (creator.length < 2) { msg.classList.add("err"); msg.textContent = "Entre ton prénom (au moins 2 caractères)."; return; }
  for (let i = 0; i < questions.length; i++) {
    if (!questions[i].q) { msg.classList.add("err"); msg.textContent = "La question " + (i + 1) + " est vide."; return; }
    if (questions[i].options.some(o => !o)) { msg.classList.add("err"); msg.textContent = "Toutes les réponses de la question " + (i + 1) + " doivent être remplies."; return; }
  }
  const quiz = { id: makeId(8), creator_name: creator, questions };
  const btn = $("btnPublish");
  btn.disabled = true;
  try {
    await saveQuiz(quiz);
    const url = quizUrl(quiz.id);
    $("shareLinkBox").textContent = url;
    $("btnShareWa").href = "https://wa.me/?text=" + encodeURIComponent("Tu connais vraiment " + creator + " ? Fais mon quiz sur Konnen Mwen : " + url);
    $("btnCopyLink").onclick = () => copyText(url, "Lien copié !");
    $("btnPlayMine").onclick = () => { location.href = url; };
    $("demoNote").hidden = SB_MODE;
    $("publishDone").hidden = false;
    $("publishDone").scrollIntoView({ behavior: "smooth", block: "start" });
    msg.classList.add("ok");
    msg.textContent = SB_MODE ? "Quiz publié ! Partage ton lien." : "Quiz créé en mode démo (sur cet appareil seulement).";
  } catch (e) {
    console.warn("Publication impossible :", e && e.message);
    msg.classList.add("err");
    msg.textContent = "Impossible de publier le quiz. Vérifie ta connexion puis réessaie.";
  } finally {
    btn.disabled = false;
  }
});
$("btnReplay").addEventListener("click", () => { if (play) startPlay(play.quiz); });
$("btnCreateOwn").addEventListener("click", () => { goHome(); showView("create"); });
["btnBackHome1", "btnBackHome2", "btnBackHome3"].forEach(id => $(id).addEventListener("click", goHome));

/* ---------- Démarrage ---------- */
(function init(){
  $("demoBanner").hidden = SB_MODE;
  buildCreateForm();
  const params = new URLSearchParams(location.search);
  const qid = (params.get("q") || "").trim().toLowerCase();
  if (qid) {
    showView("play");
    loadQuiz(qid).then(quiz => {
      if (!validQuiz(quiz)) {
        $("playLoading").hidden = true;
        $("playError").hidden = false;
        return;
      }
      startPlay(quiz);
    }).catch(e => {
      console.warn("Chargement du quiz impossible :", e && e.message);
      $("playLoading").hidden = true;
      $("playError").hidden = false;
    });
  } else {
    showView("home");
  }
})();
