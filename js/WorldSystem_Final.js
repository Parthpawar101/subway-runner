export class WorldSystem_Final {
    constructor(scene) {
        this.scene = scene;
        this.THREE = window.THREE;

        // Configuration
        this.LANE_W = 4;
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
        this.items = [];
        this.explosions = [];

        // Timers
        this.obstacleTimer = 0;
        this.coinTimer = 0;

        // Environment Tracking (Unified)
        this.worldState = 'street'; // 'street', 'approach', 'tunnel'
        this.stateDist = 0;
        this.lastWorldZ = 20; // Master Tracker for all environment objects
        this.buildings = [];
        this.tunnels = [];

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
            ramp: new this.THREE.MeshStandardMaterial({ color: 0x884422, roughness: 0.9 }),
            coin: new this.THREE.MeshStandardMaterial({ 
                color: 0xffdd00, roughness: 0.2, metalness: 0.8, 
                emissive: 0xffaa00, emissiveIntensity: 0.3 
            }),
            magnet: new this.THREE.MeshStandardMaterial({ color: 0xee2222, emissive: 0xaa1111, roughness: 0.3 }),
            potion: new this.THREE.MeshStandardMaterial({ color: 0xff00ff, emissive: 0xaa00aa, roughness: 0.3, transparent: true, opacity: 0.8 }),
            bomb: new this.THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 }),
            window: new this.THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xffcc33, emissiveIntensity: 0.5 }),
            roof: new this.THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.9 }),
            headlight: new this.THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 1.5 }),
            warning: new this.THREE.MeshStandardMaterial({ color: 0xffaa00, emissive: 0xffaa00, emissiveIntensity: 1.0 }),
            caution: new this.THREE.MeshStandardMaterial({ color: 0xffcc00, roughness: 0.5 }),
            metal: new this.THREE.MeshStandardMaterial({ color: 0x999999, roughness: 0.2, metalness: 0.9 }),
            glass: new this.THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.1, metalness: 0.9 }),
            stripe_black: new this.THREE.MeshBasicMaterial({ color: 0x111111 })
        };
        this.bColors = [0x3d3d3d, 0x2c3e50, 0x4b4b4b, 0x2f3640, 0x353b48, 0x57606f];
        this.tColors = [0x222222, 0x2255aa, 0x004488, 0xcc2222]; // Sleek train colors
        this.coinGeo = new this.THREE.CylinderGeometry(0.4, 0.4, 0.12, 16);
        this.coneGeo = new this.THREE.ConeGeometry(0.4, 1.2, 16);
        this.geoMagnet = new this.THREE.TorusGeometry(0.4, 0.15, 8, 16, Math.PI);
        this.geoPotion = new this.THREE.CylinderGeometry(0.2, 0.3, 0.6, 12);
        this.geoBomb = new this.THREE.SphereGeometry(0.4, 16, 16);
        this.geoExplosionSphere = new this.THREE.SphereGeometry(1, 16, 16);
        this.geoExplosionParticle = new this.THREE.BoxGeometry(0.5, 0.5, 0.5);
        this.matExplosion = new this.THREE.MeshBasicMaterial({ color: 0xffaa00, transparent: true, opacity: 1 });
        this.matParticle = new this.THREE.MeshBasicMaterial({ color: 0xff4400, transparent: true, opacity: 1 });
    }

    _initWorld() {
        // Create Tiles
        for (let i = 0; i < this.TILE_COUNT; i++) {
            const t = this._makeTile();
            t.position.z = -i * this.TILE_LEN;
            this.tiles.push(t);
        }

        // Create Buildings (Initial fill)
        const INITIAL_FILL = -400;
        while (this.lastWorldZ > INITIAL_FILL) {
            this.buildings.push(this._makeBuilding(this.lastWorldZ, -1));
            this.buildings.push(this._makeBuilding(this.lastWorldZ, 1));
            this.lastWorldZ -= 12;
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
            const lx = i * 2; // Lines at -2 and 2
            for (let z = -this.TILE_LEN / 2 + 2; z < this.TILE_LEN / 2; z += 4) {
                const ln = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.02, 2.0), this.mat.line);
                ln.position.set(lx, 0.16, z); 
                g.add(ln);
            }
        }
        g.position.y = -1.05;
        this.scene.add(g);
        return g;
    }

    _makeBuilding(z, side) {
        const THREE = this.THREE;
        const h = 12 + Math.random() * 18;
        const w = 6;
        const d = 12; // Fixed depth for perfect tracking
        
        const group = new THREE.Group();
        const color = this.bColors[Math.floor(Math.random() * this.bColors.length)];
        const mainMat = new THREE.MeshStandardMaterial({ color, roughness: 0.8 });
        
        // Body
        const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mainMat);
        body.position.y = h / 2 - 1.05;
        body.castShadow = true;
        body.receiveShadow = true;
        group.add(body);

        // Windows
        const winRows = Math.floor(h / 2.5);
        const winCols = Math.floor(d / 2.2);
        const winGeo = new THREE.PlaneGeometry(0.6, 1.0);
        
        for (let r = 0; r < winRows; r++) {
            for (let c = 0; c < winCols; c++) {
                if (Math.random() > 0.3) {
                    const win = new THREE.Mesh(winGeo, this.mat.window.clone());
                    // Random light state
                    if (Math.random() > 0.5) {
                        win.material.emissiveIntensity = 0.8;
                    } else {
                        win.material.emissive.set(0x000000);
                    }
                    
                    // Position windows on the face pointing to road
                    const xOff = side === -1 ? w / 2 + 0.02 : -w / 2 - 0.02;
                    win.position.set(xOff, 2 + r * 2.5, -(d / 2) + 1.5 + c * 2.2);
                    win.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2;
                    group.add(win);
                }
            }
        }

        // Roof Ledge
        const ledge = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.4, d + 0.4), this.mat.roof);
        ledge.position.y = h - 1.05;
        group.add(ledge);

        // Random Water Tower or AC unit
        if (Math.random() > 0.5) {
            const detail = new THREE.Mesh(new THREE.BoxGeometry(2, 1.5, 2), this.mat.roof);
            detail.position.set(0, h + 0.7 - 1.05, 0);
            group.add(detail);
        }

        group.position.set(side * 9.5, 0, z - d / 2);
        this.scene.add(group);

        return group;
    }

    _makeObstacle(type, lane) {
        const THREE = this.THREE;
        const g = new THREE.Group();
        g.userData = { type, active: false, lane };

        if (type === 'train' || type === 'ramp_train') {
            const isRamp = type === 'ramp_train';
            const tLen = isRamp ? 8 : 7;
            const tZ = isRamp ? -4 : 0;
            const tColor = this.tColors[Math.floor(Math.random() * this.tColors.length)];
            const tMat = new THREE.MeshStandardMaterial({ color: tColor, roughness: 0.4, metalness: 0.5 });

            // 1. Main Body
            const b = new THREE.Mesh(new THREE.BoxGeometry(2.4, 4.8, tLen), tMat);
            b.position.set(0, 2.4, tZ); b.castShadow = true; b.receiveShadow = true; g.add(b);
            
            // 2. Roof section (Detailed)
            const top = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.4, tLen + 0.1), this.mat.roof);
            top.position.set(0, 5.0, tZ); g.add(top);
            for (let i = -1; i <= 1; i++) {
                const ridge = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.1, 0.4), this.mat.metal);
                ridge.position.set(0, 5.2, tZ + i * (tLen / 3)); g.add(ridge);
            }

            // 3. Side Windows & Doors
            const winG = new THREE.PlaneGeometry(1.2, 0.8);
            const doorG = new THREE.PlaneGeometry(1.0, 3.5);
            [[-1.21, Math.PI/2], [1.21, -Math.PI/2]].forEach(([x, ry]) => {
                // Windows
                for (let i = -1; i <= 1; i++) {
                    const w = new THREE.Mesh(winG, this.mat.glass);
                    w.position.set(x, 3.8, tZ + i * (tLen / 4)); w.rotation.y = ry; g.add(w);
                }
                // Doors
                const d1 = new THREE.Mesh(doorG, this.mat.glass);
                d1.position.set(x, 1.75, tZ - (tLen / 6)); d1.rotation.y = ry; g.add(d1);
                const d2 = new THREE.Mesh(doorG, this.mat.glass);
                d2.position.set(x, 1.75, tZ + (tLen / 6)); d2.rotation.y = ry; g.add(d2);
            });

            // 4. Front Cabin (Only for standard trains)
            if (!isRamp) {
                const cab = new THREE.Mesh(new THREE.BoxGeometry(2.41, 4.81, 0.5), tMat);
                cab.position.set(0, 2.4, tZ + tLen / 2 + 0.2); g.add(cab);
                const cabWin = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 2.0), this.mat.glass);
                cabWin.position.set(0, 3.4, tZ + tLen / 2 + 0.46); g.add(cabWin);
                
                // Headlights
                [[-0.8, 1.0, tZ + tLen / 2 + 0.46], [0.8, 1.0, tZ + tLen / 2 + 0.46]].forEach(([x, y, z]) => {
                    const h = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.1), this.mat.headlight);
                    h.position.set(x, y, z); g.add(h);
                });
                // Metal Bumper
                const bump = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.8, 0.4), this.mat.metal);
                bump.position.set(0, 0.4, tZ + tLen / 2 + 0.4); g.add(bump);
            }

            if (isRamp) {
                // Ramp matching new height
                const rampGeo = new THREE.BufferGeometry();
                const w = 1.2, h = 4.8, l = 8;
                const vertices = new Float32Array([
                    -w, 0, l,   w, 0, l,  -w, h, 0,
                     w, 0, l,   w, h, 0,  -w, h, 0,
                    -w, 0, 0,  -w, 0, l,  -w, h, 0,
                     w, 0, l,   w, 0, 0,   w, h, 0,
                     w, 0, 0,  -w, 0, 0,   w, h, 0,
                    -w, 0, 0,  -w, h, 0,   w, h, 0,
                    -w, 0, 0,   w, 0, 0,  -w, 0, l,
                     w, 0, 0,   w, 0, l,  -w, 0, l
                ]);
                rampGeo.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
                rampGeo.computeVertexNormals();
                const rampMesh = new THREE.Mesh(rampGeo, this.mat.ramp);
                rampMesh.position.set(0, 0, 0); g.add(rampMesh);
            }
        } else if (type === 'barrier') {
            // Detailed A-Frame Barrier
            const legs = [[-1.2], [1.2]];
            legs.forEach(([x]) => {
                const leg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.8, 0.2), this.mat.metal);
                leg.position.set(x, 0.9, 0); leg.rotation.z = x > 0 ? 0.2 : -0.2;
                g.add(leg);
            });
            const board = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.8, 0.2), this.mat.barrier);
            board.position.y = 1.2; g.add(board);
            // Stripes
            const stripeG = new THREE.PlaneGeometry(3.01, 0.2);
            for (let i = -1; i <= 1; i++) {
                const s = new THREE.Mesh(stripeG, this.mat.stripe_black);
                s.position.set(0, 1.2 + i * 0.25, 0.11); g.add(s);
            }
            // Pulsing Warning Light
            const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), this.mat.warning);
            lamp.position.y = 1.8; g.add(lamp);
            lamp.userData = { pulse: true };
        } else if (type === 'dumpster') {
            // Detailed Urban Dumpster
            const body = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.0, 2.6), this.mat.dumpster);
            body.position.y = 1.1; g.add(body);
            const lid = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.2, 2.7), this.mat.metal);
            lid.position.y = 2.1; lid.rotation.x = -0.15; g.add(lid);
            // Wheels
            const whG = new THREE.CylinderGeometry(0.2, 0.2, 0.2, 8);
            [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([x, z]) => {
                const w = new THREE.Mesh(whG, this.mat.metal);
                w.position.set(x, 0.1, z); w.rotation.z = Math.PI / 2; g.add(w);
            });
            // Side Pockets
            const pG = new THREE.BoxGeometry(0.3, 0.6, 1.8);
            [[-1.4], [1.4]].forEach(([x]) => {
                const p = new THREE.Mesh(pG, this.mat.metal);
                p.position.set(x, 1.2, 0); g.add(p);
            });
        } else if (type === 'cone_row') {
            [-1, 0, 1].forEach(xOff => {
                const c = new THREE.Mesh(this.coneGeo, this.mat.cone);
                c.position.set(xOff, 0.6, 0); c.castShadow = true; g.add(c);
                const strip = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.35, 0.2, 16), this.mat.coneBase);
                strip.position.set(xOff, 0.8, 0); g.add(strip);
            });
        } else { // overhead
            const beam = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.6, 0.6), this.mat.metal);
            beam.position.y = 3.6; g.add(beam);
            // Caution stripes
            const sG = new THREE.PlaneGeometry(0.4, 0.6);
            for (let i = -4; i <= 4; i++) {
                const s = new THREE.Mesh(sG, this.mat.stripe_black);
                s.position.set(i * 0.45, 3.6, 0.31);
                s.rotation.z = 0.5; g.add(s);
            }
            [[-1.8], [1.8]].forEach(([x]) => {
                const p = new THREE.Mesh(new THREE.BoxGeometry(0.4, 7.5, 0.4), this.mat.metal);
                p.position.set(x, 3.75, 0); g.add(p);
            });
        }
        g.position.set(this.LANES[lane], -0.9, this.SPAWN_Z);
        this.scene.add(g);
        return g;
    }

    spawnCoin(lane, z, y = 1.5) {
        let c = this.coins.find(x => !x.userData.active);
        if (!c) {
            c = new this.THREE.Mesh(this.coinGeo, this.mat.coin);
            c.rotation.x = Math.PI / 2;
            this.scene.add(c);
            this.coins.push(c);
        }
        c.position.set(this.LANES[lane], y, z);
        c.userData = { active: true, lane };
        c.visible = true;
        return c;
    }

    spawnItem(lane, z) {
        const types = ['magnet', 'potion', 'bomb'];
        const type = types[Math.floor(Math.random() * types.length)];
        
        let item = this.items.find(x => !x.userData.active && x.userData.type === type);
        if (!item) {
            let geo, mat;
            if (type === 'magnet') { geo = this.geoMagnet; mat = this.mat.magnet; }
            if (type === 'potion') { geo = this.geoPotion; mat = this.mat.potion; }
            if (type === 'bomb') { geo = this.geoBomb; mat = this.mat.bomb; }
            
            item = new this.THREE.Mesh(geo, mat);
            if (type === 'bomb') {
                const fuse = new this.THREE.Mesh(new this.THREE.CylinderGeometry(0.05, 0.05, 0.2), new this.THREE.MeshBasicMaterial({color:0xddccaa}));
                fuse.position.y = 0.4;
                item.add(fuse);
            }
            this.scene.add(item);
            this.items.push(item);
        }
        item.position.set(this.LANES[lane], 1.5, z);
        item.userData = { active: true, lane, type, isItem: true };
        item.visible = true;
        return item;
    }

    createExplosion(pos) {
        const group = new this.THREE.Group();
        group.position.copy(pos);
        
        const sphere = new this.THREE.Mesh(this.geoExplosionSphere, this.matExplosion.clone());
        group.add(sphere);
        
        const particles = [];
        for (let i = 0; i < 15; i++) {
            const p = new this.THREE.Mesh(this.geoExplosionParticle, this.matParticle.clone());
            p.userData = {
                vx: (Math.random() - 0.5) * 30,
                vy: (Math.random() - 0.5) * 30,
                vz: (Math.random() - 0.5) * 30
            };
            group.add(p);
            particles.push(p);
        }
        
        this.scene.add(group);
        this.explosions.push({ group, sphere, particles, life: 1.0 });
    }

    spawnObstacle(forceLane = -1, forceType = null, offsetZ = 0) {
        const types = ['train', 'barrier', 'overhead', 'dumpster', 'cone_row', 'ramp_train'];
        const type = forceType || types[Math.floor(Math.random() * types.length)];
        const lane = forceLane !== -1 ? forceLane : Math.floor(Math.random() * 3);
        
        this._spawnSpecificObstacle(type, lane, offsetZ);
    }

    _spawnSpecificObstacle(type, lane, offsetZ) {
        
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
        
        ob.position.set(this.LANES[lane], -0.9, this.SPAWN_Z + offsetZ);
        ob.userData.active = true;
        ob.visible = true;

        // --- Phase 2: High-Altitude Coins ---
        if (type === 'ramp_train') {
            for (let i = 0; i < 4; i++) {
                const fraction = i / 3;
                const localZ = 7 - fraction * 7; 
                const localY = fraction * 5.5; 
                this.spawnCoin(lane, ob.position.z + localZ, -0.9 + localY + 1.2);
            }
            for (let i = 0; i < 3; i++) {
                const localZ = -1 - i * 3; 
                this.spawnCoin(lane, ob.position.z + localZ, 6.2);
            }
        } else if (type === 'train') {
            if (Math.random() > 0.3) {
                for (let i = 0; i < 3; i++) {
                    const localZ = 2 - i * 2; 
                    this.spawnCoin(lane, ob.position.z + localZ, 6.2);
                }
            }
        }
    }

    spawnCoinRow() {
        const lane = Math.floor(Math.random() * 3);
        if (Math.random() < 0.08) { // 8% chance to spawn an item instead
            this.spawnItem(lane, this.SPAWN_Z);
            return;
        }
        for (let i = 0; i < 4; i++) {
            this.spawnCoin(lane, this.SPAWN_Z - i * 3);
        }
    }

    reset() {
        // Clear all buildings to start fresh
        this.buildings.forEach(b => {
            this.scene.remove(b);
            b.traverse(node => {
                if (node.material) node.material.dispose();
                if (node.geometry) node.geometry.dispose();
            });
        });
        this.buildings = [];
        this.lastWorldZ = 20;
        this.worldState = 'street';
        this.stateDist = 0;

        // Re-initialize initial buildings
        const INITIAL_FILL = -400;
        while (this.lastWorldZ > INITIAL_FILL) {
            this.buildings.push(this._makeBuilding(this.lastWorldZ, -1));
            this.buildings.push(this._makeBuilding(this.lastWorldZ, 1));
            this.lastWorldZ -= 12;
        }

        this.obstacles.forEach(o => { o.userData.active = false; o.position.z = this.SPAWN_Z - 50; });
        this.coins.forEach(c => { c.userData.active = false; c.position.z = this.SPAWN_Z - 50; });
        this.items.forEach(i => { i.userData.active = false; i.position.z = this.SPAWN_Z - 50; });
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

        // Move master tracker
        this.lastWorldZ += speed * dt;

        for (let i = this.buildings.length - 1; i >= 0; i--) {
            const b = this.buildings[i];
            b.position.z += speed * dt;
            
            // If building is behind camera, despawn it
            if (b.position.z > 40) {
                this.scene.remove(b);
                b.traverse(node => {
                    if (node.material) node.material.dispose();
                    if (node.geometry) node.geometry.dispose();
                });
                this.buildings.splice(i, 1);
            }
        }

        // Track state distance
        this.stateDist += speed * dt;
        
        // FAST TEST Phased Logic:
        // Score 0-100: Street
        // Score 100-200: Approach (The Gap)
        // Score 200+: Tunnel
        if (this.worldState === 'street' && this.stateDist > 200) {
            this.worldState = 'approach';
            this.stateDist = 0;
        } else if (this.worldState === 'approach' && this.stateDist > 200) {
            this.worldState = 'tunnel';
            this.stateDist = 0;
            this.needsEntrance = true;
            // CLEANUP: Force remove all buildings when entering tunnel
            this.buildings.forEach(b => {
                this.scene.remove(b);
                b.traverse(node => {
                    if (node.material) node.material.dispose();
                    if (node.geometry) node.geometry.dispose();
                });
            });
            this.buildings = [];
        } else if (this.worldState === 'tunnel' && this.stateDist > 5000) {
            this.worldState = 'street'; 
            this.stateDist = 0;
        }

        // Keep buildings spawning ahead (Buffer up to -350 units)
        const SPAWN_LIMIT = -350;
        
        if (this.worldState === 'street') {
            while (this.lastWorldZ > SPAWN_LIMIT) {
                this.buildings.push(this._makeBuilding(this.lastWorldZ, -1));
                this.buildings.push(this._makeBuilding(this.lastWorldZ, 1));
                this.lastWorldZ -= 12; 
            }
        } else if (this.worldState === 'approach') {
            // Gap: Move tracker but spawn nothing
            while (this.lastWorldZ > SPAWN_LIMIT) {
                this.lastWorldZ -= 12; 
            }
        } else if (this.worldState === 'tunnel') {
            // Tunnel spawning
            while (this.lastWorldZ > SPAWN_LIMIT) {
                if (this.needsEntrance) {
                    this.tunnels.push(this._makeTunnelEntrance(this.lastWorldZ));
                    this.needsEntrance = false;
                } else {
                    this.tunnels.push(this._makeTunnelSegment(this.lastWorldZ));
                }
            }
        }

        // Pulse warning lights
        this.obstacles.forEach(ob => {
            if (ob.userData.active) {
                ob.traverse(node => {
                    if (node.userData && node.userData.pulse) {
                        node.material.emissiveIntensity = 0.5 + Math.sin(t * 10) * 0.5;
                    }
                });
            }
        });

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

        // Move items
        for (const item of this.items) {
            if (!item.userData.active) continue;
            item.position.z += speed * dt;
            item.rotation.y = t * 2;
            if (item.userData.type === 'magnet') {
                item.rotation.z = Math.PI; // upside down U shape
            }
            item.position.y = 1.5 + Math.sin(t * 4 + item.position.z) * 0.2;
            if (item.position.z > this.DESPAWN_Z) { 
                item.userData.active = false; 
                item.visible = false; 
            }
        }

        // Explosions
        for (let i = this.explosions.length - 1; i >= 0; i--) {
            const ex = this.explosions[i];
            ex.life -= dt * 2; // Lasts 0.5 seconds
            
            if (ex.life <= 0) {
                this.scene.remove(ex.group);
                ex.sphere.material.dispose();
                ex.particles.forEach(p => p.material.dispose());
                this.explosions.splice(i, 1);
            } else {
                ex.sphere.scale.setScalar(1 + (1 - ex.life) * 15);
                ex.sphere.material.opacity = ex.life;
                
                ex.particles.forEach(p => {
                    p.position.x += p.userData.vx * dt;
                    p.position.y += p.userData.vy * dt;
                    p.position.z += p.userData.vz * dt;
                    p.rotation.x += 10 * dt;
                    p.rotation.y += 10 * dt;
                    p.material.opacity = ex.life;
                });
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
