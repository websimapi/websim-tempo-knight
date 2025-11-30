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
        this.scale = Math.floor(Math.min(this.canvas.width, this.canvas.height) / 200);
        if (this.scale < 1) this.scale = 1;
    }

    clear() {
        this.ctx.fillStyle = '#1a1a24';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    }

    drawLevel(level) {
        const ts = this.tileSize * this.scale;
        const offsetX = (this.canvas.width - level.width * ts) / 2;
        const offsetY = (this.canvas.height - level.height * ts) / 2;

        this.ctx.save();
        this.ctx.translate(offsetX, offsetY);

        // Draw Floor
        for (let y = 0; y < level.height; y++) {
            for (let x = 0; x < level.width; x++) {
                const tile = level.map[y][x];
                // Simple checkered floor from tileset
                // Assuming 32x32 tiles in asset
                // (0,0) is floor1, (1,0) is floor2
                const sx = ((x + y) % 2) * 32; 
                this.ctx.drawImage(this.sprites.tiles, sx, 0, 32, 32, x * ts, y * ts, ts, ts);

                if (tile === 1) { // Wall
                    this.ctx.drawImage(this.sprites.tiles, 64, 0, 32, 32, x * ts, y * ts, ts, ts);
                }
            }
        }

        this.ctx.restore();
        return { offsetX, offsetY, ts };
    }

    drawEntities(entities, offset, tileSize, beatPulse) {
        this.ctx.save();
        this.ctx.translate(offset.offsetX, offset.offsetY);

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

            // Draw with pulse center
            const drawSize = tileSize * pulse;
            const offsetCenter = (drawSize - tileSize) / 2;

            this.ctx.drawImage(
                img, 
                sx, sy, 32, 32, 
                x - offsetCenter, y - offsetCenter, drawSize, drawSize
            );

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