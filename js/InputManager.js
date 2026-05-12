export class InputManager {
    constructor() {
        this.commands = [];
        this.keys = {};
        this.touchStart = null;

        this._bindEvents();
    }

    _bindEvents() {
        window.addEventListener('keydown', (e) => {
            if (this.keys[e.code]) return;
            this.keys[e.code] = true;
            
            if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.commands.push('left');
            if (e.code === 'ArrowRight' || e.code === 'KeyD') this.commands.push('right');
            if (e.code === 'ArrowUp' || e.code === 'Space' || e.code === 'KeyW') this.commands.push('jump');
            if (e.code === 'ArrowDown' || e.code === 'KeyS') this.commands.push('slide');
        });

        window.addEventListener('keyup', (e) => {
            this.keys[e.code] = false;
        });

        window.addEventListener('touchstart', (e) => {
            this.touchStart = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() };
        }, { passive: true });

        window.addEventListener('touchend', (e) => {
            if (!this.touchStart) return;
            const dx = e.changedTouches[0].clientX - this.touchStart.x;
            const dy = e.changedTouches[0].clientY - this.touchStart.y;
            const dt = Date.now() - this.touchStart.t;
            this.touchStart = null;
            
            if (dt > 500) return; // ignore long touches
            
            const thresh = 30;
            if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > thresh) {
                this.commands.push(dx < 0 ? 'left' : 'right');
            } else if (Math.abs(dy) > thresh) {
                this.commands.push(dy < 0 ? 'jump' : 'slide');
            } else if (Math.abs(dx) < 10 && Math.abs(dy) < 10) {
                this.commands.push('start');
            }
        });
    }

    getCommands() {
        // Return a copy and clear the queue
        const cmds = [...this.commands];
        this.commands = [];
        return cmds;
    }
}
