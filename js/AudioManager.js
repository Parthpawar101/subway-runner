export class AudioManager {
    constructor() {
        this.ctx = null;
    }

    _init() {
        if (!this.ctx) {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (this.ctx.state === 'suspended') this.ctx.resume();
    }

    /* ── Core beep ── */
    beep(freq, dur, type = 'sine', vol = 0.08) {
        this._init();
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = type;
        o.frequency.value = freq;
        g.gain.setValueAtTime(vol, this.ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
        o.connect(g);
        g.connect(this.ctx.destination);
        o.start();
        o.stop(this.ctx.currentTime + dur);
    }

    /* ── Chord: play multiple notes simultaneously ── */
    _chord(freqs, dur, type = 'sine', vol = 0.06) {
        freqs.forEach(f => this.beep(f, dur, type, vol));
    }

    /* ── Game start jingle ── */
    playStart() {
        this.beep(440, 0.12); 
        setTimeout(() => this.beep(550, 0.12), 110);
        setTimeout(() => this.beep(660, 0.12), 220);
        setTimeout(() => this._chord([660, 880], 0.25), 330);
    }

    /* ── Coin pickup ── */
    playCoin() {
        this.beep(880, 0.09);
        setTimeout(() => this.beep(1100, 0.08), 55);
    }

    /* ── Crash ── */
    playCrash() {
        this._init();
        // Low boom
        this.beep(80, 0.6, 'sawtooth', 0.18);
        // Crunch
        setTimeout(() => this.beep(120, 0.4, 'square', 0.1), 60);
    }

    /* ── Explosion (bomb) ── */
    playExplosion() {
        this._init();
        const bufferSize = this.ctx.sampleRate * 0.55;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1200, this.ctx.currentTime);
        filter.frequency.exponentialRampToValueAtTime(80, this.ctx.currentTime + 0.55);

        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.55, this.ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.55);

        noise.connect(filter);
        filter.connect(g);
        g.connect(this.ctx.destination);
        noise.start();
    }

    /* ── Powerup pickup ── */
    playPowerup() {
        this.beep(440, 0.1);
        setTimeout(() => this.beep(660, 0.1), 90);
        setTimeout(() => this.beep(880, 0.1), 180);
        setTimeout(() => this.beep(1100, 0.2), 270);
    }

    /* ── Milestone fanfare (short ascending chime) ── */
    playMilestone() {
        this._init();
        const notes = [523, 659, 784, 1047];
        notes.forEach((freq, i) => {
            setTimeout(() => this.beep(freq, 0.18, 'sine', 0.07), i * 80);
        });
    }

    /* ── New Best score fanfare ── */
    playNewBest() {
        this._init();
        const melody = [
            [523, 0],   [659, 100],  [784, 200],
            [1047, 320], [784, 440], [1047, 560], [1319, 660]
        ];
        melody.forEach(([freq, delay]) => {
            setTimeout(() => this.beep(freq, 0.22, 'sine', 0.08), delay);
        });
    }

    /* ── Rank reveal ── */
    playRankReveal(rank) {
        this._init();
        // Different sound per rank
        const rankSounds = {
            bronze:  [[262, 0], [330, 120]],
            silver:  [[330, 0], [415, 110], [523, 220]],
            gold:    [[415, 0], [523, 100], [659, 200], [784, 300]],
            diamond: [[523, 0], [659, 90], [784, 180], [1047, 270], [1319, 360]],
        };
        const seq = rankSounds[rank] || rankSounds.bronze;
        seq.forEach(([freq, delay]) => {
            setTimeout(() => this.beep(freq, 0.2, 'sine', 0.07), delay);
        });
    }
}
