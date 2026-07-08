import * as THREE from 'three';

export class WaterGenerator {
    generate(options = {}) {
        const {
            size = 200,
            resolution = 64,
            color = 0x006994,
            opacity = 0.8,
            waveHeight = 0.5,
            waveSpeed = 1.0
        } = options;

        const geometry = new THREE.PlaneGeometry(size, size, resolution, resolution);

        const material = new THREE.MeshStandardMaterial({
            color: color,
            transparent: true,
            opacity: opacity,
            roughness: 0.1,
            metalness: 0.6,
            side: THREE.DoubleSide,
            envMapIntensity: 1.0
        });

        const water = new THREE.Mesh(geometry, material);
        water.rotation.x = -Math.PI / 2;
        water.receiveShadow = true;

        water.userData = { waveHeight, waveSpeed, resolution, geometry };

        return water;
    }

    animateWater(water, time) {
        if (!water.userData.geometry) return;

        const { waveHeight, waveSpeed, resolution } = water.userData;
        const positions = water.geometry.attributes.position.array;
        const res = resolution + 1;

        for (let i = 0; i < res; i++) {
            for (let j = 0; j < res; j++) {
                const idx = (i * res + j) * 3;
                const x = positions[idx];
                const y = positions[idx + 1];
                positions[idx + 2] =
                    Math.sin(x * 0.05 + time * waveSpeed) * waveHeight +
                    Math.cos(y * 0.08 + time * waveSpeed * 0.7) * waveHeight * 0.5 +
                    Math.sin((x + y) * 0.03 + time * waveSpeed * 1.3) * waveHeight * 0.3;
            }
        }

        water.geometry.attributes.position.needsUpdate = true;
        water.geometry.computeVertexNormals();
    }

    generateOcean(options = {}) {
        const {
            size = 400,
            waterLevel = 0,
            color = 0x0066aa
        } = options;

        const group = new THREE.Group();

        const water = this.generate({
            size: size,
            resolution: 64,
            color: color,
            opacity: 0.85,
            waveHeight: 0.8,
            waveSpeed: 0.8
        });
        water.position.y = waterLevel;
        group.add(water);

        const depthGeom = new THREE.PlaneGeometry(size, size);
        const depthMat = new THREE.MeshStandardMaterial({
            color: 0x001133,
            roughness: 1
        });
        const depthPlane = new THREE.Mesh(depthGeom, depthMat);
        depthPlane.rotation.x = -Math.PI / 2;
        depthPlane.position.y = waterLevel - 5;
        group.add(depthPlane);

        group.userData.water = water;
        return group;
    }
}
