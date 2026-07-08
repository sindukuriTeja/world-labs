import * as THREE from 'three';

export class SimplexNoise {
    constructor(seed = Math.random()) {
        this.p = new Uint8Array(256);
        for (let i = 0; i < 256; i++) this.p[i] = i;
        let n, q;
        for (let i = 255; i > 0; i--) {
            seed = (seed * 16807) % 2147483647;
            n = i + 1;
            q = Math.floor((seed / 2147483647) * n);
            [this.p[i], this.p[q]] = [this.p[q], this.p[i]];
        }
        this.perm = new Uint8Array(512);
        for (let i = 0; i < 512; i++) this.perm[i] = this.p[i & 255];
    }

    noise2D(x, y) {
        const F2 = 0.5 * (Math.sqrt(3) - 1);
        const G2 = (3 - Math.sqrt(3)) / 6;
        const grad3 = [[1,1],[-1,1],[1,-1],[-1,-1],[1,0],[-1,0],[0,1],[0,-1]];

        let s = (x + y) * F2;
        let i = Math.floor(x + s);
        let j = Math.floor(y + s);
        let t = (i + j) * G2;
        let X0 = i - t;
        let Y0 = j - t;
        let x0 = x - X0;
        let y0 = y - Y0;

        let i1, j1;
        if (x0 > y0) { i1 = 1; j1 = 0; }
        else { i1 = 0; j1 = 1; }

        let x1 = x0 - i1 + G2;
        let y1 = y0 - j1 + G2;
        let x2 = x0 - 1 + 2 * G2;
        let y2 = y0 - 1 + 2 * G2;

        let ii = i & 255;
        let jj = j & 255;

        let n0 = 0, n1 = 0, n2 = 0;

        let t0 = 0.5 - x0 * x0 - y0 * y0;
        if (t0 >= 0) {
            let gi0 = this.perm[ii + this.perm[jj]] % 8;
            t0 *= t0;
            n0 = t0 * t0 * (grad3[gi0][0] * x0 + grad3[gi0][1] * y0);
        }

        let t1 = 0.5 - x1 * x1 - y1 * y1;
        if (t1 >= 0) {
            let gi1 = this.perm[ii + i1 + this.perm[jj + j1]] % 8;
            t1 *= t1;
            n1 = t1 * t1 * (grad3[gi1][0] * x1 + grad3[gi1][1] * y1);
        }

        let t2 = 0.5 - x2 * x2 - y2 * y2;
        if (t2 >= 0) {
            let gi2 = this.perm[ii + 1 + this.perm[jj + 1]] % 8;
            t2 *= t2;
            n2 = t2 * t2 * (grad3[gi2][0] * x2 + grad3[gi2][1] * y2);
        }

        return 70 * (n0 + n1 + n2);
    }

    fbm(x, y, octaves = 6, lacunarity = 2, persistence = 0.5) {
        let value = 0;
        let amplitude = 1;
        let frequency = 1;
        let maxValue = 0;

        for (let i = 0; i < octaves; i++) {
            value += this.noise2D(x * frequency, y * frequency) * amplitude;
            maxValue += amplitude;
            amplitude *= persistence;
            frequency *= lacunarity;
        }
        return value / maxValue;
    }
}

export class TerrainGenerator {
    constructor() {
        this.noise = new SimplexNoise();
    }

    generate(options = {}) {
        const {
            size = 200,
            resolution = 128,
            heightScale = 30,
            noiseScale = 0.02,
            octaves = 6,
            color1 = 0x1a4d1a,
            color2 = 0x3d8c3d,
            color3 = 0x8b8b8b,
            snowLine = 0.7,
            waterLevel = -2
        } = options;

        const geometry = new THREE.PlaneGeometry(size, size, resolution - 1, resolution - 1);
        const positions = geometry.attributes.position.array;
        const colors = new Float32Array(positions.length);

        for (let i = 0; i < resolution; i++) {
            for (let j = 0; j < resolution; j++) {
                const idx = (i * resolution + j) * 3;
                const x = positions[idx];
                const y = positions[idx + 1];

                let height = this.noise.fbm(x * noiseScale, y * noiseScale, octaves);
                height = (height + 1) * 0.5;
                height = Math.pow(height, 1.5);
                positions[idx + 2] = height * heightScale;

                const normalizedHeight = height;
                let r, g, b;
                if (normalizedHeight < 0.3) {
                    const c = new THREE.Color(color1);
                    r = c.r; g = c.g; b = c.b;
                } else if (normalizedHeight < 0.6) {
                    const t = (normalizedHeight - 0.3) / 0.3;
                    const c1 = new THREE.Color(color1);
                    const c2 = new THREE.Color(color2);
                    r = c1.r + (c2.r - c1.r) * t;
                    g = c1.g + (c2.g - c1.g) * t;
                    b = c1.b + (c2.b - c1.b) * t;
                } else if (normalizedHeight < snowLine) {
                    const t = (normalizedHeight - 0.6) / (snowLine - 0.6);
                    const c2 = new THREE.Color(color2);
                    const c3 = new THREE.Color(color3);
                    r = c2.r + (c3.r - c2.r) * t;
                    g = c2.g + (c3.g - c2.g) * t;
                    b = c2.b + (c3.b - c2.b) * t;
                } else {
                    r = 0.95; g = 0.95; b = 0.98;
                }

                colors[idx] = r;
                colors[idx + 1] = g;
                colors[idx + 2] = b;
            }
        }

        geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        geometry.computeVertexNormals();

        const material = new THREE.MeshStandardMaterial({
            vertexColors: true,
            roughness: 0.85,
            metalness: 0.05,
            flatShading: false,
            side: THREE.DoubleSide
        });

        const terrain = new THREE.Mesh(geometry, material);
        terrain.rotation.x = -Math.PI / 2;
        terrain.receiveShadow = true;
        terrain.castShadow = true;

        return terrain;
    }

    getHeightAt(x, z, options = {}) {
        const { heightScale = 30, noiseScale = 0.02, octaves = 6 } = options;
        let height = this.noise.fbm(x * noiseScale, z * noiseScale, octaves);
        height = (height + 1) * 0.5;
        height = Math.pow(height, 1.5);
        return height * heightScale;
    }
}
