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
        this.setupUI();

        this.lastTime = 0;
        requestAnimationFrame((t) => this.loop(t));
    }

    setupLevel() {
        // Generate a simple arena
        // User requested 4x4 grid concept, but map needs to be traversable.
        // We'll keep the map size but style it like a dance floor.
        for (let y = 0; y < this.level.height; y++) {
            const row = [];
            for (let x = 0; x < this.level.width; x++) {
                if (x === 0 || x === this.level.width - 1 || y === 0 || y === this.level.height - 1) {
                    row.push(1); // Wall
                } else {
                    row.push(0); // Floor
                }
            }
            this.level.map.push(row);
        }

        // Add enemies
        this.entities.push(this.player);
        this.spawnEnemy();
        this.spawnEnemy();
    }

    spawnEnemy() {
        let x, y;
        do {
            x = Math.floor(Math.random() * (this.level.width - 2)) + 1;
            y = Math.floor(Math.random() * (this.level.height - 2)) + 1;
        } while (this.isOccupied(x, y));

        const type = Math.random() > 0.5 ? 'slime' : 'bat';
        this.entities.push({ type, x, y, hitFlash: 0 });
    }

    isOccupied(x, y) {
        return this.entities.some(e => e.x === x && e.y === y) || this.level.map[y][x] === 1;
    }

    setupUI() {
        const startScreen = document.getElementById('start-screen');
        startScreen.addEventListener('click', async () => {
            await this.audio.loadAssets();
            this.audio.start();

            this.audio.onBeat((beatIndex) => this.handleBeat(beatIndex));

            startScreen.style.display = 'none';
        });
    }

    handleBeat(beatIndex) {
        this.beatPulse = true;
        setTimeout(() => this.beatPulse = false, 100);

        // 1. Process Player Input
        const cmd = this.input.consumeBuffer();
        let playerMoved = false;

        if (cmd) {
            // Reset player state
            this.player.state = 'idle';

            if (cmd.type === 'move') {
                const tx = this.player.x + cmd.dir.x;
                const ty = this.player.y + cmd.dir.y;

                // Check collision with enemy (Attack)
                const target = this.entities.find(e => e !== this.player && e.x === tx && e.y === ty);

                if (target) {
                    this.player.state = 'attack';
                    this.killEnemy(target);
                    this.audio.playSFX('hit');
                    this.increaseCombo();
                    
                    // Play melody note based on combo!
                    this.audio.playMelodyNote(this.combo);
                    
                    playerMoved = true;
                } else if (!this.isSolid(tx, ty)) {
                    this.player.x = tx;
                    this.player.y = ty;
                    
                    // Also play a quieter note on move?
                    // Maybe every 4th step or just footsteps?
                    // Let's stick to melody on hits to make combat musical.
                    if (this.combo >= 4) {
                        this.audio.playMelodyNote(this.combo);
                    }
                    
                    playerMoved = true;
                } else {
                    // Wall bump
                    this.audio.playSFX('miss');
                    this.resetCombo();
                }
            } else if (cmd.type === 'attack') {
                this.player.state = 'attack';
                // Attack in front? Simplified: Attack only works by moving into enemies
            }
        } else {
            // Player missed the beat
            // Optional: reset combo if idle for too long?
        }

        // 2. Process AI (Only every 2nd beat to make it fair)
        if (beatIndex % 2 === 0) {
            this.moveEnemies();
        }

        this.updateUI();
    }

    killEnemy(enemy) {
        this.entities = this.entities.filter(e => e !== enemy);
        // Spawn replacement
        setTimeout(() => this.spawnEnemy(), 500);
        // Spawn particles (simplified)
    }

    moveEnemies() {
        this.entities.forEach(ent => {
            if (ent === this.player) return;

            // Simple AI: Move towards player
            const dx = Math.sign(this.player.x - ent.x);
            const dy = Math.sign(this.player.y - ent.y);

            // Try X then Y
            let tx = ent.x + dx;
            let ty = ent.y;

            if (this.isSolid(tx, ty) || this.isOccupiedByEnemy(tx, ty)) {
                tx = ent.x;
                ty = ent.y + dy;
            }

            if (!this.isSolid(tx, ty) && !this.isOccupiedByEnemy(tx, ty)) {
                // Don't step on player, hit them instead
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
        return this.entities.some(e => e !== this.player &&
            e.x === x && e.y === y);
    }

    playerHit() {
        // Player hit logic
    }

    increaseCombo() {
        this.combo++;
        this.score += 10 * this.combo;
    }

    resetCombo() {
        if (this.combo > 0) this.audio.playSFX('miss');
        this.combo = 0;
    }

    updateUI() {
        document.getElementById('combo').innerText = this.combo;
        if (this.combo >= 16) {
             document.getElementById('score-display').style.color = '#00ffff';
             document.getElementById('score-display').innerText = `FEVER! CHAIN: ${this.combo}`;
        } else {
             document.getElementById('score-display').style.color = '#fff';
             document.getElementById('score-display').innerHTML = `CHAIN: <span id="combo">${this.combo}</span>`;
        }
    }

    loop(t) {
        // Draw
        this.renderer.clear();
        
        // Pass beatPulse to drawLevel for grid animation
        const offset = this.renderer.drawLevel(this.level, this.beatPulse);
        
        // Pass combo for fever effects
        this.renderer.drawEntities(this.entities, offset, offset.ts, this.beatPulse, this.combo);
        
        requestAnimationFrame((t) => this.loop(t));
    }
}