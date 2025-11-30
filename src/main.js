import { AudioSystem } from './audio.js';
import { Renderer } from './renderer.js';
import { InputSystem } from './input.js';

class Game {
    constructor() {
        this.audio = new AudioSystem();
        this.canvas = document.getElementById('game-canvas');
        this.renderer = new Renderer(this.canvas);
        this.input = new InputSystem(document.getElementById('game-container'));

        this.entities = [];
        this.level = {
            width: 10,
            height: 10,
            map: []
        };

        this.player = { type: 'player', x: 4, y: 4, state: 'idle', hitFlash: 0 };
        this.score = 0;
        this.combo = 0;
        this.beatPulse = false;

        this.setupLevel();
        // Ensure initial resize happens immediately to set scale
        this.renderer.resize();
        this.setupUI();

        // Game Loop
        this.lastTime = 0;
        requestAnimationFrame((t) => this.loop(t));
    }

    setupLevel() {
        for (let y = 0; y < this.level.height; y++) {
            const row = [];
            for (let x = 0; x < this.level.width; x++) {
                // Borders are walls
                if (x === 0 || x === this.level.width - 1 || y === 0 || y === this.level.height - 1) {
                    row.push(1); 
                } else {
                    row.push(0); 
                }
            }
            this.level.map.push(row);
        }

        this.entities.push(this.player);
        this.spawnEnemy();
        this.spawnEnemy();
        this.spawnEnemy();
    }

    spawnEnemy() {
        let x, y;
        let attempts = 0;
        do {
            x = Math.floor(Math.random() * (this.level.width - 2)) + 1;
            y = Math.floor(Math.random() * (this.level.height - 2)) + 1;
            attempts++;
        } while (this.isOccupied(x, y) && attempts < 50);

        if (attempts < 50) {
            const type = Math.random() > 0.5 ? 'slime' : 'bat';
            this.entities.push({ type, x, y, hitFlash: 0 });
        }
    }

    isOccupied(x, y) {
        return this.entities.some(e => e.x === x && e.y === y) || 
               (this.level.map[y] && this.level.map[y][x] === 1);
    }

    setupUI() {
        const startScreen = document.getElementById('start-screen');
        const initAudio = async () => {
            startScreen.innerText = "LOADING...";
            try {
                await this.audio.loadAssets();
                this.audio.start();
                this.audio.onBeat((beatIndex) => this.handleBeat(beatIndex));
                startScreen.style.display = 'none';
            } catch (e) {
                startScreen.innerText = "ERROR LOADING (Check Console)";
                console.error(e);
            }
        };

        // Handle both click and touch to ensure we catch user gesture
        startScreen.addEventListener('click', initAudio, { once: true });
        startScreen.addEventListener('touchstart', (e) => {
            e.preventDefault();
            initAudio();
        }, { once: true });
    }

    handleBeat(beatIndex) {
        this.beatPulse = true;
        setTimeout(() => this.beatPulse = false, 100);

        // 1. Process Player Input
        const cmd = this.input.consumeBuffer();

        if (cmd) {
            this.player.state = 'idle';

            if (cmd.type === 'move') {
                const tx = this.player.x + cmd.dir.x;
                const ty = this.player.y + cmd.dir.y;

                const target = this.entities.find(e => e !== this.player && e.x === tx && e.y === ty);

                if (target) {
                    this.player.state = 'attack';
                    this.killEnemy(target);
                    this.audio.playSFX('hit');
                    this.increaseCombo();
                    this.audio.playMelodyNote(this.combo);
                } else if (!this.isSolid(tx, ty)) {
                    this.player.x = tx;
                    this.player.y = ty;
                    // Play a light note on beat movement to keep rhythm
                    if (this.combo > 0) this.audio.playMelodyNote(this.combo);
                } else {
                    this.audio.playSFX('miss');
                    this.resetCombo();
                }
            } else if (cmd.type === 'attack') {
                this.player.state = 'attack';
                this.audio.playSFX('miss'); // Whiff
            }
        }

        // 2. Process AI (Every 2nd beat)
        if (beatIndex % 2 === 0) {
            this.moveEnemies();
        }

        this.updateUI();
    }

    killEnemy(enemy) {
        this.entities = this.entities.filter(e => e !== enemy);
        setTimeout(() => this.spawnEnemy(), 500);
    }

    moveEnemies() {
        this.entities.forEach(ent => {
            if (ent === this.player) return;

            const dx = Math.sign(this.player.x - ent.x);
            const dy = Math.sign(this.player.y - ent.y);

            // Basic pathfinding (try primary axis, then secondary)
            let tx = ent.x + dx;
            let ty = ent.y;

            if (this.isSolid(tx, ty) || this.isOccupiedByEnemy(tx, ty)) {
                tx = ent.x;
                ty = ent.y + dy;
            }
            
            // Just move if clear
            if (!this.isSolid(tx, ty) && !this.isOccupiedByEnemy(tx, ty)) {
                if (tx === this.player.x && ty === this.player.y) {
                    this.playerHit();
                } else {
                    ent.x = tx;
                    ent.y = ty;
                }
            }
        });
    }

    isSolid(x, y) {
        return this.level.map[y][x] === 1;
    }

    isOccupiedByEnemy(x, y) {
        return this.entities.some(e => e !== this.player && e.x === x && e.y === y);
    }

    playerHit() {
        this.player.hitFlash = 5;
        this.audio.playSFX('miss');
        this.resetCombo();
        // Camera shake?
    }

    increaseCombo() {
        this.combo++;
        this.score += 10 * this.combo;
    }

    resetCombo() {
        if (this.combo > 0) {
            // Combo break sound?
        }
        this.combo = 0;
    }

    updateUI() {
        const scoreEl = document.getElementById('score-display');
        if (this.combo >= 16) {
             scoreEl.style.color = '#00ffff';
             scoreEl.innerText = `FEVER! CHAIN: ${this.combo}`;
        } else {
             scoreEl.style.color = '#fff';
             scoreEl.innerHTML = `CHAIN: <span id="combo">${this.combo}</span>`;
        }
    }

    loop(t) {
        this.renderer.clear();
        const offset = this.renderer.drawLevel(this.level, this.beatPulse);
        this.renderer.drawEntities(this.entities, offset, offset.ts, this.beatPulse, this.combo);
        requestAnimationFrame((t) => this.loop(t));
    }
}

// Instantiate the game
new Game();

