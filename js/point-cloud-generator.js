import * as THREE from 'three';

export class PointCloudGenerator {
    constructor() {
        this.canvas = document.createElement('canvas');
        this.ctx = this.canvas.getContext('2d');
    }

    generate(image, depthMap, resolution, options = {}) {
        const pointSize = options.pointSize || 2.0;
        const density = options.density || 1.0;
        const spread = options.spread || 60;
        const depthScale = options.depthScale || 30;
        const colorEnhance = options.colorEnhance || 1.2;
        const multiView = options.multiView !== false;

        this.canvas.width = resolution;
        this.canvas.height = resolution;
        this.ctx.drawImage(image, 0, 0, resolution, resolution);
        const imageData = this.ctx.getImageData(0, 0, resolution, resolution);
        const pixels = imageData.data;

        const step = Math.max(1, Math.round(1 / density));
        const positions = [];
        const colors = [];
        const sizes = [];
        const alphas = [];

        for (let y = 0; y < resolution; y += step) {
            for (let x = 0; x < resolution; x += step) {
                const idx = y * resolution + x;
                const pixIdx = idx * 4;

                const r = pixels[pixIdx] / 255;
                const g = pixels[pixIdx + 1] / 255;
                const b = pixels[pixIdx + 2] / 255;
                const a = pixels[pixIdx + 3] / 255;

                if (a < 0.1) continue;

                const depth = depthMap[idx];

                const px = (x / resolution - 0.5) * spread;
                const py = -(y / resolution - 0.5) * spread;
                const pz = -depth * depthScale;

                positions.push(px, py, pz);

                const cr = Math.min(1, r * colorEnhance);
                const cg = Math.min(1, g * colorEnhance);
                const cb = Math.min(1, b * colorEnhance);
                colors.push(cr, cg, cb);

                const edgeFade = this.edgeFalloff(x, y, resolution);
                const depthSize = 1.0 + depth * 0.5;
                sizes.push(pointSize * depthSize * edgeFade);
                alphas.push(a * edgeFade);
            }
        }

        if (multiView) {
            this.addSidePoints(positions, colors, sizes, alphas, depthMap, pixels, resolution, spread, depthScale, pointSize, step);
        }

        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        geometry.setAttribute('size', new THREE.Float32BufferAttribute(sizes, 1));
        geometry.setAttribute('alpha', new THREE.Float32BufferAttribute(alphas, 1));

        const material = this.createPointMaterial(pointSize);
        const pointCloud = new THREE.Points(geometry, material);

        const group = new THREE.Group();
        group.add(pointCloud);

        if (options.showBoundingBox) {
            const box = new THREE.BoxHelper(pointCloud, 0x00d4ff);
            group.add(box);
        }

        return group;
    }

    addSidePoints(positions, colors, sizes, alphas, depthMap, pixels, resolution, spread, depthScale, pointSize, step) {
        const edgeSamples = Math.floor(resolution / step);

        for (let y = 0; y < resolution; y += step * 2) {
            for (let x = 0; x < resolution; x += step * 2) {
                const idx = y * resolution + x;
                const pixIdx = idx * 4;
                const depth = depthMap[idx];

                if (depth < 0.05) continue;

                const r = pixels[pixIdx] / 255 * 0.6;
                const g = pixels[pixIdx + 1] / 255 * 0.6;
                const b = pixels[pixIdx + 2] / 255 * 0.6;

                const px = (x / resolution - 0.5) * spread;
                const py = -(y / resolution - 0.5) * spread;
                const pz = -depth * depthScale;

                const layerCount = Math.floor(depth * 4) + 1;
                for (let l = 1; l <= layerCount; l++) {
                    const layerDepth = (l / layerCount) * depth;
                    const lz = -layerDepth * depthScale;

                    const jitterX = (Math.random() - 0.5) * 0.5;
                    const jitterY = (Math.random() - 0.5) * 0.5;

                    positions.push(px + jitterX, py + jitterY, lz);
                    colors.push(r * (1 - l * 0.1), g * (1 - l * 0.1), b * (1 - l * 0.1));
                    sizes.push(pointSize * 0.6);
                    alphas.push(0.5 - l * 0.08);
                }
            }
        }

        this.addEdgeDepthPoints(positions, colors, sizes, alphas, depthMap, pixels, resolution, spread, depthScale, pointSize, step);
    }

    addEdgeDepthPoints(positions, colors, sizes, alphas, depthMap, pixels, resolution, spread, depthScale, pointSize, step) {
        for (let y = 1; y < resolution - 1; y += step) {
            for (let x = 1; x < resolution - 1; x += step) {
                const idx = y * resolution + x;
                const depth = depthMap[idx];

                const dRight = Math.abs(depth - depthMap[idx + 1]);
                const dDown = Math.abs(depth - depthMap[(y + 1) * resolution + x]);
                const gradient = Math.sqrt(dRight * dRight + dDown * dDown);

                if (gradient > 0.05) {
                    const pixIdx = idx * 4;
                    const r = pixels[pixIdx] / 255 * 0.8;
                    const g = pixels[pixIdx + 1] / 255 * 0.8;
                    const b = pixels[pixIdx + 2] / 255 * 0.8;

                    const px = (x / resolution - 0.5) * spread;
                    const py = -(y / resolution - 0.5) * spread;

                    const depthSteps = Math.floor(gradient * 20) + 2;
                    for (let d = 0; d < depthSteps; d++) {
                        const t = d / depthSteps;
                        const pz = -depth * depthScale * (1 - t * 0.5);

                        positions.push(px + (Math.random() - 0.5) * 0.3, py + (Math.random() - 0.5) * 0.3, pz);
                        colors.push(r, g, b);
                        sizes.push(pointSize * 0.4);
                        alphas.push(0.6 * (1 - t * 0.5));
                    }
                }
            }
        }
    }

    edgeFalloff(x, y, resolution) {
        const margin = resolution * 0.05;
        const dx = Math.min(x, resolution - x) / margin;
        const dy = Math.min(y, resolution - y) / margin;
        return Math.min(1, Math.min(dx, dy));
    }

    createPointMaterial(baseSize) {
        return new THREE.ShaderMaterial({
            uniforms: {
                baseSize: { value: baseSize },
                time: { value: 0 }
            },
            vertexShader: `
                attribute float size;
                attribute float alpha;
                attribute vec3 color;
                varying vec3 vColor;
                varying float vAlpha;

                uniform float baseSize;
                uniform float time;

                void main() {
                    vColor = color;
                    vAlpha = alpha;

                    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
                    gl_PointSize = size * baseSize * (300.0 / -mvPosition.z);
                    gl_PointSize = clamp(gl_PointSize, 1.0, 30.0);
                    gl_Position = projectionMatrix * mvPosition;
                }
            `,
            fragmentShader: `
                varying vec3 vColor;
                varying float vAlpha;

                void main() {
                    vec2 center = gl_PointCoord - vec2(0.5);
                    float dist = length(center);

                    if (dist > 0.5) discard;

                    float softEdge = 1.0 - smoothstep(0.3, 0.5, dist);
                    float glow = exp(-dist * 4.0) * 0.3;

                    vec3 finalColor = vColor + glow;
                    float finalAlpha = vAlpha * softEdge;

                    gl_FragColor = vec4(finalColor, finalAlpha);
                }
            `,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            vertexColors: true
        });
    }

    generateSolidPointCloud(image, depthMap, resolution, options = {}) {
        const pointSize = options.pointSize || 1.5;
        const density = options.density || 1.0;
        const spread = options.spread || 60;
        const depthScale = options.depthScale || 30;

        this.canvas.width = resolution;
        this.canvas.height = resolution;
        this.ctx.drawImage(image, 0, 0, resolution, resolution);
        const imageData = this.ctx.getImageData(0, 0, resolution, resolution);
        const pixels = imageData.data;

        const step = Math.max(1, Math.round(1 / density));
        const positions = [];
        const colors = [];

        for (let y = 0; y < resolution; y += step) {
            for (let x = 0; x < resolution; x += step) {
                const idx = y * resolution + x;
                const pixIdx = idx * 4;

                const r = pixels[pixIdx] / 255;
                const g = pixels[pixIdx + 1] / 255;
                const b = pixels[pixIdx + 2] / 255;
                const a = pixels[pixIdx + 3] / 255;

                if (a < 0.1) continue;

                const depth = depthMap[idx];
                const px = (x / resolution - 0.5) * spread;
                const py = -(y / resolution - 0.5) * spread;
                const pz = -depth * depthScale;

                positions.push(px, py, pz);
                colors.push(r, g, b);
            }
        }

        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));

        const material = new THREE.PointsMaterial({
            size: pointSize,
            vertexColors: true,
            sizeAttenuation: true,
            transparent: true,
            opacity: 0.9
        });

        const pointCloud = new THREE.Points(geometry, material);
        const group = new THREE.Group();
        group.add(pointCloud);
        return group;
    }
}
