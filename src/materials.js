import * as THREE from 'three';

export class SurfaceMaterialManager {
    constructor() {
        this.cache = new Map();

        // Define Physics & Visual Properties
        this.definitions = {
            default: {
                name: "Standard Grid",
                speedMod: 1.0,
                roughness: 0.1,
                metalness: 0.8,
                bounce: 0.0,
                color: 0x00ffcc,
                opacity: 0.15,
                wireframe: true
            },
            glass: {
                name: "Slippery Glass",
                speedMod: 2.5,
                roughness: 0.0,
                metalness: 0.9,
                bounce: 0.0,
                color: 0xaaccff,
                opacity: 0.6,
                wireframe: false
            },
            sand: {
                name: "Heavy Sand",
                speedMod: 0.3,
                roughness: 1.0,
                metalness: 0.0,
                bounce: 0.0,
                color: 0xe6c288,
                opacity: 1.0,
                wireframe: false
            },
            rocks: {
                name: "Jagged Rocks",
                speedMod: 0.6,
                roughness: 0.8,
                metalness: 0.2,
                bounce: 0.1,
                color: 0x888888,
                opacity: 1.0,
                wireframe: false
            },
            trampoline: {
                name: "Bouncy Tarp",
                speedMod: 1.2,
                roughness: 0.4,
                metalness: 0.1,
                bounce: 0.9, // High bounce 
                color: 0x3333ff,
                opacity: 0.9,
                wireframe: false
            }
        };
    }

    getMaterial(type, texScale = 1.0) {
        const config = this.definitions[type] || this.definitions.default;
        const cacheKey = `${type}_${texScale.toFixed(2)}`;

        // Return cached material if available
        if (this.cache.has(cacheKey)) {
            return {
                config: config,
                front: this.cache.get(cacheKey).front,
                back: this.cache.get(cacheKey).back
            };
        }

        // Generate Texture
        let texture = null;
        if (!config.wireframe) {
            texture = this.generateTexture(type);
            texture.wrapS = THREE.RepeatWrapping;
            texture.wrapT = THREE.RepeatWrapping;
            // Aspect ratio correction implicitly handled by geometry UVs, 
            // but we scale detail here
            texture.repeat.set(4 * texScale, 1 * texScale);
            texture.colorSpace = THREE.SRGBColorSpace;
        }

        // Create Materials (Front & Back)
        const baseProps = {
            color: config.color,
            roughness: config.roughness,
            metalness: config.metalness,
            transparent: config.opacity < 1.0,
            opacity: config.opacity,
            wireframe: config.wireframe,
            side: THREE.FrontSide
        };

        const matFront = new THREE.MeshStandardMaterial(baseProps);
        const matBack = new THREE.MeshStandardMaterial({
            ...baseProps,
            side: THREE.BackSide,
            color: new THREE.Color(config.color).multiplyScalar(0.7) // Darker back
        });

        if (texture) {
            matFront.map = texture;
            matBack.map = texture;
            matFront.color.set(0xffffff); // Use texture color
            matBack.color.set(0xcccccc);
        }

        // Cache and Return
        this.cache.set(cacheKey, { front: matFront, back: matBack });
        return { config: config, front: matFront, back: matBack };
    }

    generateTexture(type) {
        const size = 512;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');

        // Base Fill
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, size, size);

        switch (type) {
            case 'glass':
                this.drawIce(ctx, size);
                break;
            case 'sand':
                this.drawSand(ctx, size);
                break;
            case 'rocks':
                this.drawRocks(ctx, size);
                break;
            case 'trampoline':
                this.drawFabric(ctx, size);
                break;
        }

        return new THREE.CanvasTexture(canvas);
    }

    drawIce(ctx, size) {
        // Icy scratches and noise
        const grad = ctx.createLinearGradient(0, 0, size, size);
        grad.addColorStop(0, '#e0f7fa');
        grad.addColorStop(1, '#b2ebf2');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, size, size);

        ctx.strokeStyle = '#ffffff';
        ctx.globalAlpha = 0.3;
        for (let i = 0; i < 50; i++) {
            ctx.beginPath();
            ctx.moveTo(Math.random() * size, Math.random() * size);
            ctx.lineTo(Math.random() * size, Math.random() * size);
            ctx.stroke();
        }
        ctx.globalAlpha = 1.0;
    }

    drawSand(ctx, size) {
        // Noise for sand
        ctx.fillStyle = '#e6c288';
        ctx.fillRect(0, 0, size, size);

        ctx.fillStyle = '#d4a86a';
        for (let i = 0; i < 10000; i++) {
            const x = Math.random() * size;
            const y = Math.random() * size;
            const r = Math.random() * 2;
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    drawRocks(ctx, size) {
        // Cellular / Voronoi-ish
        ctx.fillStyle = '#555555';
        ctx.fillRect(0, 0, size, size);

        ctx.strokeStyle = '#333333';
        ctx.lineWidth = 3;
        for (let i = 0; i < 50; i++) {
            const cx = Math.random() * size;
            const cy = Math.random() * size;
            const r = 20 + Math.random() * 50;

            ctx.fillStyle = `rgb(${80 + Math.random() * 40}, ${80 + Math.random() * 40}, ${80 + Math.random() * 40})`;
            ctx.beginPath();
            ctx.arc(cx, cy, r, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
        }
    }

    drawFabric(ctx, size) {
        // Woven pattern
        ctx.fillStyle = '#3333ff';
        ctx.fillRect(0, 0, size, size);

        ctx.strokeStyle = '#2222cc';
        ctx.lineWidth = 2;
        const space = 20;

        for (let i = 0; i < size; i += space) {
            ctx.beginPath();
            ctx.moveTo(i, 0); ctx.lineTo(i, size);
            ctx.stroke();

            ctx.beginPath();
            ctx.moveTo(0, i); ctx.lineTo(size, i);
            ctx.stroke();
        }
    }
}
