export class UIManager {
    constructor() {
        // HUD elements
        this.hudEl         = document.getElementById('hud');
        this.powerupsEl    = document.getElementById('powerups-container');
        this.scoreEl       = document.getElementById('score-display');
        this.coinEl        = document.getElementById('coin-display');
        this.distEl        = document.getElementById('dist-display');
        this.startEl       = document.getElementById('start-screen');
        this.overEl        = document.getElementById('gameover-screen');
        this.finalScoreEl  = document.getElementById('final-score');
        this.finalCoinEl   = document.getElementById('final-coins');
        this.newBestEl     = document.getElementById('new-best-badge');
        this.rankBadgeEl   = document.getElementById('rank-badge');
        this.rankTierEl    = document.getElementById('rank-tier');
        this.rankNameEl    = document.getElementById('rank-name');
        this.bestScoreEl   = document.getElementById('best-score-val');
        this.goBestEl      = document.getElementById('go-best-val');
        this.toastContainer = document.getElementById('toast-container');

        // Powerup bars
        this.magnetWrap  = document.getElementById('magnet-bar-wrap');
        this.magnetFill  = document.getElementById('magnet-bar-fill');
        this.magnetTimer = document.getElementById('magnet-timer');
        this.potionWrap  = document.getElementById('potion-bar-wrap');
        this.potionFill  = document.getElementById('potion-bar-fill');
        this.potionTimer = document.getElementById('potion-timer');

        // Best score
        this.bestScore = parseInt(localStorage.getItem('sr_best') || '0');
        this._refreshBestDisplay();

        // Milestone tracking
        this._lastMilestone  = 0;
        this._coinStreakCount = 0;
        this._lastCoinCount  = 0;

        // Rolling score
        this._displayedScore = 0;
        this._targetScore    = 0;

        // Spawn lobby particles
        this._spawnParticles();

        // Wire buttons
        document.getElementById('start-btn').addEventListener('click', () => {
            document.dispatchEvent(new CustomEvent('ui_start'));
        });
        document.getElementById('restart-btn').addEventListener('click', () => {
            document.dispatchEvent(new CustomEvent('ui_start'));
        });

        // Sidebar navigation
        document.querySelectorAll('.nav-item').forEach(btn => {
            btn.addEventListener('click', () => this._onNav(btn.dataset.nav, btn));
        });
    }

    /* ─────────────────────────────────────────
       HUD UPDATES
    ───────────────────────────────────────── */
    updateScore(score) {
        this._targetScore = Math.floor(score);
        const prev = this._displayedScore;
        const diff = this._targetScore - prev;

        this._displayedScore = diff > 500 ? this._targetScore : Math.floor(prev + diff * 0.25);
        this.scoreEl.textContent = this._displayedScore;

        // Bump on each 100
        if (Math.floor(prev / 100) < Math.floor(this._displayedScore / 100)) {
            this.scoreEl.classList.remove('bump');
            void this.scoreEl.offsetWidth;
            this.scoreEl.classList.add('bump');
            setTimeout(() => this.scoreEl.classList.remove('bump'), 130);
        }

        this._checkMilestones(score);
    }

    updateCoins(coins) {
        this.coinEl.textContent = coins;
        if (coins > this._lastCoinCount) {
            this._coinStreakCount++;
            this._lastCoinCount = coins;
            if (this._coinStreakCount === 10) this.showToast('COIN STREAK x10', 'gold');
            if (this._coinStreakCount === 25) this.showToast('COIN RUSH x25',   'gold');
            if (this._coinStreakCount === 50) this.showToast('COIN KING x50',   'gold');
        }
    }

    updateDistance(meters) {
        this.distEl.textContent = meters < 1000
            ? Math.floor(meters) + 'm'
            : (meters / 1000).toFixed(2) + 'km';
    }

    updatePowerups(magnetTime, invincibleTime) {
        if (magnetTime > 0) {
            this.magnetWrap.classList.remove('hidden');
            this.magnetFill.style.width = (magnetTime / 15 * 100) + '%';
            this.magnetTimer.textContent = Math.ceil(magnetTime) + 's';
        } else {
            this.magnetWrap.classList.add('hidden');
        }

        if (invincibleTime > 0) {
            this.potionWrap.classList.remove('hidden');
            this.potionFill.style.width = (invincibleTime / 10 * 100) + '%';
            this.potionTimer.textContent = Math.ceil(invincibleTime) + 's';
        } else {
            this.potionWrap.classList.add('hidden');
        }
    }

    /* ─────────────────────────────────────────
       SCREENS
    ───────────────────────────────────────── */
    showStartScreen() {
        this.startEl.classList.remove('hidden');
        this.overEl.classList.add('hidden');
        this._hideHUD();
        this._refreshBestDisplay();
    }

    hideScreens() {
        this.startEl.classList.add('hidden');
        this.overEl.classList.add('hidden');
        this._showHUD();
        this._coinStreakCount = 0;
        this._lastCoinCount  = 0;
        this._lastMilestone  = 0;
        this._displayedScore = 0;
        this._targetScore    = 0;
    }

    showGameOver(finalScore, finalCoins) {
        this._hideHUD();
        const fs = Math.floor(finalScore);
        const isNewBest = fs > this.bestScore;

        if (isNewBest) {
            this.bestScore = fs;
            localStorage.setItem('sr_best', fs);
            this._refreshBestDisplay();
        }

        this.overEl.classList.remove('hidden');
        this._animateCountUp(this.finalScoreEl, fs, 1400);
        this.finalCoinEl.textContent = fs > 0 ? Math.floor(finalCoins) + ' COINS' : '0 COINS';

        if (isNewBest) {
            this.newBestEl.classList.add('visible');
            this._spawnConfetti();
        } else {
            this.newBestEl.classList.remove('visible');
        }

        // Rank
        const rank = this._getRank(fs);
        this.rankTierEl.textContent = rank.tier;
        this.rankNameEl.textContent = rank.name;
        this.rankBadgeEl.className  = 'rank-badge ' + rank.cls;
        this.goBestEl.textContent   = this.bestScore;
    }

    /* ─────────────────────────────────────────
       TOASTS — top-right, text only
    ───────────────────────────────────────── */
    showToast(text, color = 'cyan', duration = 2000) {
        const el = document.createElement('div');
        el.className = `toast ${color}`;
        el.textContent = text;
        this.toastContainer.appendChild(el);
        setTimeout(() => {
            el.classList.add('toast-out');
            setTimeout(() => el.remove(), 350);
        }, duration);
    }

    /* ─────────────────────────────────────────
       SIDEBAR NAV
    ───────────────────────────────────────── */
    _onNav(section, btn) {
        document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        // Home is the only functional one for now
        if (section !== 'home') {
            this.showToast('COMING SOON', 'purple', 1500);
        }
    }

    /* ─────────────────────────────────────────
       HUD VISIBILITY
    ───────────────────────────────────────── */
    _showHUD() {
        this.hudEl.classList.remove('hud-hidden');
        this.powerupsEl.classList.remove('hud-hidden');
    }

    _hideHUD() {
        this.hudEl.classList.add('hud-hidden');
        this.powerupsEl.classList.add('hud-hidden');
    }

    /* ─────────────────────────────────────────
       MILESTONES
    ───────────────────────────────────────── */
    _checkMilestones(score) {
        const milestones = [
            { at: 500,   text: 'ON FIRE',      color: 'pink'   },
            { at: 1000,  text: 'ELECTRIC',      color: 'cyan'   },
            { at: 2000,  text: 'UNSTOPPABLE',   color: 'purple' },
            { at: 3500,  text: 'LEGEND',         color: 'cyan'   },
            { at: 5000,  text: 'GODLIKE',        color: 'purple' },
            { at: 7500,  text: 'MYTHIC',         color: 'gold'   },
            { at: 10000, text: 'INFINITE',       color: 'gold'   },
        ];
        for (const m of milestones) {
            if (score >= m.at && this._lastMilestone < m.at) {
                this._lastMilestone = m.at;
                this.showToast(m.text, m.color, 2000);
                break;
            }
        }
    }

    /* ─────────────────────────────────────────
       RANK
    ───────────────────────────────────────── */
    _getRank(score) {
        if (score >= 5000) return { tier: 'I',   name: 'DIAMOND', cls: 'rank-diamond' };
        if (score >= 1500) return { tier: 'II',  name: 'GOLD',    cls: 'rank-gold'    };
        if (score >= 500)  return { tier: 'III', name: 'SILVER',  cls: 'rank-silver'  };
        return                     { tier: 'IV',  name: 'BRONZE',  cls: 'rank-bronze'  };
    }

    /* ─────────────────────────────────────────
       CONFETTI
    ───────────────────────────────────────── */
    _spawnConfetti() {
        const colors = ['#ffd700','#00f5ff','#b537f2','#ff4d9e','#39ff14','#ffffff'];
        for (let i = 0; i < 70; i++) {
            const el = document.createElement('div');
            el.className = 'confetti-piece';
            const size = 6 + Math.random() * 8;
            el.style.cssText = `
                left:${Math.random() * 100}vw; top:-10px;
                background:${colors[Math.floor(Math.random() * colors.length)]};
                width:${size}px; height:${size}px;
                border-radius:${Math.random() > 0.5 ? '50%' : '2px'};
                animation-duration:${1.6 + Math.random() * 2}s;
                animation-delay:${Math.random() * 0.8}s;
            `;
            document.body.appendChild(el);
            setTimeout(() => el.remove(), 3500);
        }
    }

    /* ─────────────────────────────────────────
       PARTICLES (Lobby background)
    ───────────────────────────────────────── */
    _spawnParticles() {
        const container = document.getElementById('start-particles');
        if (!container) return;
        const colors = ['#00f5ff','#b537f2','#ffd700','#ff4d9e'];
        for (let i = 0; i < 22; i++) {
            const el = document.createElement('div');
            el.className = 'particle';
            const size = 2 + Math.random() * 5;
            el.style.cssText = `
                left:${Math.random() * 100}%;
                width:${size}px; height:${size}px;
                background:${colors[Math.floor(Math.random() * colors.length)]};
                animation-duration:${6 + Math.random() * 10}s;
                animation-delay:${Math.random() * 9}s;
                filter:blur(${Math.random() > 0.5 ? '1px' : '0px'});
            `;
            container.appendChild(el);
        }
    }

    /* ─────────────────────────────────────────
       COUNT-UP
    ───────────────────────────────────────── */
    _animateCountUp(el, target, duration) {
        const start = performance.now();
        const step = (now) => {
            const p = Math.min((now - start) / duration, 1);
            el.textContent = Math.floor((1 - Math.pow(1 - p, 3)) * target);
            if (p < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
    }

    _refreshBestDisplay() {
        if (this.bestScoreEl) this.bestScoreEl.textContent = this.bestScore;
        if (this.goBestEl)    this.goBestEl.textContent    = this.bestScore;
    }
}
