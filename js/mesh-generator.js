import * as THREE from 'three';

export class MeshGenerator {
    generate(depthMap, resolution, image, intensity = 20) {
        const geometry = new THREE.PlaneGeometry(80, 80, resolution - 1, resolution - 1);
        const positions = geometry.attributes.position.array;

        for (let i = 0; i < resolution * resolution; i++) {
            const vertIdx = i * 3;
            positions[vertIdx + 2] = depthMap[i] * intensity;
        }

        geometry.computeVertexNormals();

        const texture = new THREE.Texture(image);
        texture.needsUpdate = true;
        texture.colorSpace = THREE.SRGBColorSpace;

        const material = new THREE.MeshStandardMaterial({
            map: texture,
            roughness: 0.7,
            metalness: 0.1,
            side: THREE.DoubleSide
        });

        const mesh = new THREE.Mesh(geometry, material);
        mesh.rotation.x = -Math.PI / 2;
        mesh.castShadow = true;
        mesh.receiveShadow = true;

        const group = new THREE.Group();
        group.add(mesh);

        const sides = this.createSides(depthMap, resolution, intensity);
        group.add(sides);

        const base = this.createBase(resolution);
        group.add(base);

        return group;
    }

    createSides(depthMap, resolution, intensity) {
        const sideGeometries = [];
        const sideColor = 0x1a1a2e;

        const frontVerts = [];
        for (let x = 0; x < resolution; x++) {
            const idx = (resolution - 1) * resolution + x;
            const xPos = (x / (resolution - 1) - 0.5) * 80;
            const height = depthMap[idx] * intensity;
            frontVerts.push(new THREE.Vector3(xPos, 0, height));
            frontVerts.push(new THREE.Vector3(xPos, 0, -2));
        }

        const sideGroup = new THREE.Group();

        const edgeGeometry = new THREE.BufferGeometry();
        const edgePositions = [];
        const edgeIndices = [];

        for (let x = 0; x < resolution - 1; x++) {
            const x0 = (x / (resolution - 1) - 0.5) * 80;
            const x1 = ((x + 1) / (resolution - 1) - 0.5) * 80;

            const idx0 = (resolution - 1) * resolution + x;
            const idx1 = (resolution - 1) * resolution + x + 1;
            const h0 = depthMap[idx0] * intensity;
            const h1 = depthMap[idx1] * intensity;

            const baseIdx = edgePositions.length / 3;
            edgePositions.push(x0, -2, 40, x1, -2, 40, x0, h0, 40, x1, h1, 40);
            edgeIndices.push(baseIdx, baseIdx + 1, baseIdx + 2, baseIdx + 1, baseIdx + 3, baseIdx + 2);
        }

        edgeGeometry.setAttribute('position', new THREE.Float32BufferAttribute(edgePositions, 3));
        edgeGeometry.setIndex(edgeIndices);
        edgeGeometry.computeVertexNormals();

        const sideMaterial = new THREE.MeshStandardMaterial({
            color: sideColor,
            roughness: 0.9,
            metalness: 0.0,
            side: THREE.DoubleSide
        });

        const sideMesh = new THREE.Mesh(edgeGeometry, sideMaterial);
        sideMesh.rotation.x = -Math.PI / 2;
        sideGroup.add(sideMesh);

        return sideGroup;
    }

    createBase(resolution) {
        const baseGeometry = new THREE.PlaneGeometry(80, 80);
        const baseMaterial = new THREE.MeshStandardMaterial({
            color: 0x0a0a1a,
            roughness: 1.0,
            metalness: 0.0
        });
        const base = new THREE.Mesh(baseGeometry, baseMaterial);
        base.rotation.x = -Math.PI / 2;
        base.position.y = -2;
        base.receiveShadow = true;
        return base;
    }
}
