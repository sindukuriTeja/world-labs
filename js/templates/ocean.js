import * as THREE from 'three';
import { TerrainGenerator } from '../procedural/terrain.js';
import { VegetationGenerator } from '../procedural/vegetation.js';
import { SkyGenerator } from '../procedural/sky.js';
import { WaterGenerator } from '../procedural/water.js';

export class OceanTemplate {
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

        const sizeMap = { small: 150, medium: 300, large: 500 };
        const worldSize = sizeMap[size] || 300;

        this.scene.clearScene();

        const skyGroup = this.sky.generate({ timeOfDay, weather });
        this.scene.addObject(skyGroup);

        const oceanGroup = this.water.generateOcean({
            size: worldSize,
            waterLevel: 0,
            color: timeOfDay === 'sunset' ? 0x003366 : 0x006699
        });
        this.scene.addObject(oceanGroup);

        const waterMesh = oceanGroup.userData.water;
        this.scene.addAnimationCallback((time) => {
            this.water.animateWater(waterMesh, time);
        });

        if (density > 3) {
            this.addIslands(worldSize, density);
        }

        this.addRocks(worldSize);

        if (timeOfDay === 'sunset' || timeOfDay === 'day') {
            this.addBoats(worldSize);
        }

        if (timeOfDay === 'day') {
            this.scene.scene.fog = new THREE.FogExp2(0xaaccee, 0.002);
        } else if (timeOfDay === 'sunset') {
            this.scene.scene.fog = new THREE.FogExp2(0x553322, 0.003);
        } else {
            this.scene.scene.fog = new THREE.FogExp2(0x0a0a2e, 0.004);
        }

        this.setupLighting(timeOfDay);
        this.scene.camera.position.set(worldSize * 0.2, 15, worldSize * 0.2);
        this.scene.camera.lookAt(0, 0, 0);
        this.scene.orbitControls.target.set(0, 0, 0);

        if (skyGroup.userData.rain) {
            this.scene.addAnimationCallback((time, delta) => {
                this.sky.animateRain(skyGroup.userData.rain, delta);
            });
        }
    }

    addIslands(worldSize, density) {
        const islandCount = Math.floor(density / 2) + 1;

        for (let i = 0; i < islandCount; i++) {
            const island = this.createIsland();
            const angle = (i / islandCount) * Math.PI * 2 + Math.random() * 0.5;
            const dist = worldSize * 0.15 + Math.random() * worldSize * 0.2;
            island.position.set(
                Math.cos(angle) * dist,
                0,
                Math.sin(angle) * dist
            );
            this.scene.addObject(island);
        }
    }

    createIsland() {
        const group = new THREE.Group();

        const radius = 8 + Math.random() * 15;
        const segments = 24;
        const geometry = new THREE.ConeGeometry(radius, 6 + Math.random() * 8, segments);
        const material = new THREE.MeshStandardMaterial({
            color: 0xc2b280,
            roughness: 0.9
        });
        const island = new THREE.Mesh(geometry, material);
        island.position.y = 1;
        island.castShadow = true;
        group.add(island);

        const topGeom = new THREE.SphereGeometry(radius * 0.8, segments, 8, 0, Math.PI * 2, 0, Math.PI / 2);
        const topMat = new THREE.MeshStandardMaterial({ color: 0x3d8b3d, roughness: 0.8 });
        const top = new THREE.Mesh(topGeom, topMat);
        top.position.y = 3;
        top.scale.y = 0.3;
        group.add(top);

        const palmCount = 2 + Math.floor(Math.random() * 4);
        for (let i = 0; i < palmCount; i++) {
            const palm = this.vegetation.generateTree({ type: 'palm', height: 6 + Math.random() * 5 });
            const angle = Math.random() * Math.PI * 2;
            const dist = Math.random() * radius * 0.5;
            palm.position.set(Math.cos(angle) * dist, 3, Math.sin(angle) * dist);
            palm.scale.multiplyScalar(0.6 + Math.random() * 0.4);
            group.add(palm);
        }

        return group;
    }

    addRocks(worldSize) {
        const rockMat = new THREE.MeshStandardMaterial({ color: 0x556666, roughness: 0.95 });

        for (let i = 0; i < 10; i++) {
            const rockGeom = new THREE.DodecahedronGeometry(1 + Math.random() * 3, 1);
            const rock = new THREE.Mesh(rockGeom, rockMat);
            rock.position.set(
                (Math.random() - 0.5) * worldSize * 0.4,
                -0.5 + Math.random() * 2,
                (Math.random() - 0.5) * worldSize * 0.4
            );
            rock.rotation.set(Math.random(), Math.random(), Math.random());
            rock.castShadow = true;
            this.scene.addObject(rock);
        }
    }

    addBoats(worldSize) {
        const boatCount = 2 + Math.floor(Math.random() * 3);
        for (let i = 0; i < boatCount; i++) {
            const boat = this.createBoat();
            boat.position.set(
                (Math.random() - 0.5) * worldSize * 0.3,
                0.5,
                (Math.random() - 0.5) * worldSize * 0.3
            );
            boat.rotation.y = Math.random() * Math.PI * 2;
            this.scene.addObject(boat);
        }
    }

    createBoat() {
        const group = new THREE.Group();
        const hullGeom = new THREE.BoxGeometry(3, 1, 6);
        const hullMat = new THREE.MeshStandardMaterial({ color: 0x8b4513, roughness: 0.8 });
        const hull = new THREE.Mesh(hullGeom, hullMat);
        hull.castShadow = true;
        group.add(hull);

        const mastGeom = new THREE.CylinderGeometry(0.1, 0.1, 6, 6);
        const mast = new THREE.Mesh(mastGeom, hullMat);
        mast.position.y = 3;
        group.add(mast);

        const sailGeom = new THREE.PlaneGeometry(3, 4);
        const sailMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, side: THREE.DoubleSide });
        const sail = new THREE.Mesh(sailGeom, sailMat);
        sail.position.set(1.5, 3, 0);
        sail.rotation.y = Math.PI / 6;
        group.add(sail);

        return group;
    }

    setupLighting(timeOfDay) {
        switch (timeOfDay) {
            case 'day':
                this.scene.ambientLight.intensity = 0.5;
                this.scene.directionalLight.intensity = 1.2;
                this.scene.directionalLight.color.setHex(0xffffff);
                break;
            case 'sunset':
                this.scene.ambientLight.intensity = 0.3;
                this.scene.directionalLight.intensity = 0.8;
                this.scene.directionalLight.color.setHex(0xff6633);
                this.scene.directionalLight.position.set(200, 20, 0);
                break;
            case 'night':
                this.scene.ambientLight.intensity = 0.1;
                this.scene.directionalLight.intensity = 0.3;
                this.scene.directionalLight.color.setHex(0x6666aa);
                break;
        }
    }
}
