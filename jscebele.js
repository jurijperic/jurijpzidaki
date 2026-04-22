const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const scoreDisplay = document.getElementById("score");
const timerDisplay = document.getElementById("timer");
const scoreTopDisplay = document.getElementById("score-top");
const timerTopDisplay = document.getElementById("timer-top");

const bestScoreDisplay = document.getElementById("best-score");
const bestTimeDisplay = document.getElementById("best-time");
const lastScoreDisplay = document.getElementById("last-score");
const lastTimeDisplay = document.getElementById("last-time");

const startBtn = document.getElementById("start-btn");
const pauseBtn = document.getElementById("pause-btn");
const restartBtn = document.getElementById("restart-btn");
const instructionsBtn = document.getElementById("instructions-btn");
const resetRecordsBtn = document.getElementById("reset-records-btn");
const difficultySelect = document.getElementById("difficultySelect");

const beeImg = new Image();
beeImg.src = "cebela.png";

const honeyImg = new Image();
honeyImg.src = "med.png";

const pinkImg = new Image();
pinkImg.src = "roza.png";

let score = 0;
let timeElapsed = 0;
let timerInterval = null;
let gameRunning = false;
let gamePaused = false;
let animationId = null;

const beeMaxWidth = 76;
const beeMaxHeight = 76;
const beeHitScale = 0.68;
let beeX = canvas.width / 2;
let beeY = canvas.height - 95;
let dx = 3.8;
let dy = -3.8;
let speedBoostLevel = 0;

const paddleMaxWidth = 270;
const paddleMaxHeight = 74;
let paddleCenterX = canvas.width / 2;
const paddleY = canvas.height - 70;
let rightPressed = false;
let leftPressed = false;
const paddleSpeed = 8;

let currentDifficulty = "srednje";

function getRowCount() {
    if (currentDifficulty === "lahko") return 3;
    if (currentDifficulty === "tezko") return 7;
    return 5;
}

const brickColumnCount = 8;
const maxBrickRows = 7;
const brickGapY = 3;
const brickTop = 8;
const brickBottomMargin = 18;
const honeyHitScale = 0.5;
const brickSidePadding = 8;
const minBrickGapX = 3;
let bricks = [];

const STORAGE_KEYS = {
    bestScore: "bricks_best_score",
    bestTime: "bricks_best_time",
    lastScore: "bricks_last_score",
    lastTime: "bricks_last_time"
};

function updateScoreDisplays() {
    scoreDisplay.textContent = score;
    scoreTopDisplay.textContent = score;
}

function updateTimerDisplays() {
    timerDisplay.textContent = timeElapsed;
    timerTopDisplay.textContent = timeElapsed;
}

function loadRecords() {
    const bestScore = localStorage.getItem(STORAGE_KEYS.bestScore) || 0;
    const bestTime = localStorage.getItem(STORAGE_KEYS.bestTime);
    const lastScore = localStorage.getItem(STORAGE_KEYS.lastScore) || 0;
    const lastTime = localStorage.getItem(STORAGE_KEYS.lastTime) || 0;

    bestScoreDisplay.textContent = bestScore;
    bestTimeDisplay.textContent = bestTime !== null ? bestTime + " s" : "-";
    lastScoreDisplay.textContent = lastScore;
    lastTimeDisplay.textContent = lastTime + " s";
}

function saveGameStats(isWin) {
    localStorage.setItem(STORAGE_KEYS.lastScore, score);
    localStorage.setItem(STORAGE_KEYS.lastTime, timeElapsed);

    const currentBestScore = parseInt(localStorage.getItem(STORAGE_KEYS.bestScore)) || 0;
    const currentBestTime = localStorage.getItem(STORAGE_KEYS.bestTime);

    if (score > currentBestScore) {
        localStorage.setItem(STORAGE_KEYS.bestScore, score);
    }

    if (isWin) {
        if (currentBestTime === null || timeElapsed < parseInt(currentBestTime, 10)) {
            localStorage.setItem(STORAGE_KEYS.bestTime, timeElapsed);
        }
    }

    loadRecords();
}

function resetRecords() {
    localStorage.removeItem(STORAGE_KEYS.bestScore);
    localStorage.removeItem(STORAGE_KEYS.bestTime);
    localStorage.removeItem(STORAGE_KEYS.lastScore);
    localStorage.removeItem(STORAGE_KEYS.lastTime);
    loadRecords();
}

function initBricks() {
    bricks = [];
    const rows = getRowCount();

    for (let c = 0; c < brickColumnCount; c++) {
        bricks[c] = [];
        for (let r = 0; r < rows; r++) {
            bricks[c][r] = { status: 1 };
        }
    }
}

function getContainedRect(img, boxX, boxY, maxWidth, maxHeight, fallbackWidth = maxWidth, fallbackHeight = maxHeight) {
    if (img.complete && img.naturalWidth && img.naturalHeight) {
        const scale = Math.min(maxWidth / img.naturalWidth, maxHeight / img.naturalHeight);
        const width = img.naturalWidth * scale;
        const height = img.naturalHeight * scale;
        const x = boxX + (maxWidth - width) / 2;
        const y = boxY + (maxHeight - height) / 2;
        return { x, y, width, height };
    }

    return { x: boxX, y: boxY, width: fallbackWidth, height: fallbackHeight };
}

function getBeeDrawRectAt(cx, cy) {
    return getContainedRect(
        beeImg,
        cx - beeMaxWidth / 2,
        cy - beeMaxHeight / 2,
        beeMaxWidth,
        beeMaxHeight,
        beeMaxWidth,
        beeMaxHeight
    );
}

function getBeeHitRectAt(cx, cy) {
    const drawRect = getBeeDrawRectAt(cx, cy);
    const hitWidth = drawRect.width * beeHitScale;
    const hitHeight = drawRect.height * beeHitScale;

    return {
        x: drawRect.x + (drawRect.width - hitWidth) / 2,
        y: drawRect.y + (drawRect.height - hitHeight) / 2,
        width: hitWidth,
        height: hitHeight
    };
}

function getPaddleDrawRectAt(centerX) {
    return getContainedRect(
        pinkImg,
        centerX - paddleMaxWidth / 2,
        paddleY,
        paddleMaxWidth,
        paddleMaxHeight,
        paddleMaxWidth,
        paddleMaxHeight
    );
}

function getPaddleRectAt(centerX) {
    const drawRect = getPaddleDrawRectAt(centerX);

    const hitWidth = drawRect.width * 0.72;
    const hitHeight = drawRect.height * 0.55;

    return {
        x: drawRect.x + (drawRect.width - hitWidth) / 2,
        y: drawRect.y + (drawRect.height - hitHeight) / 2 + 8,
        width: hitWidth,
        height: hitHeight
    };
}

function getPaddleRect() {
    return getPaddleRectAt(paddleCenterX);
}

function rectsOverlap(a, b) {
    return (
        a.x < b.x + b.width &&
        a.x + a.width > b.x &&
        a.y < b.y + b.height &&
        a.y + a.height > b.y
    );
}

function drawRectImage(img, rect, fallbackColor) {
    if (img.complete && img.naturalWidth) {
        ctx.drawImage(img, rect.x, rect.y, rect.width, rect.height);
    } else {
        ctx.fillStyle = fallbackColor;
        ctx.fillRect(rect.x, rect.y, rect.width, rect.height);
    }
}

function updateBrickRects() {
    const rows = getRowCount();
    let drawWidth, drawHeight, gapX;

    if (honeyImg.complete && honeyImg.naturalWidth && honeyImg.naturalHeight) {
        const availW = canvas.width - brickSidePadding * 2 - (brickColumnCount - 1) * minBrickGapX;
        const availH = paddleY - brickTop - brickBottomMargin - (maxBrickRows - 1) * brickGapY;

        const fixedScale = Math.min(
            availW / (brickColumnCount * honeyImg.naturalWidth),
            availH / (maxBrickRows * honeyImg.naturalHeight)
        );

        drawWidth = honeyImg.naturalWidth * fixedScale;
        drawHeight = honeyImg.naturalHeight * fixedScale;
        gapX = Math.max(
            minBrickGapX,
            (canvas.width - brickSidePadding * 2 - brickColumnCount * drawWidth) / (brickColumnCount - 1)
        );
    } else {
        drawWidth = 40;
        drawHeight = 20;
        gapX = Math.max(
            minBrickGapX,
            (canvas.width - brickSidePadding * 2 - brickColumnCount * drawWidth) / (brickColumnCount - 1)
        );
    }

    const startX = brickSidePadding;

    for (let c = 0; c < brickColumnCount; c++) {
        for (let r = 0; r < rows; r++) {
            const brick = bricks[c][r];
            if (!brick || brick.status !== 1) continue;

            brick.drawX = startX + c * (drawWidth + gapX);
            brick.drawY = brickTop + r * (drawHeight + brickGapY);
            brick.drawWidth = drawWidth;
            brick.drawHeight = drawHeight;
            brick.width = drawWidth * honeyHitScale;
            brick.height = drawHeight * honeyHitScale;
            brick.x = brick.drawX + (drawWidth - brick.width) / 2;
            brick.y = brick.drawY + (drawHeight - brick.height) / 2;
        }
    }
}

function drawBricks() {
    const rows = getRowCount();

    for (let c = 0; c < brickColumnCount; c++) {
        for (let r = 0; r < rows; r++) {
            const brick = bricks[c][r];
            if (brick && brick.status === 1) {
                drawRectImage(
                    honeyImg,
                    { x: brick.drawX, y: brick.drawY, width: brick.drawWidth, height: brick.drawHeight },
                    "#f39c12"
                );
            }
        }
    }
}

function drawBee() {
    const rect = getBeeDrawRectAt(beeX, beeY);
    drawRectImage(beeImg, rect, "#f1c40f");
}

function drawPaddle() {
    const rect = getPaddleDrawRectAt(paddleCenterX);
    drawRectImage(pinkImg, rect, "pink");
}

function updateBeeSpeedByScore() {
    if (currentDifficulty === "lahko") return;

    const newBoostLevel = Math.floor(score / 100);
    while (speedBoostLevel < newBoostLevel) {
        dx *= 2;
        dy *= 2;
        speedBoostLevel++;
    }
}

document.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") rightPressed = true;
    else if (e.key === "ArrowLeft") leftPressed = true;
});

document.addEventListener("keyup", (e) => {
    if (e.key === "ArrowRight") rightPressed = false;
    else if (e.key === "ArrowLeft") leftPressed = false;
});

function collisionDetection() {
    const beeRect = getBeeHitRectAt(beeX, beeY);
    const rows = getRowCount();

    for (let c = 0; c < brickColumnCount; c++) {
        for (let r = 0; r < rows; r++) {
            const brick = bricks[c][r];
            if (brick && brick.status === 1 && rectsOverlap(beeRect, brick)) {
                brick.status = 0;
                dy = -dy;
                score += 10;
                updateScoreDisplays();
                updateBeeSpeedByScore();

                if (score === rows * brickColumnCount * 10) {
                    endGame(true);
                }
                return;
            }
        }
    }
}

function updatePaddle() {
    if (rightPressed) {
        paddleCenterX += paddleSpeed;
    } else if (leftPressed) {
        paddleCenterX -= paddleSpeed;
    }

    const rect = getPaddleRect();
    const halfW = rect.width / 2;
    paddleCenterX = Math.max(halfW, Math.min(canvas.width - halfW, paddleCenterX));
}

function draw() {
    if (!gameRunning || gamePaused) return;

    updatePaddle();
    updateBrickRects();

    const mb = getBeeHitRectAt(beeX + dx, beeY + dy);

    if (mb.x <= 0 || mb.x + mb.width >= canvas.width) {
        dx = -dx;
    }

    if (mb.y <= 0) {
        dy = -dy;
    }

    const pr = getPaddleRect();

    if (dy > 0 && rectsOverlap(mb, pr)) {
        dy = -Math.abs(dy);
        dx += (mb.x + mb.width / 2 - (pr.x + pr.width / 2)) * 0.03;
    } else if (mb.y + mb.height >= canvas.height) {
        endGame(false);
        return;
    }

    beeX += dx;
    beeY += dy;

    collisionDetection();

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawBricks();
    drawBee();
    drawPaddle();

    animationId = requestAnimationFrame(draw);
}

function startTimer() {
    clearInterval(timerInterval);
    timerInterval = setInterval(() => {
        if (gameRunning && !gamePaused) {
            timeElapsed++;
            updateTimerDisplays();
        }
    }, 1000);
}

function resetGameState() {
    score = 0;
    timeElapsed = 0;
    speedBoostLevel = 0;
    beeX = canvas.width / 2;
    beeY = canvas.height - 95;
    dx = 3.8;
    dy = -3.8;
    paddleCenterX = canvas.width / 2;
    rightPressed = false;
    leftPressed = false;

    updateScoreDisplays();
    updateTimerDisplays();
    initBricks();
    updateBrickRects();

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawBricks();
    drawBee();
    drawPaddle();
}

function startGame() {
    if (gameRunning && !gamePaused) return;

    if (!gameRunning) resetGameState();

    gameRunning = true;
    gamePaused = false;
    startBtn.disabled = true;
    pauseBtn.disabled = false;

    startTimer();
    draw();
}

function pauseGame() {
    if (!gameRunning) return;

    gamePaused = !gamePaused;
    pauseBtn.textContent = gamePaused ? "Nadaljuj" : "Pavza";

    if (gamePaused) {
        cancelAnimationFrame(animationId);
    } else {
        draw();
    }
}

function restartGame() {
    cancelAnimationFrame(animationId);
    clearInterval(timerInterval);
    gameRunning = false;
    gamePaused = false;
    startBtn.disabled = false;
    pauseBtn.disabled = true;
    pauseBtn.textContent = "Pavza";
    resetGameState();
}

function endGame(isWin) {
    gameRunning = false;
    gamePaused = false;
    cancelAnimationFrame(animationId);
    clearInterval(timerInterval);
    startBtn.disabled = false;
    pauseBtn.disabled = true;
    pauseBtn.textContent = "Pavza";
    saveGameStats(isWin);

    if (isWin) {
        Swal.fire({
            title: 'ZMAGA',
            html: `
                <div style="font-size: 1.2rem; color: #ffe082;">
                    Odlično! Uspešno si razbil vse panje.<br><br>
                    Točke: <b>${score}</b><br>
                    Čas: <b>${timeElapsed} s</b>
                </div>
            `,
            icon: 'success',
            background: '#f39c12',
            color: '#ffe082',
            confirmButtonColor: '#8f5214',
            confirmButtonText: 'Igraj še enkrat',
            showClass: { popup: 'animate__animated animate__zoomIn' },
            hideClass: { popup: 'animate__animated animate__fadeOutUp' }
        });
    } else {
        Swal.fire({
            title: 'PORAZ',
            html: `
                <div style="font-size: 1.2rem; color: #ffe082;">
                    Več sreče prihodnjič!<br><br>
                    Zbrane točke: <b>${score}</b><br>
                    Čas: <b>${timeElapsed} s</b>
                </div>
            `,
            icon: 'error',
            background: '#f39c12',
            color: '#ffe082',
            confirmButtonColor: '#8f5214',
            confirmButtonText: 'Poskusi znova',
            showClass: { popup: 'animate__animated animate__shakeX' },
            hideClass: { popup: 'animate__animated animate__fadeOutDown' }
        });
    }
}

function showInstructions() {
    Swal.fire({
        icon: "info",
        title: "Navodila igre",
        html: "Cilj igre je, da s čebelo razbiješ vse panje.<br><br><b>←</b> levo, <b>→</b> desno<br><br>Hitrost se podvoji na vsakih 100 točk (srednje/težko).",
        confirmButtonText: "V redu",
        confirmButtonColor: "#f1c40f"
    });
}

difficultySelect.addEventListener("change", () => {
    currentDifficulty = difficultySelect.value;
    restartGame();
});

beeImg.onload = resetGameState;
honeyImg.onload = resetGameState;
pinkImg.onload = resetGameState;

loadRecords();

startBtn.addEventListener("click", startGame);
pauseBtn.addEventListener("click", pauseGame);
restartBtn.addEventListener("click", restartGame);
instructionsBtn.addEventListener("click", showInstructions);
resetRecordsBtn.addEventListener("click", resetRecords);