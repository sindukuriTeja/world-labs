import * as THREE from 'three';

export class SpaceTemplate {
    constructor(sceneManager) {
        this.scene = sceneManager;
    }

    generate(options = {}) {
        const {
            density = 5,
            size = 'medium'
        } = options;

        const sizeMap = { small: 200, medium: 400, large: 800 };
        const worldSize = sizeMap[size] || 400;

        this.scene.clearScene();
        this.scene.scene.fog = null;
        this.scene.scene.background = new THREE.Color(0x000005);

        this.addStarfield(worldSize, 5000);
        this.addNebula(worldSize);
        this.addPlanets(worldSize, density);
        this.addAsteroids(worldSize, density * 20);
        this.addSpaceStation();

        this.scene.ambientLight.intensity = 0.2;
        this.scene.directionalLight.intensity = 1.5;
        this.scene.directionalLight.color.setHex(0xffffff);
        this.scene.directionalLight.position.set(200, 100, 0);

        this.scene.camera.position.set(worldSize * 0.15, worldSize * 0.05, worldSize * 0.15);
        this.scene.camera.lookAt(0, 0, 0);
        this.scene.orbitControls.target.set(0, 0, 0);
    }

    addStarfield(worldSize, count) {
        const geometry = new THREE.BufferGeometry();
        const positions = new Float32Array(count * 3);
        const colors = new Float32Array(count * 3);

        for (let i = 0; i < count; i++) {
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.acos(Math.random() * 2 - 1);
            const radius = worldSize * 0.8 + Math.random() * worldSize * 0.2;

            positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
            positions[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta);
            positions[i * 3 + 2] = radius * Math.cos(phi);

            const starType = Math.random();
            if (starType > 0.95) {
                colors[i * 3] = 0.8; colors[i * 3 + 1] = 0.8; colors[i * 3 + 2] = 1.0;
            } else if (starType > 0.9) {
                colors[i * 3] = 1.0; colors[i * 3 + 1] = 0.9; colors[i * 3 + 2] = 0.7;
            } else {
                colors[i * 3] = 1.0; colors[i * 3 + 1] = 1.0; colors[i * 3 + 2] = 1.0;
            }
        }

        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));

        const material = new THREE.PointsMaterial({
            size: 1.5,
            vertexColors: true,
            transparent: true,
            opacity: 0.9,
            sizeAttenuation: true
        });

        const stars = new THREE.Points(geometry, material);
        this.scene.addObject(stars);

        this.scene.addAnimationCallback((time) => {
            stars.rotation.y = time * 0.005;
        });
    }

    addNebula(worldSize) {
        const nebulaColors = [0x4400ff, 0xff0066, 0x00ffcc, 0xff6600];

        for (let n = 0; n < 3; n++) {
            const count = 500;
            const geometry = new THREE.BufferGeometry();
            const positions = new Float32Array(count * 3);

            const centerX = (Math.random() - 0.5) * worldSize * 0.5;
            const centerY = (Math.random() - 0.5) * worldSize * 0.3;
            const centerZ = (Math.random() - 0.5) * worldSize * 0.5;

            for (let i = 0; i < count; i++) {
                positions[i * 3] = centerX + (Math.random() - 0.5) * worldSize * 0.2;
                positions[i * 3 + 1] = centerY + (Math.random() - 0.5) * worldSize * 0.1;
                positions[i * 3 + 2] = centerZ + (Math.random() - 0.5) * worldSize * 0.2;
            }

            geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));

            const material = new THREE.PointsMaterial({
                color: nebulaColors[n % nebulaColors.length],
                size: 4,
                transparent: true,
                opacity: 0.15,
                sizeAttenuation: true,
                blending: THREE.AdditiveBlending
            });

            const nebula = new THREE.Points(geometry, material);
            this.scene.addObject(nebula);
        }
    }

    addPlanets(worldSize, density) {
        const planetCount = Math.max(2, Math.floor(density / 2));
        const planetColors = [
            { color: 0x4488cc, emissive: 0x112233 },
            { color: 0xcc6644, emissive: 0x331100 },
            { color: 0x88cc44, emissive: 0x113300 },
            { color: 0xccaa44, emissive: 0x332200 },
            { color: 0xaa44cc, emissive: 0x220033 }
        ];

        for (let i = 0; i < planetCount; i++) {
            const radius = 10 + Math.random() * 30;
            const planetData = planetColors[i % planetColors.length];

            const geometry = new THREE.SphereGeometry(radius, 32, 32);
            const material = new THREE.MeshStandardMaterial({
                color: planetData.color,
                emissive: planetData.emissive,
                emissiveIntensity: 0.2,
                roughness: 0.7,
                metalness: 0.2
            });

            const planet = new THREE.Mesh(geometry, material);
            const angle = (i / planetCount) * Math.PI * 2;
            const dist = worldSize * 0.15 + Math.random() * worldSize * 0.2;
            planet.position.set(
                Math.cos(angle) * dist,
                (Math.random() - 0.5) * worldSize * 0.1,
                Math.sin(angle) * dist
            );
            planet.castShadow = true;
            this.scene.addObject(planet);

            if (Math.random() > 0.5) {
                const ringGeom = new THREE.RingGeometry(radius * 1.3, radius * 1.8, 32);
                const ringMat = new THREE.MeshStandardMaterial({
                    color: 0xaaaaaa,
                    side: THREE.DoubleSide,
                    transparent: true,
                    opacity: 0.5
                });
                const ring = new THREE.Mesh(ringGeom, ringMat);
                ring.rotation.x = Math.PI / 2 + Math.random() * 0.3;
                ring.position.copy(planet.position);
                this.scene.addObject(ring);
            }

            this.scene.addAnimationCallback((time) => {
                planet.rotation.y = time * (0.1 + i * 0.05);
            });
        }
    }

    addAsteroids(worldSize, count) {
        const asteroidGeom = new THREE.DodecahedronGeometry(1, 0);
        const asteroidMat = new THREE.MeshStandardMaterial({ color: 0x666666, roughness: 0.95 });

        const instancedMesh = new THREE.InstancedMesh(asteroidGeom, asteroidMat, count);
        const matrix = new THREE.Matrix4();
        const rotationMatrix = new THREE.Matrix4();

        for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const radius = worldSize * 0.1 + Math.random() * worldSize * 0.3;
            const scale = 0.5 + Math.random() * 2;

            matrix.makeTranslation(
                Math.cos(angle) * radius + (Math.random() - 0.5) * 20,
                (Math.random() - 0.5) * worldSize * 0.15,
                Math.sin(angle) * radius + (Math.random() - 0.5) * 20
            );

            rotationMatrix.makeRotationFromEuler(
                new THREE.Euler(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI)
            );
            matrix.multiply(rotationMatrix);
            matrix.scale(new THREE.Vector3(scale, scale * (0.5 + Math.random() * 0.5), scale));

            instancedMesh.setMatrixAt(i, matrix);
        }

        this.scene.addObject(instancedMesh);

        this.scene.addAnimationCallback((time) => {
            instancedMesh.rotation.y = time * 0.02;
        });
    }

    addSpaceStation() {
        const group = new THREE.Group();
        const metalMat = new THREE.MeshStandardMaterial({ color: 0xaaaaaa, metalness: 0.8, roughness: 0.3 });

        const coreGeom = new THREE.CylinderGeometry(2, 2, 20, 8);
        const core = new THREE.Mesh(coreGeom, metalMat);
        core.rotation.z = Math.PI / 2;
        group.add(core);

        const ringGeom = new THREE.TorusGeometry(10, 1.5, 8, 16);
        const ring = new THREE.Mesh(ringGeom, metalMat);
        group.add(ring);

        for (let i = 0; i < 4; i++) {
            const spokeGeom = new THREE.CylinderGeometry(0.3, 0.3, 10, 6);
            const spoke = new THREE.Mesh(spokeGeom, metalMat);
            spoke.rotation.z = (i / 4) * Math.PI * 2;
            spoke.position.set(Math.cos((i / 4) * Math.PI * 2) * 5, Math.sin((i / 4) * Math.PI * 2) * 5, 0);
            group.add(spoke);
        }

        const panelGeom = new THREE.BoxGeometry(8, 0.1, 3);
        const panelMat = new THREE.MeshStandardMaterial({ color: 0x2244aa, metalness: 0.5 });
        const panel1 = new THREE.Mesh(panelGeom, panelMat);
        panel1.position.set(-8, 0, 0);
        group.add(panel1);
        const panel2 = new THREE.Mesh(panelGeom, panelMat);
        panel2.position.set(8, 0, 0);
        group.add(panel2);

        group.position.set(30, 20, -30);
        this.scene.addObject(group);

        this.scene.addAnimationCallback((time) => {
            group.rotation.y = time * 0.1;
        });
    }
}
