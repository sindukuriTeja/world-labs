import * as THREE from 'three';

export class SkyGenerator {
    generate(options = {}) {
        const {
            timeOfDay = 'day',
            weather = 'clear',
            starCount = 2000
        } = options;

        const group = new THREE.Group();
        const skyColors = this.getSkyColors(timeOfDay);

        const skyGeom = new THREE.SphereGeometry(800, 32, 32);
        const skyMat = new THREE.ShaderMaterial({
            uniforms: {
                topColor: { value: new THREE.Color(skyColors.top) },
                bottomColor: { value: new THREE.Color(skyColors.bottom) },
                offset: { value: 20 },
                exponent: { value: 0.6 }
            },
            vertexShader: `
                varying vec3 vWorldPosition;
                void main() {
                    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
                    vWorldPosition = worldPosition.xyz;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }
            `,
            fragmentShader: `
                uniform vec3 topColor;
                uniform vec3 bottomColor;
                uniform float offset;
                uniform float exponent;
                varying vec3 vWorldPosition;
                void main() {
                    float h = normalize(vWorldPosition + offset).y;
                    gl_FragColor = vec4(mix(bottomColor, topColor, max(pow(max(h, 0.0), exponent), 0.0)), 1.0);
                }
            `,
            side: THREE.BackSide
        });

        const sky = new THREE.Mesh(skyGeom, skyMat);
        group.add(sky);

        if (timeOfDay === 'night' || timeOfDay === 'sunset') {
            const stars = this.generateStars(starCount);
            group.add(stars);
        }

        if (timeOfDay === 'day' || timeOfDay === 'sunset') {
            const sun = this.generateSun(timeOfDay);
            group.add(sun);
        }

        if (timeOfDay === 'night') {
            const moon = this.generateMoon();
            group.add(moon);
        }

        if (weather === 'cloudy' || weather === 'rain') {
            const clouds = this.generateClouds();
            group.add(clouds);
        }

        if (weather === 'rain') {
            const rain = this.generateRain();
            group.add(rain);
            group.userData.rain = rain;
        }

        if (weather === 'foggy') {
            group.userData.fog = { density: 0.01, color: skyColors.bottom };
        }

        return group;
    }

    getSkyColors(timeOfDay) {
        switch (timeOfDay) {
            case 'day': return { top: 0x0077be, bottom: 0x87ceeb };
            case 'sunset': return { top: 0x1a0533, bottom: 0xff6b35 };
            case 'night': return { top: 0x000011, bottom: 0x0a0a2e };
            case 'dawn': return { top: 0x1a3350, bottom: 0xf4a460 };
            default: return { top: 0x0077be, bottom: 0x87ceeb };
        }
    }

    generateStars(count) {
        const geometry = new THREE.BufferGeometry();
        const positions = new Float32Array(count * 3);
        const sizes = new Float32Array(count);

        for (let i = 0; i < count; i++) {
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.acos(Math.random() * 2 - 1);
            const radius = 600 + Math.random() * 100;

            positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
            positions[i * 3 + 1] = Math.abs(radius * Math.cos(phi));
            positions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);
            sizes[i] = 0.5 + Math.random() * 1.5;
        }

        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));

        const material = new THREE.PointsMaterial({
            color: 0xffffff,
            size: 1.5,
            sizeAttenuation: true,
            transparent: true,
            opacity: 0.8
        });

        return new THREE.Points(geometry, material);
    }

    generateSun(timeOfDay) {
        const sunGeom = new THREE.SphereGeometry(15, 16, 16);
        const sunColor = timeOfDay === 'sunset' ? 0xff6633 : 0xffdd44;
        const sunMat = new THREE.MeshBasicMaterial({
            color: sunColor
        });
        const sun = new THREE.Mesh(sunGeom, sunMat);

        if (timeOfDay === 'sunset') {
            sun.position.set(300, 30, -200);
        } else {
            sun.position.set(200, 350, -100);
        }

        return sun;
    }

    generateMoon() {
        const moonGeom = new THREE.SphereGeometry(10, 16, 16);
        const moonMat = new THREE.MeshBasicMaterial({ color: 0xeeeeff });
        const moon = new THREE.Mesh(moonGeom, moonMat);
        moon.position.set(-150, 300, -200);
        return moon;
    }

    generateClouds() {
        const group = new THREE.Group();
        const cloudMat = new THREE.MeshStandardMaterial({
            color: 0xcccccc,
            transparent: true,
            opacity: 0.6,
            roughness: 1
        });

        for (let i = 0; i < 20; i++) {
            const cloud = new THREE.Group();
            const numBlobs = 3 + Math.floor(Math.random() * 5);

            for (let j = 0; j < numBlobs; j++) {
                const blobGeom = new THREE.SphereGeometry(5 + Math.random() * 10, 8, 8);
                const blob = new THREE.Mesh(blobGeom, cloudMat);
                blob.position.set(
                    (Math.random() - 0.5) * 20,
                    (Math.random() - 0.5) * 5,
                    (Math.random() - 0.5) * 10
                );
                blob.scale.y = 0.5;
                cloud.add(blob);
            }

            cloud.position.set(
                (Math.random() - 0.5) * 600,
                100 + Math.random() * 80,
                (Math.random() - 0.5) * 600
            );
            group.add(cloud);
        }

        return group;
    }

    generateRain() {
        const count = 5000;
        const geometry = new THREE.BufferGeometry();
        const positions = new Float32Array(count * 3);
        const velocities = new Float32Array(count);

        for (let i = 0; i < count; i++) {
            positions[i * 3] = (Math.random() - 0.5) * 200;
            positions[i * 3 + 1] = Math.random() * 100;
            positions[i * 3 + 2] = (Math.random() - 0.5) * 200;
            velocities[i] = 1 + Math.random() * 2;
        }

        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geometry.userData = { velocities };

        const material = new THREE.PointsMaterial({
            color: 0xaaaacc,
            size: 0.3,
            transparent: true,
            opacity: 0.6
        });

        const rain = new THREE.Points(geometry, material);
        rain.userData.velocities = velocities;
        return rain;
    }

    animateRain(rain, delta) {
        if (!rain) return;
        const positions = rain.geometry.attributes.position.array;
        const velocities = rain.userData.velocities;

        for (let i = 0; i < velocities.length; i++) {
            positions[i * 3 + 1] -= velocities[i] * delta * 30;
            if (positions[i * 3 + 1] < 0) {
                positions[i * 3 + 1] = 100;
            }
        }
        rain.geometry.attributes.position.needsUpdate = true;
    }
}
