// ── State ──────────────────────────────────────────────────────────────────
const state = {
  currentTest: null,        // 1, 2, 3
  currentSection: null,     // 'reading' | 'math' | 'thinking' | 'writing'
  currentQuestionIndex: 0,
  answers: {},              // { questionId: 'A' | 'B' | ... | null (skipped) }
  sectionResults: {},       // { section: { score, total, answers, timeElapsed } }
  timerInterval: null,
  timerSeconds: 0,
  sectionQueue: [],         // for "start all" mode
  autoAdvance: false,
};

const SECTIONS = [
  { key: 'reading',  label: 'Reading',          icon: '📖', time: 45, questions: 17, weight: '25%' },
  { key: 'math',     label: 'Mathematical Reasoning', icon: '🔢', time: 40, questions: 35, weight: '25%' },
  { key: 'thinking', label: 'Thinking Skills',  icon: '🧠', time: 40, questions: 40, weight: '25%' },
  { key: 'writing',  label: 'Writing',           icon: '✏️', time: 30, questions: 1,  weight: '25%' },
];

// ── Screen Navigation ──────────────────────────────────────────────────────
function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(id).classList.add('active');
}

function showHome() {
  stopTimer();
  state.currentTest = null;
  state.currentSection = null;
  state.sectionQueue = [];
  state.autoAdvance = false;
  showScreen('screen-home');
}

// ── Home → Section Select ──────────────────────────────────────────────────
function selectTest(testNum) {
  state.currentTest = String(testNum);
  state.sectionResults = {};
  renderSectionSelect();
  showScreen('screen-section-select');
}

function renderSectionSelect() {
  document.getElementById('section-select-title').textContent = `Practice Test ${state.currentTest}`;
  const container = document.getElementById('section-cards');
  container.innerHTML = '';

  SECTIONS.forEach(sec => {
    const result = state.sectionResults[sec.key];
    const completed = !!result;
    const pct = completed ? Math.round((result.score / result.total) * 100) : null;

    const card = document.createElement('button');
    card.className = 'section-card' + (completed ? ' completed' : '');
    card.onclick = () => startSection(sec.key);
    card.innerHTML = `
      <div class="section-card-icon">${sec.icon}</div>
      <div class="section-card-info">
        <h4>${sec.label}</h4>
        <div class="meta">
          <span>⏱ ${sec.time} min</span>
          <span>📝 ${sec.questions} question${sec.questions > 1 ? 's' : ''}</span>
          <span>⚖️ ${sec.weight}</span>
        </div>
      </div>
      ${completed ? `<div class="section-card-score">${pct}% ✓</div>` : '<div style="color:var(--text-muted);font-size:20px">›</div>'}
    `;
    container.appendChild(card);
  });
}

function startAllSections() {
  state.sectionQueue = SECTIONS.map(s => s.key);
  state.autoAdvance = true;
  const next = state.sectionQueue.shift();
  startSection(next);
}

// ── Section Start ──────────────────────────────────────────────────────────
function startSection(sectionKey) {
  state.currentSection = sectionKey;
  state.currentQuestionIndex = 0;
  state.answers = {};

  const sec = SECTIONS.find(s => s.key === sectionKey);
  document.getElementById('q-section-label').textContent = sec.label;

  startTimer();
  buildQuestionDots();
  renderQuestion();
  showScreen('screen-question');
}

// ── Timer ──────────────────────────────────────────────────────────────────
function startTimer() {
  stopTimer();
  state.timerSeconds = 0;
  updateTimerDisplay();
  state.timerInterval = setInterval(() => {
    state.timerSeconds++;
    updateTimerDisplay();
  }, 1000);
}

function stopTimer() {
  if (state.timerInterval) {
    clearInterval(state.timerInterval);
    state.timerInterval = null;
  }
}

function updateTimerDisplay() {
  const sec = SECTIONS.find(s => s.key === state.currentSection);
  const limitSecs = sec ? sec.time * 60 : Infinity;
  const elapsed = state.timerSeconds;
  const mins = Math.floor(elapsed / 60);
  const secs = elapsed % 60;
  const timeStr = `${mins}:${secs.toString().padStart(2, '0')}`;

  const el = document.getElementById('timer-display');
  const textEl = document.getElementById('timer-text');
  if (!el || !textEl) return;

  textEl.textContent = timeStr;
  el.className = 'timer-display';
  if (elapsed >= limitSecs) {
    el.classList.add('over');
  } else if (elapsed >= limitSecs * 0.85) {
    el.classList.add('warning');
  }
}

// ── Questions ──────────────────────────────────────────────────────────────
function getQuestions() {
  const data = TEST_DATA[state.currentTest][state.currentSection];
  if (state.currentSection === 'writing') return [data];
  return data;
}

function buildQuestionDots() {
  const qs = getQuestions();
  const container = document.getElementById('question-dots');
  container.innerHTML = '';
  qs.forEach((q, i) => {
    const dot = document.createElement('button');
    dot.className = 'q-dot';
    dot.id = `dot-${i}`;
    dot.textContent = i + 1;
    dot.onclick = () => goToQuestion(i);
    container.appendChild(dot);
  });
}

function updateDots() {
  const qs = getQuestions();
  qs.forEach((q, i) => {
    const dot = document.getElementById(`dot-${i}`);
    if (!dot) return;
    const qId = getQId(q, i);
    const answered = state.answers.hasOwnProperty(qId);
    const skipped = answered && state.answers[qId] === null;
    dot.className = 'q-dot';
    if (i === state.currentQuestionIndex) dot.classList.add('current');
    if (answered && !skipped) dot.classList.add('answered');
    if (skipped) dot.classList.add('skipped');
  });

  // Scroll active dot into view
  const activeDot = document.getElementById(`dot-${state.currentQuestionIndex}`);
  if (activeDot) activeDot.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
}

function getQId(q, i) {
  return q.id !== undefined ? q.id : i;
}

function renderQuestion() {
  const qs = getQuestions();
  const total = qs.length;
  const idx = state.currentQuestionIndex;
  const q = qs[idx];
  const qId = getQId(q, idx);
  const sec = SECTIONS.find(s => s.key === state.currentSection);

  // Progress
  document.getElementById('q-progress-label').textContent = `Q ${idx + 1} of ${total}`;
  const fillPct = ((idx + 1) / total) * 100;
  document.getElementById('progress-fill').style.width = fillPct + '%';

  // Buttons
  document.getElementById('btn-prev').disabled = idx === 0;
  const isLast = idx === total - 1;
  document.getElementById('btn-next').style.display = isLast ? 'none' : '';
  document.getElementById('btn-finish').style.display = isLast ? '' : 'none';

  updateDots();

  if (state.currentSection === 'writing') {
    renderWritingQuestion(q, qId);
  } else {
    renderMCQuestion(q, qId, idx);
  }
}

function renderMCQuestion(q, qId, idx) {
  const body = document.getElementById('question-body');
  const hasPassage = q.passage && q.passage.trim().length > 0;
  const currentAnswer = state.answers[qId];

  const optionKeys = q.options ? Object.keys(q.options) : [];

  let optionsHTML = '';
  if (optionKeys.length > 0) {
    optionsHTML = `<div class="options-grid">` +
      optionKeys.map(key => {
        const isSelected = currentAnswer === key;
        return `<button class="option-btn${isSelected ? ' selected' : ''}"
          onclick="selectAnswer('${qId}', '${key}')"
          data-key="${key}">
          <span class="option-letter">${key}</span>
          <span class="option-text">${escHtml(q.options[key])}</span>
        </button>`;
      }).join('') +
      `</div>`;
  } else {
    optionsHTML = `<p style="color:var(--text-muted);font-style:italic">This question requires a diagram or image that is not available in this digital format. Please refer to the original PDF.</p>`;
  }

  // Check if passage is a diagram note
  let passageContent = '';
  if (hasPassage) {
    passageContent = `
      <div class="passage-panel">
        <h4>📄 Passage / Reference</h4>
        <div class="passage-text">${escHtml(q.passage)}</div>
      </div>`;
  }

  body.innerHTML = `
    <div class="question-layout${hasPassage ? '' : ' no-passage'}">
      ${passageContent}
      <div class="question-panel">
        <div class="question-number-badge">
          Question ${idx + 1}
        </div>
        <div class="question-text">${escHtml(q.question || '')}</div>
        ${optionsHTML}
      </div>
    </div>
  `;
}

function renderWritingQuestion(q, qId) {
  const body = document.getElementById('question-body');
  const saved = state.answers[qId] || '';

  body.innerHTML = `
    <div class="writing-section">
      <div class="question-number-badge">Writing Task</div>
      <div class="writing-prompt-box">
        <div class="prompt-label">✏️ Writing Prompt</div>
        <div class="prompt-title">${escHtml(q.title || 'Writing Task')}</div>
        <div>${escHtml(q.prompt || '')}</div>
      </div>
      <div class="writing-tips">
        <strong>Tips:</strong>
        <ul>
          <li>You have <strong>30 minutes</strong> for this section.</li>
          <li>Plan your writing before you start &mdash; spend 3–5 minutes on structure.</li>
          <li>Aim for a clear beginning, middle and end.</li>
          <li>Check spelling and punctuation when you finish.</li>
          <li>Write around 250–350 words for a strong response.</li>
        </ul>
      </div>
      <textarea class="writing-input" id="writing-textarea" placeholder="Start writing here..."
        oninput="onWritingInput(this)">${escHtml(saved)}</textarea>
      <div class="word-count" id="word-count">${countWords(saved)} words</div>
    </div>
  `;
}

function onWritingInput(textarea) {
  const qId = getQId(getQuestions()[0], 0);
  state.answers[qId] = textarea.value;
  const wc = countWords(textarea.value);
  document.getElementById('word-count').textContent = `${wc} word${wc !== 1 ? 's' : ''}`;
}

function countWords(text) {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}

// ── Answer Selection ───────────────────────────────────────────────────────
function selectAnswer(qId, key) {
  state.answers[qId] = key;
  // Re-render options in place without full re-render
  document.querySelectorAll('.option-btn').forEach(btn => {
    const isSelected = btn.dataset.key === key;
    btn.classList.toggle('selected', isSelected);
    btn.querySelector('.option-letter').style.background = isSelected ? '' : '';
  });
  updateDots();
}

// ── Navigation ─────────────────────────────────────────────────────────────
function goToQuestion(idx) {
  // Save writing before navigating (though writing only has 1 Q)
  saveWritingIfActive();
  state.currentQuestionIndex = idx;
  renderQuestion();
}

function prevQuestion() {
  if (state.currentQuestionIndex > 0) {
    saveWritingIfActive();
    state.currentQuestionIndex--;
    renderQuestion();
  }
}

function nextQuestion() {
  const qs = getQuestions();
  if (state.currentQuestionIndex < qs.length - 1) {
    saveWritingIfActive();
    state.currentQuestionIndex++;
    renderQuestion();
  }
}

function skipQuestion() {
  const qs = getQuestions();
  const q = qs[state.currentQuestionIndex];
  const qId = getQId(q, state.currentQuestionIndex);

  // Mark as skipped only if not already answered
  if (!state.answers.hasOwnProperty(qId)) {
    state.answers[qId] = null;
  }
  updateDots();

  if (state.currentQuestionIndex < qs.length - 1) {
    state.currentQuestionIndex++;
    renderQuestion();
  }
}

function saveWritingIfActive() {
  if (state.currentSection === 'writing') {
    const ta = document.getElementById('writing-textarea');
    if (ta) {
      const qId = getQId(getQuestions()[0], 0);
      state.answers[qId] = ta.value;
    }
  }
}

function exitSection() {
  if (confirm('Are you sure you want to exit this section? Your answers will be saved.')) {
    saveWritingIfActive();
    stopTimer();
    showSectionResults();
  }
}

function finishSection() {
  saveWritingIfActive();
  stopTimer();
  showSectionResults();
}

// ── Results ────────────────────────────────────────────────────────────────
function showSectionResults() {
  const qs = getQuestions();
  const sec = SECTIONS.find(s => s.key === state.currentSection);

  let correct = 0, wrong = 0, skipped = 0, total = 0;

  if (state.currentSection === 'writing') {
    // Writing: no score, just show response
    total = 1;
    const q = qs[0];
    const qId = getQId(q, 0);
    const ans = state.answers[qId];
    if (ans && ans.trim()) { /* submitted */ } else { skipped = 1; }
  } else {
    total = qs.length;
    qs.forEach((q, i) => {
      const qId = getQId(q, i);
      const ans = state.answers[qId];
      if (ans === null || ans === undefined) {
        skipped++;
      } else if (ans === q.correct) {
        correct++;
      } else {
        wrong++;
      }
    });
  }

  const pct = total > 0 && state.currentSection !== 'writing'
    ? Math.round((correct / total) * 100)
    : null;

  // Store result
  state.sectionResults[state.currentSection] = {
    score: correct,
    total,
    correct,
    wrong,
    skipped,
    pct,
    timeElapsed: state.timerSeconds,
    answers: { ...state.answers },
    questions: qs,
  };

  document.getElementById('results-section-title').textContent = sec.label + ' — Results';

  // Hero
  const timeStr = formatTime(state.timerSeconds);
  const heroEl = document.getElementById('results-hero');

  if (state.currentSection === 'writing') {
    heroEl.innerHTML = `
      <div class="section-name">${sec.icon} ${sec.label}</div>
      <div style="font-size:48px;margin:12px 0">✏️</div>
      <div style="font-size:22px;font-weight:700;margin-bottom:8px">Writing Submitted</div>
      <div class="results-time-note">Time spent: ${timeStr}</div>
    `;
  } else {
    const scoreColor = pct >= 80 ? '#4ade80' : pct >= 60 ? '#fbbf24' : '#f87171';
    heroEl.innerHTML = `
      <div class="section-name">${sec.icon} ${sec.label}</div>
      <div class="score-circle-wrap">
        <div class="score-big" style="color:${scoreColor}">${pct}<span class="pct">%</span></div>
        <div class="score-stats">
          <div class="stat"><span class="dot dot-correct"></span> ${correct} correct</div>
          <div class="stat"><span class="dot dot-wrong"></span> ${wrong} incorrect</div>
          <div class="stat"><span class="dot dot-skip"></span> ${skipped} skipped</div>
        </div>
      </div>
      <div class="results-time-note">Time spent: ${timeStr} / ${sec.time} min allowed</div>
    `;
  }

  // Actions
  const actionsEl = document.getElementById('results-actions');
  const allDone = SECTIONS.every(s => state.sectionResults[s.key]);
  const nextQueue = state.autoAdvance && state.sectionQueue.length > 0;

  let actionsHTML = `<button class="btn btn-ghost" onclick="restartSection()">↺ Redo Section</button>`;
  if (nextQueue) {
    const nextKey = state.sectionQueue[0];
    const nextSec = SECTIONS.find(s => s.key === nextKey);
    actionsHTML += `<button class="btn btn-primary" onclick="advanceToNextSection()">Next: ${nextSec.label} →</button>`;
  } else if (allDone) {
    actionsHTML += `<button class="btn btn-success" onclick="showTestComplete()">See Final Results 🏆</button>`;
  } else {
    actionsHTML += `<button class="btn btn-primary" onclick="backToSectionSelect()">Back to Sections →</button>`;
  }
  actionsEl.innerHTML = actionsHTML;

  // Review list
  renderReviewList();

  showScreen('screen-results');
}

function renderReviewList() {
  const reviewEl = document.getElementById('review-list');
  reviewEl.innerHTML = '';
  const result = state.sectionResults[state.currentSection];
  if (!result) return;

  if (state.currentSection === 'writing') {
    const q = result.questions[0];
    const qId = getQId(q, 0);
    const ans = result.answers[qId] || '';
    reviewEl.innerHTML = `
      <div class="writing-review">
        <div style="font-size:14px;font-weight:700;color:var(--primary-dark);margin-bottom:6px">Your Response</div>
        <div style="font-size:13px;color:var(--text-muted);margin-bottom:10px">${countWords(ans)} words</div>
        <div class="writing-response">${escHtml(ans) || '<em style="color:var(--text-muted)">No response submitted.</em>'}</div>
      </div>
    `;
    return;
  }

  result.questions.forEach((q, i) => {
    const qId = getQId(q, i);
    const userAns = result.answers[qId];
    const isSkipped = userAns === null || userAns === undefined;
    const isCorrect = !isSkipped && userAns === q.correct;
    const isWrong = !isSkipped && !isCorrect;

    const statusClass = isSkipped ? 'skipped' : isCorrect ? 'correct' : 'wrong';
    const badge = isSkipped
      ? `<span class="review-badge badge-skipped">Skipped</span>`
      : isCorrect
      ? `<span class="review-badge badge-correct">✓ Correct</span>`
      : `<span class="review-badge badge-wrong">✗ Wrong</span>`;

    let answerRow = '';
    if (!isSkipped) {
      const userLabel = q.options && q.options[userAns] ? `${userAns}: ${q.options[userAns]}` : userAns;
      answerRow += `<span class="${isCorrect ? 'your-answer correct-ans' : 'your-answer'}">Your answer: ${escHtml(userLabel)}</span>`;
    }
    if (isWrong && q.correct) {
      const correctLabel = q.options && q.options[q.correct] ? `${q.correct}: ${q.options[q.correct]}` : q.correct;
      answerRow += `<span class="correct-answer">✓ Correct: ${escHtml(correctLabel)}</span>`;
    }
    if (isSkipped && q.correct) {
      const correctLabel = q.options && q.options[q.correct] ? `${q.correct}: ${q.options[q.correct]}` : q.correct;
      answerRow += `<span class="correct-answer">Answer: ${escHtml(correctLabel)}</span>`;
    }

    const item = document.createElement('div');
    item.className = `review-item ${statusClass}`;
    item.innerHTML = `
      <div class="review-item-header">
        <span class="q-num">Q${i + 1}</span>
        ${badge}
      </div>
      <div class="q-text">${escHtml(q.question || '')}</div>
      ${answerRow ? `<div class="answer-row">${answerRow}</div>` : ''}
    `;
    reviewEl.appendChild(item);
  });
}

function restartSection() {
  startSection(state.currentSection);
}

function advanceToNextSection() {
  const nextKey = state.sectionQueue.shift();
  if (nextKey) startSection(nextKey);
}

function backToSectionSelect() {
  stopTimer();
  renderSectionSelect();
  showScreen('screen-section-select');
}

// ── Test Complete ──────────────────────────────────────────────────────────
function showTestComplete() {
  const scoresEl = document.getElementById('section-scores');
  scoresEl.innerHTML = '';

  let totalCorrect = 0, totalQuestions = 0;

  SECTIONS.forEach(sec => {
    const result = state.sectionResults[sec.key];
    if (!result) return;

    const row = document.createElement('div');
    row.className = 'section-score-row';

    if (sec.key === 'writing') {
      row.innerHTML = `
        <div class="ss-icon">${sec.icon}</div>
        <div class="ss-info"><h5>${sec.label}</h5><p>${formatTime(result.timeElapsed)} spent</p></div>
        <div class="ss-score" style="font-size:14px;color:var(--success)">Submitted</div>
      `;
    } else {
      const pct = result.pct;
      const color = pct >= 80 ? '#16a34a' : pct >= 60 ? '#d97706' : '#dc2626';
      totalCorrect += result.correct;
      totalQuestions += result.total;
      row.innerHTML = `
        <div class="ss-icon">${sec.icon}</div>
        <div class="ss-info"><h5>${sec.label}</h5><p>${result.correct}/${result.total} correct &bull; ${formatTime(result.timeElapsed)}</p></div>
        <div class="ss-score" style="color:${color}">${pct}%</div>
      `;
    }
    scoresEl.appendChild(row);
  });

  const overallEl = document.getElementById('overall-score');
  const overallPct = totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 0;
  overallEl.innerHTML = `
    <h4>Overall Score (excl. Writing)</h4>
    <div class="big-score">${overallPct}<small>%</small></div>
    <div style="opacity:0.8;font-size:14px;margin-top:4px">${totalCorrect} / ${totalQuestions} correct</div>
  `;

  document.getElementById('complete-subtitle').textContent =
    overallPct >= 80 ? "Outstanding work, Jerry! 🌟" :
    overallPct >= 65 ? "Great effort, Jerry! Keep it up 💪" :
    "Good work, Jerry! Practice makes perfect 📚";

  showScreen('screen-complete');
}

function reviewAllResults() {
  // Go back to section select so they can click each section's results
  backToSectionSelect();
}

// ── Utilities ──────────────────────────────────────────────────────────────
function formatTime(secs) {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}m ${s.toString().padStart(2, '0')}s`;
}

function escHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
