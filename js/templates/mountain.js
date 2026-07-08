import * as THREE from 'three';
import { TerrainGenerator } from '../procedural/terrain.js';
import { VegetationGenerator } from '../procedural/vegetation.js';
import { SkyGenerator } from '../procedural/sky.js';
import { WaterGenerator } from '../procedural/water.js';

export class MountainTemplate {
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

        const sizeMap = { small: 150, medium: 250, large: 400 };
        const worldSize = sizeMap[size] || 250;

        this.scene.clearScene();

        const skyGroup = this.sky.generate({ timeOfDay, weather: weather === 'snow' ? 'cloudy' : weather });
        this.scene.addObject(skyGroup);

        const terrainMesh = this.terrain.generate({
            size: worldSize,
            resolution: 128,
            heightScale: 60,
            noiseScale: 0.01,
            octaves: 7,
            color1: 0x3d5a3d,
            color2: 0x6b6b5a,
            color3: 0x8b8b7a,
            snowLine: 0.6
        });
        this.scene.addObject(terrainMesh);

        if (density > 2) {
            const treeCount = Math.floor(density * 8);
            const trees = this.vegetation.generateForest({
                area: worldSize * 0.5,
                count: treeCount,
                types: ['pine']
            });
            trees.children.forEach(tree => {
                const height = this.terrain.getHeightAt(
                    tree.position.x, tree.position.z,
                    { heightScale: 60, noiseScale: 0.01, octaves: 7 }
                );
                if (height < 35) {
                    tree.position.y = height;
                } else {
                    tree.visible = false;
                }
            });
            this.scene.addObject(trees);
        }

        const lake = this.water.generate({
            size: worldSize * 0.2,
            resolution: 32,
            color: 0x2266aa,
            opacity: 0.8,
            waveHeight: 0.2,
            waveSpeed: 0.3
        });
        lake.position.y = 5;
        this.scene.addObject(lake);
        this.scene.addAnimationCallback((time) => {
            this.water.animateWater(lake, time);
        });

        if (weather === 'snow') {
            this.addSnowParticles(worldSize);
        }

        this.addMountainDetails(worldSize);

        if (timeOfDay === 'day') {
            this.scene.scene.fog = new THREE.FogExp2(0xbbccdd, 0.002);
        } else if (timeOfDay === 'sunset') {
            this.scene.scene.fog = new THREE.FogExp2(0x664433, 0.003);
        } else {
            this.scene.scene.fog = new THREE.FogExp2(0x111122, 0.004);
        }

        this.setupLighting(timeOfDay);
        this.scene.camera.position.set(worldSize * 0.3, 50, worldSize * 0.3);
        this.scene.camera.lookAt(0, 20, 0);
        this.scene.orbitControls.target.set(0, 20, 0);

        if (skyGroup.userData.rain) {
            this.scene.addAnimationCallback((time, delta) => {
                this.sky.animateRain(skyGroup.userData.rain, delta);
            });
        }
    }

    addSnowParticles(worldSize) {
        const count = 3000;
        const geometry = new THREE.BufferGeometry();
        const positions = new Float32Array(count * 3);
        const velocities = new Float32Array(count);

        for (let i = 0; i < count; i++) {
            positions[i * 3] = (Math.random() - 0.5) * worldSize;
            positions[i * 3 + 1] = Math.random() * 100;
            positions[i * 3 + 2] = (Math.random() - 0.5) * worldSize;
            velocities[i] = 0.3 + Math.random() * 0.5;
        }

        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));

        const material = new THREE.PointsMaterial({
            color: 0xffffff,
            size: 0.8,
            transparent: true,
            opacity: 0.8
        });

        const snow = new THREE.Points(geometry, material);
        snow.userData.velocities = velocities;
        this.scene.addObject(snow);

        this.scene.addAnimationCallback((time, delta) => {
            const pos = snow.geometry.attributes.position.array;
            for (let i = 0; i < count; i++) {
                pos[i * 3 + 1] -= velocities[i] * delta * 10;
                pos[i * 3] += Math.sin(time + i) * delta * 2;
                if (pos[i * 3 + 1] < 0) {
                    pos[i * 3 + 1] = 100;
                }
            }
            snow.geometry.attributes.position.needsUpdate = true;
        });
    }

    addMountainDetails(worldSize) {
        const rockMat = new THREE.MeshStandardMaterial({ color: 0x666666, roughness: 0.95 });

        for (let i = 0; i < 15; i++) {
            const size = 1 + Math.random() * 4;
            const rockGeom = new THREE.DodecahedronGeometry(size, 0);
            const rock = new THREE.Mesh(rockGeom, rockMat);
            const x = (Math.random() - 0.5) * worldSize * 0.6;
            const z = (Math.random() - 0.5) * worldSize * 0.6;
            const height = this.terrain.getHeightAt(x, z, { heightScale: 60, noiseScale: 0.01, octaves: 7 });
            rock.position.set(x, height + size * 0.3, z);
            rock.rotation.set(Math.random(), Math.random(), Math.random());
            rock.castShadow = true;
            this.scene.addObject(rock);
        }
    }

    setupLighting(timeOfDay) {
        switch (timeOfDay) {
            case 'day':
                this.scene.ambientLight.intensity = 0.4;
                this.scene.directionalLight.intensity = 1.2;
                this.scene.directionalLight.color.setHex(0xffffff);
                this.scene.directionalLight.position.set(80, 100, 60);
                break;
            case 'sunset':
                this.scene.ambientLight.intensity = 0.25;
                this.scene.directionalLight.intensity = 0.9;
                this.scene.directionalLight.color.setHex(0xff7744);
                this.scene.directionalLight.position.set(150, 30, -50);
                break;
            case 'night':
                this.scene.ambientLight.intensity = 0.08;
                this.scene.directionalLight.intensity = 0.2;
                this.scene.directionalLight.color.setHex(0x6688bb);
                break;
        }
    }
}
