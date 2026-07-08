import { SceneManager } from './scene.js';
import { UIControls } from './controls.js';
import { ImageTo3D } from './image-to-3d.js';
import { TextTo3D } from './text-to-3d.js';

class App {
    constructor() {
        this.canvas = document.getElementById('three-canvas');
        this.sceneManager = new SceneManager(this.canvas);
        this.uiControls = new UIControls(this.sceneManager);
        this.imageTo3D = new ImageTo3D(this.sceneManager);
        this.textTo3D = new TextTo3D(this.sceneManager);

        this.selectedTemplate = 'auto';
        this.uploadedImage = null;
        this.currentMode = 'parallax';

        this.initTabs();
        this.initImageUpload();
        this.initTextGeneration();
        this.initTemplateSelector();
        this.initRangeSliders();
        this.initModeSelector();
        this.initPointCloudControls();
        this.initParallaxControls();
        this.initSettingsPanel();

        this.generateDefaultScene();
    }

    initTabs() {
        const tabs = document.querySelectorAll('.tab');
        tabs.forEach(tab => {
            tab.addEventListener('click', () => {
                tabs.forEach(t => t.classList.remove('active'));
                tab.classList.add('active');

                document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
                document.getElementById(`${tab.dataset.tab}-panel`).classList.add('active');
            });
        });
    }

    initModeSelector() {
        const modeButtons = document.querySelectorAll('.mode-btn');
        const parallaxOptions = document.getElementById('parallax-options');
        const pointcloudOptions = document.getElementById('pointcloud-options');
        const meshOptions = document.getElementById('mesh-options');
        const generateBtn = document.getElementById('generate-from-image');
        const modeIndicator = document.getElementById('mode-indicator');

        modeButtons.forEach(btn => {
            btn.addEventListener('click', () => {
                modeButtons.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.currentMode = btn.dataset.mode;

                parallaxOptions.classList.add('hidden');
                pointcloudOptions.classList.add('hidden');
                meshOptions.classList.add('hidden');

                if (this.currentMode === 'parallax') {
                    parallaxOptions.classList.remove('hidden');
                    generateBtn.textContent = 'Generate 3D Parallax Scene';
                    modeIndicator.textContent = 'Mode: Parallax';
                } else if (this.currentMode === 'pointcloud') {
                    pointcloudOptions.classList.remove('hidden');
                    generateBtn.textContent = 'Generate 3D Point Cloud';
                    modeIndicator.textContent = 'Mode: Point Cloud';
                } else {
                    meshOptions.classList.remove('hidden');
                    generateBtn.textContent = 'Generate 3D Mesh';
                    modeIndicator.textContent = 'Mode: Mesh';
                }
            });
        });
    }

    initParallaxControls() {
        const layersSlider = document.getElementById('parallax-layers');
        const layersValue = document.getElementById('parallax-layers-value');
        layersSlider.addEventListener('input', () => {
            layersValue.textContent = layersSlider.value;
        });

        const intensitySlider = document.getElementById('parallax-intensity');
        const intensityValue = document.getElementById('parallax-intensity-value');
        intensitySlider.addEventListener('input', () => {
            intensityValue.textContent = parseFloat(intensitySlider.value).toFixed(1);
        });

        const depthScaleSlider = document.getElementById('parallax-depth-scale');
        const depthScaleValue = document.getElementById('parallax-depth-scale-value');
        depthScaleSlider.addEventListener('input', () => {
            depthScaleValue.textContent = depthScaleSlider.value;
        });
    }

    initPointCloudControls() {
        const pointSizeSlider = document.getElementById('point-size');
        const pointSizeValue = document.getElementById('point-size-value');
        pointSizeSlider.addEventListener('input', () => {
            pointSizeValue.textContent = parseFloat(pointSizeSlider.value).toFixed(1);
        });

        const depthScaleSlider = document.getElementById('depth-scale');
        const depthScaleValue = document.getElementById('depth-scale-value');
        depthScaleSlider.addEventListener('input', () => {
            depthScaleValue.textContent = depthScaleSlider.value;
        });

        const rotationSpeedSlider = document.getElementById('rotation-speed');
        const rotationSpeedValue = document.getElementById('rotation-speed-value');
        rotationSpeedSlider.addEventListener('input', () => {
            rotationSpeedValue.textContent = parseFloat(rotationSpeedSlider.value).toFixed(2);
            this.imageTo3D.setRotationSpeed(parseFloat(rotationSpeedSlider.value));
        });

        const autoRotateCheckbox = document.getElementById('auto-rotate');
        autoRotateCheckbox.addEventListener('change', () => {
            this.imageTo3D.setAutoRotate(autoRotateCheckbox.checked);
        });
    }

    initImageUpload() {
        const uploadZone = document.getElementById('upload-zone');
        const imageInput = document.getElementById('image-input');
        const preview = document.getElementById('image-preview');
        const previewImg = document.getElementById('preview-img');
        const removeBtn = document.getElementById('remove-image');
        const generateBtn = document.getElementById('generate-from-image');

        uploadZone.addEventListener('click', () => imageInput.click());

        uploadZone.addEventListener('dragover', (e) => {
            e.preventDefault();
            uploadZone.classList.add('dragover');
        });

        uploadZone.addEventListener('dragleave', () => {
            uploadZone.classList.remove('dragover');
        });

        uploadZone.addEventListener('drop', (e) => {
            e.preventDefault();
            uploadZone.classList.remove('dragover');
            const file = e.dataTransfer.files[0];
            if (file && file.type.startsWith('image/')) {
                this.handleImageFile(file);
            }
        });

        imageInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) this.handleImageFile(file);
        });

        removeBtn.addEventListener('click', () => {
            this.uploadedImage = null;
            preview.classList.add('hidden');
            uploadZone.classList.remove('hidden');
            generateBtn.disabled = true;
        });

        generateBtn.addEventListener('click', () => this.generateFromImage());
    }

    handleImageFile(file) {
        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                this.uploadedImage = img;
                document.getElementById('preview-img').src = e.target.result;
                document.getElementById('image-preview').classList.remove('hidden');
                document.getElementById('upload-zone').classList.add('hidden');
                document.getElementById('generate-from-image').disabled = false;
            };
            img.src = e.target.result;
        };
        reader.readAsDataURL(file);
    }

    async generateFromImage() {
        if (!this.uploadedImage) return;

        const resolution = parseInt(document.getElementById('mesh-resolution').value);

        if (this.currentMode === 'parallax') {
            this.showLoading('Estimating depth layers...');
            this.animateProgress(0, 30, 500);

            const numLayers = parseInt(document.getElementById('parallax-layers').value);
            const parallaxIntensity = parseFloat(document.getElementById('parallax-intensity').value);
            const depthScale = parseInt(document.getElementById('parallax-depth-scale').value);
            const autoRotate = document.getElementById('parallax-auto-rotate').checked;

            await new Promise(resolve => setTimeout(resolve, 100));

            try {
                this.updateLoadingText('Building parallax scene...');
                this.animateProgress(30, 80, 1000);

                await this.imageTo3D.generate(this.uploadedImage, {
                    mode: 'parallax',
                    resolution,
                    numLayers,
                    parallaxIntensity,
                    depthScale,
                    autoRotate
                });

                this.animateProgress(80, 100, 300);
                setTimeout(() => this.hideLoading(), 400);
            } catch (err) {
                console.error('Parallax generation failed:', err);
                this.hideLoading();
            }
        } else if (this.currentMode === 'pointcloud') {
            this.showLoading('Reconstructing 3D point cloud...');

            const pointSize = parseFloat(document.getElementById('point-size').value);
            const density = parseFloat(document.getElementById('point-density').value);
            const depthScale = parseInt(document.getElementById('depth-scale').value);
            const style = document.getElementById('render-style').value;
            const autoRotate = document.getElementById('auto-rotate').checked;

            await new Promise(resolve => setTimeout(resolve, 100));

            try {
                await this.imageTo3D.generate(this.uploadedImage, {
                    mode: 'pointcloud',
                    resolution,
                    pointSize,
                    density,
                    depthScale,
                    style,
                    autoRotate
                });
                this.hideLoading();
            } catch (err) {
                console.error('Point cloud generation failed:', err);
                this.hideLoading();
            }
        } else {
            this.showLoading('Converting image to 3D mesh...');

            const intensity = parseInt(document.getElementById('depth-intensity').value);

            await new Promise(resolve => setTimeout(resolve, 100));

            try {
                await this.imageTo3D.generate(this.uploadedImage, {
                    mode: 'mesh',
                    resolution,
                    intensity
                });
                this.hideLoading();
            } catch (err) {
                console.error('Mesh generation failed:', err);
                this.hideLoading();
            }
        }
    }

    initTextGeneration() {
        const generateBtn = document.getElementById('generate-from-text');
        const textarea = document.getElementById('text-prompt');

        generateBtn.addEventListener('click', () => this.generateFromText());

        textarea.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                this.generateFromText();
            }
        });
    }

    async generateFromText() {
        const prompt = document.getElementById('text-prompt').value.trim();
        if (!prompt) return;

        const aiEnabled = this.textTo3D.useAI && this.textTo3D.apiKey;

        if (aiEnabled) {
            this.showLoading('Sending prompt to AI...');
            this.animateProgress(0, 40, 1000);
        } else {
            this.showLoading('Generating 3D world from text...');
        }

        const size = document.getElementById('world-size').value;
        const density = parseInt(document.getElementById('density').value);

        await new Promise(resolve => setTimeout(resolve, 100));

        try {
            if (aiEnabled) {
                this.updateLoadingText('AI interpreting scene...');
                this.animateProgress(40, 70, 1500);
            }

            await this.textTo3D.generate(prompt, {
                template: this.selectedTemplate,
                size,
                density
            });

            if (aiEnabled) {
                this.updateLoadingText('Building 3D world...');
                this.animateProgress(70, 100, 500);
                setTimeout(() => this.hideLoading(), 600);
            } else {
                this.hideLoading();
            }
        } catch (err) {
            console.error('Generation failed:', err);
            this.hideLoading();
        }
    }

    initTemplateSelector() {
        const buttons = document.querySelectorAll('.template-btn');
        buttons.forEach(btn => {
            btn.addEventListener('click', () => {
                buttons.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.selectedTemplate = btn.dataset.template;
            });
        });
        buttons[0].classList.add('active');
    }

    initRangeSliders() {
        const depthSlider = document.getElementById('depth-intensity');
        const depthValue = document.getElementById('depth-value');
        depthSlider.addEventListener('input', () => {
            depthValue.textContent = depthSlider.value;
        });

        const densitySlider = document.getElementById('density');
        const densityValue = document.getElementById('density-value');
        densitySlider.addEventListener('input', () => {
            densityValue.textContent = densitySlider.value;
        });
    }

    initSettingsPanel() {
        const apiKeyInput = document.getElementById('api-key');
        const apiProviderSelect = document.getElementById('api-provider');
        const enableAICheckbox = document.getElementById('enable-ai');
        const toggleVisibility = document.getElementById('toggle-key-visibility');
        const testBtn = document.getElementById('test-api');
        const testResult = document.getElementById('api-test-result');
        const aiBadge = document.getElementById('ai-badge');
        const aiHint = document.querySelector('.ai-hint');

        // API key and provider are hardcoded — no UI input needed
        apiProviderSelect.value = 'anthropic';
        this.textTo3D.setUseAI(true);
        this.updateAIStatus(true);
        if (enableAICheckbox) enableAICheckbox.checked = true;

        apiProviderSelect.addEventListener('change', () => {
            this.textTo3D.setApiProvider(apiProviderSelect.value);
        });

        testBtn.addEventListener('click', async () => {
            const key = apiKeyInput.value.trim();
            if (!key) {
                testResult.textContent = 'Please enter an API key';
                testResult.className = 'test-result error';
                testResult.classList.remove('hidden');
                return;
            }

            testResult.textContent = 'Testing connection...';
            testResult.className = 'test-result loading';
            testResult.classList.remove('hidden');

            try {
                const provider = apiProviderSelect.value;
                let response;

                if (provider === 'openai') {
                    response = await fetch('https://api.openai.com/v1/models', {
                        headers: { 'Authorization': `Bearer ${key}` }
                    });
                } else if (provider === 'anthropic') {
                    response = await fetch('https://api.anthropic.com/v1/messages', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'x-api-key': key,
                            'anthropic-version': '2023-06-01',
                            'anthropic-dangerous-direct-browser-access': 'true'
                        },
                        body: JSON.stringify({
                            model: 'claude-sonnet-4-6-20250514',
                            max_tokens: 10,
                            messages: [{ role: 'user', content: 'Hi' }]
                        })
                    });
                }

                if (response && response.ok) {
                    testResult.textContent = 'Connection successful! API key is valid.';
                    testResult.className = 'test-result success';
                    enableAICheckbox.checked = true;
                    this.textTo3D.setUseAI(true);
                    localStorage.setItem('worldbuilder_ai_enabled', 'true');
                    this.updateAIStatus(true);
                } else {
                    const errorData = await response.json().catch(() => ({}));
                    testResult.textContent = `Connection failed: ${errorData.error?.message || response.statusText || 'Unknown error'}`;
                    testResult.className = 'test-result error';
                }
            } catch (err) {
                testResult.textContent = `Connection error: ${err.message}`;
                testResult.className = 'test-result error';
            }
        });
    }

    updateAIStatus(connected) {
        const badge = document.getElementById('ai-badge');
        const hint = document.querySelector('.ai-hint');

        if (connected) {
            badge.className = 'ai-badge connected';
            badge.innerHTML = '<span class="ai-dot"></span><span>AI: Online</span>';
            hint.textContent = 'AI will interpret your prompts and generate detailed 3D scenes';
        } else {
            badge.className = 'ai-badge disconnected';
            badge.innerHTML = '<span class="ai-dot"></span><span>AI: Offline</span>';
            hint.textContent = 'Configure API key in Settings tab to enable AI-powered generation';
        }
    }

    generateDefaultScene() {
        this.textTo3D.generate('a beautiful forest with mountains in the distance at sunset', {
            template: 'forest',
            size: 'medium',
            density: 5
        });
    }

    showLoading(text = 'Generating 3D World...') {
        document.getElementById('loading-text').textContent = text;
        document.getElementById('loading-overlay').classList.remove('hidden');
        const progressBar = document.getElementById('loader-progress-bar');
        if (progressBar) progressBar.style.width = '0%';
    }

    updateLoadingText(text) {
        document.getElementById('loading-text').textContent = text;
    }

    animateProgress(from, to, duration) {
        const progressBar = document.getElementById('loader-progress-bar');
        if (!progressBar) return;

        progressBar.style.width = from + '%';
        requestAnimationFrame(() => {
            progressBar.style.transition = `width ${duration}ms ease-out`;
            progressBar.style.width = to + '%';
        });
    }

    hideLoading() {
        document.getElementById('loading-overlay').classList.add('hidden');
    }
}

window.addEventListener('DOMContentLoaded', () => {
    new App();
});
