export class WorldManager {
    constructor(scene) {
        this.scene = scene;
        this.THREE = window.THREE;

        // Configuration
        this.LANE_W = 3;
        this.LANES = [-this.LANE_W, 0, this.LANE_W];
        this.TILE_LEN = 50;
        this.TILE_COUNT = 4;
        this.SPAWN_Z = -80;
        this.DESPAWN_Z = 15;

        // State arrays
        this.tiles = [];
        this.buildings = [];
        this.obstacles = [];
        this.coins = [];

        // Timers
        this.obstacleTimer = 0;
        this.coinTimer = 0;

        this._setupMaterials();
        this._initWorld();
    }

    _setupMaterials() {
        this.mat = {
            road: new this.THREE.MeshStandardMaterial({ color: 0x444444, roughness: 0.9 }),
            sidewalk: new this.THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.8 }),
            line: new this.THREE.MeshBasicMaterial({ color: 0xffffff }),
            train: new this.THREE.MeshStandardMaterial({ color: 0xcc2222, roughness: 0.4, metalness: 0.3 }),
            trainTop: new this.THREE.MeshStandardMaterial({ color: 0xee4444, roughness: 0.4 }),
            barrier: new this.THREE.MeshStandardMaterial({ color: 0xddaa00, roughness: 0.5 }),
            barrierStripe: new this.THREE.MeshBasicMaterial({ color: 0x111111 }),
            overhead: new this.THREE.MeshStandardMaterial({ color: 0x666666, roughness: 0.3, metalness: 0.5 }),
            dumpster: new this.THREE.MeshStandardMaterial({ color: 0x115522, roughness: 0.8 }),
            cone: new this.THREE.MeshStandardMaterial({ color: 0xff5500, roughness: 0.5 }),
            coneBase: new this.THREE.MeshBasicMaterial({ color: 0xffffff }),
            coin: new this.THREE.MeshStandardMaterial({ 
                color: 0xffdd00, roughness: 0.2, metalness: 0.8, 
                emissive: 0xffaa00, emissiveIntensity: 0.3 
            })
        };
        this.bColors = [0xcc3333, 0x3366cc, 0x33aa55, 0xccaa22, 0x9933cc, 0xcc6633, 0x33aaaa, 0xaa3366];
        this.coinGeo = new this.THREE.CylinderGeometry(0.4, 0.4, 0.12, 16);
        this.coneGeo = new this.THREE.ConeGeometry(0.4, 1.2, 16);
    }

    _initWorld() {
        // Create Tiles
        for (let i = 0; i < this.TILE_COUNT; i++) {
            const t = this._makeTile();
            t.position.z = -i * this.TILE_LEN;
            this.tiles.push(t);
        }

        // Create Buildings
        for (let z = 10; z > this.SPAWN_Z - 20; z -= 8 + Math.random() * 5) {
            this.buildings.push(this._makeBuilding(z, -1)); // Left
            this.buildings.push(this._makeBuilding(z, 1));  // Right
        }
    }

    _makeTile() {
        const g = new this.THREE.Group();
        const road = new this.THREE.Mesh(new this.THREE.BoxGeometry(12, 0.3, this.TILE_LEN), this.mat.road);
        road.receiveShadow = true; 
        g.add(road);

        // Sidewalks
        [[-7.5], [7.5]].forEach(([x]) => {
            const sw = new this.THREE.Mesh(new this.THREE.BoxGeometry(3, 0.5, this.TILE_LEN), this.mat.sidewalk);
            sw.position.set(x, 0.1, 0); 
            sw.receiveShadow = true; 
            g.add(sw);
        });

        // Lane lines
        for (let i = -1; i <= 1; i += 2) {
            for (let z = -this.TILE_LEN / 2 + 2; z < this.TILE_LEN / 2; z += 4) {
                const ln = new this.THREE.Mesh(new this.THREE.BoxGeometry(0.15, 0.02, 1.5), this.mat.line);
                ln.position.set(i * this.LANE_W / 2 + i * 0.75, 0.16, z); 
                g.add(ln);
            }
        }
        g.position.y = -1.05;
        this.scene.add(g);
        return g;
    }

    _makeBuilding(z, side) {
        const h = 8 + Math.random() * 14;
        const w = 3 + Math.random() * 4;
        const d = 5 + Math.random() * 6;
        const color = this.bColors[Math.floor(Math.random() * this.bColors.length)];
        const mat = new this.THREE.MeshStandardMaterial({ color, roughness: 0.7 });
        const m = new this.THREE.Mesh(new this.THREE.BoxGeometry(w, h, d), mat);
        m.position.set(side * (10 + Math.random() * 4), h / 2 - 1.05, z);
        m.castShadow = true;
        this.scene.add(m);
        return m;
    }

    _makeObstacle(type, lane) {
        const g = new this.THREE.Group();
        g.userData = { type, active: false, lane };

        if (type === 'train') {
            const b = new this.THREE.Mesh(new this.THREE.BoxGeometry(2.4, 5.5, 5), this.mat.train);
            b.position.y = 2.75; b.castShadow = true; g.add(b);
            const top = new this.THREE.Mesh(new this.THREE.BoxGeometry(2.2, 1, 4.5), this.mat.trainTop);
            top.position.y = 5.8; g.add(top);
        } else if (type === 'barrier') {
            const b = new this.THREE.Mesh(new this.THREE.BoxGeometry(2.8, 1.4, 1), this.mat.barrier);
            b.position.y = 0.7; b.castShadow = true; g.add(b);
            const stripe = new this.THREE.Mesh(new this.THREE.BoxGeometry(2.8, 0.3, 1.05), this.mat.barrierStripe);
            stripe.position.y = 0.7; g.add(stripe);
        } else if (type === 'dumpster') {
            const b = new this.THREE.Mesh(new this.THREE.BoxGeometry(2.6, 2.5, 2.6), this.mat.dumpster);
            b.position.y = 1.25; b.castShadow = true; g.add(b);
            const lid = new this.THREE.Mesh(new this.THREE.BoxGeometry(2.7, 0.2, 2.7), new this.THREE.MeshBasicMaterial({color: 0x111111}));
            lid.position.y = 2.6; g.add(lid);
        } else if (type === 'cone_row') {
            [-1, 0, 1].forEach(xOff => {
                const c = new this.THREE.Mesh(this.coneGeo, this.mat.cone);
                c.position.set(xOff, 0.6, 0); c.castShadow = true; g.add(c);
                const s = new this.THREE.Mesh(new this.THREE.CylinderGeometry(0.3, 0.3, 0.3, 16), this.mat.coneBase);
                s.position.set(xOff, 0.5, 0); g.add(s);
            });
        } else { // overhead
            const b = new this.THREE.Mesh(new this.THREE.BoxGeometry(3.2, 0.6, 1.2), this.mat.overhead);
            b.position.y = 3.2; b.castShadow = true; g.add(b);
            [[-1.4], [1.4]].forEach(([x]) => {
                const p = new this.THREE.Mesh(new this.THREE.BoxGeometry(0.3, 6.4, 0.3), this.mat.overhead);
                p.position.set(x, 3.2, 0); g.add(p);
            });
        }
        g.position.set(this.LANES[lane], -0.9, this.SPAWN_Z);
        this.scene.add(g);
        return g;
    }

    _makeCoin(lane, z) {
        const m = new this.THREE.Mesh(this.coinGeo, this.mat.coin);
        m.rotation.x = Math.PI / 2;
        m.position.set(this.LANES[lane], 1.5, z);
        m.userData = { active: false, lane };
        this.scene.add(m);
        return m;
    }

    spawnObstacle(forceLane = -1, forceType = null) {
        const types = ['train', 'barrier', 'overhead', 'dumpster', 'cone_row'];
        const type = forceType || types[Math.floor(Math.random() * types.length)];
        const lane = forceLane !== -1 ? forceLane : Math.floor(Math.random() * 3);
        
        let ob = this.obstacles.find(o => !o.userData.active);
        
        if (!ob) { 
            ob = this._makeObstacle(type, lane); 
            this.obstacles.push(ob); 
        } else {
            ob.userData.type = type; 
            ob.userData.lane = lane;
            // Rebuild visuals for pooled obstacle
            while (ob.children.length) ob.remove(ob.children[0]);
            const temp = this._makeObstacle(type, lane);
            while (temp.children.length) { 
                const c = temp.children[0]; 
                temp.remove(c); 
                ob.add(c); 
            }
            this.scene.remove(temp);
        }
        
        ob.position.set(this.LANES[lane], -0.9, this.SPAWN_Z);
        ob.userData.active = true;
        ob.visible = true;
    }

    spawnCoinRow() {
        const lane = Math.floor(Math.random() * 3);
        for (let i = 0; i < 4; i++) {
            let c = this.coins.find(x => !x.userData.active);
            if (!c) { 
                c = this._makeCoin(lane, this.SPAWN_Z - i * 3); 
                this.coins.push(c); 
            } else { 
                c.position.set(this.LANES[lane], 1.5, this.SPAWN_Z - i * 3); 
                c.userData.lane = lane; 
            }
            c.userData.active = true;
            c.visible = true;
        }
    }

    reset() {
        this.obstacles.forEach(o => { o.userData.active = false; o.position.z = this.SPAWN_Z - 50; });
        this.coins.forEach(c => { c.userData.active = false; c.position.z = this.SPAWN_Z - 50; });
        this.obstacleTimer = 0;
        this.coinTimer = 0;
    }

    update(dt, t, speed, score) {
        // Move tiles
        for (const tile of this.tiles) {
            tile.position.z += speed * dt;
            if (tile.position.z > this.TILE_LEN) {
                const minZ = Math.min(...this.tiles.map(t => t.position.z));
                tile.position.z = minZ - this.TILE_LEN;
            }
        }

        // Move buildings
        for (const b of this.buildings) {
            b.position.z += speed * dt;
            if (b.position.z > 30) {
                b.position.z = this.SPAWN_Z - Math.random() * 20;
                // keep the same side — buildings alternate left/right by index
                const side = this.buildings.indexOf(b) % 2 === 0 ? -1 : 1;
                b.position.x = side * (10 + Math.random() * 4);
            }
        }

        // Move obstacles
        for (const ob of this.obstacles) {
            if (!ob.userData.active) continue;
            ob.position.z += speed * dt;
            if (ob.position.z > this.DESPAWN_Z) {
                ob.userData.active = false;
                ob.visible = false;
            }
        }

        // Move coins
        for (const c of this.coins) {
            if (!c.userData.active) continue;
            c.position.z += speed * dt;
            c.rotation.y = t * 3;
            if (c.position.z > this.DESPAWN_Z) { 
                c.userData.active = false; 
                c.visible = false; 
            }
        }

        // Spawning logic based on difficulty (score)
        this.obstacleTimer += dt;
        
        // Difficulty ratio from 0.0 to 1.0 (reaches max at score 3000)
        const difficultyRatio = Math.min(1.0, score / 3000); 
        
        // Base interval 1.8s. Scales down to 0.4s at max difficulty
        const spawnInterval = 1.8 - (difficultyRatio * 1.4);
        
        if (this.obstacleTimer > spawnInterval) { 
            // At higher difficulty, there is a chance to spawn 2 obstacles side-by-side
            const multiSpawnChance = difficultyRatio * 0.45; // Up to 45% chance for a double
            
            if (Math.random() < multiSpawnChance) {
                // Spawn two obstacles!
                const lane1 = Math.floor(Math.random() * 3);
                let lane2 = Math.floor(Math.random() * 3);
                while(lane2 === lane1) lane2 = Math.floor(Math.random() * 3);
                
                this.spawnObstacle(lane1);
                
                // For the second obstacle, only spawn a barrier or overhead to avoid impossible train walls
                const safeTypes = ['barrier', 'overhead'];
                const type2 = safeTypes[Math.floor(Math.random() * safeTypes.length)];
                this.spawnObstacle(lane2, type2);
            } else {
                this.spawnObstacle(); // Single normal spawn
            }
            
            this.obstacleTimer = 0; 
        }

        this.coinTimer += dt;
        // Coins spawn slightly more frequently as speed increases
        const coinInterval = Math.max(0.6, 1.2 - (difficultyRatio * 0.6));
        if (this.coinTimer > coinInterval) { 
            this.spawnCoinRow(); 
            this.coinTimer = 0; 
        }
    }
}
