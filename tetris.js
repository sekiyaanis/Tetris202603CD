// ===== 定数 =====
const COLS = 10;
const ROWS = 20;
const BLOCK = 30;

const COLORS = [
  null,
  '#00f0f0', // I - シアン
  '#f0a000', // O - オレンジ
  '#a000f0', // T - 紫
  '#00f000', // S - 緑
  '#f00000', // Z - 赤
  '#0000f0', // J - 青
  '#f0f000', // L - 黄
];

// テトリミノの形状定義（4x4グリッド）
const TETROMINOES = [
  null,
  // I
  [
    [0,0,0,0],
    [1,1,1,1],
    [0,0,0,0],
    [0,0,0,0],
  ],
  // O
  [
    [0,0,0,0],
    [0,2,2,0],
    [0,2,2,0],
    [0,0,0,0],
  ],
  // T
  [
    [0,0,0,0],
    [0,3,0,0],
    [3,3,3,0],
    [0,0,0,0],
  ],
  // S
  [
    [0,0,0,0],
    [0,4,4,0],
    [4,4,0,0],
    [0,0,0,0],
  ],
  // Z
  [
    [0,0,0,0],
    [5,5,0,0],
    [0,5,5,0],
    [0,0,0,0],
  ],
  // J
  [
    [0,0,0,0],
    [6,0,0,0],
    [6,6,6,0],
    [0,0,0,0],
  ],
  // L
  [
    [0,0,0,0],
    [0,0,7,0],
    [7,7,7,0],
    [0,0,0,0],
  ],
];

const SCORES_PER_LINE = [0, 100, 300, 500, 800];

// ===== ゲーム状態 =====
const boardCanvas = document.getElementById('board');
const ctx = boardCanvas.getContext('2d');
const nextCanvas = document.getElementById('next-canvas');
const nctx = nextCanvas.getContext('2d');

let board, currentPiece, nextPiece;
let score, level, lines;
let dropInterval, dropTimer;
let gameRunning, paused;

// ===== ユーティリティ =====
function createBoard() {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(0));
}

function randomPiece() {
  const type = Math.floor(Math.random() * 7) + 1;
  return {
    type,
    matrix: TETROMINOES[type].map(row => [...row]),
    x: 3,
    y: 0,
  };
}

function rotate(matrix) {
  const n = matrix.length;
  const result = Array.from({ length: n }, () => Array(n).fill(0));
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      result[c][n - 1 - r] = matrix[r][c];
    }
  }
  return result;
}

function isValid(piece, dx = 0, dy = 0, mat = null) {
  const m = mat || piece.matrix;
  for (let r = 0; r < m.length; r++) {
    for (let c = 0; c < m[r].length; c++) {
      if (!m[r][c]) continue;
      const nx = piece.x + c + dx;
      const ny = piece.y + r + dy;
      if (nx < 0 || nx >= COLS || ny >= ROWS) return false;
      if (ny >= 0 && board[ny][nx]) return false;
    }
  }
  return true;
}

// ===== 描画 =====
function drawBlock(context, x, y, colorIndex, alpha = 1) {
  if (!colorIndex) return;
  const color = COLORS[colorIndex];
  context.globalAlpha = alpha;
  context.fillStyle = color;
  context.fillRect(x * BLOCK + 1, y * BLOCK + 1, BLOCK - 2, BLOCK - 2);

  // ハイライト
  context.fillStyle = 'rgba(255,255,255,0.25)';
  context.fillRect(x * BLOCK + 1, y * BLOCK + 1, BLOCK - 2, 6);
  context.fillRect(x * BLOCK + 1, y * BLOCK + 1, 6, BLOCK - 2);

  // シャドウ
  context.fillStyle = 'rgba(0,0,0,0.3)';
  context.fillRect(x * BLOCK + 1, y * BLOCK + BLOCK - 7, BLOCK - 2, 6);
  context.fillRect(x * BLOCK + BLOCK - 7, y * BLOCK + 1, 6, BLOCK - 2);

  context.globalAlpha = 1;
}

function drawBoard() {
  ctx.clearRect(0, 0, boardCanvas.width, boardCanvas.height);

  // グリッド線
  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 1;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      ctx.strokeRect(c * BLOCK, r * BLOCK, BLOCK, BLOCK);
    }
  }

  // ボード上のブロック
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      drawBlock(ctx, c, r, board[r][c]);
    }
  }
}

function getGhostY() {
  let dy = 0;
  while (isValid(currentPiece, 0, dy + 1)) dy++;
  return currentPiece.y + dy;
}

function drawPiece(piece, context = ctx, offsetX = 0, offsetY = 0) {
  piece.matrix.forEach((row, r) => {
    row.forEach((val, c) => {
      if (val) drawBlock(context, piece.x + c + offsetX, piece.y + r + offsetY, val);
    });
  });
}

function drawGhost() {
  const ghostY = getGhostY();
  currentPiece.matrix.forEach((row, r) => {
    row.forEach((val, c) => {
      if (val) {
        const gx = (currentPiece.x + c) * BLOCK + 1;
        const gy = (ghostY + r) * BLOCK + 1;
        ctx.strokeStyle = COLORS[val];
        ctx.lineWidth = 1.5;
        ctx.globalAlpha = 0.4;
        ctx.strokeRect(gx, gy, BLOCK - 2, BLOCK - 2);
        ctx.globalAlpha = 1;
      }
    });
  });
}

function drawNext() {
  nctx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
  const m = nextPiece.matrix;
  // 中央に表示
  const offsetX = Math.floor((4 - m[0].length) / 2);
  const offsetY = Math.floor((4 - m.length) / 2);
  m.forEach((row, r) => {
    row.forEach((val, c) => {
      if (val) {
        const px = (c + offsetX) * BLOCK;
        const py = (r + offsetY) * BLOCK;
        nctx.fillStyle = COLORS[val];
        nctx.fillRect(px + 1, py + 1, BLOCK - 2, BLOCK - 2);
        nctx.fillStyle = 'rgba(255,255,255,0.2)';
        nctx.fillRect(px + 1, py + 1, BLOCK - 2, 5);
      }
    });
  });
}

function render() {
  drawBoard();
  if (currentPiece) {
    drawGhost();
    drawPiece(currentPiece);
  }
  drawNext();
}

// ===== ゲームロジック =====
function lockPiece() {
  currentPiece.matrix.forEach((row, r) => {
    row.forEach((val, c) => {
      if (val) {
        const ny = currentPiece.y + r;
        const nx = currentPiece.x + c;
        if (ny >= 0) board[ny][nx] = val;
      }
    });
  });
  clearLines();
  spawnPiece();
}

function clearLines() {
  let cleared = 0;
  for (let r = ROWS - 1; r >= 0; r--) {
    if (board[r].every(v => v !== 0)) {
      board.splice(r, 1);
      board.unshift(Array(COLS).fill(0));
      cleared++;
      r++; // 同じ行を再チェック
    }
  }
  if (cleared > 0) {
    lines += cleared;
    score += SCORES_PER_LINE[cleared] * level;
    level = Math.floor(lines / 10) + 1;
    updateHUD();
    resetDropTimer();
  }
}

function spawnPiece() {
  currentPiece = nextPiece;
  nextPiece = randomPiece();
  if (!isValid(currentPiece)) {
    endGame();
  }
}

function moveLeft() {
  if (isValid(currentPiece, -1, 0)) currentPiece.x--;
}

function moveRight() {
  if (isValid(currentPiece, 1, 0)) currentPiece.x++;
}

function softDrop() {
  if (isValid(currentPiece, 0, 1)) {
    currentPiece.y++;
    score += 1;
    updateHUD();
  } else {
    lockPiece();
  }
}

function hardDrop() {
  let dropped = 0;
  while (isValid(currentPiece, 0, 1)) {
    currentPiece.y++;
    dropped++;
  }
  score += dropped * 2;
  updateHUD();
  lockPiece();
}

function rotatePiece() {
  const rotated = rotate(currentPiece.matrix);
  // Wall kick: 通常位置 → 左1 → 右1 → 左2 → 右2
  const kicks = [0, -1, 1, -2, 2];
  for (const kick of kicks) {
    if (isValid(currentPiece, kick, 0, rotated)) {
      currentPiece.matrix = rotated;
      currentPiece.x += kick;
      return;
    }
  }
}

// ===== タイマー =====
function getDropInterval() {
  // レベルが上がるほど速く（最速約0.1秒）
  return Math.max(100, 1000 - (level - 1) * 90);
}

function resetDropTimer() {
  clearInterval(dropTimer);
  dropTimer = setInterval(() => {
    if (!paused && gameRunning) {
      if (isValid(currentPiece, 0, 1)) {
        currentPiece.y++;
      } else {
        lockPiece();
      }
    }
  }, getDropInterval());
}

// ===== HUD =====
function updateHUD() {
  document.getElementById('score-display').textContent = score.toLocaleString();
  document.getElementById('level-display').textContent = level;
  document.getElementById('lines-display').textContent = lines;
}

// ===== ゲーム制御 =====
function startGame() {
  board = createBoard();
  score = 0;
  level = 1;
  lines = 0;
  paused = false;
  gameRunning = true;
  nextPiece = randomPiece();
  spawnPiece();
  updateHUD();
  hideMessage();
  resetDropTimer();
  requestAnimationFrame(gameLoop);
}

function endGame() {
  gameRunning = false;
  clearInterval(dropTimer);
  document.getElementById('final-score').textContent = score.toLocaleString();
  document.getElementById('message-title').textContent = 'GAME OVER';
  document.getElementById('message-body').innerHTML = `スコア: <span id="final-score">${score.toLocaleString()}</span>`;
  showMessage();
}

function togglePause() {
  if (!gameRunning) return;
  paused = !paused;
  if (paused) {
    document.getElementById('message-title').textContent = 'PAUSE';
    document.getElementById('message-body').textContent = 'P キーで再開';
    document.getElementById('restart-btn').style.display = 'none';
    showMessage();
  } else {
    document.getElementById('restart-btn').style.display = '';
    hideMessage();
  }
}

function showMessage() {
  document.getElementById('message').style.display = 'block';
}

function hideMessage() {
  document.getElementById('restart-btn').style.display = '';
  document.getElementById('message').style.display = 'none';
}

// ===== メインループ =====
let lastTime = 0;
function gameLoop(timestamp) {
  if (!gameRunning) return;
  render();
  requestAnimationFrame(gameLoop);
}

// ===== キーボード操作 =====
document.addEventListener('keydown', e => {
  if (!gameRunning) return;

  switch (e.key) {
    case 'ArrowLeft':
      e.preventDefault();
      if (!paused) moveLeft();
      break;
    case 'ArrowRight':
      e.preventDefault();
      if (!paused) moveRight();
      break;
    case 'ArrowDown':
      e.preventDefault();
      if (!paused) softDrop();
      break;
    case 'ArrowUp':
    case 'z':
    case 'Z':
      e.preventDefault();
      if (!paused) rotatePiece();
      break;
    case ' ':
      e.preventDefault();
      if (!paused) hardDrop();
      break;
    case 'p':
    case 'P':
      togglePause();
      break;
  }
});

document.getElementById('restart-btn').addEventListener('click', startGame);

// ===== 起動 =====
startGame();
