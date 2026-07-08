import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export class SceneManager {
    constructor(canvas) {
        this.canvas = canvas;
        this.scene = new THREE.Scene();
        this.clock = new THREE.Clock();
        this.objects = [];
        this.animationCallbacks = [];
        this.fps = 0;
        this.frameCount = 0;
        this.lastFpsTime = 0;

        this.initRenderer();
        this.initCamera();
        this.initControls();
        this.initLighting();
        this.initEnvironment();
        this.animate();
        this.handleResize();
    }

    initRenderer() {
        this.renderer = new THREE.WebGLRenderer({
            canvas: this.canvas,
            antialias: true,
            alpha: false
        });
        this.renderer.setSize(this.canvas.parentElement.clientWidth, this.canvas.parentElement.clientHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.0;
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    }

    initCamera() {
        const aspect = this.canvas.parentElement.clientWidth / this.canvas.parentElement.clientHeight;
        this.camera = new THREE.PerspectiveCamera(60, aspect, 0.1, 2000);
        this.camera.position.set(0, 30, 60);
        this.camera.lookAt(0, 0, 0);
    }

    initControls() {
        this.orbitControls = new OrbitControls(this.camera, this.canvas);
        this.orbitControls.enableDamping = true;
        this.orbitControls.dampingFactor = 0.05;
        this.orbitControls.maxPolarAngle = Math.PI * 0.85;
        this.orbitControls.minDistance = 5;
        this.orbitControls.maxDistance = 500;

        this.flyMode = false;
        this.flySpeed = 0.5;
        this.flyKeys = { w: false, a: false, s: false, d: false, q: false, e: false };

        document.addEventListener('keydown', (e) => {
            if (this.flyMode && this.flyKeys.hasOwnProperty(e.key.toLowerCase())) {
                this.flyKeys[e.key.toLowerCase()] = true;
            }
        });
        document.addEventListener('keyup', (e) => {
            if (this.flyKeys.hasOwnProperty(e.key.toLowerCase())) {
                this.flyKeys[e.key.toLowerCase()] = false;
            }
        });
    }

    enableFlyMode() {
        this.flyMode = true;
        this.orbitControls.enabled = false;
    }

    enableOrbitMode() {
        this.flyMode = false;
        this.orbitControls.enabled = true;
    }

    initLighting() {
        this.ambientLight = new THREE.AmbientLight(0x404060, 0.5);
        this.scene.add(this.ambientLight);

        this.directionalLight = new THREE.DirectionalLight(0xffffff, 1.0);
        this.directionalLight.position.set(50, 80, 50);
        this.directionalLight.castShadow = true;
        this.directionalLight.shadow.mapSize.set(2048, 2048);
        this.directionalLight.shadow.camera.near = 0.5;
        this.directionalLight.shadow.camera.far = 300;
        this.directionalLight.shadow.camera.left = -100;
        this.directionalLight.shadow.camera.right = 100;
        this.directionalLight.shadow.camera.top = 100;
        this.directionalLight.shadow.camera.bottom = -100;
        this.scene.add(this.directionalLight);

        this.hemisphereLight = new THREE.HemisphereLight(0x88aaff, 0x443322, 0.3);
        this.scene.add(this.hemisphereLight);
    }

    initEnvironment() {
        this.scene.background = new THREE.Color(0x0a0a1a);
        this.scene.fog = new THREE.FogExp2(0x0a0a1a, 0.003);
    }

    setQuality(quality) {
        switch (quality) {
            case 'low':
                this.renderer.setPixelRatio(1);
                this.renderer.shadowMap.enabled = false;
                break;
            case 'medium':
                this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
                this.renderer.shadowMap.enabled = true;
                break;
            case 'high':
                this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
                this.renderer.shadowMap.enabled = true;
                break;
        }
    }

    clearScene() {
        for (let i = this.scene.children.length - 1; i >= 0; i--) {
            const child = this.scene.children[i];
            if (child.isLight || child === this.ambientLight || child === this.directionalLight || child === this.hemisphereLight) continue;
            this.scene.remove(child);
            if (child.geometry) child.geometry.dispose();
            if (child.material) {
                if (Array.isArray(child.material)) {
                    child.material.forEach(m => m.dispose());
                } else {
                    child.material.dispose();
                }
            }
        }
        this.objects = [];
        this.animationCallbacks = [];
    }

    addObject(object) {
        this.scene.add(object);
        this.objects.push(object);
    }

    addAnimationCallback(callback) {
        this.animationCallbacks.push(callback);
    }

    resetCamera() {
        this.camera.position.set(0, 30, 60);
        this.camera.lookAt(0, 0, 0);
        this.orbitControls.target.set(0, 0, 0);
        this.orbitControls.update();
    }

    getVertexCount() {
        let count = 0;
        this.scene.traverse((obj) => {
            if (obj.geometry) {
                count += obj.geometry.attributes.position ? obj.geometry.attributes.position.count : 0;
            }
        });
        return count;
    }

    handleResize() {
        const resize = () => {
            const width = this.canvas.parentElement.clientWidth;
            const height = this.canvas.parentElement.clientHeight;
            this.camera.aspect = width / height;
            this.camera.updateProjectionMatrix();
            this.renderer.setSize(width, height);
        };
        window.addEventListener('resize', resize);
        resize();
    }

    updateFlyControls(delta) {
        if (!this.flyMode) return;
        const speed = this.flySpeed * delta * 60;
        const direction = new THREE.Vector3();
        this.camera.getWorldDirection(direction);
        const right = new THREE.Vector3();
        right.crossVectors(direction, this.camera.up).normalize();

        if (this.flyKeys.w) this.camera.position.addScaledVector(direction, speed);
        if (this.flyKeys.s) this.camera.position.addScaledVector(direction, -speed);
        if (this.flyKeys.a) this.camera.position.addScaledVector(right, -speed);
        if (this.flyKeys.d) this.camera.position.addScaledVector(right, speed);
        if (this.flyKeys.q) this.camera.position.y -= speed;
        if (this.flyKeys.e) this.camera.position.y += speed;
    }

    animate() {
        requestAnimationFrame(() => this.animate());
        const delta = this.clock.getDelta();
        const elapsed = this.clock.getElapsedTime();

        this.frameCount++;
        if (elapsed - this.lastFpsTime >= 1) {
            this.fps = this.frameCount;
            this.frameCount = 0;
            this.lastFpsTime = elapsed;
        }

        this.updateFlyControls(delta);
        if (!this.flyMode) this.orbitControls.update();

        for (const cb of this.animationCallbacks) {
            cb(elapsed, delta);
        }

        this.renderer.render(this.scene, this.camera);
    }

    takeScreenshot() {
        this.renderer.render(this.scene, this.camera);
        return this.canvas.toDataURL('image/png');
    }
}
