import * as THREE from 'three';
import { TerrainGenerator } from '../procedural/terrain.js';
import { VegetationGenerator } from '../procedural/vegetation.js';
import { SkyGenerator } from '../procedural/sky.js';
import { WaterGenerator } from '../procedural/water.js';

export class ForestTemplate {
    constructor(sceneManager) {
        this.scene = sceneManager;
        this.terrain = new TerrainGenerator();
        this.vegetation = new VegetationGenerator();
        this.sky = new SkyGenerator();
        this.water = new WaterGenerator();
    }

    generate(options = {}) {
        const {
            timeOfDay = 'day',
            density = 5,
            weather = 'clear',
            size = 'medium'
        } = options;

        const sizeMap = { small: 100, medium: 200, large: 400 };
        const worldSize = sizeMap[size] || 200;

        this.scene.clearScene();

        const skyGroup = this.sky.generate({ timeOfDay, weather });
        this.scene.addObject(skyGroup);

        if (skyGroup.userData.fog) {
            this.scene.scene.fog = new THREE.FogExp2(skyGroup.userData.fog.color, skyGroup.userData.fog.density);
        } else if (timeOfDay === 'day') {
            this.scene.scene.fog = new THREE.FogExp2(0xccddee, 0.004);
        } else {
            this.scene.scene.fog = new THREE.FogExp2(0x112233, 0.006);
        }

        const terrainMesh = this.terrain.generate({
            size: worldSize,
            resolution: 128,
            heightScale: 15,
            noiseScale: 0.015,
            octaves: 5,
            color1: 0x2d4a1d,
            color2: 0x3d6b2d,
            color3: 0x5a7a4a
        });
        this.scene.addObject(terrainMesh);

        const treeCount = Math.floor(density * 15);
        const forest = this.vegetation.generateForest({
            area: worldSize * 0.8,
            count: treeCount,
            types: ['pine', 'oak']
        });

        forest.children.forEach(tree => {
            const x = tree.position.x;
            const z = tree.position.z;
            const height = this.terrain.getHeightAt(x, z, { heightScale: 15, noiseScale: 0.015, octaves: 5 });
            tree.position.y = height;
        });

        this.scene.addObject(forest);

        if (density > 3) {
            const grass = this.vegetation.generateGrass({ area: worldSize * 0.6, density: density * 100 });
            this.scene.addObject(grass);
        }

        if (Math.random() > 0.4) {
            const stream = this.water.generate({
                size: worldSize * 0.3,
                resolution: 32,
                color: 0x3388aa,
                opacity: 0.7,
                waveHeight: 0.1,
                waveSpeed: 0.5
            });
            stream.position.y = 1;
            stream.position.x = (Math.random() - 0.5) * worldSize * 0.3;
            this.scene.addObject(stream);

            this.scene.addAnimationCallback((time) => {
                this.water.animateWater(stream, time);
            });
        }

        if (skyGroup.userData.rain) {
            this.scene.addAnimationCallback((time, delta) => {
                this.sky.animateRain(skyGroup.userData.rain, delta);
            });
        }

        this.setupLighting(timeOfDay);
        this.scene.camera.position.set(worldSize * 0.3, 20, worldSize * 0.3);
        this.scene.camera.lookAt(0, 5, 0);
        this.scene.orbitControls.target.set(0, 5, 0);
    }

    setupLighting(timeOfDay) {
        switch (timeOfDay) {
            case 'day':
                this.scene.ambientLight.intensity = 0.4;
                this.scene.directionalLight.intensity = 1.0;
                this.scene.directionalLight.color.setHex(0xfffff0);
                break;
            case 'sunset':
                this.scene.ambientLight.intensity = 0.3;
                this.scene.directionalLight.intensity = 0.8;
                this.scene.directionalLight.color.setHex(0xff8844);
                this.scene.directionalLight.position.set(100, 20, -50);
                break;
            case 'night':
                this.scene.ambientLight.intensity = 0.1;
                this.scene.directionalLight.intensity = 0.2;
                this.scene.directionalLight.color.setHex(0x8888ff);
                break;
        }
    }
}
