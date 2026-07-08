import * as THREE from 'three';
import { DepthEstimator } from './depth-estimator.js';
import { MeshGenerator } from './mesh-generator.js';
import { PointCloudGenerator } from './point-cloud-generator.js';

export class ImageTo3D {
    constructor(sceneManager) {
        this.scene = sceneManager;
        this.depthEstimator = new DepthEstimator();
        this.meshGenerator = new MeshGenerator();
        this.pointCloudGenerator = new PointCloudGenerator();
        this.currentCloud = null;
        this.autoRotate = false;
        this.rotationSpeed = 0.3;
    }

    async generate(imageElement, options = {}) {
        const mode = options.mode || 'pointcloud';

        if (mode === 'mesh') {
            return this.generateMesh(imageElement, options);
        }

        if (mode === 'parallax') {
            return this.generateParallaxScene(imageElement, options);
        }

        return this.generatePointCloud(imageElement, options);
    }

    async generateParallaxScene(imageElement, options = {}) {
        const resolution = options.resolution || 256;
        const depthScale = options.depthScale || 40;
        const numLayers = options.numLayers || 5;
        const parallaxIntensity = options.parallaxIntensity || 1.0;
        const autoRotate = options.autoRotate !== undefined ? options.autoRotate : true;

        const layerData = await this.depthEstimator.estimateParallaxLayers(
            imageElement, resolution, numLayers
        );

        this.scene.clearScene();

        const group = new THREE.Group();
        const aspect = imageElement.width / imageElement.height;
        const planeWidth = 60 * aspect;
        const planeHeight = 60;

        for (let i = 0; i < layerData.layers.length; i++) {
            const layer = layerData.layers[i];
            const zOffset = -layer.depth * depthScale * parallaxIntensity;

            const layerCanvas = document.createElement('canvas');
            layerCanvas.width = resolution;
            layerCanvas.height = resolution;
            const layerCtx = layerCanvas.getContext('2d');
            const layerImageData = layerCtx.createImageData(resolution, resolution);
            layerImageData.data.set(layer.pixels);
            layerCtx.putImageData(layerImageData, 0, 0);

            const texture = new THREE.CanvasTexture(layerCanvas);
            texture.colorSpace = THREE.SRGBColorSpace;
            texture.minFilter = THREE.LinearFilter;
            texture.magFilter = THREE.LinearFilter;

            const geometry = new THREE.PlaneGeometry(
                planeWidth * (1 + layer.depth * 0.3),
                planeHeight * (1 + layer.depth * 0.3),
                32, 32
            );

            const positions = geometry.attributes.position.array;
            for (let v = 0; v < positions.length; v += 3) {
                const u = (positions[v] / planeWidth + 0.5);
                const vCoord = (positions[v + 1] / planeHeight + 0.5);
                const px = Math.floor(u * (resolution - 1));
                const py = Math.floor((1 - vCoord) * (resolution - 1));
                const dIdx = py * resolution + px;

                if (dIdx >= 0 && dIdx < layerData.depthMap.length) {
                    const localDepth = layerData.depthMap[dIdx];
                    if (localDepth >= layer.minDepth && localDepth < layer.maxDepth) {
                        positions[v + 2] = (localDepth - layer.depth) * depthScale * 0.3;
                    }
                }
            }
            geometry.computeVertexNormals();

            const material = new THREE.MeshStandardMaterial({
                map: texture,
                transparent: true,
                alphaTest: 0.1,
                side: THREE.DoubleSide,
                roughness: 0.8,
                metalness: 0.1,
                depthWrite: i === 0
            });

            const mesh = new THREE.Mesh(geometry, material);
            mesh.position.z = zOffset;
            mesh.renderOrder = numLayers - i;
            group.add(mesh);
        }

        const ambientParticles = this.createAmbientParticles(planeWidth, planeHeight, depthScale);
        group.add(ambientParticles);

        this.scene.addObject(group);
        this.currentCloud = group;

        this.scene.camera.position.set(0, 0, 80);
        this.scene.camera.lookAt(0, 0, -depthScale / 2);
        this.scene.orbitControls.target.set(0, 0, -depthScale / 2);
        this.scene.orbitControls.update();

        this.scene.directionalLight.intensity = 0.6;
        this.scene.ambientLight.intensity = 0.8;
        this.scene.scene.fog = null;
        this.scene.scene.background = new THREE.Color(0x050510);

        this.autoRotate = autoRotate;
        this.scene.animationCallbacks = this.scene.animationCallbacks.filter(
            cb => cb._isPointCloudRotation !== true
        );

        if (autoRotate) {
            const rotationCallback = (elapsed) => {
                if (this.currentCloud && this.autoRotate) {
                    this.currentCloud.rotation.y = Math.sin(elapsed * this.rotationSpeed * 0.5) * 0.15;
                    this.currentCloud.rotation.x = Math.sin(elapsed * this.rotationSpeed * 0.3) * 0.05;
                }
            };
            rotationCallback._isPointCloudRotation = true;
            this.scene.addAnimationCallback(rotationCallback);
        }

        const particleCallback = (elapsed) => {
            if (ambientParticles) {
                const positions = ambientParticles.geometry.attributes.position.array;
                for (let i = 0; i < positions.length; i += 3) {
                    positions[i + 1] += Math.sin(elapsed + i) * 0.01;
                }
                ambientParticles.geometry.attributes.position.needsUpdate = true;
                ambientParticles.rotation.z = elapsed * 0.02;
            }
        };
        particleCallback._isPointCloudRotation = true;
        this.scene.addAnimationCallback(particleCallback);

        return group;
    }

    createAmbientParticles(width, height, depth) {
        const count = 200;
        const geometry = new THREE.BufferGeometry();
        const positions = new Float32Array(count * 3);
        const colors = new Float32Array(count * 3);

        for (let i = 0; i < count; i++) {
            positions[i * 3] = (Math.random() - 0.5) * width * 1.5;
            positions[i * 3 + 1] = (Math.random() - 0.5) * height * 1.5;
            positions[i * 3 + 2] = -Math.random() * depth;

            colors[i * 3] = 0.5 + Math.random() * 0.5;
            colors[i * 3 + 1] = 0.5 + Math.random() * 0.5;
            colors[i * 3 + 2] = 0.8 + Math.random() * 0.2;
        }

        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));

        const material = new THREE.PointsMaterial({
            size: 0.3,
            vertexColors: true,
            transparent: true,
            opacity: 0.4,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });

        return new THREE.Points(geometry, material);
    }

    async generatePointCloud(imageElement, options = {}) {
        const resolution = options.resolution || 128;
        const pointSize = options.pointSize || 2.0;
        const density = options.density || 1.0;
        const depthScale = options.depthScale || 30;
        const style = options.style || 'glow';
        const autoRotate = options.autoRotate !== undefined ? options.autoRotate : true;

        const depthMap = await this.depthEstimator.estimateAdvanced(imageElement, resolution);

        let cloud;
        if (style === 'solid') {
            cloud = this.pointCloudGenerator.generateSolidPointCloud(
                imageElement, depthMap, resolution,
                { pointSize, density, depthScale, spread: 60 }
            );
        } else {
            cloud = this.pointCloudGenerator.generate(
                imageElement, depthMap, resolution,
                {
                    pointSize,
                    density,
                    depthScale,
                    spread: 60,
                    colorEnhance: 1.2,
                    multiView: true,
                    showBoundingBox: false
                }
            );
        }

        this.scene.clearScene();
        this.currentCloud = cloud;
        this.scene.addObject(cloud);

        this.scene.camera.position.set(0, 0, 80);
        this.scene.camera.lookAt(0, 0, -depthScale / 2);
        this.scene.orbitControls.target.set(0, 0, -depthScale / 2);
        this.scene.orbitControls.update();

        this.scene.directionalLight.intensity = 0.3;
        this.scene.ambientLight.intensity = 0.8;
        this.scene.scene.fog = null;
        this.scene.scene.background = new THREE.Color(0x050510);

        this.autoRotate = autoRotate;
        this.scene.animationCallbacks = this.scene.animationCallbacks.filter(cb => cb._isPointCloudRotation !== true);

        if (autoRotate) {
            const rotationCallback = (elapsed) => {
                if (this.currentCloud && this.autoRotate) {
                    this.currentCloud.rotation.y = Math.sin(elapsed * this.rotationSpeed) * 0.4;
                }
            };
            rotationCallback._isPointCloudRotation = true;
            this.scene.addAnimationCallback(rotationCallback);
        }

        const material = cloud.children[0]?.material;
        if (material && material.uniforms) {
            const updateCallback = (elapsed) => {
                if (material.uniforms.time) {
                    material.uniforms.time.value = elapsed;
                }
            };
            updateCallback._isPointCloudRotation = true;
            this.scene.addAnimationCallback(updateCallback);
        }

        return cloud;
    }

    async generateMesh(imageElement, options = {}) {
        const resolution = options.resolution || 128;
        const intensity = options.intensity || 20;

        const depthMap = await this.depthEstimator.estimate(imageElement, resolution);
        const mesh = this.meshGenerator.generate(depthMap, resolution, imageElement, intensity);

        this.scene.clearScene();
        this.scene.addObject(mesh);

        this.scene.camera.position.set(0, 40, 70);
        this.scene.camera.lookAt(0, 0, 0);
        this.scene.orbitControls.target.set(0, 0, 0);
        this.scene.orbitControls.update();

        this.scene.directionalLight.position.set(30, 60, 40);
        this.scene.ambientLight.intensity = 0.6;
        this.scene.scene.fog = null;

        return mesh;
    }

    setAutoRotate(enabled) {
        this.autoRotate = enabled;
    }

    setRotationSpeed(speed) {
        this.rotationSpeed = speed;
    }
}
