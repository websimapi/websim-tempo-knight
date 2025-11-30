export class Renderer {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.tileSize = 32;
        this.scale = 3;

        this.resize();
        window.addEventListener('resize', () => this.resize());

        this.sprites = {
            player: new Image(),
            enemies: new Image(),
            tiles: new Image()
        };

        this.sprites.player.src = 'tempo_knight_sheet.png';
        this.sprites.enemies.src = 'rhythm_enemies_sheet.png';
        this.sprites.tiles.src = 'dungeon_tileset.png';
    }

    resize() {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
        this.ctx.imageSmoothingEnabled = false;

        // Calculate visual scale based on screen size
        // Mobile optimization: Ensure grid is large enough to be clear
        const minDim = Math.min(this.canvas.width, this.canvas.height);
        this.scale = Math.floor(minDim / 180); // Slightly larger sprites
        if (this.scale < 2) this.scale = 2; // Minimum scale for visibility
    }

    clear() {
        this.ctx.fillStyle = '#1a1a24';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    }

    drawLevel(level, beatPulse) {
        const ts = this.tileSize * this.scale;
        const offsetX = Math.floor((this.canvas.width - level.width * ts) / 2);
        const offsetY = Math.floor((this.canvas.height - level.height * ts) / 2);

        this.ctx.save();
        this.ctx.translate(offsetX, offsetY);

        // Draw Map Background
        this.ctx.fillStyle = '#11111a';
        this.ctx.fillRect(0, 0, level.width * ts, level.height * ts);

        // Draw Floor
        for (let y = 0; y < level.height; y++) {
            for (let x = 0; x < level.width; x++) {
                const tile = level.map[y][x];
                
                // Beat Grid Visuals
                const isEven = (x + y) % 2 === 0;

                if (!this.sprites.tiles.complete || this.sprites.tiles.naturalWidth === 0) {
                    // Fallback if tileset hasn't loaded
                    this.ctx.fillStyle = isEven ? '#222233' : '#2a2a3a';
                    if (tile === 1) this.ctx.fillStyle = '#555566'; // Wall
                    this.ctx.fillRect(x * ts, y * ts, ts, ts);
                    this.ctx.strokeStyle = '#333';
                    this.ctx.lineWidth = 2;
                    this.ctx.strokeRect(x * ts, y * ts, ts, ts);
                } else {
                    let sx = isEven ? 0 : 32; 
                    
                    // On beat, brighten the grid slightly
                    if (beatPulse && isEven) {
                         this.ctx.globalAlpha = 0.8;
                    } else {
                         this.ctx.globalAlpha = 1.0;
                    }
    
                    this.ctx.drawImage(this.sprites.tiles, sx, 0, 32, 32, x * ts, y * ts, ts, ts);
                    this.ctx.globalAlpha = 1.0;
    
                    if (tile === 1) { // Wall
                        this.ctx.drawImage(this.sprites.tiles, 64, 0, 32, 32, x * ts, y * ts, ts, ts);
                    }
                }
            }
        }

        this.ctx.restore();
        return { offsetX, offsetY, ts };
    }

    drawEntities(entities, offset, tileSize, beatPulse, combo) {
        this.ctx.save();
        this.ctx.translate(offset.offsetX, offset.offsetY);

        // Fever Mode Effect (High Combo)
        if (combo >= 16) {
             const hue = (Date.now() / 10) % 360;
             this.ctx.globalCompositeOperation = 'overlay';
             this.ctx.fillStyle = `hsla(${hue}, 100%, 50%, 0.1)`;
             // Draw over the entire visible canvas, correcting for translation
             this.ctx.fillRect(-offset.offsetX, -offset.offsetY, this.canvas.width, this.canvas.height);
             this.ctx.globalCompositeOperation = 'source-over';
        }

        entities.forEach(ent => {
            // Lerp position for smooth movement
            // t goes from 0 to 1 based on time since last beat
            // For now, snap to grid or simple lerp handled in game loop
            const x = ent.x * tileSize;
            const y = ent.y * tileSize;

            // Pulse effect scale
            const pulse = 1 + (beatPulse ? 0.1 : 0);

            let sx = 0, sy = 0;
            let img = this.sprites.player;

            if (ent.type === 'player') {
                img = this.sprites.player;
                // row 0: idle, row 1: attack
                sy = ent.state === 'attack' ? 32 : 0;
            } else if (ent.type === 'slime') {
                img = this.sprites.enemies;
                sx = 0;
            } else if (ent.type === 'bat') {
                img = this.sprites.enemies;
                sx = 32;
            }

            // Fallback for entities if sprites not loaded
            if (!img.complete || img.naturalWidth === 0) {
                const drawSize = tileSize * pulse;
                const offsetCenter = (drawSize - tileSize) / 2;
                this.ctx.fillStyle = ent.type === 'player' ? '#00ffff' : '#ff0055';
                
                // Draw a simple shape
                this.ctx.fillRect(x - offsetCenter, y - offsetCenter, drawSize, drawSize);
                
                // Add a border to distinguish orientation/type
                this.ctx.strokeStyle = '#fff';
                this.ctx.lineWidth = 2;
                this.ctx.strokeRect(x - offsetCenter, y - offsetCenter, drawSize, drawSize);
            } else {
                // Draw with pulse center
                const drawSize = tileSize * pulse;
                const offsetCenter = (drawSize - tileSize) / 2;
    
                // Fever Mode Aura for Player
                if (ent.type === 'player' && combo >= 16) {
                    this.ctx.save();
                    this.ctx.shadowColor = '#00ffff';
                    this.ctx.shadowBlur = 20;
                    this.ctx.drawImage(
                        img, 
                        sx, sy, 32, 32, 
                        x - offsetCenter, y - offsetCenter, drawSize, drawSize
                    );
                    this.ctx.restore();
                } else {
                    this.ctx.drawImage(
                        img, 
                        sx, sy, 32, 32, 
                        x - offsetCenter, y - offsetCenter, drawSize, drawSize
                    );
                }
            }

            // FX
            if (ent.hitFlash > 0) {
                this.ctx.globalCompositeOperation = 'source-atop';
                this.ctx.fillStyle = 'white';
                this.ctx.globalAlpha = 0.7;
                this.ctx.fillRect(x, y, tileSize, tileSize);
                this.ctx.globalAlpha = 1.0;
                this.ctx.globalCompositeOperation = 'source-over';
                ent.hitFlash--;
            }
        });

        this.ctx.restore();
    }

    drawGrid(level, offset, ts) {
        // Optional debugging grid
    }
}