import * as THREE from 'three';

export class VegetationGenerator {
    generateTree(options = {}) {
        const {
            height = 5 + Math.random() * 10,
            type = 'pine',
            trunkColor = 0x4a3020,
            leafColor = 0x2d6b2d
        } = options;

        const group = new THREE.Group();
        const trunkMat = new THREE.MeshStandardMaterial({ color: trunkColor, roughness: 0.9 });
        const leafMat = new THREE.MeshStandardMaterial({ color: leafColor, roughness: 0.8 });

        if (type === 'pine') {
            const trunkGeom = new THREE.CylinderGeometry(0.2, 0.4, height * 0.4, 6);
            const trunk = new THREE.Mesh(trunkGeom, trunkMat);
            trunk.position.y = height * 0.2;
            trunk.castShadow = true;
            group.add(trunk);

            const layers = 3 + Math.floor(Math.random() * 3);
            for (let i = 0; i < layers; i++) {
                const layerHeight = height * 0.3 + (i / layers) * height * 0.6;
                const radius = (height * 0.3) * (1 - i / layers) + 1;
                const coneGeom = new THREE.ConeGeometry(radius, height / layers, 8);
                const cone = new THREE.Mesh(coneGeom, leafMat);
                cone.position.y = layerHeight;
                cone.castShadow = true;
                group.add(cone);
            }
        } else if (type === 'oak') {
            const trunkGeom = new THREE.CylinderGeometry(0.3, 0.5, height * 0.5, 8);
            const trunk = new THREE.Mesh(trunkGeom, trunkMat);
            trunk.position.y = height * 0.25;
            trunk.castShadow = true;
            group.add(trunk);

            const crownGeom = new THREE.SphereGeometry(height * 0.35, 8, 8);
            const crown = new THREE.Mesh(crownGeom, leafMat);
            crown.position.y = height * 0.65;
            crown.castShadow = true;
            group.add(crown);

            for (let i = 0; i < 3; i++) {
                const subCrown = new THREE.Mesh(
                    new THREE.SphereGeometry(height * 0.2, 6, 6),
                    leafMat
                );
                const angle = (i / 3) * Math.PI * 2;
                subCrown.position.set(
                    Math.cos(angle) * height * 0.2,
                    height * 0.6 + Math.random() * height * 0.1,
                    Math.sin(angle) * height * 0.2
                );
                subCrown.castShadow = true;
                group.add(subCrown);
            }
        } else if (type === 'palm') {
            const curve = new THREE.CatmullRomCurve3([
                new THREE.Vector3(0, 0, 0),
                new THREE.Vector3(0.5, height * 0.3, 0),
                new THREE.Vector3(0.3, height * 0.6, 0),
                new THREE.Vector3(0, height, 0)
            ]);
            const trunkGeom = new THREE.TubeGeometry(curve, 12, 0.3, 6, false);
            const trunk = new THREE.Mesh(trunkGeom, trunkMat);
            trunk.castShadow = true;
            group.add(trunk);

            const frondCount = 6 + Math.floor(Math.random() * 4);
            const frondMat = new THREE.MeshStandardMaterial({ color: 0x228b22, roughness: 0.7, side: THREE.DoubleSide });
            for (let i = 0; i < frondCount; i++) {
                const angle = (i / frondCount) * Math.PI * 2;
                const frondGeom = new THREE.PlaneGeometry(1, height * 0.4);
                const frond = new THREE.Mesh(frondGeom, frondMat);
                frond.position.set(
                    Math.cos(angle) * 1.5,
                    height - 0.5,
                    Math.sin(angle) * 1.5
                );
                frond.rotation.z = Math.PI * 0.3;
                frond.rotation.y = angle;
                frond.castShadow = true;
                group.add(frond);
            }
        }

        return group;
    }

    generateForest(options = {}) {
        const {
            area = 100,
            count = 50,
            types = ['pine', 'oak'],
            center = { x: 0, z: 0 }
        } = options;

        const group = new THREE.Group();

        for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const radius = Math.random() * area / 2;
            const x = center.x + Math.cos(angle) * radius;
            const z = center.z + Math.sin(angle) * radius;

            const type = types[Math.floor(Math.random() * types.length)];
            const tree = this.generateTree({
                type: type,
                height: 5 + Math.random() * 12,
                leafColor: this.randomGreen()
            });

            tree.position.set(x, 0, z);
            tree.rotation.y = Math.random() * Math.PI * 2;
            const scale = 0.7 + Math.random() * 0.6;
            tree.scale.set(scale, scale, scale);
            group.add(tree);
        }

        return group;
    }

    generateGrass(options = {}) {
        const { area = 100, density = 500 } = options;
        const grassGeom = new THREE.PlaneGeometry(0.1, 0.8);
        const grassMat = new THREE.MeshStandardMaterial({
            color: 0x4a8b2e,
            roughness: 0.9,
            side: THREE.DoubleSide
        });

        const instancedMesh = new THREE.InstancedMesh(grassGeom, grassMat, density);
        const matrix = new THREE.Matrix4();

        for (let i = 0; i < density; i++) {
            const x = (Math.random() - 0.5) * area;
            const z = (Math.random() - 0.5) * area;
            matrix.makeTranslation(x, 0.4, z);
            matrix.multiply(new THREE.Matrix4().makeRotationY(Math.random() * Math.PI));
            instancedMesh.setMatrixAt(i, matrix);
        }

        return instancedMesh;
    }

    randomGreen() {
        const greens = [0x2d6b2d, 0x1a5c1a, 0x3d8b3d, 0x228b22, 0x2e8b57, 0x006400];
        return greens[Math.floor(Math.random() * greens.length)];
    }
}
