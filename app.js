const state = {
  questions: [],
  candidates: [],
  visible: [],
  index: 0,
  answers: loadMap("aws-practice-answers"),
  grades: loadMap("aws-practice-grades"),
  practiceWrongIds: loadSet("aws-practice-wrong"),
  examWrongIds: loadSet("aws-exam-wrong"),
  examAnswers: new Map(),
  examGrades: new Map(),
  marked: loadSet("aws-practice-marked"),
  selectedBanks: new Set(["A1", "A2", "B1", "B2"]),
  wrongReviewSource: null,
  sessionStarted: false,
  mode: "practice",
  examSubmitted: false,
  examSecondsLeft: 2700,
  examTimerId: null,
  wrongReviewIds: new Set(),
  wrongReviewReset: new Set(),
};

const els = {
  bankSelector: document.querySelector("#bankSelector"),
  toolbar: document.querySelector(".toolbar"),
  progressWrap: document.querySelector(".progress-wrap"),
  questionCard: document.querySelector(".question-card"),
  navigation: document.querySelector(".navigation"),
  jumpControl: document.querySelector(".jump-control"),
  practiceSettings: document.querySelector(".practice-settings"),
  examSetupView: document.querySelector("#examSetupView"),
  examBankChoices: document.querySelector("#examBankChoices"),
  examSetupStatus: document.querySelector("#examSetupStatus"),
  examSetupStart: document.querySelector("#examSetupStartButton"),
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
  jumpInput: document.querySelector("#jumpQuestion"),
  jumpButton: document.querySelector("#jumpButton"),
  questionNavGrid: document.querySelector("#questionNavGrid"),
  random: document.querySelector("#randomButton"),
  practiceWrong: document.querySelector("#practiceWrongButton"),
  examWrong: document.querySelector("#examWrongButton"),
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
  practiceMode: document.querySelector("#practiceModeButton"),
  examMode: document.querySelector("#examModeButton"),
  examCount: document.querySelector("#examCount"),
  examCountChooser: document.querySelector("#examCountChooser"),
  countLabel: document.querySelector("#countLabel"),
  countUnit: document.querySelector("#countUnit"),
  submitExam: document.querySelector("#submitExamButton"),
  questionNav: document.querySelector("#questionNav"),
  questionNavLegend: document.querySelector("#questionNavLegend"),
  homeView: document.querySelector("#homeView"),
  practiceView: document.querySelector("#practiceView"),
  homePractice: document.querySelector("#homePracticeButton"),
  homeExam: document.querySelector("#homeExamButton"),
  home: document.querySelector("#homeButton"),
  modeSelector: document.querySelector(".mode-selector"),
  practiceViewTitle: document.querySelector("#practiceViewTitle"),
  examHeader: document.querySelector("#examHeader"),
  examHeaderTitle: document.querySelector("#examHeaderTitle"),
  examTimer: document.querySelector("#examTimer"),
  examResult: document.querySelector("#examResult"),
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
  localStorage.setItem("aws-practice-wrong", JSON.stringify([...state.practiceWrongIds]));
  localStorage.setItem("aws-exam-wrong", JSON.stringify([...state.examWrongIds]));
  localStorage.setItem("aws-practice-marked", JSON.stringify([...state.marked]));
}

function isCorrectAnswer(selected, correct) {
  return selected.length === correct.length && selected.every(letter => correct.includes(letter));
}

function currentQuestion() {
  return state.visible[state.index];
}

function currentAnswers() {
  return state.mode === "exam" ? state.examAnswers : state.answers;
}

function currentGrades() {
  return state.mode === "exam" ? state.examGrades : state.grades;
}

function wrongIdsForSource(source) {
  return source === "exam" ? state.examWrongIds : state.practiceWrongIds;
}

function selectedAnswers(question) {
  if (state.mode === "exam") return state.examAnswers.get(question.id) || [];
  if (state.wrongReviewSource && state.wrongReviewReset.has(question.id)) return [];
  return state.answers.get(question.id) || [];
}

function renderQuestionNav() {
  els.questionNavGrid.innerHTML = "";
  state.visible.forEach((question, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "question-nav-button";
    button.textContent = String(index + 1);
    button.setAttribute("aria-label", `前往第 ${index + 1} 題`);
    const selected = selectedAnswers(question);
    const grade = currentGrades().get(question.id);
    const isAnswered = selected.length > 0;
    if (state.mode === "exam" && !state.examSubmitted) {
      button.classList.add(isAnswered ? "answered" : "unanswered");
      button.title = `第 ${index + 1} 題：${isAnswered ? "已作答" : "未作答"}`;
    } else if (state.mode === "exam" && state.examSubmitted) {
      if (!isAnswered) {
        button.classList.add("unanswered");
        button.title = `第 ${index + 1} 題：未作答`;
      } else {
        button.classList.add(grade === "correct" ? "exam-correct" : "exam-wrong");
        button.title = `第 ${index + 1} 題：${grade === "correct" ? "答對" : "答錯"}`;
      }
    } else {
      button.classList.add(isAnswered ? "answered" : "unanswered");
      button.title = `第 ${index + 1} 題：${isAnswered ? "已作答" : "未作答"}`;
    }
    if (index === state.index) {
      button.classList.add("current");
      button.setAttribute("aria-current", "page");
    }
    button.addEventListener("click", () => {
      state.index = index;
      render();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
    els.questionNavGrid.appendChild(button);
  });
  els.questionNavGrid.hidden = state.visible.length === 0;
}

function render() {
  const question = currentQuestion();
  els.questionNav.classList.toggle("exam-nav", state.mode === "exam");
  els.questionNavLegend.textContent = state.mode === "exam"
    ? state.examSubmitted
      ? "綠色答對．紅色答錯．未作答無顏色"
      : "未作答無顏色．綠色已作答"
    : "未作答無顏色．綠色已作答";
  const selectedQuestions = state.questions.filter(question => state.selectedBanks.has(question.bankId));
  const practiceWrongCount = selectedQuestions.filter(question => state.practiceWrongIds.has(question.id)).length;
  const examWrongCount = selectedQuestions.filter(question => state.examWrongIds.has(question.id)).length;
  const wrongCount = selectedQuestions.filter(question =>
    state.practiceWrongIds.has(question.id) || state.examWrongIds.has(question.id)
  ).length;
  const answers = currentAnswers();
  const grades = currentGrades();
  const answeredCount = state.questions.filter(question => answers.has(question.id)).length;
  const examAnsweredCount = state.visible.filter(question => answers.has(question.id)).length;
  els.submitExam.hidden = state.mode !== "exam" || !state.sessionStarted;
  els.submitExam.disabled = state.examSubmitted;
  els.submitExam.textContent = state.examSubmitted ? "已批改完成" : "交卷批改";
  els.practiceWrong.textContent = `練習錯題 ${practiceWrongCount}`;
  els.examWrong.textContent = `模考錯題 ${examWrongCount}`;
  els.practiceWrong.classList.toggle("active", state.wrongReviewSource === "practice");
  els.examWrong.classList.toggle("active", state.wrongReviewSource === "exam");
  els.practiceWrong.setAttribute("aria-pressed", String(state.wrongReviewSource === "practice"));
  els.examWrong.setAttribute("aria-pressed", String(state.wrongReviewSource === "exam"));
  els.questionCount.max = String(state.candidates.length);
  els.startPractice.disabled = state.candidates.length === 0;
  if (state.selectedBanks.size === 0) {
    els.practiceStatus.textContent = "請至少選擇一個題庫範圍";
  } else if (state.sessionStarted) {
    els.practiceStatus.textContent = state.mode === "exam"
      ? state.examSubmitted
        ? `正式考試已交卷，共 ${state.visible.length} 題`
        : `正式考試共 ${state.visible.length} 題，交卷後批改`
      : `本次練習共 ${state.visible.length} 題`;
  } else {
    els.practiceStatus.textContent = `目前可練 ${state.candidates.length} 題，將隨機抽題`;
  }
  if (!question) {
    els.type.textContent = state.wrongReviewSource ? "錯題練習" : "題目";
    els.number.textContent = "";
    els.text.textContent = state.selectedBanks.size === 0
      ? "請先選擇題庫範圍"
      : state.wrongReviewSource ? "目前沒有符合的錯題" : "找不到符合的題目";
    els.options.innerHTML = "";
    els.translation.textContent = "";
    els.counter.textContent = "0 題";
    els.score.textContent = state.mode === "exam"
      ? `已答 ${examAnsweredCount} / ${state.visible.length}`
      : `已答 ${answeredCount}`;
    els.progress.style.width = "0";
    els.grading.hidden = true;
    els.correctAnswer.hidden = true;
    els.prev.disabled = true;
    els.next.disabled = true;
    els.jumpInput.value = "";
    els.jumpInput.max = String(state.visible.length);
    els.jumpInput.disabled = true;
    els.jumpButton.disabled = true;
    els.mark.disabled = true;
    renderQuestionNav();
    return;
  }

  els.jumpInput.max = String(state.visible.length);
  els.jumpInput.value = String(state.index + 1);
  els.jumpInput.disabled = false;
  els.jumpButton.disabled = false;
  els.mark.disabled = false;
  els.counter.textContent = `第 ${state.index + 1} 題 / ${state.visible.length} 題`;
  els.score.textContent = state.mode === "exam"
    ? `已答 ${examAnsweredCount} / ${state.visible.length}`
    : `已答 ${answeredCount} · 錯題 ${wrongCount}`;
  els.progress.style.width = `${((state.index + 1) / state.visible.length) * 100}%`;
  els.type.textContent = question.type;
  els.number.textContent = `${question.bankId} · QUESTION ${String(question.number).padStart(3, "0")}`;
  els.text.textContent = question.translation || question.title;
  els.translation.textContent = question.translation && question.translation !== question.title
    ? `參考原文：${question.title}`
    : "";

  const selected = selectedAnswers(question);
  const grade = grades.get(question.id);
  const showGrade = state.mode === "exam"
    ? state.examSubmitted && Boolean(grade)
    : Boolean(grade) && !state.wrongReviewReset.has(question.id);
  els.options.innerHTML = "";
  for (const option of question.options) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "option";
    if (selected.includes(option.letter)) button.classList.add("selected");
    if (showGrade && question.correctAnswers.includes(option.letter)) button.classList.add("answer-correct");
    else if (showGrade && selected.includes(option.letter)) button.classList.add("answer-incorrect");
    const letter = document.createElement("span");
    letter.className = "option-letter";
    letter.textContent = option.displayLetter || option.letter;
    button.append(letter, createOptionCopy(option));
    button.addEventListener("click", () => chooseAnswer(question, option.letter));
    els.options.appendChild(button);
  }

  const examWaiting = state.mode === "exam" && !state.examSubmitted;
  els.grading.hidden = examWaiting || selected.length === 0;
  els.checkAnswer.hidden = examWaiting || question.type !== "複選題";
  els.checkAnswer.disabled = examWaiting || !question.correctAnswers.length;
  els.checkAnswer.textContent = grade ? "重新檢查" : "送出答案";
  els.gradeStatus.textContent = showGrade
    ? grade === "wrong" ? "答錯了，已加入錯題" : "答對了！"
    : "";
  els.correctAnswer.hidden = !showGrade;
  els.correctAnswer.textContent = showGrade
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
  renderQuestionNav();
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
  if (state.mode === "exam" && state.examSubmitted) return;
  const restartingWrongAnswer = state.mode === "practice"
    && state.wrongReviewSource
    && state.wrongReviewReset.has(question.id);
  state.wrongReviewReset.delete(question.id);
  const multiple = question.type === "複選題";
  const answers = currentAnswers();
  const grades = currentGrades();
  let selected = restartingWrongAnswer ? [] : answers.get(question.id) || [];
  if (multiple) {
    selected = selected.includes(letter)
      ? selected.filter(v => v !== letter)
      : [...selected, letter].sort();
  } else {
    selected = [letter];
  }
  answers.set(question.id, selected);
  grades.delete(question.id);
  if (state.mode === "exam") {
    els.examSetupView.hidden = true;
    document.body.classList.remove("exam-prestart");
    document.body.classList.add("exam-running");
    els.examHeader.hidden = false;
    render();
    return;
  }
  if (!multiple) {
    gradeAnswer(question, selected);
    return;
  }
  saveProgress();
  render();
}

function checkCurrentAnswer() {
  const question = currentQuestion();
  const answers = currentAnswers();
  if (!question || !(answers.get(question.id) || []).length) return;
  gradeAnswer(question, answers.get(question.id));
}

function gradeAnswer(question, selected) {
  const grade = isCorrectAnswer(selected, question.correctAnswers) ? "correct" : "wrong";
  currentGrades().set(question.id, grade);
  const wrongIds = wrongIdsForSource(state.wrongReviewSource || "practice");
  if (grade === "wrong") wrongIds.add(question.id);
  else wrongIds.delete(question.id);
  if (state.wrongReviewSource && grade === "correct") {
    state.wrongReviewIds.delete(question.id);
  }
  saveProgress();
  render();
}

function updateVisible() {
  const keyword = els.search.value.trim().toLowerCase();
  state.candidates = state.questions.filter(question => {
    const matchesBank = state.selectedBanks.has(question.bankId);
    const matchesSearch = !keyword ||
      question.title.toLowerCase().includes(keyword) ||
      question.translation.toLowerCase().includes(keyword) ||
      question.options.some(option => option.text.toLowerCase().includes(keyword));
    const matchesWrong = !state.wrongReviewSource || state.wrongReviewIds.has(question.id);
    return matchesBank && matchesSearch && matchesWrong;
  });
  state.visible = [...state.candidates];
  state.sessionStarted = false;
  state.index = 0;
  if (els.examSetupStatus) {
    const available = state.candidates.length;
    els.examSetupStatus.textContent = available
      ? `已選 ${available} 題可用`
      : "請至少選擇一個題庫範圍";
    els.examSetupStart.disabled = available === 0;
  }

  render();
}

function toggleWrongReview(source) {
  if (state.wrongReviewSource === source) {
    state.wrongReviewSource = null;
    state.wrongReviewIds.clear();
    state.wrongReviewReset.clear();
  } else {
    state.wrongReviewSource = source;
    const sourceWrongIds = wrongIdsForSource(source);
    state.wrongReviewIds = new Set(
      state.questions
        .filter(question => state.selectedBanks.has(question.bankId)
          && sourceWrongIds.has(question.id))
        .map(question => question.id)
    );
    state.wrongReviewReset = new Set(state.wrongReviewIds);
  }
  els.search.value = "";
  updateVisible();
}

function startPractice() {
  const requestedCount = state.mode === "exam"
    ? Number(els.examCount.value)
    : Number(els.questionCount.value);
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
  state.examSubmitted = false;
  if (state.mode === "exam") {
    state.examAnswers = new Map();
    state.examGrades = new Map();
  }
  els.examResult.hidden = true;
  if (state.mode === "exam") {
    els.examSetupView.hidden = true;
    document.body.classList.remove("exam-prestart");
    document.body.classList.add("exam-running");
    els.examHeader.hidden = false;
    els.examCountChooser.hidden = true;
    els.countLabel.hidden = true;
    els.startPractice.hidden = true;
    els.bankSelector.hidden = true;
    els.progressWrap.hidden = false;
    els.questionCard.hidden = false;
    els.navigation.hidden = false;
    els.jumpControl.hidden = true;
    els.questionNav.hidden = false;
    els.examHeaderTitle.textContent = `${requestedCount} 題正式考試`;
    state.examSecondsLeft = 2700;
    startExamTimer();
  } else {
    els.countLabel.hidden = false;
    els.startPractice.hidden = false;
  }
  els.practiceStatus.textContent = state.mode === "exam"
    ? `正式考試共 ${state.visible.length} 題，交卷後批改`
    : `本次練習共 ${state.visible.length} 題`;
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

function jumpToQuestion() {
  const target = Number(els.jumpInput.value);
  if (!Number.isInteger(target) || target < 1 || target > state.visible.length) {
    els.practiceStatus.textContent = `請輸入 1 到 ${state.visible.length} 的題號`;
    els.jumpInput.focus();
    return;
  }
  state.index = target - 1;
  render();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function submitExam() {
  if (state.mode !== "exam" || !state.sessionStarted) return;
  let correctCount = 0;
  state.visible.forEach(question => {
    const selected = state.examAnswers.get(question.id) || [];
    const grade = isCorrectAnswer(selected, question.correctAnswers) ? "correct" : "wrong";
    state.examGrades.set(question.id, grade);
    if (grade === "wrong") state.examWrongIds.add(question.id);
    else state.examWrongIds.delete(question.id);
    if (grade === "correct") correctCount++;
  });
  state.examSubmitted = true;
  saveProgress();
  stopExamTimer();
  const total = state.visible.length;
  const wrongCount = total - correctCount;
  const percentage = total ? Math.round(correctCount / total * 100) : 0;
  els.examResult.hidden = false;
  els.examResult.innerHTML =
    `<strong>${percentage} 分</strong><span>答對 ${correctCount} / ${total} 題　答錯 ${wrongCount} 題</span>`;
  els.examHeaderTitle.textContent = "考試已交卷";
  render();
  els.practiceStatus.textContent = `交卷完成：答對 ${correctCount} 題 / 共 ${state.visible.length} 題`;
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function openPractice(mode) {
  els.homeView.hidden = true;
  els.practiceView.hidden = false;
  setMode(mode);
  els.modeSelector.hidden = true;
  els.practiceViewTitle.textContent = mode === "exam" ? "正式考試" : "分題庫練習";
  els.examHeader.hidden = mode !== "exam";
  if (mode !== "exam") stopExamTimer();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function formatExamTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
}

function stopExamTimer() {
  if (state.examTimerId) {
    clearInterval(state.examTimerId);
    state.examTimerId = null;
  }
}

function startExamTimer() {
  stopExamTimer();
  els.examTimer.textContent = formatExamTime(state.examSecondsLeft);
  state.examTimerId = setInterval(() => {
    if (state.examSubmitted) return;
    state.examSecondsLeft = Math.max(0, state.examSecondsLeft - 1);
    els.examTimer.textContent = formatExamTime(state.examSecondsLeft);
    if (state.examSecondsLeft === 0) submitExam();
  }, 1000);
}

function showHome() {
  els.homeView.hidden = false;
  els.practiceView.hidden = true;
  els.examSetupView.hidden = true;
  els.examResult.hidden = true;
  state.mode = "practice";
  state.sessionStarted = false;
  state.examSubmitted = false;
  state.visible = [];
  document.body.classList.remove("exam-prestart", "exam-running");
  els.modeSelector.hidden = false;
  els.examHeader.hidden = true;
  els.bankSelector.hidden = false;
  els.toolbar.hidden = false;
  els.progressWrap.hidden = false;
  els.questionCard.hidden = false;
  els.navigation.hidden = false;
  els.jumpControl.hidden = false;
  els.questionNav.hidden = false;
  document.body.classList.remove("exam-layout");
  stopExamTimer();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function setMode(mode) {
  state.mode = mode;
  state.examSubmitted = false;
  state.sessionStarted = false;
  state.visible = [];
  els.examResult.hidden = true;
  const exam = mode === "exam";
  if (exam) {
    state.wrongReviewSource = null;
    state.wrongReviewIds.clear();
    state.wrongReviewReset.clear();
  }
  els.practiceMode.classList.toggle("active", !exam);
  els.examMode.classList.toggle("active", exam);
  els.practiceMode.setAttribute("aria-pressed", String(!exam));
  els.examMode.setAttribute("aria-pressed", String(exam));
  els.questionCount.hidden = exam;
  els.examCount.hidden = !exam;
  els.examCountChooser.hidden = !exam;
  els.countUnit.hidden = exam;
  els.countLabel.textContent = exam ? "考試題數" : "本次題數";
  els.startPractice.textContent = exam ? "開始考試" : "開始練習";
  els.startPractice.hidden = false;
  els.countLabel.hidden = false;
  els.examHeader.hidden = exam;
  document.body.classList.toggle("exam-layout", exam);
  document.body.classList.toggle("exam-prestart", exam);
  document.body.classList.remove("exam-running");
  els.examHeaderTitle.textContent = exam ? "考試準備中" : "練習模式";
  els.bankSelector.hidden = false;
  els.toolbar.hidden = exam;
  els.jumpInput.closest(".jump-control").hidden = exam;
  els.questionNav.classList.toggle("exam-nav", exam);
  if (exam) {
    els.examSetupView.hidden = false;
    els.practiceSettings.hidden = true;
    els.bankSelector.hidden = true;
    els.progressWrap.hidden = true;
    els.questionCard.hidden = true;
    els.navigation.hidden = true;
    els.jumpControl.hidden = true;
    els.questionNav.hidden = true;
    updateExamSetup();
  } else {
    els.examSetupView.hidden = true;
    els.practiceSettings.hidden = false;
    els.progressWrap.hidden = false;
    els.questionCard.hidden = false;
    els.navigation.hidden = false;
    els.jumpControl.hidden = false;
    els.questionNav.hidden = false;
  }
  updateVisible();
}

els.prev.addEventListener("click", () => {
  if (state.index > 0) { state.index--; render(); window.scrollTo({ top: 0, behavior: "smooth" }); }
});
els.next.addEventListener("click", () => {
  if (state.index < state.visible.length - 1) { state.index++; render(); window.scrollTo({ top: 0, behavior: "smooth" }); }
});
els.jumpButton.addEventListener("click", jumpToQuestion);
els.jumpInput.addEventListener("keydown", event => {
  if (event.key === "Enter") jumpToQuestion();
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
els.practiceWrong.addEventListener("click", () => toggleWrongReview("practice"));
els.examWrong.addEventListener("click", () => toggleWrongReview("exam"));
els.startPractice.addEventListener("click", startPractice);
els.questionCount.addEventListener("keydown", event => {
  if (event.key === "Enter") startPractice();
});
els.checkAnswer.addEventListener("click", checkCurrentAnswer);
els.submitExam.addEventListener("click", submitExam);
els.practiceMode.addEventListener("click", () => setMode("practice"));
els.examMode.addEventListener("click", () => setMode("exam"));
els.examCountChooser.addEventListener("click", event => {
  const button = event.target.closest(".exam-count-button");
  if (!button) return;
  els.examCount.value = button.dataset.count;
  els.examCountChooser.querySelectorAll(".exam-count-button").forEach(option => {
    const active = option === button;
    option.classList.toggle("active", active);
    option.setAttribute("aria-pressed", String(active));
  });
});
els.examBankChoices.addEventListener("change", updateExamSetup);
els.examSetupView.addEventListener("click", event => {
  const button = event.target.closest(".exam-count-card");
  if (!button) return;
  els.examCount.value = button.dataset.count;
  els.examSetupView.querySelectorAll(".exam-count-card").forEach(option => {
    const active = option === button;
    option.classList.toggle("active", active);
    option.setAttribute("aria-pressed", String(active));
  });
});
els.examSetupStart.addEventListener("click", () => {
  startPractice();
});

function updateExamSetup() {
  state.selectedBanks = new Set(
    [...els.examBankChoices.querySelectorAll("input:checked")].map(input => input.value)
  );
  updateVisible();
  const available = state.candidates.length;
  els.examSetupStatus.textContent = available
    ? `已選 ${available} 題可用`
    : "請至少選擇一個題庫範圍";
  els.examSetupStart.disabled = available === 0;
}
els.homePractice.addEventListener("click", () => openPractice("practice"));
els.homeExam.addEventListener("click", () => openPractice("exam"));
els.home.addEventListener("click", showHome);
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
  }
  if (localStorage.getItem("aws-practice-wrong") === null) {
    state.grades.forEach((grade, questionId) => {
      if (grade === "wrong") state.practiceWrongIds.add(questionId);
    });
  }
  saveProgress();
  updateVisible();
}).catch(error => {
    els.text.textContent = "題庫或翻譯載入失敗";
    els.translation.textContent = error.message + "，請確認 question-banks.json 位於網站資料夾中。";
  });
