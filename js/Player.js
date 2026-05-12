export class Player {
    constructor(scene) {
        this.scene = scene;
        this.group = new window.THREE.Group();
        this.group.scale.set(0.5, 0.5, 0.5);
        this.group.rotation.y = Math.PI;
        scene.add(this.group);

        this.ribbons = [];
        this.lastRibbonPos = null;
        this.ribbonGeo = new window.THREE.BoxGeometry(1.2, 0.1, 1.0);
        this.ribbonMat = new window.THREE.MeshBasicMaterial({
            color: 0x00ffff,
            transparent: true,
            opacity: 0.8,
            depthWrite: false,
            blending: window.THREE.AdditiveBlending
        });

        this.magnetTimer = 0;
        this.invincibleTimer = 0;
        
        this.forcefield = new window.THREE.Mesh(
            new window.THREE.SphereGeometry(3.2, 16, 16),
            new window.THREE.MeshBasicMaterial({ color: 0xff00ff, transparent: true, opacity: 0.25, wireframe: true })
        );
        this.forcefield.position.y = 2.4; // True center: feet=0, head top=4.8, mid=2.4
        this.forcefield.visible = false;
        this.group.add(this.forcefield);

        // Core stats & state
        this.laneW = 4;
        this.lanes = [-this.laneW, 0, this.laneW];
        this.curLane = 1;
        this.targetX = 0;
        this.velY = 0;
        this.grounded = true;
        this.jumping = false;
        this.sliding = false;
        this.slideTimer = 0;
        this.slideDur = 0.6;
        this.floorY = 0; // Dynamic ground height

        this.BY = { torso: 2.1, head: 4.0, shoulder: 3.1, leg: 1.1 };

        this._buildModel();
    }

    _buildModel() {
        const THREE = window.THREE;
        
        // Materials
        const skinMat = new THREE.MeshStandardMaterial({ color: 0xf5c07a, roughness: 0.6 });
        const shirtMat = new THREE.MeshStandardMaterial({ color: 0x0057a8, roughness: 0.55 });
        const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1a4d2e, roughness: 0.55 });
        const glassMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.1, metalness: 0.8 });
        const frameMat = new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.3, metalness: 0.6 });
        const eyeWMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
        const eyePMat = new THREE.MeshBasicMaterial({ color: 0x1a1a1a });

        // Head
        const HS = 1.6;
        this.head = new THREE.Mesh(new THREE.BoxGeometry(HS, HS, HS), skinMat);
        this.head.position.y = this.BY.head;
        this.head.castShadow = true;
        this.group.add(this.head);

        // Face
        const eG = new THREE.PlaneGeometry(0.32, 0.36), pG = new THREE.PlaneGeometry(0.18, 0.24);
        [[-.28, eyeWMat, eG], [-.28, eyePMat, pG], [.28, eyeWMat, eG], [.28, eyePMat, pG]].forEach(([x, m, g], i) => {
            const e = new THREE.Mesh(g, m);
            e.position.set(x, i % 2 === 0 ? 0.12 : 0.1, HS / 2 + (i % 2 === 0 ? 0.01 : 0.02));
            this.head.add(e);
        });
        const smile = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.04, 8, 16, Math.PI), eyePMat);
        smile.position.set(0, -0.22, HS / 2 + 0.01);
        smile.rotation.z = Math.PI;
        this.head.add(smile);

        // Glasses
        const lL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.08), glassMat);
        lL.position.set(-0.28, 0.12, HS / 2 + 0.04); this.head.add(lL);
        const rL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.08), glassMat);
        rL.position.set(0.28, 0.12, HS / 2 + 0.04); this.head.add(rL);
        const br = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.06), frameMat);
        br.position.set(0, 0.12, HS / 2 + 0.04); this.head.add(br);
        [[-0.49], [0.49]].forEach(([x]) => {
            const a = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.5), frameMat);
            a.position.set(x, 0.12, HS / 2 - 0.2); this.head.add(a);
        });

        // Torso
        const tW = 2, tH = 2, tD = 1;
        this.torso = new THREE.Mesh(new THREE.BoxGeometry(tW, tH, tD), shirtMat);
        this.torso.position.y = this.BY.torso;
        this.torso.castShadow = true;
        this.group.add(this.torso);

        // Arms
        const aW = 0.7, aH = 2, aD = 0.7;
        this.leftSP = new THREE.Group(); this.leftSP.position.set(-(tW / 2 + aW / 2), 3.1, 0); this.group.add(this.leftSP);
        const lArm = new THREE.Mesh(new THREE.BoxGeometry(aW, aH, aD), skinMat);
        lArm.position.y = -aH / 2; lArm.castShadow = true; this.leftSP.add(lArm);

        this.rightSP = new THREE.Group(); this.rightSP.position.set(tW / 2 + aW / 2, 3.1, 0); this.group.add(this.rightSP);
        const rArm = new THREE.Mesh(new THREE.BoxGeometry(aW, aH, aD), skinMat);
        rArm.position.y = -aH / 2; rArm.castShadow = true; this.rightSP.add(rArm);

        // Legs
        const lW = 1, lH = 2, lD = 1;
        this.leftLP = new THREE.Group(); this.leftLP.position.set(-lW / 2, 1.1, 0); this.group.add(this.leftLP);
        const lLeg = new THREE.Mesh(new THREE.BoxGeometry(lW, lH, lD), pantsMat);
        lLeg.position.y = -lH / 2; lLeg.castShadow = true; this.leftLP.add(lLeg);

        this.rightLP = new THREE.Group(); this.rightLP.position.set(lW / 2, 1.1, 0); this.group.add(this.rightLP);
        const rLeg = new THREE.Mesh(new THREE.BoxGeometry(lW, lH, lD), pantsMat);
        rLeg.position.y = -lH / 2; rLeg.castShadow = true; this.rightLP.add(rLeg);
    }

    processInput(commands) {
        commands.forEach(cmd => {
            if (cmd === 'left' && this.curLane > 0) { 
                this.curLane--; 
                this.targetX = this.lanes[this.curLane]; 
            }
            if (cmd === 'right' && this.curLane < 2) { 
                this.curLane++; 
                this.targetX = this.lanes[this.curLane]; 
            }
            // Jump: Now works even if sliding (cancels slide)
            if (cmd === 'jump' && (this.grounded || this.sliding)) { 
                this.sliding = false;
                this.velY = 13; 
                this.grounded = false; 
                this.jumping = true; 
            }
            // Slide: Now works while jumping (Fast Fall)
            if (cmd === 'slide') { 
                if (!this.grounded) {
                    this.velY = -25; // Slam down quickly
                }
                this.sliding = true; 
                this.slideTimer = this.slideDur; 
            }
        });
    }

    update(dt, t, isPlaying) {
        // Ribbon Trail System
        for (let i = this.ribbons.length - 1; i >= 0; i--) {
            const r = this.ribbons[i];
            r.material.opacity -= dt * 2.0;
            r.scale.x -= dt * 1.5;
            if (r.scale.x < 0) r.scale.x = 0.001;
            if (r.material.opacity <= 0) {
                this.scene.remove(r);
                r.material.dispose();
                this.ribbons.splice(i, 1);
            }
        }

        if (isPlaying) {
            const currentPos = this.group.position.clone();
            currentPos.y += 0.2; 

            if (this.lastRibbonPos) {
                const dist = currentPos.distanceTo(this.lastRibbonPos);
                if (dist > 0.1) {
                    const rMesh = new window.THREE.Mesh(this.ribbonGeo, this.ribbonMat.clone());
                    rMesh.position.copy(this.lastRibbonPos).lerp(currentPos, 0.5);
                    rMesh.lookAt(currentPos);
                    rMesh.scale.z = dist;
                    this.scene.add(rMesh);
                    this.ribbons.push(rMesh);
                    this.lastRibbonPos.copy(currentPos);
                }
            } else {
                this.lastRibbonPos = currentPos.clone();
            }
        } else {
            this.lastRibbonPos = null;
        }

        // Slide timer
        if (this.sliding) {
            this.slideTimer -= dt;
            if (this.slideTimer <= 0) this.sliding = false;
        }

        // Powerup timers
        if (this.magnetTimer > 0) this.magnetTimer -= dt;
        
        if (this.invincibleTimer > 0) {
            this.invincibleTimer -= dt;
            this.forcefield.visible = true;
            this.forcefield.rotation.y += dt * 5;
            this.forcefield.rotation.x += dt * 3;
            if (this.invincibleTimer < 2.0) {
                this.forcefield.visible = Math.floor(t * 10) % 2 === 0;
            }
        } else {
            this.forcefield.visible = false;
        }

        // Dynamic Falling: If the floor drops out from under the player
        if (this.grounded && this.group.position.y > this.floorY) {
            this.grounded = false;
        }

        // Gravity
        if (!this.grounded) {
            this.velY -= 30 * dt;
            this.group.position.y += this.velY * dt;
            
            // Landing
            if (this.group.position.y <= this.floorY) {
                this.group.position.y = this.floorY;
                this.velY = 0;
                this.grounded = true;
                this.jumping = false;
            }
        } else {
            // Ensure player stays perfectly snapped to a rising/falling floor if grounded
            this.group.position.y = this.floorY;
        }

        // Lane interpolation
        this.group.position.x += (this.targetX - this.group.position.x) * 0.18;

        // Animations
        this._animateModel(t, isPlaying);
    }

    _animateModel(t, isPlaying) {
        const as = 12; // animation speed multiplier
        const isRunning = isPlaying && !this.jumping && !this.sliding;

        if (this.sliding) {
            this.torso.position.y = this.BY.torso - 1.6; this.torso.rotation.x = -0.9;
            this.head.position.y = this.BY.head - 2.0; this.head.rotation.x = 0.3;
            this.leftSP.position.y = this.BY.shoulder - 1.6; this.rightSP.position.y = this.BY.shoulder - 1.6;
            this.leftSP.rotation.x = 0.4; this.rightSP.rotation.x = 0.4;
            this.leftLP.position.y = this.BY.leg - 0.8; this.rightLP.position.y = this.BY.leg - 0.8;
            this.leftLP.rotation.x = -1.5; this.rightLP.rotation.x = -1.5;
        } else if (this.jumping) {
            this.torso.position.y = this.BY.torso; this.torso.rotation.x = 0;
            this.head.position.y = this.BY.head; this.head.rotation.x = 0;
            this.leftSP.position.y = this.BY.shoulder; this.rightSP.position.y = this.BY.shoulder;
            this.leftSP.rotation.x = -2.8; this.rightSP.rotation.x = -2.8;
            this.leftLP.position.y = this.BY.leg; this.rightLP.position.y = this.BY.leg;
            this.leftLP.rotation.x = 0.3; this.rightLP.rotation.x = -0.3;
        } else if (isRunning) {
            this.torso.position.y = this.BY.torso + Math.abs(Math.sin(t * as)) * 0.08; this.torso.rotation.x = 0;
            this.head.position.y = this.BY.head + Math.abs(Math.sin(t * as)) * 0.1; this.head.rotation.x = 0;
            this.leftSP.position.y = this.BY.shoulder; this.rightSP.position.y = this.BY.shoulder;
            this.leftSP.rotation.x = Math.sin(t * as) * 1.2; this.rightSP.rotation.x = -Math.sin(t * as) * 1.2;
            this.leftLP.position.y = this.BY.leg; this.rightLP.position.y = this.BY.leg;
            this.leftLP.rotation.x = -Math.sin(t * as) * 1.0; this.rightLP.rotation.x = Math.sin(t * as) * 1.0;
        } else {
            // Idle
            this.torso.position.y = this.BY.torso + Math.sin(t * 2) * 0.03; this.torso.rotation.x = 0;
            this.head.position.y = this.BY.head + Math.sin(t * 2) * 0.04; this.head.rotation.x = 0;
            this.leftSP.position.y = this.BY.shoulder; this.rightSP.position.y = this.BY.shoulder;
            this.leftSP.rotation.x = Math.sin(t * 1.5) * 0.15; this.rightSP.rotation.x = -Math.sin(t * 1.5) * 0.15;
            this.leftLP.position.y = this.BY.leg; this.rightLP.position.y = this.BY.leg;
            this.leftLP.rotation.x = -Math.sin(t * 1.5) * 0.1; this.rightLP.rotation.x = Math.sin(t * 1.5) * 0.1;
        }
    }
}
