import * as THREE from 'three';

export class BuildingGenerator {
    constructor() {
        this.materials = this.createMaterials();
    }

    createMaterials() {
        return {
            concrete: new THREE.MeshStandardMaterial({ color: 0x555566, roughness: 0.9, metalness: 0.1 }),
            glass: new THREE.MeshStandardMaterial({ color: 0x88ccff, roughness: 0.1, metalness: 0.8, transparent: true, opacity: 0.7 }),
            dark: new THREE.MeshStandardMaterial({ color: 0x222233, roughness: 0.8, metalness: 0.2 }),
            neon: new THREE.MeshStandardMaterial({ color: 0x00ffcc, emissive: 0x00ffcc, emissiveIntensity: 0.5 }),
            warm: new THREE.MeshStandardMaterial({ color: 0xffaa44, emissive: 0xffaa44, emissiveIntensity: 0.3 })
        };
    }

    generateBuilding(options = {}) {
        const {
            width = 4 + Math.random() * 8,
            depth = 4 + Math.random() * 8,
            height = 10 + Math.random() * 40,
            style = 'modern'
        } = options;

        const group = new THREE.Group();

        const bodyGeom = new THREE.BoxGeometry(width, height, depth);
        const bodyMat = Math.random() > 0.5 ? this.materials.concrete.clone() : this.materials.dark.clone();
        const body = new THREE.Mesh(bodyGeom, bodyMat);
        body.position.y = height / 2;
        body.castShadow = true;
        body.receiveShadow = true;
        group.add(body);

        if (style === 'modern' || style === 'futuristic') {
            this.addWindows(group, width, height, depth);
        }

        if (height > 25 && Math.random() > 0.5) {
            this.addRoofStructure(group, width, height, depth);
        }

        if (style === 'futuristic' && Math.random() > 0.3) {
            this.addNeonAccents(group, width, height, depth);
        }

        return group;
    }

    addWindows(group, width, height, depth) {
        const windowRows = Math.floor(height / 4);
        const windowCols = Math.floor(width / 3);
        const windowSize = 1.2;
        const windowGeom = new THREE.PlaneGeometry(windowSize, windowSize * 1.5);

        for (let row = 0; row < windowRows; row++) {
            for (let col = 0; col < windowCols; col++) {
                if (Math.random() > 0.3) {
                    const lit = Math.random() > 0.4;
                    const mat = lit ? this.materials.warm.clone() : this.materials.glass.clone();
                    if (lit) {
                        mat.emissiveIntensity = 0.2 + Math.random() * 0.5;
                    }

                    const window1 = new THREE.Mesh(windowGeom, mat);
                    window1.position.set(
                        -width / 2 + (col + 0.5) * (width / windowCols),
                        3 + row * 4,
                        depth / 2 + 0.05
                    );
                    group.add(window1);

                    const window2 = window1.clone();
                    window2.position.z = -depth / 2 - 0.05;
                    window2.rotation.y = Math.PI;
                    group.add(window2);
                }
            }
        }
    }

    addRoofStructure(group, width, height, depth) {
        const antennaGeom = new THREE.CylinderGeometry(0.1, 0.2, 5, 6);
        const antenna = new THREE.Mesh(antennaGeom, this.materials.dark);
        antenna.position.y = height + 2.5;
        group.add(antenna);

        const lightGeom = new THREE.SphereGeometry(0.3, 8, 8);
        const lightMat = new THREE.MeshStandardMaterial({ color: 0xff0000, emissive: 0xff0000, emissiveIntensity: 1 });
        const light = new THREE.Mesh(lightGeom, lightMat);
        light.position.y = height + 5;
        group.add(light);
    }

    addNeonAccents(group, width, height, depth) {
        const neonColors = [0x00ffcc, 0xff00ff, 0x00aaff, 0xffaa00];
        const color = neonColors[Math.floor(Math.random() * neonColors.length)];
        const neonMat = new THREE.MeshStandardMaterial({
            color: color,
            emissive: color,
            emissiveIntensity: 0.8
        });

        const stripGeom = new THREE.BoxGeometry(width + 0.2, 0.2, 0.2);
        const strip = new THREE.Mesh(stripGeom, neonMat);
        strip.position.set(0, height * 0.3, depth / 2 + 0.15);
        group.add(strip);

        if (Math.random() > 0.5) {
            const strip2 = strip.clone();
            strip2.position.y = height * 0.7;
            group.add(strip2);
        }
    }

    generateCity(options = {}) {
        const {
            gridSize = 5,
            spacing = 20,
            density = 0.7,
            style = 'modern',
            center = { x: 0, z: 0 }
        } = options;

        const group = new THREE.Group();
        const halfGrid = gridSize / 2;

        for (let i = 0; i < gridSize; i++) {
            for (let j = 0; j < gridSize; j++) {
                if (Math.random() > density) continue;

                const x = (i - halfGrid) * spacing + center.x + (Math.random() - 0.5) * 4;
                const z = (j - halfGrid) * spacing + center.z + (Math.random() - 0.5) * 4;

                const distFromCenter = Math.sqrt(x * x + z * z);
                const heightMultiplier = Math.max(0.3, 1 - distFromCenter / (gridSize * spacing * 0.5));

                const building = this.generateBuilding({
                    width: 4 + Math.random() * 10,
                    depth: 4 + Math.random() * 10,
                    height: (10 + Math.random() * 50) * heightMultiplier,
                    style: style
                });

                building.position.set(x, 0, z);
                building.rotation.y = Math.random() * Math.PI * 0.5;
                group.add(building);
            }
        }

        return group;
    }
}
