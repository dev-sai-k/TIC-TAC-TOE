(() => {
  "use strict";

  const WIN_COMBOS = [
    [0, 1, 2],
    [3, 4, 5],
    [6, 7, 8],
    [0, 3, 6],
    [1, 4, 7],
    [2, 5, 8],
    [0, 4, 8],
    [2, 4, 6],
  ];

  // Centers of each cell in the 300x300 SVG overlay coordinate space
  const CELL_CENTERS = [
    { x: 46, y: 46 },
    { x: 150, y: 46 },
    { x: 254, y: 46 },
    { x: 46, y: 150 },
    { x: 150, y: 150 },
    { x: 254, y: 150 },
    { x: 46, y: 254 },
    { x: 150, y: 254 },
    { x: 254, y: 254 },
  ];

  const state = {
    board: Array(9).fill(null),
    currentTurn: "X",
    mode: "ai", // "ai" | "pvp"
    difficulty: "hard", // "easy" | "medium" | "hard"
    humanSide: "X",
    isGameOver: false,
    isAiThinking: false,
    soundEnabled: true,
    scores: { X: 0, O: 0, draw: 0 },
    aiTimerId: null,
  };

  const elements = {
    cells: Array.from(document.querySelectorAll(".cell")),
    modeBtns: Array.from(document.querySelectorAll(".seg-btn")),
    sideBtns: Array.from(document.querySelectorAll(".mini-btn")),
    aiOptions: document.getElementById("aiOptions"),
    difficultySelect: document.getElementById("difficultySelect"),
    soundToggle: document.getElementById("soundToggle"),
    statusBanner: document.getElementById("statusBanner"),
    scoreX: document.getElementById("scoreX"),
    scoreO: document.getElementById("scoreO"),
    scoreDraw: document.getElementById("scoreDraw"),
    labelX: document.getElementById("labelX"),
    labelO: document.getElementById("labelO"),
    cardX: document.getElementById("cardX"),
    cardO: document.getElementById("cardO"),
    winLine: document.getElementById("winLine"),
    newRoundBtn: document.getElementById("newRoundBtn"),
    resetScoresBtn: document.getElementById("resetScoresBtn"),
  };

  let audioCtx = null;

  function playTone(freq, duration = 0.08, type = "sine", delay = 0) {
    if (!state.soundEnabled) return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;

    if (!audioCtx) {
      audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }

    const startTime = audioCtx.currentTime + delay;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.08, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration);
  }

  function playMoveSound(mark) {
    playTone(mark === "X" ? 440 : 340, 0.07, "triangle");
  }

  function playWinSound() {
    playTone(523.25, 0.1, "triangle", 0);
    playTone(659.25, 0.1, "triangle", 0.09);
    playTone(783.99, 0.18, "triangle", 0.18);
  }

  function playDrawSound() {
    playTone(300, 0.1, "sine", 0);
    playTone(260, 0.14, "sine", 0.1);
  }

  function getAiSide() {
    return state.humanSide === "X" ? "O" : "X";
  }

  function createMarkSvg(mark) {
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("viewBox", "0 0 100 100");
    svg.setAttribute("aria-hidden", "true");
    svg.classList.add("mark", mark === "X" ? "mark-x" : "mark-o");

    if (mark === "X") {
      const l1 = document.createElementNS(svgNS, "line");
      l1.setAttribute("x1", "20");
      l1.setAttribute("y1", "20");
      l1.setAttribute("x2", "80");
      l1.setAttribute("y2", "80");

      const l2 = document.createElementNS(svgNS, "line");
      l2.setAttribute("x1", "80");
      l2.setAttribute("y1", "20");
      l2.setAttribute("x2", "20");
      l2.setAttribute("y2", "80");

      svg.append(l1, l2);
    } else {
      const circle = document.createElementNS(svgNS, "circle");
      circle.setAttribute("cx", "50");
      circle.setAttribute("cy", "50");
      circle.setAttribute("r", "32");
      svg.appendChild(circle);
    }

    return svg;
  }

  function findWinner(board) {
    for (const combo of WIN_COMBOS) {
      const [a, b, c] = combo;
      if (board[a] && board[a] === board[b] && board[a] === board[c]) {
        return { winner: board[a], combo };
      }
    }
    return null;
  }

  function getEmptyIndices(board) {
    const empty = [];
    for (let i = 0; i < board.length; i++) {
      if (board[i] === null) empty.push(i);
    }
    return empty;
  }

  function minimax(board, depth, isMaximizing, aiMark, humanMark, alpha, beta) {
    const result = findWinner(board);
    if (result) {
      return result.winner === aiMark ? 10 - depth : depth - 10;
    }
    const empty = getEmptyIndices(board);
    if (empty.length === 0) return 0;

    if (isMaximizing) {
      let best = -Infinity;
      for (const idx of empty) {
        board[idx] = aiMark;
        const score = minimax(board, depth + 1, false, aiMark, humanMark, alpha, beta);
        board[idx] = null;
        best = Math.max(best, score);
        alpha = Math.max(alpha, best);
        if (beta <= alpha) break;
      }
      return best;
    }

    let best = Infinity;
    for (const idx of empty) {
      board[idx] = humanMark;
      const score = minimax(board, depth + 1, true, aiMark, humanMark, alpha, beta);
      board[idx] = null;
      best = Math.min(best, score);
      beta = Math.min(beta, best);
      if (beta <= alpha) break;
    }
    return best;
  }

  function pickBestAiMove(board, aiMark) {
    const humanMark = aiMark === "X" ? "O" : "X";
    const empty = getEmptyIndices(board);

    // First move shortcut: center or corner keeps games snappy and varied
    if (empty.length === 9) {
      const openings = [0, 2, 4, 6, 8];
      return openings[Math.floor(Math.random() * openings.length)];
    }

    let bestScore = -Infinity;
    let bestMoves = [];

    for (const idx of empty) {
      board[idx] = aiMark;
      const score = minimax(board, 0, false, aiMark, humanMark, -Infinity, Infinity);
      board[idx] = null;

      if (score > bestScore) {
        bestScore = score;
        bestMoves = [idx];
      } else if (score === bestScore) {
        bestMoves.push(idx);
      }
    }

    return bestMoves[Math.floor(Math.random() * bestMoves.length)];
  }

  function chooseAiMove() {
    const empty = getEmptyIndices(state.board);
    if (empty.length === 0) return -1;

    if (state.difficulty === "easy") {
      return empty[Math.floor(Math.random() * empty.length)];
    }

    if (state.difficulty === "medium" && Math.random() < 0.4) {
      return empty[Math.floor(Math.random() * empty.length)];
    }

    return pickBestAiMove([...state.board], getAiSide());
  }

  function drawWinLine(combo) {
    const start = CELL_CENTERS[combo[0]];
    const end = CELL_CENTERS[combo[2]];
    const length = Math.hypot(end.x - start.x, end.y - start.y);

    const line = elements.winLine;
    line.setAttribute("x1", String(start.x));
    line.setAttribute("y1", String(start.y));
    line.setAttribute("x2", String(end.x));
    line.setAttribute("y2", String(end.y));
    line.style.strokeDasharray = String(length);
    line.style.strokeDashoffset = String(length);
    line.classList.remove("visible");

    // Force layout before triggering transition
    void line.getBoundingClientRect();
    line.classList.add("visible");
    line.style.strokeDashoffset = "0";
  }

  function clearWinLine() {
    const line = elements.winLine;
    line.classList.remove("visible");
    line.style.strokeDasharray = "";
    line.style.strokeDashoffset = "";
  }

  function updateScoreLabels() {
    if (state.mode === "pvp") {
      elements.labelX.textContent = "Player X";
      elements.labelO.textContent = "Player O";
    } else if (state.humanSide === "X") {
      elements.labelX.textContent = "You (X)";
      elements.labelO.textContent = "CPU (O)";
    } else {
      elements.labelX.textContent = "CPU (X)";
      elements.labelO.textContent = "You (O)";
    }

    elements.scoreX.textContent = String(state.scores.X);
    elements.scoreO.textContent = String(state.scores.O);
    elements.scoreDraw.textContent = String(state.scores.draw);
  }

  function updateTurnIndicators() {
    elements.cardX.classList.toggle("active-turn", !state.isGameOver && state.currentTurn === "X");
    elements.cardO.classList.toggle("active-turn", !state.isGameOver && state.currentTurn === "O");
  }

  function setStatus(html, variant = "") {
    elements.statusBanner.innerHTML = html;
    elements.statusBanner.className = "status-banner" + (variant ? ` ${variant}` : "");
  }

  function updateTurnStatus() {
    if (state.mode === "pvp") {
      setStatus(`Player <strong>${state.currentTurn}</strong>'s turn`);
    } else if (state.currentTurn === state.humanSide) {
      setStatus(`Your turn &mdash; place <strong>${state.humanSide}</strong>`);
    } else {
      setStatus(`Computer (<strong>${getAiSide()}</strong>) is thinking...`);
    }
    updateTurnIndicators();
  }

  function renderCell(index, mark) {
    const cell = elements.cells[index];
    const row = Math.floor(index / 3) + 1;
    const col = (index % 3) + 1;
    cell.innerHTML = "";

    if (mark) {
      cell.appendChild(createMarkSvg(mark));
      cell.disabled = true;
      cell.setAttribute("aria-label", `Row ${row}, Column ${col}, ${mark}`);
    } else {
      cell.disabled = false;
      cell.setAttribute("aria-label", `Row ${row}, Column ${col}, empty`);
    }
  }

  function finishGame(result) {
    state.isGameOver = true;
    state.isAiThinking = false;
    elements.cells.forEach((cell) => {
      cell.disabled = true;
    });

    if (result) {
      const { winner, combo } = result;
      state.scores[winner] += 1;
      combo.forEach((idx) => elements.cells[idx].classList.add("win-cell"));
      drawWinLine(combo);
      playWinSound();

      let msg = `Player <strong>${winner}</strong> wins!`;
      if (state.mode === "ai") {
        msg = winner === state.humanSide ? "You win!" : "Computer wins!";
      }
      setStatus(msg, winner === "X" ? "win-x" : "win-o");
    } else {
      state.scores.draw += 1;
      playDrawSound();
      setStatus("It's a draw!", "draw");
    }

    updateScoreLabels();
    updateTurnIndicators();
  }

  function placeMark(index) {
    if (state.isGameOver || state.board[index] !== null) return;

    const mark = state.currentTurn;
    state.board[index] = mark;
    renderCell(index, mark);
    playMoveSound(mark);

    const winResult = findWinner(state.board);
    if (winResult) {
      finishGame(winResult);
      return;
    }

    if (getEmptyIndices(state.board).length === 0) {
      finishGame(null);
      return;
    }

    state.currentTurn = mark === "X" ? "O" : "X";
    updateTurnStatus();
    maybeTriggerAiTurn();
  }

  function maybeTriggerAiTurn() {
    if (state.mode !== "ai" || state.isGameOver) return;
    if (state.currentTurn !== getAiSide()) return;

    state.isAiThinking = true;
    state.aiTimerId = window.setTimeout(() => {
      state.aiTimerId = null;
      state.isAiThinking = false;
      const move = chooseAiMove();
      if (move !== -1) {
        placeMark(move);
      }
    }, 320);
  }

  function startNewRound() {
    if (state.aiTimerId !== null) {
      clearTimeout(state.aiTimerId);
      state.aiTimerId = null;
    }
    state.board = Array(9).fill(null);
    state.currentTurn = "X";
    state.isGameOver = false;
    state.isAiThinking = false;

    clearWinLine();
    elements.cells.forEach((cell, idx) => {
      cell.classList.remove("win-cell");
      renderCell(idx, null);
    });

    updateScoreLabels();
    updateTurnStatus();
    maybeTriggerAiTurn();
  }

  function resetScores() {
    state.scores = { X: 0, O: 0, draw: 0 };
    startNewRound();
  }

  // Event listeners
  elements.cells.forEach((cell) => {
    cell.addEventListener("click", () => {
      if (state.isAiThinking) return;
      if (state.mode === "ai" && state.currentTurn !== state.humanSide) return;
      const index = Number(cell.dataset.index);
      placeMark(index);
    });
  });

  elements.modeBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextMode = btn.dataset.mode;
      if (nextMode === state.mode) return;
      state.mode = nextMode;
      elements.modeBtns.forEach((b) => b.classList.toggle("active", b === btn));
      elements.aiOptions.classList.toggle("hidden", state.mode !== "ai");
      resetScores();
    });
  });

  elements.sideBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextSide = btn.dataset.side;
      if (nextSide === state.humanSide) return;
      state.humanSide = nextSide;
      elements.sideBtns.forEach((b) => b.classList.toggle("active", b === btn));
      resetScores();
    });
  });

  elements.difficultySelect.addEventListener("change", (e) => {
    state.difficulty = e.target.value;
    startNewRound();
  });

  elements.soundToggle.addEventListener("click", () => {
    state.soundEnabled = !state.soundEnabled;
    elements.soundToggle.setAttribute("aria-pressed", String(state.soundEnabled));
    elements.soundToggle.title = state.soundEnabled ? "Sound On" : "Sound Off";
  });

  elements.newRoundBtn.addEventListener("click", startNewRound);
  elements.resetScoresBtn.addEventListener("click", resetScores);

  // Initialize
  startNewRound();
})();
