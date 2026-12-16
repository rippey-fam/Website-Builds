/**
 * @type {HTMLCanvasElement}
 */
const canvas = document.querySelector("canvas");
const ctx = canvas.getContext("2d");
const layout = document.querySelector(".simulation-layout");
const canvasContainer = document.querySelector(".canvas-container");
const controlsPanel = document.querySelector(".controls-panel");
const particleControls = document.querySelector(".particle-controls");

const CONTROL_PANEL_WIDTH = 300;
const LAYOUT_GAP = 16;
const VIEWPORT_PADDING = 20;
const MIN_CANVAS_WIDTH = 160;

function resize() {
    const layoutWidth = Math.max(0, window.innerWidth - VIEWPORT_PADDING * 2);
    const layoutHeight = Math.max(0, window.innerHeight - VIEWPORT_PADDING * 2);
    const controlsWidth = Math.min(CONTROL_PANEL_WIDTH, Math.max(0, layoutWidth - LAYOUT_GAP - MIN_CANVAS_WIDTH));
    const availableCanvasWidth = Math.max(0, layoutWidth - controlsWidth - LAYOUT_GAP);
    const canvasScale = Math.min(availableCanvasWidth / canvas.width, layoutHeight / canvas.height);
    const canvasHeight = canvas.height * canvasScale;

    layout.style.width = `${layoutWidth}px`;
    layout.style.height = `${canvasHeight}px`;
    layout.style.gap = `${LAYOUT_GAP}px`;
    layout.style.setProperty("--controls-width", `${controlsWidth}px`);
    controlsPanel.style.height = `${canvasHeight}px`;
    canvasContainer.style.height = `${canvasHeight}px`;
    canvas.style.width = `${canvas.width * canvasScale}px`;
    canvas.style.height = `${canvas.height * canvasScale}px`;
}
resize();
window.addEventListener("resize", resize);

function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
}

class Particle {
    constructor(x, y, forces, color, typeIndex, friction) {
        this.x = x;
        this.y = y;
        this.vx = 0;
        this.vy = 0;
        this.friction = friction;
        this.radius = 2;
        this.forces = forces;
        this.color = color;
        this.typeIndex = typeIndex;
        this.particles = [];
    }
    input(particles) {
        this.particles = particles;
    }
    start_move() {
        this.ax = 0;
        this.ay = 0;
        const minDist = 5; // softening: prevents infinite force at tiny distances
        for (let i = 0; i < this.particles.length; i++) {
            const p = this.particles[i];
            if (p === this) continue;

            // vector pointing from this particle toward the other one
            const dx = p.x - this.x;
            const dy = p.y - this.y;
            const dist = Math.max(Math.hypot(dx, dy), minDist);

            // magnitude is force / dist^2; dividing by dist again normalizes the direction
            // (dx / dist, dy / dist), giving force * dx / dist^3
            const force = this.forces[p.typeIndex];
            const f = force / (dist * dist);
            this.ax += f * (dx / dist);
            this.ay += f * (dy / dist);
        }
        this.vx += this.ax;
        this.vy += this.ay;
        // Apply friction (simulate air resistance)
        this.vx *= 1 - this.friction;
        this.vy *= 1 - this.friction;
    }
    move(width, height) {
        this.x += this.vx;
        this.y += this.vy;
        this.x = clamp(this.x, 0, width);
        this.y = clamp(this.y, 0, height);
    }
    draw(ctx) {
        ctx.shadowColor = this.color;
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fill();
    }
}
class ParticleParent {
    constructor({ name, color, forcesRange, particleTypeIndex, friction }) {
        this.name = name;
        this.color = color;
        this.forcesRange = forcesRange;
        this.particleType = particleTypeIndex;
        this.friction = friction;
        this.forces = [];
    }
    newParticle(x, y) {
        return new Particle(x, y, this.forces, this.color, this.particleType, this.friction);
    }
}

const FORCES_RANGE = 30;
const FRICTION = 0.1;

const ParticleTypes = [
    new ParticleParent({
        name: "Pink",
        color: "#ff4d6d",
        forcesRange: FORCES_RANGE,
        particleTypeIndex: 0,
        friction: FRICTION,
    }),
    new ParticleParent({
        name: "Blue",
        color: "#4dabf7",
        forcesRange: FORCES_RANGE,
        particleTypeIndex: 1,
        friction: FRICTION,
    }),
];

ParticleTypes.forEach((sourceType) => {
    sourceType.forces = ParticleTypes.map(() => (Math.random() * 2 - 1) * sourceType.forcesRange);
});

function addParticleColorIndicator(parent, particleType, className = "") {
    const indicator = document.createElement("span");
    indicator.className = `particle-color ${className}`.trim();
    indicator.style.setProperty("--particle-color", particleType.color);
    indicator.setAttribute("aria-hidden", "true");
    parent.append(indicator);
}

function createForceControls() {
    ParticleTypes.forEach((sourceType, sourceIndex) => {
        const group = document.createElement("section");
        group.className = "particle-control-group";

        const heading = document.createElement("h3");
        addParticleColorIndicator(heading, sourceType, "particle-color-heading");
        heading.append(document.createTextNode(sourceType.name));
        group.append(heading);

        ParticleTypes.forEach((targetType, targetIndex) => {
            const control = document.createElement("label");
            control.className = "force-control";

            addParticleColorIndicator(control, targetType);

            const targetName = document.createElement("span");
            targetName.textContent = targetType.name;

            const slider = document.createElement("input");
            slider.type = "range";
            slider.min = String(-FORCES_RANGE);
            slider.max = String(FORCES_RANGE);
            slider.step = "any";
            slider.value = String(sourceType.forces[targetIndex]);
            slider.id = `force-${sourceIndex}-${targetIndex}`;
            slider.setAttribute("aria-label", `${sourceType.name} interaction with ${targetType.name}`);

            const value = document.createElement("output");
            value.htmlFor = slider.id;
            value.value = Number(slider.value).toFixed(2);
            value.textContent = value.value;

            slider.addEventListener("input", () => {
                sourceType.forces[targetIndex] = Number(slider.value);
                value.value = Number(slider.value).toFixed(2);
                value.textContent = value.value;
            });

            control.append(targetName, slider, value);
            group.append(control);
        });

        particleControls.append(group);
    });
}

createForceControls();

// Game Loop

let particles = [];
function createParticles() {
    particles = []
    const particleCount = 1000;
    for (let i = 0; i < particleCount; i++) {
        let type = ParticleTypes[Math.floor(Math.random() * ParticleTypes.length)];
        let x = Math.random() * canvas.width;
        let y = Math.random() * canvas.height;
        particles.push(type.newParticle(x, y));
    }
}

function drawGrid(ctx, width, height, spacing) {
    ctx.beginPath();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
    ctx.lineWidth = 1;

    for (let x = 0; x <= width; x += spacing) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
    }

    for (let y = 0; y <= height; y += spacing) {
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
    }

    ctx.stroke();
}

let paused = false;

document.addEventListener("keydown", (event) => {
    if (event.code === "Space" && !event.repeat) {
        event.preventDefault();
        paused = !paused;
        speed = 1;
    }
    if(event.code === "KeyR" && !event.repeat) {
        event.preventDefault();
        createParticles();
    }
});

let speed = 1;

createParticles()
function game() {
    if (!paused) {
        for (let i = 0; i < speed; i++) {
            particles.forEach((p) => p.input(particles));
            particles.forEach((p) => p.start_move());
            particles.forEach((p) => p.move(canvas.width, canvas.height));
        }
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        drawGrid(ctx, canvas.width, canvas.height, 50);
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        particles.forEach((p) => p.draw(ctx));
        ctx.restore();
    }
    requestAnimationFrame(game);
}
game();
