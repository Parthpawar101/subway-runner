export class Game {
    constructor() {
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x87CEEB);
        this.scene.fog = new THREE.Fog(0x87CEEB, 60, 120);

        this.camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.1, 300);
        
        // Initialize renderer
        const canvas = document.getElementById("bg");
        this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
        this.renderer.setSize(innerWidth, innerHeight);
        this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.4;

        this.setupLights();
        
        // Bind resize event
        window.addEventListener('resize', this.onWindowResize.bind(this), false);
    }

    setupLights() {
        this.scene.add(new THREE.AmbientLight(0xffffff, 0.6));
        
        this.sun = new THREE.DirectionalLight(0xfff5e0, 1.8);
        this.sun.position.set(5, 12, 8); 
        this.sun.castShadow = true;
        this.sun.shadow.mapSize.set(1024, 1024);
        this.sun.shadow.camera.left = -20; 
        this.sun.shadow.camera.right = 20;
        this.sun.shadow.camera.top = 20; 
        this.sun.shadow.camera.bottom = -20;
        this.scene.add(this.sun);
        
        const fillLight = new THREE.DirectionalLight(0x9ec5ff, 0.4);
        fillLight.position.set(-3, 5, -5);
        this.scene.add(fillLight);
    }

    onWindowResize() {
        this.camera.aspect = innerWidth / innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(innerWidth, innerHeight);
    }

    // Main render call
    render() {
        this.renderer.render(this.scene, this.camera);
    }
}
