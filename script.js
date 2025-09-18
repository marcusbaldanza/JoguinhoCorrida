window.onload = function() {
    // --- SETUP INICIAL ---
    const canvas = document.getElementById('gameCanvas');
    const ctx = canvas.getContext('2d');
    const h1 = document.querySelector('h1');
    const currentLevelEl = document.getElementById('currentLevel');
    const levelTimeEl = document.getElementById('levelTime');
    const totalTimeEl = document.getElementById('totalTime');
    const endGameScreenEl = document.getElementById('endGameScreen');
    const finalTimeEl = document.getElementById('finalTime');
    const restartButton = document.getElementById('restartButton');
    const scoreForm = document.getElementById('scoreForm');
    const playerNameInput = document.getElementById('playerName');
    const leaderboardScreen = document.getElementById('leaderboardScreen');
    const leaderboardList = document.getElementById('leaderboardList');
    const playAgainFromLeaderboardButton = document.getElementById('playAgainFromLeaderboardButton');
    const penaltyCountEl = document.getElementById('penaltyCount');
    const submitScoreButton = document.getElementById('submitScoreButton');

    // --- CONFIGURAÇÃO DO RANKING ONLINE (JSONBIN.IO) ---
    const JSONBIN_API_KEY = '$2a$10$ijIDXOStIv4MILwJuGppvuuGWjZwuD43v6m3UcH6UCef95XRMwrXS';
    const JSONBIN_BIN_ID = '68cc20e7ae596e708ff3055e';
    const JSONBIN_URL = `https://api.jsonbin.io/v3/b/${JSONBIN_BIN_ID}`;

    // --- PALETAS DE CORES POR FASE ---
    const levelPalettes = [
        { player: "#00ffff", walls: "#00ffff", obstacles: "#ff00ff", endZoneBase: "0, 255, 0", backgroundGrid: "rgba(0, 255, 255, 0.1)", flash: "rgba(255, 0, 255, 0.5)", uiGlow: "#00ffff" },
        { player: "#ffff00", walls: "#ff8c00", obstacles: "#ff4500", endZoneBase: "0, 255, 255", backgroundGrid: "rgba(255, 140, 0, 0.15)", flash: "rgba(255, 69, 0, 0.5)", uiGlow: "#ff8c00" },
        { player: "#ffffff", walls: "#7cfc00", obstacles: "#00ff00", endZoneBase: "255, 0, 255", backgroundGrid: "rgba(124, 252, 0, 0.15)", flash: "rgba(124, 252, 0, 0.5)", uiGlow: "#7cfc00" },
        { player: "#f0f8ff", walls: "#9370db", obstacles: "#eeff00", endZoneBase: "255, 255, 0", backgroundGrid: "rgba(147, 112, 219, 0.15)", flash: "rgba(75, 0, 130, 0.5)", uiGlow: "#9370db" },
        { player: "#ffffff", walls: "#ff0000", obstacles: "#b22222", endZoneBase: "0, 255, 255", backgroundGrid: "rgba(255, 0, 0, 0.2)", flash: "rgba(255, 255, 255, 0.4)", uiGlow: "#ff0000" }
    ];
    let activePalette = {};

    // --- VARIÁVEIS DO JOGO E EFEITOS ---
    let player = { x: 50, y: 50, width: 10, height: 10, speed: 4, color: "#00ffff" };
    let keys = {};
    let currentLevel = 0;
    const MAX_LEVELS = 5;
    let totalTime = 0;
    let levelStartTime;
    let animationFrameId;
    let gameState = "playing";
    let currentTrack = {};
    let penaltyCount = 0;
    let screenFlashTime = 0;
    let particles = [];

    // --- SISTEMA DE PARTÍCULAS ---
    function emitParticles(x, y, color) {
        for (let i = 0; i < 3; i++) {
            particles.push({
                x: x + player.width / 2,
                y: y + player.height / 2,
                life: 20,
                size: Math.random() * 2 + 1,
                vx: (Math.random() - 0.5) * 1.5,
                vy: (Math.random() - 0.5) * 1.5,
                color: color,
            });
        }
    }

    function updateAndDrawParticles() {
        for (let i = particles.length - 1; i >= 0; i--) {
            let p = particles[i];
            p.x += p.vx;
            p.y += p.vy;
            p.life--;
            p.size *= 0.96;
            if (p.life <= 0) {
                particles.splice(i, 1);
            } else {
                ctx.globalAlpha = p.life / 20;
                ctx.fillStyle = p.color;
                ctx.shadowColor = p.color;
                ctx.shadowBlur = 5;
                ctx.fillRect(p.x, p.y, p.size, p.size);
                ctx.globalAlpha = 1.0;
            }
        }
        ctx.shadowBlur = 0;
    }

    // --- GERAÇÃO DE FASES "JUSTO POR DESIGN" ---
    function generateProceduralTrack(level) {
        const difficulty = level + 1;
        const cellSize = 50 - difficulty * 3;
        const cols = Math.floor(canvas.width / cellSize);
        const rows = Math.floor(canvas.height / cellSize);

        let grid = Array(rows).fill(null).map(() => Array(cols).fill(1));
        let pathCoords = [];
        let plazaCenters = [];

        let currentX = 0;
        let startY = Math.floor(rows / 2);
        let currentY = startY;
        while (currentX < cols) {
            grid[currentY][currentX] = 0;
            pathCoords.push({ x: currentX, y: currentY });
            if (currentX < cols - 1) {
                const direction = Math.random();
                if (direction < 0.7) currentX++;
                else if (direction < 0.85 && currentY > 1) currentY--;
                else if (currentY < rows - 2) currentY++;
            } else {
                currentX++;
            }
        }
        const endY = currentY;

        const plazaCount = 3 + difficulty;
        for (let i = 0; i < plazaCount; i++) {
            const pathIndex = Math.floor(Math.random() * (pathCoords.length - 4)) + 2;
            const center = pathCoords[pathIndex];
            plazaCenters.push(center);
            for (let dy = -1; dy <= 1; dy++) {
                for (let dx = -1; dx <= 1; dx++) {
                    const nx = center.x + dx;
                    const ny = center.y + dy;
                    if (grid[ny] && grid[ny][nx] !== undefined) {
                        grid[ny][nx] = 0;
                    }
                }
            }
        }

        let obstacles = [];
        for (const center of plazaCenters) {
            if (Math.random() < 0.2) continue;
            const obstacleSize = 8;
            const moveType = Math.random() < 0.5 ? "vertical" : "horizontal";
            const originX = center.x * cellSize + (cellSize - obstacleSize) / 2;
            const originY = center.y * cellSize + (cellSize - obstacleSize) / 2;
            obstacles.push({
                x: originX, y: originY, width: obstacleSize, height: obstacleSize,
                color: levelPalettes[level].obstacles,
                originX: originX, originY: originY, moveType: moveType,
                speed: 1 + difficulty * 0.3, range: cellSize,
                origin: moveType === "vertical" ? (center.y - 1) * cellSize : (center.x - 1) * cellSize,
                initialPhase: Math.random() * 200,
            });
        }

        let walls = [];
        for (let y = 0; y < rows; y++) {
            for (let x = 0; x < cols; x++) {
                if (grid[y][x] === 1) {
                    walls.push({ x: x * cellSize, y: y * cellSize, width: cellSize, height: cellSize });
                }
            }
        }

        return {
            start: { x: cellSize / 2, y: startY * cellSize + cellSize / 2 },
            end: { x: (cols - 1) * cellSize, y: endY * cellSize, width: cellSize, height: cellSize },
            walls: walls, obstacles: obstacles,
        };
    }

    // --- LÓGICA DE CONTROLE DO JOGO ---
    function loadLevel(levelIndex) {
        if (levelIndex >= MAX_LEVELS) {
            endGame();
            return;
        }

        activePalette = levelPalettes[levelIndex];
        player.color = activePalette.player;

        const glowColor = activePalette.uiGlow;
        canvas.style.borderColor = glowColor;
        canvas.style.boxShadow = `0 0 15px ${glowColor}, inset 0 0 10px ${glowColor}33`;
        h1.style.textShadow = `0 0 5px ${glowColor}, 0 0 10px ${glowColor}`;

        currentTrack = generateProceduralTrack(levelIndex);
        player.x = currentTrack.start.x;
        player.y = currentTrack.start.y;
        currentLevel = levelIndex;
        levelStartTime = performance.now();
        gameState = "playing";

        currentLevelEl.textContent = `${currentLevel + 1} de ${MAX_LEVELS}`;
        levelTimeEl.textContent = "0.000";
    }

    function startGame() {
        totalTime = 0;
        currentLevel = 0;
        penaltyCount = 0;
        penaltyCountEl.textContent = penaltyCount;
        playerNameInput.value = "";
        endGameScreenEl.classList.remove("visible");
        leaderboardScreen.classList.remove("visible");
        loadLevel(0);
        if (animationFrameId) cancelAnimationFrame(animationFrameId);
        gameLoop();
    }

    function endGame() {
        gameState = "gameComplete";
        cancelAnimationFrame(animationFrameId);
        finalTimeEl.textContent = totalTime.toFixed(3);
        endGameScreenEl.classList.add("visible");
        playerNameInput.focus();
        submitScoreButton.disabled = true;
    }

    // --- FUNÇÕES ASSÍNCRONAS PARA O RANKING ONLINE ---
    async function fetchLeaderboard() {
        try {
            const response = await fetch(`${JSONBIN_URL}/latest`, {
                method: "GET",
                headers: { "X-Master-Key": JSONBIN_API_KEY },
            });
            if (!response.ok) {
                console.error("Erro ao buscar o ranking:", response.statusText);
                return [];
            }
            const data = await response.json();
            return data.record.scores || [];
        } catch (error) {
            console.error("Erro de rede ao buscar o ranking:", error);
            return [];
        }
    }

    async function updateLeaderboard(scores) {
        try {
            const response = await fetch(JSONBIN_URL, {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                    "X-Master-Key": JSONBIN_API_KEY,
                },
                body: JSON.stringify({ scores: scores }),
            });
            return response.ok;
        } catch (error) {
            console.error("Erro de rede ao salvar o ranking:", error);
            return false;
        }
    }

    function displayLeaderboard(scores, highlightScore) {
        leaderboardList.innerHTML = "";
        scores.forEach((score, index) => {
            const li = document.createElement("li");
            const rankInfo = document.createElement("span");
            rankInfo.className = "rank-info";
            const medalSpan = document.createElement("span");
            medalSpan.className = "medal";

            if (index === 0) { medalSpan.textContent = "🥇"; medalSpan.classList.add("gold"); }
            else if (index === 1) { medalSpan.textContent = "🥈"; medalSpan.classList.add("silver"); }
            else if (index === 2) { medalSpan.textContent = "🥉"; medalSpan.classList.add("bronze"); }
            else { medalSpan.textContent = `${index + 1}.`; }

            rankInfo.appendChild(medalSpan);
            rankInfo.append(score.name);

            const penaltyInfo = document.createElement("span");
            penaltyInfo.className = "penalty-info";
            penaltyInfo.textContent = `${score.penalties !== undefined ? score.penalties : 0} P`;

            const timeInfo = document.createElement("span");
            timeInfo.className = "time-info";
            timeInfo.textContent = score.time.toFixed(3) + "s";

            li.appendChild(rankInfo);
            li.appendChild(penaltyInfo);
            li.appendChild(timeInfo);

            if (highlightScore && score.name === highlightScore.name && score.time === highlightScore.time) {
                li.style.background = "rgba(0, 255, 255, 0.2)";
                li.style.borderRadius = "5px";
            }
            leaderboardList.appendChild(li);
        });
        endGameScreenEl.classList.remove("visible");
        leaderboardScreen.classList.add("visible");
    }

    async function saveAndShowLeaderboard(name, time) {
        submitScoreButton.disabled = true;
        submitScoreButton.textContent = "SALVANDO...";

        const newScore = { name, time, penalties: penaltyCount };

        const scores = await fetchLeaderboard();
        scores.push(newScore);
        scores.sort((a, b) => a.time - b.time);
        const top100 = scores.slice(0, 100);

        const success = await updateLeaderboard(top100);

        if (success) {
            displayLeaderboard(top100, newScore);
        } else {
            alert("Houve um erro ao salvar sua pontuação. Tente novamente.");
        }
        submitScoreButton.textContent = "SALVAR NO RANKING";
    }

    // --- FÍSICA E ATUALIZAÇÕES ---
    function checkCollision(rect1, rect2) {
        return (
            rect1.x < rect2.x + rect2.width &&
            rect1.x + rect1.width > rect2.x &&
            rect1.y < rect2.y + rect2.height &&
            rect1.y + rect1.height > rect2.y
        );
    }

    function updateObstacles() {
        if (!currentTrack.obstacles) return;
        const time = (performance.now() - levelStartTime) / 16.67;
        for (const obstacle of currentTrack.obstacles) {
            const cycleTime = (2 * obstacle.range) / obstacle.speed;
            if (cycleTime <= 0) continue;
            const phase = (time + obstacle.initialPhase) % cycleTime;
            let currentPos;
            if (phase <= cycleTime / 2) {
                currentPos = obstacle.origin + phase * obstacle.speed;
            } else {
                currentPos = (obstacle.origin + obstacle.range) - (phase - cycleTime / 2) * obstacle.speed;
            }
            if (obstacle.moveType === "vertical") {
                obstacle.y = currentPos;
            } else {
                obstacle.x = currentPos;
            }
        }
    }

    function update() {
        if (gameState !== "playing") return;
        updateObstacles();
        const prevPos = { x: player.x, y: player.y };

        let moved = false;
        if (keys["w"] || keys["ArrowUp"]) { player.y -= player.speed; moved = true; }
        if (keys["s"] || keys["ArrowDown"]) { player.y += player.speed; moved = true; }
        if (keys["a"] || keys["ArrowLeft"]) { player.x -= player.speed; moved = true; }
        if (keys["d"] || keys["ArrowRight"]) { player.x += player.speed; moved = true; }

        if (moved) {
            emitParticles(prevPos.x, prevPos.y, player.color);
        }

        let collision = false;
        if (player.x < 0 || player.x + player.width > canvas.width || player.y < 0 || player.y + player.height > canvas.height) {
            collision = true;
        } else {
            for (const wall of currentTrack.walls) {
                if (checkCollision(player, wall)) {
                    collision = true;
                    break;
                }
            }
        }
        if (collision) {
            player.x = prevPos.x;
            player.y = prevPos.y;
        }

        for (const obstacle of currentTrack.obstacles) {
            if (checkCollision(player, obstacle)) {
                totalTime += 1;
                penaltyCount++;
                screenFlashTime = 20;
                totalTimeEl.textContent = totalTime.toFixed(3);
                penaltyCountEl.textContent = penaltyCount;
                player.x = currentTrack.start.x;
                player.y = currentTrack.start.y;
            }
        }

        if (checkCollision(player, currentTrack.end)) {
            const levelTime = (performance.now() - levelStartTime) / 1000;
            totalTime += levelTime;
            totalTimeEl.textContent = totalTime.toFixed(3);
            loadLevel(currentLevel + 1);
        }

        const elapsed = (performance.now() - levelStartTime) / 1000;
        levelTimeEl.textContent = elapsed.toFixed(3);
    }

    // --- RENDERIZAÇÃO ---
    function draw() {
        ctx.fillStyle = "#000";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.strokeStyle = activePalette.backgroundGrid;
        ctx.lineWidth = 1;

        for (let x = 0; x < canvas.width; x += 20) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, canvas.height);
            ctx.stroke();
        }
        for (let y = 0; y < canvas.height; y += 20) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(canvas.width, y);
            ctx.stroke();
        }

        if (!currentTrack.walls) return;

        const pulse = Math.abs(Math.sin(performance.now() / 400));
        ctx.fillStyle = `rgba(${activePalette.endZoneBase}, ${0.4 + pulse * 0.4})`;
        ctx.shadowColor = `rgba(${activePalette.endZoneBase}, 1)`;
        ctx.shadowBlur = 15;
        ctx.fillRect(currentTrack.end.x, currentTrack.end.y, currentTrack.end.width, currentTrack.end.height);
        
        ctx.fillStyle = activePalette.walls;
        ctx.shadowColor = activePalette.walls;
        ctx.shadowBlur = 10;
        for (const wall of currentTrack.walls) {
            ctx.fillRect(wall.x, wall.y, wall.width, wall.height);
        }
        
        updateAndDrawParticles();

        for (const obstacle of currentTrack.obstacles) {
            ctx.fillStyle = obstacle.color;
            ctx.shadowColor = obstacle.color;
            ctx.shadowBlur = 15;
            ctx.fillRect(obstacle.x, obstacle.y, obstacle.width, obstacle.height);
        }
        
        ctx.fillStyle = player.color;
        ctx.shadowColor = player.color;
        ctx.shadowBlur = 15;
        ctx.fillRect(player.x, player.y, player.width, player.height);
        ctx.shadowBlur = 0;

        if (screenFlashTime > 0) {
            ctx.globalAlpha = screenFlashTime / 30;
            ctx.fillStyle = activePalette.flash;
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.globalAlpha = 1.0;
            screenFlashTime--;
        }
    }

    // --- LOOP PRINCIPAL E EVENTOS ---
    function gameLoop() {
        update();
        draw();
        animationFrameId = requestAnimationFrame(gameLoop);
    }

    window.addEventListener("keydown", (e) => {
        keys[e.key] = true;
    });

    window.addEventListener("keyup", (e) => {
        keys[e.key] = false;
    });

    restartButton.addEventListener("click", startGame);
    playAgainFromLeaderboardButton.addEventListener("click", startGame);

    scoreForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const playerName = playerNameInput.value.trim();
        if (playerName) {
            saveAndShowLeaderboard(playerName, totalTime);
        }
    });

    playerNameInput.addEventListener("input", () => {
        submitScoreButton.disabled = playerNameInput.value.trim().length === 0;
    });

    // --- INICIA O JOGO ---
    startGame();
};