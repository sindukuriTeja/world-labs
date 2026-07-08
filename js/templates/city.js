import * as THREE from 'three';
import { BuildingGenerator } from '../procedural/buildings.js';
import { SkyGenerator } from '../procedural/sky.js';

export class CityTemplate {
    constructor(sceneManager) {
        this.scene = sceneManager;
        this.buildings = new BuildingGenerator();
        this.sky = new SkyGenerator();
    }

    generate(options = {}) {
        const {
            timeOfDay = 'night',
            density = 5,
            style = 'futuristic',
            size = 'medium'
        } = options;

        const sizeMap = { small: 3, medium: 5, large: 8 };
        const gridSize = sizeMap[size] || 5;

        this.scene.clearScene();

        const skyGroup = this.sky.generate({ timeOfDay, weather: 'clear' });
        this.scene.addObject(skyGroup);

        const ground = this.createGround(gridSize * 25);
        this.scene.addObject(ground);

        const cityGroup = this.buildings.generateCity({
            gridSize: gridSize,
            spacing: 22,
            density: density / 10,
            style: style
        });
        this.scene.addObject(cityGroup);

        const roads = this.createRoads(gridSize, 22);
        this.scene.addObject(roads);

        if (timeOfDay === 'night') {
            this.addStreetLights(gridSize, 22);
            this.scene.ambientLight.intensity = 0.15;
            this.scene.directionalLight.intensity = 0.2;
            this.scene.scene.fog = new THREE.FogExp2(0x0a0a1a, 0.005);
        } else {
            this.scene.ambientLight.intensity = 0.4;
            this.scene.directionalLight.intensity = 1.0;
            this.scene.scene.fog = new THREE.FogExp2(0x88aacc, 0.003);
        }

        this.scene.camera.position.set(gridSize * 12, 40, gridSize * 12);
        this.scene.camera.lookAt(0, 10, 0);
        this.scene.orbitControls.target.set(0, 10, 0);
    }

    createGround(size) {
        const geometry = new THREE.PlaneGeometry(size * 2, size * 2);
        const material = new THREE.MeshStandardMaterial({
            color: 0x1a1a1a,
            roughness: 0.9,
            metalness: 0.1
        });
        const ground = new THREE.Mesh(geometry, material);
        ground.rotation.x = -Math.PI / 2;
        ground.receiveShadow = true;
        return ground;
    }

    createRoads(gridSize, spacing) {
        const group = new THREE.Group();
        const roadMat = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.95 });
        const lineMat = new THREE.MeshStandardMaterial({ color: 0xffff00, emissive: 0x444400, emissiveIntensity: 0.3 });

        const halfGrid = gridSize / 2;
        const totalSize = gridSize * spacing;

        for (let i = 0; i <= gridSize; i++) {
            const pos = (i - halfGrid) * spacing;

            const roadH = new THREE.Mesh(
                new THREE.PlaneGeometry(totalSize, 6),
                roadMat
            );
            roadH.rotation.x = -Math.PI / 2;
            roadH.position.set(0, 0.05, pos);
            group.add(roadH);

            const roadV = new THREE.Mesh(
                new THREE.PlaneGeometry(6, totalSize),
                roadMat
            );
            roadV.rotation.x = -Math.PI / 2;
            roadV.position.set(pos, 0.05, 0);
            group.add(roadV);

            const lineH = new THREE.Mesh(
                new THREE.PlaneGeometry(totalSize, 0.2),
                lineMat
            );
            lineH.rotation.x = -Math.PI / 2;
            lineH.position.set(0, 0.1, pos);
            group.add(lineH);
        }

        return group;
    }

    addStreetLights(gridSize, spacing) {
        const halfGrid = gridSize / 2;
        const lightGeom = new THREE.SphereGeometry(0.3, 8, 8);
        const lightMat = new THREE.MeshStandardMaterial({
            color: 0xffaa44,
            emissive: 0xffaa44,
            emissiveIntensity: 1.0
        });
        const poleGeom = new THREE.CylinderGeometry(0.1, 0.1, 8, 6);
        const poleMat = new THREE.MeshStandardMaterial({ color: 0x333333 });

        for (let i = 0; i <= gridSize; i++) {
            for (let j = 0; j <= gridSize; j++) {
                if (Math.random() > 0.4) continue;
                const x = (i - halfGrid) * spacing + spacing / 2;
                const z = (j - halfGrid) * spacing + spacing / 2;

                const pole = new THREE.Mesh(poleGeom, poleMat);
                pole.position.set(x, 4, z);
                this.scene.addObject(pole);

                const light = new THREE.Mesh(lightGeom, lightMat);
                light.position.set(x, 8, z);
                this.scene.addObject(light);

                const pointLight = new THREE.PointLight(0xffaa44, 0.5, 20);
                pointLight.position.set(x, 8, z);
                this.scene.scene.add(pointLight);
            }
        }
    }
}
