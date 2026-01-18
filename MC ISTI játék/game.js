const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
canvas.width = 800; canvas.height = 300;

// --- JÁTÉK ÁLLAPOTOK ÉS MENTÉS ---
let gameOver = false, gameStarted = false, score = 0;
let highScore = localStorage.getItem("istiRunHighScore") || 0;
let totalMoney = parseInt(localStorage.getItem("istiTotalMoney")) || 0;
let ownedSkins = JSON.parse(localStorage.getItem("istiSkins")) || { 
    glasses: false, chain: false, crown: false, hat: false, aura: false, glow: false 
};

// --- HANGOK ---
const coinSound = new Audio("https://actions.google.com/sounds/v1/foley/coins_clinking_on_counter.ogg");

let obstacleTimer = 0, coinTimer = 0, comboCount = 0, comboMultiplier = 1;
let baseSpeed = 4, accelRate = 0.0005, spawnRate = 100, difficultyLabel = "", lastLevel = 'normal';

const gravity = 0.5, groundY = 220, ceilingY = 20;
const playerImg = new Image(); playerImg.src = "player.jpg";

const player = {
    x: 80, y: groundY, width: 50, height: 50, yVel: 0, jumpCount: 0,
    jump() { if (this.jumpCount < 2) { this.yVel = -13; this.jumpCount++; } },
    update() {
        this.yVel += gravity; this.y += this.yVel;
        if (this.y < ceilingY) { this.y = ceilingY; this.yVel = 0; }
        if (this.y > groundY) { this.y = groundY; this.yVel = 0; this.jumpCount = 0; }
    },
    draw() {
        // --- EXTRA VIZUÁLIS EFFEKTEK ---
        if (ownedSkins.glow) { ctx.shadowBlur = 20; ctx.shadowColor = "#f1c40f"; }
        if (ownedSkins.aura) {
            ctx.fillStyle = "rgba(255, 69, 0, 0.4)"; ctx.beginPath();
            ctx.arc(this.x + 25, this.y + 25, 40, 0, Math.PI*2); ctx.fill();
        }

        // Karakter rajzolása
        if (playerImg.complete && playerImg.naturalWidth !== 0) {
            ctx.drawImage(playerImg, this.x, this.y, this.width, this.height);
        } else {
            ctx.fillStyle = "#f1c40f"; ctx.fillRect(this.x, this.y, this.width, this.height);
        }
        
        ctx.shadowBlur = 0;
        ctx.textAlign = "center";

        // --- SKINEK (Kiegészítők) ---
        if (ownedSkins.glasses) {
            ctx.fillStyle = "black";
            ctx.fillRect(this.x + 8, this.y + 12, 15, 8); 
            ctx.fillRect(this.x + 27, this.y + 12, 15, 8);
            ctx.fillRect(this.x + 23, this.y + 14, 4, 2);
        }
        if (ownedSkins.hat) {
            ctx.fillStyle = "#222";
            ctx.fillRect(this.x + 5, this.y - 10, 40, 5); 
            ctx.fillRect(this.x + 10, this.y - 35, 30, 25);
        }
        if (ownedSkins.crown) { ctx.font = "30px Arial"; ctx.fillText("👑", this.x + 25, this.y - 5); }
        if (ownedSkins.chain) { ctx.font = "20px Arial"; ctx.fillText("⛓️", this.x + 25, this.y + 45); }
    }
};

let obstacles = [], coins = [], floatingTexts = [];

// --- BOLT KEZELÉS ---
function updateShopUI() {
    document.getElementById("balance-display").innerText = `Pénzed: ${totalMoney.toLocaleString()}$`;
    for (let skin in ownedSkins) {
        let btn = document.getElementById("btn-" + skin);
        if (btn && ownedSkins[skin]) { 
            btn.innerText = "MEGVÉVE"; 
            btn.className = "bought";
            btn.disabled = true;
        }
    }
}

function buySkin(skinId, price) {
    if (ownedSkins[skinId]) return;
    if (totalMoney >= price) {
        totalMoney -= price; 
        ownedSkins[skinId] = true;
        saveAll(); 
        updateShopUI();
        addChatSpecial(`🛍️ VÁSÁROLVA: ${skinId.toUpperCase()}!`);
    } else {
        addChatSpecial("❌ NINCS ELÉG PÉNZED, BOHÓC!");
    }
}

function saveAll() {
    localStorage.setItem("istiTotalMoney", totalMoney);
    localStorage.setItem("istiSkins", JSON.stringify(ownedSkins));
    localStorage.setItem("istiRunHighScore", highScore);
}

// --- JÁTÉKMENET LOGIKA ---
function setDifficulty(level) {
    lastLevel = level;
    if (level === 'easy') { baseSpeed = 3.5; spawnRate = 140; difficultyLabel = "Könnyű"; }
    else if (level === 'normal') { baseSpeed = 5; spawnRate = 95; difficultyLabel = "Normál"; }
    else { baseSpeed = 7; spawnRate = 65; difficultyLabel = "Nehéz"; }
    resetGame(); gameStarted = true;
}

function resetGame() {
    gameOver = false; score = 0; obstacles = []; coins = []; floatingTexts = [];
    player.y = groundY; comboCount = 0; comboMultiplier = 1;
}

function updateGame() {
    if (!gameStarted || gameOver) return;
    score += 1 * comboMultiplier;
    let currentSpeed = baseSpeed + (score * accelRate);
    player.update();

    obstacleTimer++;
    if (obstacleTimer > Math.max(spawnRate - (score * 0.005), 40)) {
        obstacles.push({ x: canvas.width, y: groundY + 10, width: 25, height: 40 });
        obstacleTimer = 0;
    }

    obstacles.forEach(o => {
        o.x -= currentSpeed;
        if (player.x < o.x + o.width && player.x + player.width > o.x && player.y < o.y + o.height && player.y + player.height > o.y) {
            gameOver = true; 
            if (score > highScore) highScore = Math.floor(score);
            saveAll();
        }
    });

    coinTimer++;
    if (coinTimer > 400) {
        let canSpawn = true;
        obstacles.forEach(o => { if (Math.abs(o.x - canvas.width) < 150) canSpawn = false; });
        if (canSpawn) coins.push({ x: canvas.width, y: Math.random() > 0.5 ? groundY + 15 : groundY - 60, radius: 12 });
        coinTimer = 0;
    }

    coins.forEach((coin, index) => {
        coin.x -= currentSpeed;
        if (player.x < coin.x + coin.radius && player.x + player.width > coin.x - coin.radius && player.y < coin.y + coin.radius && player.y + player.height > coin.y - coin.radius) {
            coinSound.currentTime = 0; coinSound.play().catch(()=>{});
            comboCount++;
            comboMultiplier = comboCount >= 10 ? 5 : (comboCount >= 5 ? 3 : (comboCount >= 2 ? 2 : 1));
            let bonus = 500 * comboMultiplier;
            score += bonus; totalMoney += bonus;
            saveAll(); updateShopUI();
            floatingTexts.push({ x: player.x, y: player.y, text: `+${bonus}$`, alpha: 1.0 });
            coins.splice(index, 1);
            if(comboCount === 5) addChatSpecial("🔥🔥 HYPE TRAIN INDULT! 🔥🔥");
        }
    });

    floatingTexts.forEach((ft, i) => { ft.y -= 1; ft.alpha -= 0.02; if (ft.alpha <= 0) floatingTexts.splice(i, 1); });
    obstacles = obstacles.filter(o => o.x > -50);
    coins = coins.filter(c => c.x > -50);
}

function drawGame() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#2ecc71"; ctx.fillRect(0, groundY + 50, canvas.width, 80);
    player.draw();
    ctx.fillStyle = "#e74c3c"; obstacles.forEach(o => ctx.fillRect(o.x, o.y, o.width, o.height));
    coins.forEach(coin => {
        ctx.fillStyle = "#f1c40f"; ctx.beginPath(); ctx.arc(coin.x, coin.y, coin.radius, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "black"; ctx.font = "bold 12px Arial"; ctx.fillText("$", coin.x, coin.y + 4);
    });

    ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillRect(10, 10, 180, 50);
    ctx.fillStyle = "white"; ctx.textAlign = "left"; ctx.font = "bold 14px Arial";
    ctx.fillText("Pont: " + Math.floor(score), 20, 25);
    if(comboCount > 0) {
        ctx.fillStyle = "#f1c40f";
        ctx.fillText(`COMBO: x${comboMultiplier} (${comboCount})`, 20, 42);
    }

    if (!gameStarted) drawMenu();
    else if (gameOver) drawGameOver();
}

function drawMenu() {
    ctx.fillStyle = "rgba(0,0,0,0.85)"; ctx.fillRect(0,0,canvas.width, canvas.height);
    ctx.fillStyle = "#f1c40f"; ctx.textAlign = "center"; ctx.font = "bold 24px Impact";
    ctx.fillText("VÁLASSZ SZINTET!", canvas.width/2, 60);
    const btns = [["KÖNNYŰ", "#2ecc71", 120], ["NORMÁL", "#f1c40f", 180], ["NEHÉZ", "#e74c3c", 240]];
    btns.forEach(b => { 
        ctx.fillStyle = b[1]; ctx.fillRect(canvas.width/2-100, b[2]-20, 200, 40); 
        ctx.fillStyle="black"; ctx.font="bold 16px Arial"; ctx.fillText(b[0], canvas.width/2, b[2]+5); 
    });
}

function drawGameOver() {
    ctx.fillStyle = "rgba(0,0,0,0.9)"; ctx.fillRect(0,0,canvas.width, canvas.height);
    ctx.fillStyle = "white"; ctx.textAlign="center"; ctx.font="bold 30px Impact"; ctx.fillText("ELVÉREZTÉL!", canvas.width/2, 100);
    ctx.font="16px Arial"; ctx.fillText("SPACE: ÚJRA | KATTINTÁS LENT: MENÜ", canvas.width/2, 160);
    ctx.fillStyle="#e67e22"; ctx.fillRect(canvas.width/2-80, 200, 160, 40); ctx.fillStyle="white"; ctx.fillText("MENÜ", canvas.width/2, 225);
}

function handleInput(x, y, isKb) {
    if (!gameStarted) { if (!isKb && y > 100 && y < 260) { if (y < 150) setDifficulty('easy'); else if (y < 210) setDifficulty('normal'); else setDifficulty('hard'); } }
    else if (gameOver) { if (!isKb && y > 200) gameStarted = false; else setDifficulty(lastLevel); }
    else player.jump();
}

canvas.addEventListener("mousedown", e => { const r = canvas.getBoundingClientRect(); handleInput((e.clientX-r.left)*(800/r.width), (e.clientY-r.top)*(300/r.height), false); });
window.addEventListener("keydown", e => { if (e.code === "Space" || e.code === "ArrowUp") handleInput(0,0,true); });

// --- PROFI LIVE CHAT RENDSZER ---
const chatFeed = document.getElementById("chatFeed");
const users = ["pistike_fullos", "veretős_laci", "kompatibilis_fan", "mindenki_bohóc", "king_isti", "duda_gyuri", "szigszalag_fan", "tesco_gazdasagos", "lakatos_rodrigo", "furi_fiu", "retro_gamer88", "kondi_laci", "marika_néni", "gamer_csaj12", "techno_viking"];
const msgs = ["Aztaaaa!", "Te nem vagy kompatibilis!", "KIIIIKKKK??", "Isti a király!", "Figyelj a coinra!", "Bohóc vagy! 🤡", "Mikor lesz duma?", "Fullos!", "Add neki!", "Szép volt!", "Bohóc riadó!"];
const gifts = [{ n: "Rózsa", e: "🌹" }, { n: "Fagyi", e: "🍦" }, { n: "Szív", e: "❤️" }, { n: "Galaxy", e: "🌌" }];

function addChat() {
    if (!gameStarted) return;
    const div = document.createElement("div");
    const r = Math.random();
    const u = users[Math.floor(Math.random() * users.length)];
    if (r < 0.7) {
        div.className = "chat-message";
        div.innerHTML = `<span class="chat-username">@${u}:</span> ${msgs[Math.floor(Math.random()*msgs.length)]}`;
    } else {
        const g = gifts[Math.floor(Math.random() * gifts.length)];
        div.className = "chat-message gift";
        div.innerHTML = `<span class="chat-username">@${u}</span> küldött: ${g.e} (${g.n})`;
    }
    chatFeed.prepend(div);
    if (chatFeed.childNodes.length > 35) chatFeed.removeChild(chatFeed.lastChild);
}

function addChatSpecial(txt) {
    const div = document.createElement("div");
    div.className = "chat-message highlight";
    div.innerHTML = `🌟 <b>${txt}</b>`;
    chatFeed.prepend(div);
}

function scheduleNextChat() {
    addChat();
    setTimeout(scheduleNextChat, Math.random() * 1500 + 500);
}

scheduleNextChat();
updateShopUI();
function loop() { updateGame(); drawGame(); requestAnimationFrame(loop); }
loop();