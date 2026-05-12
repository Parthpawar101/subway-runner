import { Game } from './Game.js?v=2';
import { Player } from './Player.js?v=2';
import { InputManager } from './InputManager.js?v=2';
import { WorldManager } from './WorldManager.js?v=4';
import { UIManager } from './UIManager.js?v=2';
import { AudioManager } from './AudioManager.js?v=2';

let game, player, input, world, ui, audio;
const clock = new window.THREE.Clock();

// Game State
let state = 'start'; // 'start', 'playing', 'gameover'
let score = 0;
let coinCount = 0;
let speed = 15;

// Camera State (Final Subway Surfers Style)
let camX = 0, camY = 5, camZ = 8;
let camShake = 0;

function init() {
    game = new Game();
    player = new Player(game.scene);
    input = new InputManager();
    world = new WorldManager(game.scene);
    ui = new UIManager();
    audio = new AudioManager();

    ui.showStartScreen();
    
    requestAnimationFrame(animate);
}

function startGame() {
    state = 'playing';
    score = 0;
    coinCount = 0;
    speed = 15;
    
    player.group.position.set(0, 0, 0);
    player.curLane = 1;
    player.targetX = 0;
    player.velY = 0;
    player.grounded = true;
    player.jumping = false;
    player.sliding = false;
    
    world.reset();
    ui.hideScreens();
    ui.updateScore(score);
    ui.updateCoins(coinCount);
    
    audio.playStart();
}

function gameOver() {
    state = 'gameover';
    ui.showGameOver(score, coinCount);
    audio.playCrash();
    
    // Slight camera shake on impact
    camShake = 1.5;
}

function checkCollisions() {
    const px = player.group.position.x;
    const py = player.group.position.y;
    const pz = player.group.position.z;

    // Obstacles
    for (const ob of world.obstacles) {
        if (!ob.userData.active) continue;
        const dz = Math.abs(ob.position.z - pz);
        if (dz > 3) continue;
        const dx = Math.abs(ob.position.x - px);
        if (dx > 1.8) continue;
        
        const t = ob.userData.type;
        if (t === 'train') { gameOver(); return; }
        if (t === 'dumpster') { gameOver(); return; }
        if (t === 'barrier' && !player.jumping) { gameOver(); return; }
        if (t === 'barrier' && player.jumping && py < 1.5) { gameOver(); return; }
        if (t === 'cone_row' && !player.jumping) { gameOver(); return; }
        if (t === 'cone_row' && player.jumping && py < 1.0) { gameOver(); return; }
        if (t === 'overhead' && !player.sliding) { gameOver(); return; }
    }

    // Coins
    for (const c of world.coins) {
        if (!c.userData.active) continue;
        const dz = Math.abs(c.position.z - pz);
        if (dz > 1.5) continue;
        const dx = Math.abs(c.position.x - px);
        if (dx > 1.5) continue;
        const dy = Math.abs(c.position.y - (py + 1.5));
        if (dy > 2) continue;
        
        c.userData.active = false;
        c.visible = false;
        coinCount++;
        score += 10;
        ui.updateCoins(coinCount);
        audio.playCoin();
    }
}

function updateCamera() {
    // FOV (speed effect)
    const targetFOV = 68 + (speed - 15) * 0.28;
    game.camera.fov += (targetFOV - game.camera.fov) * 0.04;
    game.camera.updateProjectionMatrix();

    // Camera shake
    camShake *= 0.80;
    const shakeOffX = (Math.random() - 0.5) * camShake;
    const shakeOffY = (Math.random() - 0.5) * camShake * 0.5;

    // 🔥 FOLLOW SYSTEM (THE FIX)
    const followX = player.group.position.x * 0.6;   // smooth lane follow

    const tgtCamX = followX + shakeOffX;
    const tgtCamY = 7.5 + shakeOffY;
    const tgtCamZ = player.group.position.z + 10.5;

    // smooth interpolation
    camX += (tgtCamX - camX) * 0.12;
    camY += (tgtCamY - camY) * 0.12;
    camZ += (tgtCamZ - camZ) * 0.12;

    game.camera.position.set(camX, camY, camZ);

    // 🎯 LOOK AHEAD (VERY IMPORTANT)
    game.camera.lookAt(
        player.group.position.x * 0.4,
        3.5,
        player.group.position.z - 6
    );

    // 🎮 OPTIONAL: lane tilt effect
    const laneDelta = player.group.position.x - camX;
    game.camera.rotation.z = -laneDelta * 0.05;
}

function animate() {
    requestAnimationFrame(animate);
    
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.getElapsedTime();

    // Process inputs
    const commands = input.getCommands();
    
    if (state === 'start') {
        if (commands.includes('start') || commands.includes('jump')) startGame();
    } else if (state === 'gameover') {
        if (commands.includes('start') || commands.includes('jump')) startGame();
    } else if (state === 'playing') {
        player.processInput(commands);
        
        // Speed up over time (cap at 50 instead of 35 for higher difficulty)
        speed = Math.min(50, speed + dt * 0.16);
        
        // Score
        score += speed * dt * 0.5;
        ui.updateScore(score);
        
        // Pass score to world for difficulty scaling
        world.update(dt, t, speed, score);
        checkCollisions();
    }
    
    // Always update player animation
    player.update(dt, t, state === 'playing');
    
    // Always update camera
    updateCamera();
    
    // Sun follows player
    game.sun.position.x = player.group.position.x + 5;
    game.sun.target.position.copy(player.group.position);
    
    // Render the scene
    game.render();
}

// Start everything once the window is loaded
window.onload = init;
