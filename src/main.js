import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import './style.css';
import { SurfaceMaterialManager } from './materials.js';

const matManager = new SurfaceMaterialManager();
let customMarbleTexture = null;

// --- SCALING CONSTANTS ---
const TRACK_SCALE = 5.0;
const CHARACTER_SCALE = 0.5;

// --- MATH ENGINE (Ported from Python) ---
const getPos = {
    mobius: (u, v) => {
        const x = (1 + 0.5 * v * Math.cos(u / 2)) * Math.cos(u);
        const y = (1 + 0.5 * v * Math.cos(u / 2)) * Math.sin(u);
        const z = 0.5 * v * Math.sin(u / 2);
        return new THREE.Vector3(x, y, z).multiplyScalar(TRACK_SCALE);
    },
    cylinder: (u, v) => {
        const x = Math.cos(u);
        const y = Math.sin(u);
        const z = v;
        return new THREE.Vector3(x, y, z).multiplyScalar(TRACK_SCALE);
    },
    torus: (u, v) => {
        const majorR = 1.0;
        const minorR = 0.4;
        const theta = v * Math.PI;
        const x = (majorR + minorR * Math.cos(theta)) * Math.cos(u);
        const y = (majorR + minorR * Math.cos(theta)) * Math.sin(u);
        const z = minorR * Math.sin(theta);
        return new THREE.Vector3(x, y, z).multiplyScalar(TRACK_SCALE);
    },
    trefoil: (u, v) => {
        const r = 1.0 + v * Math.cos(1.5 * u);
        const x = r * Math.sin(u + 2 * Math.sin(u));
        const y = r * Math.sin(2 * u);
        const z = r * Math.sin(3 * u);
        return new THREE.Vector3(x, y, z).multiplyScalar(TRACK_SCALE);
    }
};

const MAPPINGS = {
    mobius: (u, v) => {
        const p = getPos.mobius(u, v);
        const d = 0.01;
        const pU = getPos.mobius(u + d, v);
        const pV = getPos.mobius(u, v + d);
        const n = new THREE.Vector3().crossVectors(pU.sub(p), pV.sub(p)).normalize(); // approx
        return [p.x, p.y, p.z, n.x, n.y, n.z, Math.cos(u / 2) < 0 ? 1 : 0];
    },
    cylinder: (u, v) => {
        const p = getPos.cylinder(u, v);
        const n = new THREE.Vector3(Math.cos(u), Math.sin(u), 0);
        return [p.x, p.y, p.z, n.x, n.y, n.z, 0];
    },
    torus: (u, v) => {
        const p = getPos.torus(u, v);
        const d = 0.01;
        const pU = getPos.torus(u + d, v);
        const pV = getPos.torus(u, v + d);
        const n = new THREE.Vector3().crossVectors(pV.sub(p), pU.sub(p)).normalize();
        return [p.x, p.y, p.z, n.x, n.y, n.z, 0];
    },
    trefoil: (u, v) => {
        const p = getPos.trefoil(u, v);
        const d = 0.01;
        const pU = getPos.trefoil(u + d, v);
        const pV = getPos.trefoil(u, v + d);
        const n = new THREE.Vector3().crossVectors(pU.sub(p), pV.sub(p)).normalize();
        return [p.x, p.y, p.z, n.x, n.y, n.z, 0];
    }
};

const FLOWS = {
    constant: (u, v, amp) => [1.0, 0],
    sinusoidal: (u, v, amp) => [1.0, amp * Math.sin(u)],
    chaotic: (u, v, amp) => [1.0, amp * Math.sin(u) * Math.cos(v * 10)],
    manual: (u, v, amp) => [0, 0]
};



// --- ENVIRONMENT LOADING ---
const ENV_MAP_PATHS = {
    mountains: '/web_assets/environments/mountains.png',
    forest: '/web_assets/environments/forest.png',
    sunset: '/web_assets/environments/sunset.png',
    stonehenge: '/web_assets/environments/stonehenge.png',
    macchu_picchu: '/web_assets/environments/macchu_picchu.png',
    pyramids: '/web_assets/environments/pyramids.png',
    eiffel_tower: '/web_assets/environments/eiffel_tower.png',
    pisa_tower: '/web_assets/environments/pisa_tower.png'
};

function loadEnvironment(type) {
    if (type === 'default') {
        scene.background = new THREE.Color(0x050505);
        scene.environment = null;
        dispCtx = null;
        dispTexture = null;
        document.getElementById('image-preview').style.backgroundImage = 'none';
        document.getElementById('image-preview').textContent = "No texture loaded";
        createManifoldShell();
        return;
    }

    const path = ENV_MAP_PATHS[type];
    if (!path) return;

    new THREE.TextureLoader().load(path, (texture) => {
        texture.mapping = THREE.EquirectangularReflectionMapping;
        texture.colorSpace = THREE.SRGBColorSpace;
        scene.background = texture;
        scene.environment = texture;

        // Optionally load as displacement map too
        const img = new Image();
        img.crossOrigin = "Anonymous";
        img.onload = function () {
            displacementMap = document.createElement('canvas');
            displacementMap.width = img.width;
            displacementMap.height = img.height;
            dispCtx = displacementMap.getContext('2d');
            dispCtx.drawImage(img, 0, 0);
            dispTexture = new THREE.CanvasTexture(displacementMap);
            document.getElementById('image-preview').style.backgroundImage = `url(${path})`;
            document.getElementById('image-preview').textContent = "";
            createManifoldShell();
        };
        img.src = path;
    }, undefined, (err) => console.error("Env Load Error:", err));
}

function rk4(u, v, dt, flowFunc, amp) {
    const f = flowFunc;
    const k1 = f(u, v, amp);
    const k2 = f(u + dt / 2 * k1[0], v + dt / 2 * k1[1], amp);
    const k3 = f(u + dt / 2 * k2[0], v + dt / 2 * k2[1], amp);
    const k4 = f(u + dt * k3[0], v + dt * k3[1], amp);
    return [
        u + (dt / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]),
        v + (dt / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1])
    ];
}

// --- AUDIO ENGINE ---
let audioCtx;
function playFlipSound() {
    if (!document.getElementById('checkSound').checked) return;
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(110, audioCtx.currentTime);
    osc.frequency.linearRampToValueAtTime(440, audioCtx.currentTime + 0.1);
    osc.frequency.exponentialRampToValueAtTime(55, audioCtx.currentTime + 0.4);
    gain.gain.setValueAtTime(0.5, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.4);
    osc.start(); osc.stop(audioCtx.currentTime + 0.4);
}

// --- THREE.JS ENGINE ---
let scene, camera, renderer, controls;
let particle, runnerBody, runnerArms = [], runnerLegs = [], runnerSkates = [], runnerBoosters = [], probe, ribbonFront, ribbonBack, shell, seam;
let trailPoints = [], trailColors = [];
let footstepsMesh; // Changed to InstancedMesh
let footprintCount = 0;
const MAX_FOOTSTEPS = 500;
const dummy = new THREE.Object3D();
let displacementMap = null;
let dispCtx = null;
let dispTexture = null;
let matFront, matBack; // Materials for the manifold
let seamMarker; // Visual Marker

let lastW1 = 0;
let isZooming = false; // Camera Zoom State
let isBallCam = false; // Ball Camera State
let visualNormal = new THREE.Vector3(0, 1, 0);
let travelDirection = new THREE.Vector3(0, 0, 1);

// Texture Management (Robust Loading)
const texLoader = new THREE.TextureLoader();
let shellBuildId = 0;


// --- INTERACTIVE CONTROLS ---
let isPlaying = false;
let keys = {};
let jumpVelocity = 0;
const gravity = -0.008;
let state = { u: Math.PI, v: 0.2, h: 0, t: 0, w1: 0 };

window.addEventListener('keydown', (e) => { keys[e.code] = true; });
window.addEventListener('keyup', (e) => { keys[e.code] = false; });

function init() {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x050505);

    camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.set(4, 3, 4);

    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace; // Correct color handling for textures
    document.getElementById('canvas-container').appendChild(renderer.domElement);

    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;

    scene.add(new THREE.AmbientLight(0xffffff, 0.4));
    const sun = new THREE.DirectionalLight(0xffffff, 1.2);
    sun.position.set(5, 5, 5);
    scene.add(sun);

    createManifoldShell();
    setupParticle();
    setupRibbon();

    animate();
}

// --- IMAGE PROCESSING ---
document.getElementById('imageInput').addEventListener('change', function (e) {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function (event) {
        const img = new Image();
        img.onload = function () {
            displacementMap = document.createElement('canvas');
            displacementMap.width = img.width;
            displacementMap.height = img.height;
            dispCtx = displacementMap.getContext('2d');
            dispCtx.drawImage(img, 0, 0);

            // Create texture for visual material
            dispTexture = new THREE.CanvasTexture(displacementMap);

            document.getElementById('image-preview').style.backgroundImage = `url(${event.target.result})`;
            document.getElementById('image-preview').textContent = "";

            createManifoldShell(); // Rebuild with high res
        };
        img.src = event.target.result;
    };
    reader.readAsDataURL(file);
});

// Update Texture Scale Label
document.getElementById('texScaleSlider').addEventListener('input', (e) => {
    document.getElementById('texScaleVal').textContent = e.target.value;
    createManifoldShell(); // Rebuild on slide
});

// Update Surface Material
function onMaterialChange() {
    console.log('[DEBUG] Material Change Detected!');
    createManifoldShell();
}
const matSelect = document.getElementById('materialSelect');
if (matSelect) {
    matSelect.addEventListener('change', onMaterialChange);
    matSelect.addEventListener('input', onMaterialChange);
    console.log('[DEBUG] Material Listener Attached');
} else {
    console.error('[DEBUG] FATAL: materialSelect not found!');
}

// Helper: Get Surface Point + Normal with Displacement
// Helper: Check if file exists (skipped for procedural)

// Helper: Get Surface Point + Normal with Displacement
// Helper: Check if file exists (skipped for procedural)

function generateGridTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = '#00ffcc';
    ctx.lineWidth = 4;

    // Draw Grid
    const step = 64;
    for (let i = 0; i <= 512; i += step) {
        ctx.beginPath();
        ctx.moveTo(i, 0); ctx.lineTo(i, 512);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i); ctx.lineTo(512, i);
        ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(12, 1); // Match strip aspect ratio
    return tex;
}

function getSurfacePoint(u, v, manifold) {
    let p = getPos[manifold](u, v);
    // Default normal from position logic (approximate radial) for displacement ref
    let n = new THREE.Vector3(p.x, p.y, p.z).normalize();

    if (dispCtx) {
        let uNorm = (u % (2 * Math.PI)) / (2 * Math.PI);
        let vNorm = v + 0.5;
        const mapW = displacementMap.width;
        const mapH = displacementMap.height;
        const px = Math.floor(Math.max(0, Math.min(1, uNorm)) * (mapW - 1));
        const py = Math.floor(Math.max(0, Math.min(1, vNorm)) * (mapH - 1));
        const pixel = dispCtx.getImageData(px, py, 1, 1).data;
        const h = pixel[0] / 255.0;
        const s = parseFloat(document.getElementById('dispSlider').value);
        p.add(n.clone().multiplyScalar(h * s));
    }
    return { p: p, n: n };
}

function createManifoldShell() {
    // Memory Management: Dispose of old geometry and material
    // Memory Management: Dispose of old geometry and material
    if (shell) {
        shell.traverse((child) => {
            if (child.isMesh) {
                if (child.geometry) child.geometry.dispose();
                if (child.material) {
                    if (Array.isArray(child.material)) {
                        child.material.forEach(m => m.dispose());
                    } else {
                        child.material.dispose();
                    }
                }
            }
        });
        scene.remove(shell);
    }
    if (seam) scene.remove(seam);
    if (seamMarker) scene.remove(seamMarker);

    const type = document.getElementById('manifoldSelect').value;
    const hasTexture = !!dispCtx;
    const segmentsU = hasTexture ? 300 : 120; // High res for displacement
    const segmentsV = hasTexture ? 60 : 20;
    const w = 0.5;
    const scale = parseFloat(document.getElementById('dispSlider').value);
    const texScale = parseFloat(document.getElementById('texScaleSlider').value) || 1.0;

    const geometry = new THREE.BufferGeometry();
    const verts = [], uvs = [], indices = [], seamVerts = [];

    // Get Pixel Data for Displacement
    let pixelData = null;
    if (dispCtx) {
        try {
            pixelData = dispCtx.getImageData(0, 0, displacementMap.width, displacementMap.height).data;
        } catch (e) {
            console.warn("Unable to read displacement map data:", e);
        }
    }

    let seamPoints = [];
    let identificationPoints = [];

    // Topology-specific Parameters
    let uMax = Math.PI * 2;
    let texRepeatX = 4;

    if (type === 'mobius' || type === 'trefoil') {
        uMax = Math.PI * 4; // Double cover for half-twist or 2/3 knot
        texRepeatX = 12;    // Match aspect ratio ~12:1
    } else if (type === 'torus') {
        uMax = Math.PI * 2;
        texRepeatX = 6;     // Slightly wider than cylinder
    }

    // Vertex Generation
    for (let i = 0; i <= segmentsU; i++) {
        const u = (i / segmentsU) * uMax;
        const isIdentificationU = Math.abs(u - Math.PI) < 0.01;

        for (let j = 0; j <= segmentsV; j++) {
            const v = -w + (j / segmentsV) * (2 * w);

            let p = getPos[type](u, v);
            let n = new THREE.Vector3(p.x, p.y, p.z).normalize(); // Basic normal

            if (pixelData) {
                // Map U [0..4PI] to [0..1] wrapping twice
                let uNorm = (u / (2 * Math.PI)) % 1.0;
                if (uNorm < 0) uNorm += 1.0;
                let vNorm = j / segmentsV;

                const imgW = displacementMap.width;
                const imgH = displacementMap.height;
                const px = Math.floor(uNorm * (imgW - 1));
                const py = Math.floor(vNorm * (imgH - 1));
                const idx = (py * imgW + px) * 4;

                const h = (pixelData[idx] / 255.0) || 0;
                p.add(n.multiplyScalar(h * scale));
            }

            verts.push(p.x, p.y, p.z);
            uvs.push((i / segmentsU) * 2, j / segmentsV); // Tile x2

            // Store equator points
            if (j === Math.floor(segmentsV / 2)) seamPoints.push(p.x, p.y, p.z);

            // Store identification line points (vertical at u=pi)
            if (isIdentificationU) identificationPoints.push(p.x, p.y, p.z);
        }
    }

    // Index Generation
    for (let i = 0; i < segmentsU; i++) {
        for (let j = 0; j < segmentsV; j++) {
            const a = i * (segmentsV + 1) + j;
            const b = (i + 1) * (segmentsV + 1) + j;
            const c = (i + 1) * (segmentsV + 1) + (j + 1);
            const d = i * (segmentsV + 1) + (j + 1);
            indices.push(a, b, d, b, c, d);
        }
    }

    geometry.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();

    shell = new THREE.Group();

    // Material Configuration
    // Material Configuration
    // Use SurfaceMaterialManager
    const matType = document.getElementById('materialSelect').value;
    console.log('[DEBUG] Selected Material Type:', matType);

    // Adjust scale for topology aspect ratio (Base assumed 4:1 in manager, so we scale relative to that)
    const { config, front, back } = matManager.getMaterial(matType, texScale * (texRepeatX / 4.0));
    console.log('[DEBUG] Material Config:', config);
    console.log('[DEBUG] MatFront:', front);

    matFront = front;
    matBack = back;

    // Apply custom displacement if loaded manually (overrides procedural texture)
    // if (dispTexture) {
    //      matFront.map = dispTexture;
    //      matBack.map = dispTexture;
    //      matFront.needsUpdate = true;
    //      matBack.needsUpdate = true;
    // }

    // Environment reflection handling
    if (scene.environment && (config.metalness > 0.5)) {
        matFront.envMap = scene.environment;
        matFront.envMapIntensity = 1.0;
        matBack.envMap = scene.environment;
        matBack.envMapIntensity = 0.8;
    }

    shell.add(new THREE.Mesh(geometry, matFront));
    shell.add(new THREE.Mesh(geometry, matBack));
    scene.add(shell);

    // Equator Seam visualization
    if (type === 'mobius') {
        const seamGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(seamPoints, 3));
        seam = new THREE.Line(seamGeo, new THREE.LineBasicMaterial({ color: 0xff00ff, transparent: true, opacity: 0.5 }));
        shell.add(seam);
    }

    // Identification Line at u=pi (Vertical Seam)
    if (identificationPoints.length > 0) {
        const idLineGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(identificationPoints, 3));
        const idLine = new THREE.Line(idLineGeo, new THREE.LineBasicMaterial({ color: 0xffff00, linewidth: 2 }));
        shell.add(idLine);

        // Visual Seam Marker (Sphere at Equator intersection)
        if (seamMarker) scene.remove(seamMarker);
        const midIdx = Math.floor(identificationPoints.length / 2 / 3) * 3;
        seamMarker = new THREE.Mesh(
            new THREE.SphereGeometry(0.12, 16, 16),
            new THREE.MeshStandardMaterial({ color: 0xffff00, emissive: 0xffff00, emissiveIntensity: 0.8 })
        );
        seamMarker.position.set(identificationPoints[midIdx], identificationPoints[midIdx + 1], identificationPoints[midIdx + 2]);
        scene.add(seamMarker);
    }

    scene.add(shell);
}

// --- VISUALIZATION MARKERS ---
function markSeamLocation() {
    const type = document.getElementById('manifoldSelect').value;
    if (type !== 'mobius') return;

    // Seam at u = PI (geometric twist center)
    const res = MAPPINGS['mobius'](Math.PI, 0);
    const p = new THREE.Vector3(res[0], res[1], res[2]);

    const geo = new THREE.SphereGeometry(0.12, 16, 16);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffff00, wireframe: true });
    seamMarker = new THREE.Mesh(geo, mat);
    seamMarker.position.copy(p);

    scene.add(seamMarker);
}

function setupParticle() {
    if (particle) scene.remove(particle);

    particle = new THREE.Group();

    // The legendary Orientation Gnome (Asymmetrical Upgrade)
    function createGnome() {
        const gnomeGroup = new THREE.Group();

        // State to track orientation
        gnomeGroup.userData.isFlipped = false;

        // Helper: Create Mesh
        const createMesh = (geo, color, name) => {
            const mat = new THREE.MeshStandardMaterial({ color, flatShading: true });
            const mesh = new THREE.Mesh(geo, mat);
            mesh.name = name;
            return mesh;
        };

        // 1. Tunic / Body (Parent for everything else)
        const bodyGeo = new THREE.CylinderGeometry(0.02 * CHARACTER_SCALE, 0.03 * CHARACTER_SCALE, 0.06 * CHARACTER_SCALE, 8);
        const body = createMesh(bodyGeo, 0x3333ff, "body");
        body.position.y = 0.04 * CHARACTER_SCALE;
        gnomeGroup.add(body);

        // 2. Head (Child of Body)
        const headGeo = new THREE.SphereGeometry(0.02 * CHARACTER_SCALE, 8, 8);
        const head = createMesh(headGeo, 0xffdbac, "head");
        head.position.y = 0.04 * CHARACTER_SCALE;
        body.add(head);

        // 3. Beard (Child of Head)
        const beardGeo = new THREE.ConeGeometry(0.018 * CHARACTER_SCALE, 0.04 * CHARACTER_SCALE, 8);
        const beard = createMesh(beardGeo, 0xffffff, "beard");
        beard.position.set(0, -0.01 * CHARACTER_SCALE, 0.015 * CHARACTER_SCALE);
        beard.rotation.x = 0.4;
        head.add(beard);

        // 4. Hat (Child of Head)
        const hatGeo = new THREE.ConeGeometry(0.025 * CHARACTER_SCALE, 0.08 * CHARACTER_SCALE, 8);
        const hat = createMesh(hatGeo, 0xff3333, "hat");
        hat.position.y = 0.04 * CHARACTER_SCALE;
        head.add(hat);

        // 5. Asymmetrical Hat Feather (Critical for tracking flip)
        const featherGeo = new THREE.BoxGeometry(0.005 * CHARACTER_SCALE, 0.03 * CHARACTER_SCALE, 0.01 * CHARACTER_SCALE);
        const feather = createMesh(featherGeo, 0x00ff00, "feather");
        feather.position.set(0.015 * CHARACTER_SCALE, 0.02 * CHARACTER_SCALE, 0);
        feather.rotation.z = -0.3;
        hat.add(feather);

        // 6. Arms & Gloves (Parented to Body)
        const armGeo = new THREE.CylinderGeometry(0.005 * CHARACTER_SCALE, 0.005 * CHARACTER_SCALE, 0.04 * CHARACTER_SCALE, 8);

        // Left Arm (Yellow Glove)
        const leftArm = createMesh(armGeo, 0x3333ff, "leftArm");
        leftArm.rotation.z = Math.PI / 2;
        leftArm.position.set(0.025 * CHARACTER_SCALE, 0.02 * CHARACTER_SCALE, 0.015 * CHARACTER_SCALE);
        const leftGlove = createMesh(new THREE.SphereGeometry(0.01 * CHARACTER_SCALE), 0xffff00, "leftGlove");
        leftGlove.position.y = 0.02 * CHARACTER_SCALE;
        leftArm.add(leftGlove);
        body.add(leftArm);

        // Right Arm (Green Glove)
        const rightArm = createMesh(armGeo, 0x3333ff, "rightArm");
        rightArm.rotation.z = -Math.PI / 2;
        rightArm.position.set(-0.025 * CHARACTER_SCALE, 0.02 * CHARACTER_SCALE, 0.015 * CHARACTER_SCALE);
        const rightGlove = createMesh(new THREE.SphereGeometry(0.01 * CHARACTER_SCALE), 0x00ff00, "rightGlove");
        rightGlove.position.y = 0.02 * CHARACTER_SCALE;
        rightArm.add(rightGlove);
        body.add(rightArm);

        // Positioning the group on the marble
        gnomeGroup.position.set(0, 0.03 * CHARACTER_SCALE, -0.015 * CHARACTER_SCALE);

        return gnomeGroup;
    }

    // Simple glowing ball particle with orientation indicator
    function createSimpleBall() {
        const ballGroup = new THREE.Group();
        const style = document.getElementById('marbleSelect').value;

        let ballMat;
        let ballGeo = new THREE.SphereGeometry(0.05 * CHARACTER_SCALE, 32, 32); // Increased segments for smoothness

        switch (style) {
            case 'glass':
                ballMat = new THREE.MeshPhysicalMaterial({
                    color: 0xffffff,
                    transmission: 0.9,
                    opacity: 1.0,
                    metalness: 0.0,
                    roughness: 0.0,
                    ior: 1.5,
                    thickness: 0.1,
                    envMapIntensity: 1.0,
                    clearcoat: 1.0
                });
                break;
            case 'chrome':
                ballMat = new THREE.MeshStandardMaterial({
                    color: 0xcccccc,
                    metalness: 1.0,
                    roughness: 0.1,
                    envMapIntensity: 1.0
                });
                break;
            case 'matte':
                ballMat = new THREE.MeshStandardMaterial({
                    color: 0xff4444, // Reddish matte plastic
                    roughness: 0.8,
                    metalness: 0.0
                });
                ballGeo = new THREE.IcosahedronGeometry(0.05 * CHARACTER_SCALE, 1); // Low poly look for matte? No, keep round.
                break;
            case 'custom':
                if (customMarbleTexture) {
                    ballMat = new THREE.MeshStandardMaterial({
                        map: customMarbleTexture,
                        roughness: 0.2,
                        metalness: 0.1
                    });
                } else {
                    // Fallback if no texture loaded yet
                    ballMat = new THREE.MeshStandardMaterial({
                        color: 0x555555,
                        emissive: 0x220000,
                        emissiveIntensity: 0.5,
                        wireframe: true // Visual cue that texture is missing
                    });
                }
                break;
            default: // 'default'
                ballMat = new THREE.MeshStandardMaterial({
                    color: 0xffffff,
                    emissive: 0xffffff,
                    emissiveIntensity: 0.5,
                    transparent: false,
                    opacity: 1.0
                });
        }

        const ball = new THREE.Mesh(ballGeo, ballMat);
        ballGroup.add(ball);

        // Orientation Tracker (Arrow)
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.005 * CHARACTER_SCALE, 0.005 * CHARACTER_SCALE, 0.15 * CHARACTER_SCALE), new THREE.MeshStandardMaterial({ color: 0x888888 }));
        stem.position.y = 0.125 * CHARACTER_SCALE;
        const head = new THREE.Mesh(new THREE.ConeGeometry(0.02 * CHARACTER_SCALE, 0.06 * CHARACTER_SCALE), new THREE.MeshStandardMaterial({ color: 0xffffff }));
        head.position.y = 0.23 * CHARACTER_SCALE;

        const p = new THREE.Group();
        p.add(stem, head);
        ballGroup.add(p);
        probe = p;

        // Add the Gnome!
        const gnome = createGnome();
        particle.userData.gnome = gnome; // Expose for flipping
        ballGroup.add(gnome);

        return ballGroup;
    }

    particle.add(createSimpleBall());
    scene.add(particle);
}

function setupRibbon() {
    if (ribbonFront) scene.remove(ribbonFront);
    if (ribbonBack) scene.remove(ribbonBack);
    if (footstepsMesh) scene.remove(footstepsMesh);

    const matF = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.FrontSide });
    const matB = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.BackSide });
    ribbonFront = new THREE.Mesh(new THREE.BufferGeometry(), matF);
    ribbonBack = new THREE.Mesh(new THREE.BufferGeometry(), matB);
    scene.add(ribbonFront, ribbonBack);

    // Instanced Footprints
    const geometry = new THREE.CylinderGeometry(0.03 * CHARACTER_SCALE, 0.03 * CHARACTER_SCALE, 0.01 * CHARACTER_SCALE, 16); // Discs
    geometry.rotateX(Math.PI / 2); // Flat
    const material = new THREE.MeshBasicMaterial({ color: 0x00ffcc, transparent: true, opacity: 0.6, side: THREE.DoubleSide });
    footstepsMesh = new THREE.InstancedMesh(geometry, material, MAX_FOOTSTEPS);
    footstepsMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(footstepsMesh);
    footprintCount = 0;
}

function reset() {
    console.log('[DEBUG] Starting Scene Reset...');
    try {
        // 1. Reset Physics State
        const v0 = parseFloat(document.getElementById('v0Slider').value) || 0.2;
        state = { u: Math.PI, v: v0, h: 0, t: 0, w1: 0 };
        lastW1 = 0;
        jumpVelocity = 0;

        // 2. Clear Visual Trails
        trailPoints = [];
        trailColors = [];
        if (ribbonFront && ribbonFront.geometry) {
            ribbonFront.geometry.dispose();
            ribbonFront.geometry = new THREE.BufferGeometry();
        }
        if (ribbonBack && ribbonBack.geometry) {
            ribbonBack.geometry.dispose();
            ribbonBack.geometry = new THREE.BufferGeometry();
        }

        // 3. Reset Footprints
        footprintCount = 0;
        if (footstepsMesh) {
            footstepsMesh.count = 0;
            footstepsMesh.instanceMatrix.needsUpdate = true;
        }

        // 4. Reset Orientation Globals
        visualNormal.set(0, 1, 0);
        travelDirection.set(0, 0, 1);

        // 5. Stop Simulation
        isPlaying = false;
        document.getElementById('playBtn').textContent = "▶ Run Simulation";

        // 6. Rebuild Environment
        createManifoldShell();
        updateUI();

        // 7. Position Particle
        const manifold = document.getElementById('manifoldSelect').value;
        const res = MAPPINGS[manifold](state.u, state.v);
        if (particle) {
            particle.position.set(res[0], res[1], res[2]);
            particle.quaternion.set(0, 0, 0, 1); // Reset rotation
            console.log('[DEBUG] Particle Reset to:', particle.position);
        }

        // 8. Camera Reset (if not in ball cam)
        if (!isBallCam) {
            controls.reset();
            camera.position.set(4, 3, 4);
            controls.target.set(0, 0, 0);
        }

    } catch (err) {
        console.error('[DEBUG] FATAL: Reset Failed!', err);
    }
}

function updateUI() {
    document.getElementById('v0Val').textContent = state.v.toFixed(2);
    document.getElementById('driftVal').textContent = parseFloat(document.getElementById('driftSlider').value).toFixed(2);
    document.getElementById('speedVal').textContent = parseFloat(document.getElementById('speedSlider').value).toFixed(1);
    document.getElementById('dispVal').textContent = parseFloat(document.getElementById('dispSlider').value).toFixed(2);

    document.getElementById('stat-t').textContent = state.t.toFixed(2) + "s";
    document.getElementById('stat-u').textContent = (state.u / Math.PI).toFixed(2) + "π";
    document.getElementById('stat-v').textContent = state.v.toFixed(3);
    const w1El = document.getElementById('stat-w1');
    w1El.textContent = state.w1 === 1 ? "⚠️ FLIPPED" : "✓ ORIGINAL";
    w1El.className = "stat-val " + (state.w1 === 1 ? "flipped" : "");
}

function applyMobiusFlip(gnomeGroup) {
    // 1. Invert the scale to mirror the character
    gnomeGroup.scale.x *= -1;

    // 2. Toggle state
    gnomeGroup.userData.isFlipped = !gnomeGroup.userData.isFlipped;

    // 3. Visual Feedback: Particle burst or Material flash
    gnomeGroup.traverse((child) => {
        if (child.isMesh) {
            const originalColor = child.material.color.getHex();
            child.material.emissive.setHex(0xffffff); // Flash white

            setTimeout(() => {
                child.material.emissive.setHex(0x000000); // Fade back
            }, 100);
        }
    });

    console.log("Parity Inverted: ", gnomeGroup.userData.isFlipped ? "Left-Handed" : "Right-Handed");
}

function triggerFlip() {
    document.getElementById('flash-overlay').style.opacity = 1;
    document.getElementById('banner').classList.add('active');
    playFlipSound();

    // Apply the Mobius Flip Effect
    if (particle && particle.userData.gnome) {
        applyMobiusFlip(particle.userData.gnome);
    }

    setTimeout(() => {
        document.getElementById('flash-overlay').style.opacity = 0;
        document.getElementById('banner').classList.remove('active');
    }, 1200);
}

// Check for Camera Zoom to Seam
function checkSeamCrossing() {
    if (!document.getElementById('checkSeamZoom').checked) return;
    const manifold = document.getElementById('manifoldSelect').value;
    if (manifold !== 'mobius') return;

    // Check if near PI (modulo 2PI)
    const uMod = state.u % (2 * Math.PI);

    // Define "Near" as within 0.5 rad (~28 deg)
    if (Math.abs(uMod - Math.PI) < 0.5) {
        isZooming = true;
    } else {
        isZooming = false;
    }
}

function animate() {
    requestAnimationFrame(animate);

    const manifold = document.getElementById('manifoldSelect').value;
    const flow = document.getElementById('flowSelect').value;
    const amp = parseFloat(document.getElementById('driftSlider').value);

    if (isPlaying) {
        const matType = document.getElementById('materialSelect').value;
        const mat = matManager.getMaterial(matType).config;
        let dt = 0.02 * parseFloat(document.getElementById('speedSlider').value) * mat.speedMod;

        // Manual Steering
        const isManual = flow === 'manual';
        const steerSpeedU = isManual ? 1.0 : 0.5;
        const steerSpeedV = isManual ? 0.4 : 0.2;

        if (keys['KeyW']) state.u += dt * steerSpeedU;
        if (keys['KeyS']) state.u -= dt * steerSpeedU;
        if (keys['KeyA']) state.v += dt * steerSpeedV;
        if (keys['KeyD']) state.v -= dt * steerSpeedV;

        // Physics Integration
        const next = rk4(state.u, state.v, dt, FLOWS[flow], amp);
        if (!keys['KeyW'] && !keys['KeyS'] && !keys['KeyA'] && !keys['KeyD']) {
            state.u = next[0];
            state.v = next[1];
        } else if (isManual) {
            // In manual mode, keys directly drive, but we still use rk4 if we wanted acceleration.
            // For now, since key presses set the velocity directly above, we just let it be.
            // But we SHOULD allow RK4 to run if it's NOT manual or if keys are NOT pressed.
        }
        state.v = Math.max(-0.48, Math.min(0.48, state.v));

        // Jump Physics
        if (keys['Space'] && state.h <= 0) {
            jumpVelocity = 0.08;
        }
        state.h += jumpVelocity;
        if (state.h > 0 || jumpVelocity > 0) {
            jumpVelocity += gravity;
        }
        if (state.h < 0) {
            state.h = 0;
            jumpVelocity = 0;
        }

        state.t += dt;

        // Get Surface Data
        const res = MAPPINGS[manifold](state.u, state.v);
        state.w1 = res[6];
        if (state.w1 !== lastW1) {
            triggerFlip();
            lastW1 = state.w1;
        }

        const surfaceCurr = getSurfacePoint(state.u, state.v, manifold);
        let p = surfaceCurr.p;
        let nReal = new THREE.Vector3(res[3], res[4], res[5]);

        // Define visualNormal (Global variable used by camera)
        visualNormal.copy(nReal);
        // User requested NO FLIP at surface seam:
        // if (state.w1 === 1) visualNormal.multiplyScalar(-1);

        const smoothP = new THREE.Vector3(res[0], res[1], res[2]);

        // Calculate SMOOTH Travel Direction (Crucial for Camera Stability)
        const dtLook = 0.02;
        let nextFlow;

        if (flow === 'manual') {
            // Synthesize flow from inputs for Camera Direction
            let du = 0;
            if (keys['KeyW']) du += 1.0;
            if (keys['KeyS']) du -= 1.0;

            // CRITICAL FIX: Ignore lateral (v) input for camera direction!
            // This ensures we always look "down the track" even when changing lanes.
            // If stationary (du=0), default to looking forward (+1), unless we decide otherwise.
            if (du === 0) du = 1.0;

            nextFlow = [du, 0];
        } else {
            nextFlow = FLOWS[flow](state.u, state.v, amp);
        }

        // Only update travel direction if there is significant flow/movement
        // This prevents the camera from snapping to default or erratic angles when stopped
        if (Math.abs(nextFlow[0]) > 0.001 || Math.abs(nextFlow[1]) > 0.001) {
            const smoothPred = getPos[manifold](state.u + dtLook * nextFlow[0], state.v + dtLook * nextFlow[1]);
            travelDirection.subVectors(smoothPred, smoothP).normalize();
        }

        // Speedometer Calculation
        const surfPred = getSurfacePoint(state.u + dtLook * nextFlow[0], state.v + dtLook * nextFlow[1], manifold, true); // prediction
        const dist = p.distanceTo(surfPred.p);
        const speed = (dist / dtLook) * 10;
        document.getElementById('stat-speed').textContent = speed.toFixed(2) + " m/s";

        // Update Particle Position & Orientation
        particle.position.copy(p.clone().add(visualNormal.clone().multiplyScalar(state.h)));
        // Look at current pos + travel direction
        particle.lookAt(particle.position.clone().add(travelDirection));

        const localUp = new THREE.Vector3(0, 1, 0).applyQuaternion(particle.quaternion);
        const qNormal = new THREE.Quaternion().setFromUnitVectors(localUp, visualNormal);
        particle.applyQuaternion(qNormal);



        // Ribbon & Footsteps Logic
        const currentQuat = particle.quaternion.clone();
        const ribbonColor = new THREE.Color(state.w1 === 1 ? 0xff00ff : mat.color);

        const width = 0.05 * TRACK_SCALE * 0.2; // Keep ribbon width reasonable relative to small character
        const sTop = getSurfacePoint(state.u, state.v + 0.05, manifold);
        const sBot = getSurfacePoint(state.u, state.v - 0.05, manifold);
        const pTop = sTop.p;
        const pBot = sBot.p;
        const ribOffset = nReal.clone().multiplyScalar(0.01 * TRACK_SCALE);
        pTop.add(ribOffset); pBot.add(ribOffset);

        trailPoints.push(pTop.x, pTop.y, pTop.z, pBot.x, pBot.y, pBot.z);
        trailColors.push(ribbonColor.r, ribbonColor.g, ribbonColor.b, ribbonColor.r, ribbonColor.g, ribbonColor.b);

        if (trailPoints.length > 6) {
            const geo = ribbonFront.geometry;
            geo.setAttribute('position', new THREE.Float32BufferAttribute(trailPoints, 3));
            geo.setAttribute('color', new THREE.Float32BufferAttribute(trailColors, 3));
            const indices = [];
            for (let i = 0; i < (trailPoints.length / 3) - 2; i += 2) indices.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
            geo.setIndex(indices);
            geo.computeVertexNormals();
            geo.attributes.position.needsUpdate = true;
            geo.attributes.color.needsUpdate = true;
        }

        if (footprintCount < MAX_FOOTSTEPS && Math.random() < 0.1) {
            const matrix = new THREE.Matrix4();
            const footPos = p.clone().add(nReal.clone().multiplyScalar(0.01));
            matrix.compose(footPos, currentQuat, new THREE.Vector3(1, 1, 1));
            footstepsMesh.setMatrixAt(footprintCount, matrix);
            footstepsMesh.instanceMatrix.needsUpdate = true;
            footstepsMesh.count = footprintCount + 1;
            footprintCount++;
        }

        checkSeamCrossing();
        updateUI();
    } else {
        document.getElementById('stat-speed').textContent = "0.00 m/s";
    }

    // --- REPAIRED CAMERA LOGIC ---
    if (isBallCam && particle) {
        controls.enabled = false;

        // Get Zoom Distance
        const zoomDist = parseFloat(document.getElementById('camZoomSlider').value);

        // Use a stable direction based on travelDirection rather than the spinning ball
        const cameraOffset = travelDirection.clone().multiplyScalar(-zoomDist);
        cameraOffset.add(visualNormal.clone().multiplyScalar(zoomDist * 0.3)); // Lower camera for racing feel

        // Recalculate smoothP for camera target (as it's scoped out)
        const resCam = MAPPINGS[manifold](state.u, state.v);
        const smoothPCam = new THREE.Vector3(resCam[0], resCam[1], resCam[2]);

        // Camera targets the SMOOTH path, not the jittery ball
        const targetPos = smoothPCam.clone().add(cameraOffset);

        // HARD LOCK: Direct copy instead of lerp to prevent "zooming out" lag during acceleration
        camera.position.copy(targetPos);

        // Look ahead on the track
        camera.lookAt(particle.position.clone().add(travelDirection.clone().multiplyScalar(5.0)));

        // Slower orientation adaption is okay/good, but position must be rigid
        camera.up.lerp(visualNormal, 0.1);
    } else {
        controls.enabled = true;
        controls.update();
        controls.target.set(0, 0, 0);
    }

    renderer.render(scene, camera);
}

// BIND EVENTS
document.getElementById('playBtn').addEventListener('click', () => {
    isPlaying = !isPlaying;
    document.getElementById('playBtn').textContent = isPlaying ? "⏸ Pause" : "▶ Run Simulation";
});

document.getElementById('resetBtn').addEventListener('click', reset);

document.getElementById('manifoldSelect').addEventListener('change', () => {
    reset();
    markSeamLocation();
});

// Material change listener is enough, no need for second one
document.getElementById('materialSelect').addEventListener('change', () => {
    createManifoldShell();
});

document.getElementById('marbleSelect').addEventListener('change', () => {
    setupParticle();
});

document.getElementById('marbleTextureInput').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
        const img = new Image();
        img.onload = () => {
            customMarbleTexture = new THREE.Texture(img);
            customMarbleTexture.needsUpdate = true;

            // Auto-select "Custom" and update
            document.getElementById('marbleSelect').value = 'custom';
            setupParticle();
        };
        img.src = evt.target.result;
    };
    reader.readAsDataURL(file);
});

document.getElementById('envSelect').addEventListener('change', (e) => {
    loadEnvironment(e.target.value);
});

// Update shell when displacement height changes (debounced/throttled ideally, but direct for now)
document.getElementById('dispSlider').addEventListener('change', () => {
    if (dispCtx) createManifoldShell();
});

// UI Event Listeners for Sliders (Update UpdateUI)
['driftSlider', 'speedSlider', 'v0Slider', 'dispSlider'].forEach(id => {
    document.getElementById(id).addEventListener('input', updateUI);
});

document.getElementById('checkBallCam').addEventListener('change', (e) => {
    isBallCam = e.target.checked;
    if (!isBallCam) {
        // Reset camera/controls when exiting
        controls.enabled = true;
        controls.target.set(0, 0, 0);
    }
});

// Update Zoom Value Display
document.getElementById('camZoomSlider').addEventListener('input', (e) => {
    document.getElementById('camZoomVal').textContent = parseFloat(e.target.value).toFixed(1);
});


// INIT
init();
updateUI();

window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});
