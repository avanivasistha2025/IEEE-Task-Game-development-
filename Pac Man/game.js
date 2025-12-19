const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const MAP_TEMPLATE = [
    [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
    [1,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,1],
    [1,3,1,1,0,1,1,1,0,1,0,1,1,1,0,1,1,3,1],
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
    [1,0,1,1,0,1,0,1,1,1,1,1,0,1,0,1,1,0,1],
    [1,0,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0,0,1],
    [1,1,1,1,0,1,1,1,2,1,2,1,1,1,0,1,1,1,1],
    [2,2,2,1,0,1,2,2,2,2,2,2,2,1,0,1,2,2,2],
    [1,1,1,1,0,1,2,1,1,2,1,1,2,1,0,1,1,1,1],
    [1,0,0,0,0,2,2,1,2,2,2,1,2,2,0,0,0,0,1],
    [1,1,1,1,0,1,2,1,1,1,1,1,2,1,0,1,1,1,1],
    [2,2,2,1,0,1,2,2,2,2,2,2,2,1,0,1,2,2,2],
    [1,1,1,1,0,1,2,1,1,1,1,1,2,1,0,1,1,1,1],
    [1,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,1],
    [1,3,1,1,0,1,1,1,0,1,0,1,1,1,0,1,1,3,1],
    [1,0,0,1,0,0,0,0,0,2,0,0,0,0,0,1,0,0,1],
    [1,1,0,1,0,1,0,1,1,1,1,1,0,1,0,1,0,1,1],
    [1,0,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0,0,1],
    [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1]
];

let MAP = JSON.parse(JSON.stringify(MAP_TEMPLATE));
let TILE, ox, oy, score = 0, currentLevel = 1, powerMode = false, running = false;
let musicInterval, musicStep = 0;

const DIRS = {
    up: {x:0, y:-1, rot: 1.5}, down: {x:0, y:1, rot: 0.5},
    left: {x:-1, y:0, rot: 1}, right: {x:1, y:0, rot: 0}
};

const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function playTone(freq, duration, vol = 0.1) {
    if(audioCtx.state === 'suspended') audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);
    osc.connect(gain); gain.connect(audioCtx.destination);
    osc.start(); osc.stop(audioCtx.currentTime + duration);
}

function playBackgroundMusic() {
    if (!running) return;
    const notes = [110, 123, 130, 146]; 
    const freq = notes[musicStep % notes.length] + (currentLevel * 5);
    playTone(freq, 0.4, 0.03); 
    musicStep++;
}

class Actor {
    constructor(x, y, speed, color, isGhost = false, type = 'chase') {
        this.gx = x; this.gy = y;
        this.px = x * 100; this.py = y * 100;
        this.speed = speed; this.color = color;
        this.dir = DIRS.right; this.nextDir = DIRS.right;
        this.isGhost = isGhost; this.type = type; this.active = true;
    }

    update() {
        if (!this.active) return;
        let distToCenter = Math.abs(this.px % 100) + Math.abs(this.py % 100);
        if (distToCenter < this.speed || (this.px % 100 === 0 && this.py % 100 === 0)) {
            this.px = Math.round(this.px / 100) * 100;
            this.py = Math.round(this.py / 100) * 100;
            this.gx = this.px / 100; this.gy = this.py / 100;
            if (this.isGhost) this.ai(); else this.eat();
            if (this.canMove(this.nextDir)) this.dir = this.nextDir;
            if (!this.canMove(this.dir)) return;
        }
        this.px += this.dir.x * this.speed;
        this.py += this.dir.y * this.speed;
    }

    canMove(d) {
        let nx = this.gx + d.x, ny = this.gy + d.y;
        if (ny < 0 || ny >= MAP.length || nx < 0 || nx >= MAP[0].length) return false;
        return MAP[ny][nx] !== 1;
    }

    eat() {
        let val = MAP[this.gy][this.gx];
        if (val === 0 || val === 3) {
            playTone(val === 3 ? 400 : 200, 0.1);
            if (val === 3) { powerMode = true; setTimeout(() => powerMode = false, 7000); }
            MAP[this.gy][this.gx] = 2;
            score += 10;
            document.getElementById("score").innerText = score;
            checkLevelComplete();
        }
    }

    ai() {
        const ds = Object.values(DIRS);
        let valid = ds.filter(d => this.canMove(d));
        valid.sort((a, b) => {
            let tx = pac.gx, ty = pac.gy;
            if (this.type === 'ambush') { tx += pac.dir.x * 2; ty += pac.dir.y * 2; }
            let dA = Math.hypot((this.gx + a.x) - tx, (this.gy + a.y) - ty);
            let dB = Math.hypot((this.gx + b.x) - tx, (this.gy + b.y) - ty);
            return powerMode ? dB - dA : dA - dB;
        });
        this.nextDir = valid[0];
    }
}

let pac = new Actor(9, 15, 10, "yellow");
let ghosts = [
    new Actor(9, 9, 5, "red", true, 'chase'),
    new Actor(9, 8, 5, "#FFB8FF", true, 'ambush'),
    new Actor(8, 9, 5, "#00FFFF", true, 'chase'),
    new Actor(10, 9, 5, "#FFB852", true, 'chase')
];

function checkLevelComplete() {
    if (!MAP.flat().some(cell => cell === 0 || cell === 3)) {
        currentLevel++;
        document.getElementById("level").innerText = currentLevel;
        resetLevel();
    }
}

function resetLevel() {
    MAP = JSON.parse(JSON.stringify(MAP_TEMPLATE));
    pac.px = 900; pac.py = 1500;
    pac.dir = DIRS.right; pac.nextDir = DIRS.right;
    const spawns = [{x:900, y:900}, {x:900, y:800}, {x:800, y:900}, {x:1000, y:900}];
    ghosts.forEach((g, i) => {
        g.px = spawns[i].x; g.py = spawns[i].y;
        g.speed = 5 + (currentLevel - 1);
        g.active = true;
    });
}

function startGame() {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    canvas.width = window.innerWidth; canvas.height = window.innerHeight;
    TILE = Math.min(canvas.width / MAP[0].length, canvas.height / MAP.length) * 0.9;
    ox = (canvas.width - MAP[0].length * TILE) / 2;
    oy = (canvas.height - MAP.length * TILE) / 2;
    document.getElementById("overlay").style.display = "none";
    running = true;
    if (musicInterval) clearInterval(musicInterval);
    musicInterval = setInterval(playBackgroundMusic, 500);
    requestAnimationFrame(loop);
}

function loop() {
    if (!running) return;
    ctx.fillStyle = "black"; ctx.fillRect(0,0,canvas.width,canvas.height);

    MAP.forEach((row, r) => {
        row.forEach((cell, c) => {
            let x = ox + c*TILE, y = oy + r*TILE;
            if (cell === 1) { 
                ctx.strokeStyle = "#1919A6"; ctx.lineWidth = 2; 
                ctx.strokeRect(x+TILE*0.1, y+TILE*0.1, TILE*0.8, TILE*0.8); 
            }
            else if (cell === 0 || cell === 3) { 
                ctx.fillStyle = cell === 3 ? "#fff" : "#ffb8ae"; 
                ctx.beginPath(); 
                ctx.arc(x+TILE/2, y+TILE/2, cell === 3 ? 6 : 2, 0, 7); ctx.fill(); 
            }
        });
    });

    pac.update();
    drawPac();

    ghosts.forEach(g => {
        if (!g.active) return;
        g.update();
        drawGhost(g);
        if (Math.hypot(pac.px - g.px, pac.py - g.py) < 80) {
            if (powerMode) {
                g.active = false; score += 200;
                setTimeout(() => { g.active = true; g.px = 900; g.py = 900; }, 5000);
            } else {
                running = false;
                clearInterval(musicInterval);
                document.getElementById("gameOver").style.display = "flex";
                document.getElementById("finalScore").innerText = score;
            }
        }
    });
    requestAnimationFrame(loop);
}

function drawPac() {
    ctx.save();
    ctx.translate(ox + (pac.px/100)*TILE + TILE/2, oy + (pac.py/100)*TILE + TILE/2);
    ctx.rotate(pac.dir.rot * Math.PI);
    ctx.fillStyle = "#fbff00"; 
    ctx.shadowBlur = 15;
    ctx.shadowColor = "#fbff00";
    ctx.beginPath();
    let m = Math.abs(Math.sin(Date.now()/100))*0.2;
    ctx.arc(0,0, TILE/2-2, m*Math.PI, (2-m)*Math.PI);
    ctx.lineTo(0,0); ctx.fill(); ctx.restore();
}

function drawGhost(g) {
    let x = ox + (g.px/100)*TILE + TILE/2, y = oy + (g.py/100)*TILE + TILE/2, r = TILE/2-2;
    ctx.fillStyle = powerMode ? "blue" : g.color;
    ctx.beginPath(); ctx.arc(x, y-2, r, Math.PI, 0); 
    ctx.lineTo(x+r, y+r); ctx.lineTo(x-r, y+r); ctx.fill();
    ctx.fillStyle = "white"; ctx.beginPath(); 
    ctx.arc(x-r/3, y-r/4, r/4, 0, 7); ctx.arc(x+r/3, y-r/4, r/4, 0, 7); ctx.fill();
}

window.onkeydown = (e) => {
    let k = e.key.replace("Arrow","").toLowerCase();
    if (DIRS[k]) pac.nextDir = DIRS[k];
};