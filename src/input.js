import nipplejs from "nipplejs";

export class InputSystem {
    constructor(container) {
        this.direction = { x: 0, y: 0 };
        this.actionPressed = false;
        this.lastInputTime = 0;
        this.inputBuffer = null; // Stores {type: 'move'|'attack', dir: {x,y}}

        this.setupKeyboard();
        this.setupTouch(container);
    }

    setupKeyboard() {
        window.addEventListener('keydown', (e) => {
            const key = e.key;
            let dir = null;

            if (key === 'ArrowUp' || key === 'w') dir = { x: 0, y: -1 };
            if (key === 'ArrowDown' || key === 's') dir = { x: 0, y: 1 };
            if (key === 'ArrowLeft' || key === 'a') dir = { x: -1, y: 0 };
            if (key === 'ArrowRight' || key === 'd') dir = { x: 1, y: 0 };

            if (dir) {
                this.inputBuffer = { type: 'move', dir: dir };
            }

            if (key === ' ' || key === 'Enter') {
                this.inputBuffer = { type: 'attack' };
            }
        });
    }

    setupTouch(container) {
        // Nipple.js for movement
        const joystickZone = document.getElementById('joystick-zone');
        const manager = nipplejs.create({
            zone: joystickZone,
            mode: 'static',
            position: { left: '50%', top: '50%' },
            color: 'white',
            size: 100
        });

        manager.on('move', (evt, data) => {
            if (data.vector) {
                // Quantize to 4 directions
                const angle = data.angle.degree;
                let dir = { x: 0, y: 0 };

                if (angle >= 45 && angle < 135) dir = { x: 0, y: -1 }; // Up
                else if (angle >= 135 && angle < 225) dir = { x: -1, y: 0 }; // Left
                else if (angle >= 225 && angle < 315) dir = { x: 0, y: 1 }; // Down
                else dir = { x: 1, y: 0 }; // Right

                // Only buffer if it's a new distinct press or held? 
                // For rhythm games, "tap" is better. 
                // We'll update current direction preference
                this.direction = dir; 
            }
        });

        manager.on('end', () => {
            this.direction = { x: 0, y: 0 };
        });

        // Detect tap on joystick as a buffered move if directional
        // Better: separate detection. Nipple is continuous. 
        // Let's sample the joystick direction when the beat hits.

        const actionBtn = document.getElementById('action-btn');
        actionBtn.addEventListener('touchstart', (e) => {
            e.preventDefault(); 
            this.inputBuffer = { type: 'attack' };
        });

        actionBtn.addEventListener('mousedown', (e) => {
             this.inputBuffer = { type: 'attack' };
        });
    }

    // Called right when the beat hits
    consumeBuffer() {
        // If we have an explicit key press buffer, use it
        if (this.inputBuffer) {
            const cmd = this.inputBuffer;
            this.inputBuffer = null;
            return cmd;
        }

        // If joystick is held, use that
        if (this.direction.x !== 0 || this.direction.y !== 0) {
            return { type: 'move', dir: { ...this.direction } };
        }

        return null;
    }
}