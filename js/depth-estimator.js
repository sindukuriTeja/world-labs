export class DepthEstimator {
    constructor() {
        this.canvas = document.createElement('canvas');
        this.ctx = this.canvas.getContext('2d');
    }

    async estimate(image, resolution = 128) {
        this.canvas.width = resolution;
        this.canvas.height = resolution;
        this.ctx.drawImage(image, 0, 0, resolution, resolution);

        const imageData = this.ctx.getImageData(0, 0, resolution, resolution);
        const pixels = imageData.data;

        const luminance = new Float32Array(resolution * resolution);
        for (let i = 0; i < luminance.length; i++) {
            const idx = i * 4;
            luminance[i] = (pixels[idx] * 0.299 + pixels[idx + 1] * 0.587 + pixels[idx + 2] * 0.114) / 255;
        }

        const edges = this.sobelEdgeDetection(luminance, resolution, resolution);
        const blurredLuminance = this.gaussianBlur(luminance, resolution, resolution, 3);
        const depthMap = new Float32Array(resolution * resolution);

        for (let i = 0; i < depthMap.length; i++) {
            const baseDepth = 1.0 - blurredLuminance[i];
            const edgeFactor = edges[i] * 0.3;
            depthMap[i] = Math.max(0, Math.min(1, baseDepth + edgeFactor));
        }

        const verticalGradient = this.createVerticalGradient(resolution);
        for (let y = 0; y < resolution; y++) {
            for (let x = 0; x < resolution; x++) {
                const idx = y * resolution + x;
                depthMap[idx] = depthMap[idx] * 0.7 + verticalGradient[idx] * 0.3;
            }
        }

        const smoothDepth = this.gaussianBlur(depthMap, resolution, resolution, 2);
        return smoothDepth;
    }

    async estimateAdvanced(image, resolution = 128) {
        this.canvas.width = resolution;
        this.canvas.height = resolution;
        this.ctx.drawImage(image, 0, 0, resolution, resolution);

        const imageData = this.ctx.getImageData(0, 0, resolution, resolution);
        const pixels = imageData.data;

        const luminance = new Float32Array(resolution * resolution);
        const saturation = new Float32Array(resolution * resolution);
        const hue = new Float32Array(resolution * resolution);

        for (let i = 0; i < luminance.length; i++) {
            const idx = i * 4;
            const r = pixels[idx] / 255;
            const g = pixels[idx + 1] / 255;
            const b = pixels[idx + 2] / 255;

            luminance[i] = r * 0.299 + g * 0.587 + b * 0.114;

            const max = Math.max(r, g, b);
            const min = Math.min(r, g, b);
            const delta = max - min;
            saturation[i] = max === 0 ? 0 : delta / max;

            if (delta === 0) {
                hue[i] = 0;
            } else if (max === r) {
                hue[i] = ((g - b) / delta) % 6;
            } else if (max === g) {
                hue[i] = (b - r) / delta + 2;
            } else {
                hue[i] = (r - g) / delta + 4;
            }
            hue[i] /= 6;
        }

        const edges = this.sobelEdgeDetection(luminance, resolution, resolution);
        const satEdges = this.sobelEdgeDetection(saturation, resolution, resolution);

        const combinedEdges = new Float32Array(resolution * resolution);
        for (let i = 0; i < combinedEdges.length; i++) {
            combinedEdges[i] = Math.max(edges[i], satEdges[i] * 0.7);
        }

        const blurredLum = this.gaussianBlur(luminance, resolution, resolution, 4);
        const blurredSat = this.gaussianBlur(saturation, resolution, resolution, 4);

        const depthMap = new Float32Array(resolution * resolution);

        const textureComplexity = this.computeTextureComplexity(luminance, resolution);
        const focusMap = this.estimateFocusDepth(luminance, resolution);

        for (let y = 0; y < resolution; y++) {
            for (let x = 0; x < resolution; x++) {
                const idx = y * resolution + x;

                const lumDepth = 1.0 - blurredLum[idx];
                const satDepth = blurredSat[idx] * 0.4;
                const edgeDepth = combinedEdges[idx] * 0.2;
                const focusDepth = focusMap[idx] * 0.3;
                const texDepth = (1.0 - textureComplexity[idx]) * 0.2;

                const vertBias = (y / resolution) * 0.15;

                depthMap[idx] = Math.max(0, Math.min(1,
                    lumDepth * 0.35 + satDepth + edgeDepth + focusDepth + texDepth + vertBias
                ));
            }
        }

        const smoothDepth = this.gaussianBlur(depthMap, resolution, resolution, 2);

        this.normalizeDepthMap(smoothDepth);

        return smoothDepth;
    }

    async estimateParallaxLayers(image, resolution = 256, numLayers = 5) {
        this.canvas.width = resolution;
        this.canvas.height = resolution;
        this.ctx.drawImage(image, 0, 0, resolution, resolution);

        const imageData = this.ctx.getImageData(0, 0, resolution, resolution);
        const pixels = imageData.data;

        const depthMap = await this.estimateAdvanced(image, resolution);

        const layers = [];
        const layerThreshold = 1.0 / numLayers;

        for (let l = 0; l < numLayers; l++) {
            const minDepth = l * layerThreshold;
            const maxDepth = (l + 1) * layerThreshold;

            const layerPixels = new Uint8ClampedArray(resolution * resolution * 4);
            const layerMask = new Float32Array(resolution * resolution);

            for (let i = 0; i < resolution * resolution; i++) {
                const depth = depthMap[i];
                if (depth >= minDepth && depth < maxDepth) {
                    const pi = i * 4;
                    layerPixels[pi] = pixels[pi];
                    layerPixels[pi + 1] = pixels[pi + 1];
                    layerPixels[pi + 2] = pixels[pi + 2];
                    layerPixels[pi + 3] = 255;
                    layerMask[i] = 1.0;
                } else {
                    const pi = i * 4;
                    layerPixels[pi + 3] = 0;
                    layerMask[i] = 0.0;
                }
            }

            this.inpaintLayer(layerPixels, layerMask, resolution);

            layers.push({
                pixels: layerPixels,
                mask: layerMask,
                depth: (minDepth + maxDepth) / 2,
                minDepth,
                maxDepth
            });
        }

        return { layers, depthMap, resolution };
    }

    inpaintLayer(pixels, mask, resolution) {
        const iterations = 3;
        for (let iter = 0; iter < iterations; iter++) {
            for (let y = 1; y < resolution - 1; y++) {
                for (let x = 1; x < resolution - 1; x++) {
                    const idx = y * resolution + x;
                    if (mask[idx] > 0) continue;

                    let r = 0, g = 0, b = 0, count = 0;
                    const neighbors = [
                        idx - 1, idx + 1,
                        idx - resolution, idx + resolution
                    ];

                    for (const ni of neighbors) {
                        if (ni >= 0 && ni < mask.length && mask[ni] > 0) {
                            const pi = ni * 4;
                            r += pixels[pi];
                            g += pixels[pi + 1];
                            b += pixels[pi + 2];
                            count++;
                        }
                    }

                    if (count > 0) {
                        const pi = idx * 4;
                        pixels[pi] = r / count;
                        pixels[pi + 1] = g / count;
                        pixels[pi + 2] = b / count;
                        pixels[pi + 3] = 200;
                        mask[idx] = 0.5;
                    }
                }
            }
        }
    }

    computeTextureComplexity(luminance, resolution) {
        const complexity = new Float32Array(resolution * resolution);
        const windowSize = 3;

        for (let y = windowSize; y < resolution - windowSize; y++) {
            for (let x = windowSize; x < resolution - windowSize; x++) {
                let variance = 0;
                let mean = 0;
                let count = 0;

                for (let ky = -windowSize; ky <= windowSize; ky++) {
                    for (let kx = -windowSize; kx <= windowSize; kx++) {
                        mean += luminance[(y + ky) * resolution + (x + kx)];
                        count++;
                    }
                }
                mean /= count;

                for (let ky = -windowSize; ky <= windowSize; ky++) {
                    for (let kx = -windowSize; kx <= windowSize; kx++) {
                        const diff = luminance[(y + ky) * resolution + (x + kx)] - mean;
                        variance += diff * diff;
                    }
                }
                variance /= count;

                complexity[y * resolution + x] = Math.min(1, variance * 10);
            }
        }

        return this.gaussianBlur(complexity, resolution, resolution, 2);
    }

    estimateFocusDepth(luminance, resolution) {
        const focus = new Float32Array(resolution * resolution);
        const laplacian = [0, 1, 0, 1, -4, 1, 0, 1, 0];

        for (let y = 1; y < resolution - 1; y++) {
            for (let x = 1; x < resolution - 1; x++) {
                let sum = 0;
                for (let ky = -1; ky <= 1; ky++) {
                    for (let kx = -1; kx <= 1; kx++) {
                        const idx = (y + ky) * resolution + (x + kx);
                        const kidx = (ky + 1) * 3 + (kx + 1);
                        sum += luminance[idx] * laplacian[kidx];
                    }
                }
                focus[y * resolution + x] = Math.abs(sum);
            }
        }

        const blurredFocus = this.gaussianBlur(focus, resolution, resolution, 5);

        let maxFocus = 0;
        for (let i = 0; i < blurredFocus.length; i++) {
            maxFocus = Math.max(maxFocus, blurredFocus[i]);
        }

        if (maxFocus > 0) {
            for (let i = 0; i < blurredFocus.length; i++) {
                blurredFocus[i] = 1.0 - (blurredFocus[i] / maxFocus);
            }
        }

        return blurredFocus;
    }

    normalizeDepthMap(depthMap) {
        let min = Infinity, max = -Infinity;
        for (let i = 0; i < depthMap.length; i++) {
            min = Math.min(min, depthMap[i]);
            max = Math.max(max, depthMap[i]);
        }
        const range = max - min || 1;
        for (let i = 0; i < depthMap.length; i++) {
            depthMap[i] = (depthMap[i] - min) / range;
        }
    }

    sobelEdgeDetection(data, width, height) {
        const edges = new Float32Array(width * height);
        const gx = [-1, 0, 1, -2, 0, 2, -1, 0, 1];
        const gy = [-1, -2, -1, 0, 0, 0, 1, 2, 1];

        for (let y = 1; y < height - 1; y++) {
            for (let x = 1; x < width - 1; x++) {
                let sumX = 0, sumY = 0;
                for (let ky = -1; ky <= 1; ky++) {
                    for (let kx = -1; kx <= 1; kx++) {
                        const idx = (y + ky) * width + (x + kx);
                        const kidx = (ky + 1) * 3 + (kx + 1);
                        sumX += data[idx] * gx[kidx];
                        sumY += data[idx] * gy[kidx];
                    }
                }
                edges[y * width + x] = Math.sqrt(sumX * sumX + sumY * sumY);
            }
        }
        return edges;
    }

    gaussianBlur(data, width, height, radius) {
        const output = new Float32Array(data.length);
        const kernel = this.createGaussianKernel(radius);

        const temp = new Float32Array(data.length);
        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                let sum = 0, weightSum = 0;
                for (let k = -radius; k <= radius; k++) {
                    const px = Math.max(0, Math.min(width - 1, x + k));
                    const weight = kernel[k + radius];
                    sum += data[y * width + px] * weight;
                    weightSum += weight;
                }
                temp[y * width + x] = sum / weightSum;
            }
        }

        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                let sum = 0, weightSum = 0;
                for (let k = -radius; k <= radius; k++) {
                    const py = Math.max(0, Math.min(height - 1, y + k));
                    const weight = kernel[k + radius];
                    sum += temp[py * width + x] * weight;
                    weightSum += weight;
                }
                output[y * width + x] = sum / weightSum;
            }
        }
        return output;
    }

    createGaussianKernel(radius) {
        const sigma = radius / 2;
        const kernel = new Float32Array(radius * 2 + 1);
        for (let i = -radius; i <= radius; i++) {
            kernel[i + radius] = Math.exp(-(i * i) / (2 * sigma * sigma));
        }
        return kernel;
    }

    createVerticalGradient(resolution) {
        const gradient = new Float32Array(resolution * resolution);
        for (let y = 0; y < resolution; y++) {
            const value = y / resolution;
            for (let x = 0; x < resolution; x++) {
                gradient[y * resolution + x] = value * 0.5;
            }
        }
        return gradient;
    }
}
