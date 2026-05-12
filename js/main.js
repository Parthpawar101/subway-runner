import { Game } from './Game.js?v=2';
import { Player } from './Player.js?v=2';
import { InputManager } from './InputManager.js?v=2';
import { WorldManager } from './WorldManager.js?v=4';
import { UIManager } from './UIManager.js?v=4';
import { AudioManager } from './AudioManager.js?v=3';

// Lobby camera state
let lobbyCamX = 0, lobbyCamY = 4, lobbyCamZ = 9;
let lobbyAngle = 0;

let game, player, input, world, ui, audio;
const clock = new window.THREE.Clock();

// Game State
let state = 'start'; // 'start', 'playing', 'gameover'
let score = 0;
let coinCount = 0;
let speed = 15;
let distanceMeters = 0;

// Camera State
let camX = 0, camY = 5, camZ = 8;
let camShake = 0;

function init() {
    game  = new Game();
    player = new Player(game.scene);
    input  = new InputManager();
    world  = new WorldManager(game.scene);
    ui     = new UIManager();
    audio  = new AudioManager();

    ui.showStartScreen();

    // Button events dispatched from UIManager
    document.addEventListener('ui_start', () => {
        if (state === 'start' || state === 'gameover') startGame();
    });

    requestAnimationFrame(animate);
}

function startGame() {
    state = 'playing';
    score = 0;
    coinCount = 0;
    speed = 15;
    distanceMeters = 0;

    player.group.position.set(0, 0, 0);
    player.curLane = 1;
    player.targetX = 0;
    player.velY = 0;
    player.grounded = true;
    player.jumping = false;
    player.sliding = false;

    // Reset power-ups
    player.magnetTimer = 0;
    player.invincibleTimer = 0;
    player.forcefield.visible = false;
    camShake = 0;

    world.reset();
    ui.hideScreens();
    ui.updateScore(score);
    ui.updateCoins(coinCount);
    ui.updateDistance(0);

    audio.playStart();
}

function gameOver() {
    state = 'gameover';

    const fs = Math.floor(score);
    const wasNewBest = fs > ui.bestScore;

    ui.showGameOver(fs, coinCount);

    // Sounds
    audio.playCrash();
    if (wasNewBest) {
        setTimeout(() => audio.playNewBest(), 400);
    }

    // Rank reveal sound
    const rank = fs >= 5000 ? 'diamond' : fs >= 1500 ? 'gold' : fs >= 500 ? 'silver' : 'bronze';
    setTimeout(() => audio.playRankReveal(rank), 800);

    camShake = 1.5;
}

function checkCollisions() {
    const px = player.group.position.x;
    const py = player.group.position.y;
    const pz = player.group.position.z;

    let targetFloorY = 0;
    let isCrashed = false;

    // Obstacles
    for (const ob of world.obstacles) {
        if (!ob.userData.active) continue;

        const dx = Math.abs(ob.position.x - px);
        if (dx > 1.8) continue;

        const t = ob.userData.type;
        let zBounds = 3;
        if (t === 'ramp_train') zBounds = 8;

        const dz = ob.position.z - pz;
        if (Math.abs(dz) > zBounds) continue;

        if (t === 'ramp_train') {
            const localZ = pz - ob.position.z;
            if (localZ > 0) {
                const progress = (8 - localZ) / 8.0;
                const expectedHeight = progress * 5.5;
                if (py >= expectedHeight - 1.5) {
                    targetFloorY = Math.max(targetFloorY, expectedHeight);
                } else {
                    isCrashed = true;
                }
            } else {
                if (py >= 4.0) {
                    targetFloorY = Math.max(targetFloorY, 5.8);
                } else {
                    isCrashed = true;
                }
            }
        }
        else if (t === 'train' || t === 'dumpster') {
            const hitH  = t === 'train' ? 5.5 : 2.5;
            const roofY = t === 'train' ? 5.8 : 2.6;
            if (py >= hitH - 1.5) {
                targetFloorY = Math.max(targetFloorY, roofY);
            } else {
                isCrashed = true;
            }
        }
        else if (t === 'barrier'  && (!player.jumping || py < 1.5)) isCrashed = true;
        else if (t === 'cone_row' && (!player.jumping || py < 1.0)) isCrashed = true;
        else if (t === 'overhead' && !player.sliding) isCrashed = true;
    }

    player.floorY = targetFloorY;

    if (player.invincibleTimer > 0) isCrashed = false;

    // Items
    for (const item of world.items) {
        if (!item.userData.active) continue;
        const itemZ = item.position.z - pz;
        if (itemZ < -0.2 || itemZ > 2.5) continue;
        if (Math.abs(item.position.x - px) > 1.5) continue;
        if (Math.abs(item.position.y - (py + 1.5)) > 2) continue;

        item.userData.active = false;
        item.visible = false;

        if (item.userData.type === 'magnet') {
            player.magnetTimer = 15;
            audio.playPowerup();
            ui.showToast('MAGNET ACTIVE', 'pink', 1800);
        } else if (item.userData.type === 'potion') {
            player.invincibleTimer = 10;
            audio.playPowerup();
            ui.showToast('SHIELD ACTIVE', 'purple', 1800);
        } else if (item.userData.type === 'bomb') {
            world.obstacles.forEach(ob => { ob.userData.active = false; ob.visible = false; });
            camShake = 4.0;
            audio.playExplosion();
            world.createExplosion(item.position);
            ui.showToast('BLAST', 'cyan', 1800);
        }
    }

    // Magnet Physics
    if (player.magnetTimer > 0) {
        for (const c of world.coins) {
            if (!c.userData.active) continue;
            const dist = c.position.distanceTo(player.group.position);
            if (dist < 30 && c.position.z < pz + 5) {
                const targetPos = player.group.position.clone();
                targetPos.y += 1.5;
                c.position.lerp(targetPos, 0.2);
            }
        }
    }

    // Coins
    for (const c of world.coins) {
        if (!c.userData.active) continue;
        const coinZ = c.position.z - pz;
        if (coinZ < -0.2 || coinZ > 2.5) continue;
        if (Math.abs(c.position.x - px) > 1.5) continue;
        if (Math.abs(c.position.y - (py + 1.5)) > 2) continue;

        c.userData.active = false;
        c.visible = false;
        coinCount++;
        score += 10;
        ui.updateCoins(coinCount);
        audio.playCoin();
    }

    if (isCrashed) gameOver();
}

function updateLobbyCamera(dt) {
    // Slow orbital lobby camera showing character from front
    lobbyAngle += dt * 0.18;
    const radius = 9;
    const lx = Math.sin(lobbyAngle) * radius * 0.3;  // gentle side sway
    const lz = player.group.position.z + 8 + Math.cos(lobbyAngle) * 0.5;
    lobbyCamX += (lx - lobbyCamX) * 0.03;
    lobbyCamY += (4.5 - lobbyCamY) * 0.03;
    lobbyCamZ += (lz - lobbyCamZ) * 0.03;
    game.camera.position.set(lobbyCamX, lobbyCamY, lobbyCamZ);
    game.camera.lookAt(player.group.position.x, 2.5, player.group.position.z);
    game.camera.fov = 65;
    game.camera.updateProjectionMatrix();
}

function updateCamera() {
    const targetFOV = 68 + (speed - 15) * 0.28;
    game.camera.fov += (targetFOV - game.camera.fov) * 0.04;
    game.camera.updateProjectionMatrix();

    camShake *= 0.80;
    const shakeOffX = (Math.random() - 0.5) * camShake;
    const shakeOffY = (Math.random() - 0.5) * camShake * 0.5;

    const followX = player.group.position.x * 0.6;
    const tgtCamX = followX + shakeOffX;
    const tgtCamY = 7.5 + player.group.position.y * 0.6 + shakeOffY;
    const tgtCamZ = player.group.position.z + 10.5;

    camX += (tgtCamX - camX) * 0.12;
    camY += (tgtCamY - camY) * 0.08;
    camZ += (tgtCamZ - camZ) * 0.12;

    game.camera.position.set(camX, camY, camZ);
    game.camera.lookAt(
        player.group.position.x * 0.4,
        3.5 + player.group.position.y * 0.5,
        player.group.position.z - 6
    );

    const laneDelta = player.group.position.x - camX;
    game.camera.rotation.z = -laneDelta * 0.05;
}

function animate() {
    requestAnimationFrame(animate);

    const dt = Math.min(clock.getDelta(), 0.05);
    const t  = clock.getElapsedTime();

    const commands = input.getCommands();

    if (state === 'start') {
        if (commands.includes('start') || commands.includes('jump')) startGame();
    } else if (state === 'gameover') {
        if (commands.includes('start') || commands.includes('jump')) startGame();
    } else if (state === 'playing') {
        player.processInput(commands);

        speed = Math.min(50, speed + dt * 0.16);

        // Score (distance-based + coin bonus)
        score += speed * dt * 0.5;
        distanceMeters += speed * dt * 0.5; // ~0.5m per score unit
        ui.updateScore(score);
        ui.updateDistance(distanceMeters);

        world.update(dt, t, speed, score);
        checkCollisions();
        ui.updatePowerups(player.magnetTimer, player.invincibleTimer);
    }

    player.update(dt, t, state === 'playing');

    // Camera
    if (state === 'start') {
        updateLobbyCamera(dt);
    } else {
        updateCamera();
    }

    game.sun.position.x = player.group.position.x + 5;
    game.sun.target.position.copy(player.group.position);

    game.render();
}

window.onload = init;
