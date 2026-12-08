const state = {
  questions: [],
  candidates: [],
  visible: [],
  index: 0,
  answers: loadMap("aws-practice-answers"),
  grades: loadMap("aws-practice-grades"),
  marked: loadSet("aws-practice-marked"),
  selectedBanks: new Set(["A1", "A2", "B1", "B2"]),
  wrongOnly: false,
  sessionStarted: false,
};

const els = {
  bankSelector: document.querySelector("#bankSelector"),
  counter: document.querySelector("#counter"),
  score: document.querySelector("#score"),
  progress: document.querySelector("#progressBar"),
  type: document.querySelector("#questionType"),
  number: document.querySelector("#questionNumber"),
  text: document.querySelector("#questionText"),
  options: document.querySelector("#options"),
  translation: document.querySelector("#translation"),
  prev: document.querySelector("#prevButton"),
  next: document.querySelector("#nextButton"),
  random: document.querySelector("#randomButton"),
  wrong: document.querySelector("#wrongButton"),
  search: document.querySelector("#searchInput"),
  questionCount: document.querySelector("#questionCount"),
  startPractice: document.querySelector("#startPracticeButton"),
  practiceStatus: document.querySelector("#practiceStatus"),
  mark: document.querySelector("#markButton"),
  theme: document.querySelector("#themeButton"),
  grading: document.querySelector("#grading"),
  checkAnswer: document.querySelector("#checkAnswerButton"),
  gradeStatus: document.querySelector("#gradeStatus"),
  correctAnswer: document.querySelector("#correctAnswer"),
};

function loadMap(key) {
  const saved = localStorage.getItem(key);
  return saved ? new Map(JSON.parse(saved)) : new Map();
}

function loadSet(key) {
  const saved = localStorage.getItem(key);
  return saved ? new Set(JSON.parse(saved)) : new Set();
}

function saveProgress() {
  localStorage.setItem("aws-practice-answers", JSON.stringify([...state.answers]));
  localStorage.setItem("aws-practice-grades", JSON.stringify([...state.grades]));
  localStorage.setItem("aws-practice-marked", JSON.stringify([...state.marked]));
}

function isCorrectAnswer(selected, correct) {
  return selected.length === correct.length && selected.every(letter => correct.includes(letter));
}

function currentQuestion() {
  return state.visible[state.index];
}

function render() {
  const question = currentQuestion();
  const wrongCount = state.questions.filter(question =>
    state.selectedBanks.has(question.bankId) && state.grades.get(question.id) === "wrong"
  ).length;
  const answeredCount = state.questions.filter(question => state.answers.has(question.id)).length;
  els.wrong.textContent = `錯題重練 ${wrongCount}`;
  els.wrong.classList.toggle("active", state.wrongOnly);
  els.wrong.setAttribute("aria-pressed", String(state.wrongOnly));
  els.questionCount.max = String(state.candidates.length);
  els.startPractice.disabled = state.candidates.length === 0;
  if (state.selectedBanks.size === 0) {
    els.practiceStatus.textContent = "請至少選擇一個題庫範圍";
  } else if (state.sessionStarted) {
    els.practiceStatus.textContent = `本次練習共 ${state.visible.length} 題`;
  } else {
    els.practiceStatus.textContent = `目前可練 ${state.candidates.length} 題，將隨機抽題`;
  }
  if (!question) {
    els.type.textContent = state.wrongOnly ? "錯題練習" : "題目";
    els.number.textContent = "";
    els.text.textContent = state.selectedBanks.size === 0
      ? "請先選擇題庫範圍"
      : state.wrongOnly ? "目前沒有錯題，繼續保持！" : "找不到符合的題目";
    els.options.innerHTML = "";
    els.translation.textContent = "";
    els.counter.textContent = "0 題";
    els.score.textContent = `已答 ${answeredCount}`;
    els.progress.style.width = "0";
    els.grading.hidden = true;
    els.correctAnswer.hidden = true;
    els.prev.disabled = true;
    els.next.disabled = true;
    els.mark.disabled = true;
    return;
  }

  els.mark.disabled = false;
  els.counter.textContent = `第 ${state.index + 1} 題 / ${state.visible.length} 題`;
  els.score.textContent = `已答 ${answeredCount} · 錯題 ${wrongCount}`;
  els.progress.style.width = `${((state.index + 1) / state.visible.length) * 100}%`;
  els.type.textContent = question.type;
  els.number.textContent = `${question.bankId} · QUESTION ${String(question.number).padStart(3, "0")}`;
  els.text.textContent = question.title;
  els.translation.textContent = question.translation ? `參考翻譯：${question.translation}` : "";

  const selected = state.answers.get(question.id) || [];
  const grade = state.grades.get(question.id);
  els.options.innerHTML = "";
  for (const option of question.options) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "option";
    if (selected.includes(option.letter)) button.classList.add("selected");
    if (grade && question.correctAnswers.includes(option.letter)) button.classList.add("answer-correct");
    else if (grade && selected.includes(option.letter)) button.classList.add("answer-incorrect");
    const letter = document.createElement("span");
    letter.className = "option-letter";
    letter.textContent = option.displayLetter || option.letter;
    button.append(letter, createOptionCopy(option));
    button.addEventListener("click", () => chooseAnswer(question, option.letter));
    els.options.appendChild(button);
  }

  els.grading.hidden = selected.length === 0;
  els.checkAnswer.hidden = question.type !== "複選題";
  els.checkAnswer.disabled = !question.correctAnswers.length;
  els.checkAnswer.textContent = grade ? "重新檢查" : "送出答案";
  els.gradeStatus.textContent = grade === "wrong" ? "答錯了，已加入錯題" : grade === "correct" ? "答對了！" : "";
  els.correctAnswer.hidden = !grade;
  els.correctAnswer.textContent = grade
    ? `正確答案：${question.options
        .filter(option => question.correctAnswers.includes(option.letter))
        .map(option => {
          const copy = getOptionCopy(option);
          return `${option.displayLetter || option.letter}. ${copy.translation}${copy.original ? `（${copy.original}）` : ""}`;
        })
        .join("；")}`
    : "";

  const marked = state.marked.has(question.id);
  els.mark.classList.toggle("active", marked);
  els.mark.setAttribute("aria-pressed", String(marked));
  els.mark.textContent = marked ? "★ 不熟" : "☆ 不熟";
  els.prev.disabled = state.index === 0;
  els.next.disabled = state.index === state.visible.length - 1;
}

function getOptionCopy(option) {
  const translation = option.translation || option.text;
  return {
    translation,
    original: translation === option.text ? "" : option.text,
  };
}

function createOptionCopy(option) {
  const copy = getOptionCopy(option);
  const container = document.createElement("span");
  container.className = "option-copy";
  const translation = document.createElement("span");
  translation.className = "option-translation";
  translation.textContent = copy.translation;
  container.appendChild(translation);
  if (copy.original) {
    const original = document.createElement("span");
    original.className = "option-original";
    original.textContent = copy.original;
    container.appendChild(original);
  }
  return container;
}

function chooseAnswer(question, letter) {
  const multiple = question.type === "複選題";
  let selected = state.answers.get(question.id) || [];
  if (multiple) {
    selected = selected.includes(letter)
      ? selected.filter(v => v !== letter)
      : [...selected, letter].sort();
  } else {
    selected = [letter];
  }
  state.answers.set(question.id, selected);
  state.grades.delete(question.id);
  if (!multiple) {
    gradeAnswer(question, selected);
    return;
  }
  saveProgress();
  render();
}

function checkCurrentAnswer() {
  const question = currentQuestion();
  if (!question || !(state.answers.get(question.id) || []).length) return;
  gradeAnswer(question, state.answers.get(question.id));
}

function gradeAnswer(question, selected) {
  const grade = isCorrectAnswer(selected, question.correctAnswers) ? "correct" : "wrong";
  state.grades.set(question.id, grade);
  saveProgress();
  if (state.wrongOnly && grade !== "wrong") updateVisible();
  else render();
}

function updateVisible() {
  const keyword = els.search.value.trim().toLowerCase();
  state.candidates = state.questions.filter(question => {
    const matchesBank = state.selectedBanks.has(question.bankId);
    const matchesSearch = !keyword ||
      question.title.toLowerCase().includes(keyword) ||
      question.translation.toLowerCase().includes(keyword) ||
      question.options.some(option => option.text.toLowerCase().includes(keyword));
    const matchesWrong = !state.wrongOnly || state.grades.get(question.id) === "wrong";
    return matchesBank && matchesSearch && matchesWrong;
  });
  state.visible = [...state.candidates];
  state.sessionStarted = false;
  state.index = 0;
  render();
}

function startPractice() {
  const requestedCount = Number(els.questionCount.value);
  if (!Number.isInteger(requestedCount) || requestedCount < 1) {
    els.practiceStatus.textContent = "請輸入至少 1 題";
    els.questionCount.focus();
    return;
  }
  if (requestedCount > state.candidates.length) {
    els.practiceStatus.textContent = `目前最多可練 ${state.candidates.length} 題`;
    els.questionCount.focus();
    return;
  }

  const shuffled = [...state.candidates];
  shuffle(shuffled);
  state.visible = shuffled.slice(0, requestedCount);
  state.visible.forEach(question => {
    shuffle(question.options);
    question.options.forEach((option, index) => {
      option.displayLetter = String.fromCharCode(65 + index);
    });
  });
  state.index = 0;
  state.sessionStarted = true;
  render();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function shuffle(items) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

els.prev.addEventListener("click", () => {
  if (state.index > 0) { state.index--; render(); window.scrollTo({ top: 0, behavior: "smooth" }); }
});
els.next.addEventListener("click", () => {
  if (state.index < state.visible.length - 1) { state.index++; render(); window.scrollTo({ top: 0, behavior: "smooth" }); }
});
els.random.addEventListener("click", () => {
  if (!state.visible.length) return;
  state.index = Math.floor(Math.random() * state.visible.length);
  render();
  window.scrollTo({ top: 0, behavior: "smooth" });
});
els.search.addEventListener("input", () => {
  updateVisible();
});
els.bankSelector.addEventListener("change", () => {
  state.selectedBanks = new Set(
    [...els.bankSelector.querySelectorAll("input:checked")].map(input => input.value)
  );
  updateVisible();
});
els.wrong.addEventListener("click", () => {
  state.wrongOnly = !state.wrongOnly;
  updateVisible();
});
els.startPractice.addEventListener("click", startPractice);
els.questionCount.addEventListener("keydown", event => {
  if (event.key === "Enter") startPractice();
});
els.checkAnswer.addEventListener("click", checkCurrentAnswer);
els.mark.addEventListener("click", () => {
  const question = currentQuestion();
  if (!question) return;
  if (state.marked.has(question.id)) state.marked.delete(question.id);
  else state.marked.add(question.id);
  saveProgress();
  render();
});
els.theme.addEventListener("click", () => {
  document.body.classList.toggle("dark");
  localStorage.setItem("aws-theme", document.body.classList.contains("dark") ? "dark" : "light");
});

if (localStorage.getItem("aws-theme") === "dark") document.body.classList.add("dark");

fetch("question-banks.json").then(async response => {
  if (!response.ok) throw new Error(`無法載入新題庫：${response.status}`);
  const banks = await response.json();
  if (!Array.isArray(banks) || banks.length !== 4) {
    throw new Error("題庫資料格式錯誤：應包含 A1、A2、B1、B2 四份題庫");
  }
  const questionIds = new Set();
  state.questions = banks.flatMap(bank => bank.questions);
  for (const question of state.questions) {
    if (questionIds.has(question.id)) throw new Error(`題目識別碼重複：${question.id}`);
    questionIds.add(question.id);
    if (!question.correctAnswers?.length || question.correctAnswers.some(letter => !question.options.some(option => option.letter === letter))) {
      throw new Error(`${question.bankId} 第 ${question.number} 題缺少有效的正確答案`);
    }
    const selected = state.answers.get(question.id);
    if (selected?.length) state.grades.set(question.id, isCorrectAnswer(selected, question.correctAnswers) ? "correct" : "wrong");
    else state.grades.delete(question.id);
  }
  saveProgress();
  updateVisible();
}).catch(error => {
    els.text.textContent = "題庫或翻譯載入失敗";
    els.translation.textContent = error.message + "，請確認 question-banks.json 位於網站資料夾中。";
  });
els.jumpInput = document.querySelector("#jumpQuestion");
els.jumpButton = document.querySelector("#jumpButton");
const renderBeforeJump = render;
render = function () {
  renderBeforeJump();
  const question = currentQuestion();
  els.jumpInput.max = String(state.visible.length);
  els.jumpInput.value = question ? String(state.index + 1) : "";
  els.jumpInput.disabled = !question;
  els.jumpButton.disabled = !question;
};

function jumpToQuestion() {
  const target = Number(els.jumpInput.value);
  if (!Number.isInteger(target) || target < 1 || target > state.visible.length) {
    els.practiceStatus.textContent = "請輸入 1 到 " + state.visible.length + " 的題號";
    els.jumpInput.focus();
    return;
  }
  state.index = target - 1;
  render();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

els.jumpButton.addEventListener("click", jumpToQuestion);
els.jumpInput.addEventListener("keydown", event => {
  if (event.key === "Enter") jumpToQuestion();
});
