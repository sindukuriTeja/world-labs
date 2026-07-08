export class UIControls {
    constructor(sceneManager) {
        this.scene = sceneManager;
        this.initViewerControls();
        this.initFpsCounter();
    }

    initViewerControls() {
        document.getElementById('btn-orbit').addEventListener('click', () => {
            this.scene.enableOrbitMode();
            document.getElementById('btn-orbit').classList.add('active');
            document.getElementById('btn-fly').classList.remove('active');
        });

        document.getElementById('btn-fly').addEventListener('click', () => {
            this.scene.enableFlyMode();
            document.getElementById('btn-fly').classList.add('active');
            document.getElementById('btn-orbit').classList.remove('active');
        });

        document.getElementById('btn-reset').addEventListener('click', () => {
            this.scene.resetCamera();
        });

        document.getElementById('btn-fullscreen').addEventListener('click', () => {
            const viewport = document.getElementById('viewport');
            if (!document.fullscreenElement) {
                viewport.requestFullscreen();
            } else {
                document.exitFullscreen();
            }
        });

        document.getElementById('btn-screenshot').addEventListener('click', () => {
            const dataUrl = this.scene.takeScreenshot();
            const link = document.createElement('a');
            link.href = dataUrl;
            link.download = 'world-builder-screenshot.png';
            link.click();
        });

        document.getElementById('quality').addEventListener('change', (e) => {
            this.scene.setQuality(e.target.value);
        });
    }

    initFpsCounter() {
        setInterval(() => {
            document.getElementById('fps-counter').textContent = `FPS: ${this.scene.fps}`;
            document.getElementById('vertex-count').textContent = `Vertices: ${this.scene.getVertexCount().toLocaleString()}`;
        }, 500);
    }
}
