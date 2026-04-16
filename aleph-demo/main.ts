import { AlephEngine } from "../aleph-runtime/src/engine";

const PARTICLE_COUNT = 10000;
const CANVAS_W = 960;
const CANVAS_H = 720;
const GRID_CELL_SIZE = 32;
const GRID_W = Math.ceil(CANVAS_W / GRID_CELL_SIZE);
const GRID_H = Math.ceil(CANVAS_H / GRID_CELL_SIZE);

const canvas = document.getElementById("aleph-canvas") as HTMLCanvasElement;
const fpsEl = document.getElementById("fps")!;
const countEl = document.getElementById("count")!;
const gravitySlider = document.getElementById("gravity") as HTMLInputElement;
const dampingSlider = document.getElementById("damping") as HTMLInputElement;
const radiusSlider = document.getElementById("radius") as HTMLInputElement;
const gravityVal = document.getElementById("gravity-val")!;
const dampingVal = document.getElementById("damping-val")!;
const radiusVal = document.getElementById("radius-val")!;
const btnStart = document.getElementById("btn-start") as HTMLButtonElement;
const btnPause = document.getElementById("btn-pause") as HTMLButtonElement;
const btnReset = document.getElementById("btn-reset") as HTMLButtonElement;
const btnDump = document.getElementById("btn-dump") as HTMLButtonElement;
const btnRestore = document.getElementById("btn-restore") as HTMLButtonElement;

let engine: AlephEngine;
let savedState: ArrayBuffer | null = null;

const params = {
  dt: 1.0 / 60.0,
  gravity: 980.0,
  damping: 0.999,
  constraintIterations: 1,
  boundsX: CANVAS_W,
  boundsY: CANVAS_H,
  particleCount: PARTICLE_COUNT,
  collisionRadius: 3.0,
  gridCellSize: GRID_CELL_SIZE,
  gridWidth: GRID_W,
  gridHeight: GRID_H,
};

async function init() {
  engine = new AlephEngine();

  const origLoad = (engine as any).loadShader.bind(engine);
  (engine as any).loadShader = async (name: string) => {
    const shaders: Record<string, string> = {
      "constraint_solver.wgsl": CONSTRAINT_SOLVER_WGSL,
      "collision_detect.wgsl": COLLISION_DETECT_WGSL,
      "state_serialize.wgsl": STATE_SERIALIZE_WGSL,
      "renderer.wgsl": RENDERER_WGSL,
    };
    if (shaders[name]) return shaders[name];
    throw new Error(`Unknown shader: ${name}`);
  };

  await engine.init(canvas, params);
  countEl.textContent = `${PARTICLE_COUNT} particles`;
  engine.start();
  btnStart.disabled = true;
  btnPause.disabled = false;
}

let frameCount = 0;
let lastFpsTime = performance.now();
function updateFps() {
  frameCount++;
  const now = performance.now();
  if (now - lastFpsTime >= 1000) {
    fpsEl.textContent = `${frameCount} fps`;
    frameCount = 0;
    lastFpsTime = now;
  }
  requestAnimationFrame(updateFps);
}
updateFps();

gravitySlider.addEventListener("input", () => {
  const v = parseFloat(gravitySlider.value);
  gravityVal.textContent = String(v);
  engine.updateParams({ gravity: v });
});

dampingSlider.addEventListener("input", () => {
  const v = parseFloat(dampingSlider.value);
  dampingVal.textContent = String(v);
  engine.updateParams({ damping: v });
});

radiusSlider.addEventListener("input", () => {
  const v = parseFloat(radiusSlider.value);
  radiusVal.textContent = String(v);
  engine.updateParams({ collisionRadius: v });
});

btnStart.addEventListener("click", () => {
  engine.start();
  btnStart.disabled = true;
  btnPause.disabled = false;
});

btnPause.addEventListener("click", () => {
  engine.stop();
  btnStart.disabled = false;
  btnPause.disabled = true;
});

btnReset.addEventListener("click", async () => {
  engine.stop();
  engine.destroy();
  await init();
});

btnDump.addEventListener("click", async () => {
  const state = await engine.dumpState();
  savedState = state.particles;
  console.log(`[ALEPH] State dumped at t=${state.timestamp}ms (${state.particles.byteLength} bytes)`);
});

btnRestore.addEventListener("click", async () => {
  if (savedState) {
    await engine.restoreState({
      params,
      particles: savedState,
      timestamp: performance.now(),
    });
    console.log("[ALEPH] State restored — resumed at exact microsecond");
  }
});

if (!navigator.gpu) {
  const el = document.getElementById("no-webgpu");
  if (el) el.classList.add("visible");
} else {
  init().catch(console.error);
}

const CONSTRAINT_SOLVER_WGSL = `
struct Particle {
    position: vec2f,
    prev_position: vec2f,
    acceleration: vec2f,
    mass: f32,
    _padding: f32,
};

struct SimParams {
    dt: f32,
    gravity: f32,
    damping: f32,
    constraint_iterations: u32,
    bounds_x: f32,
    bounds_y: f32,
    particle_count: u32,
    collision_radius: f32,
    _padding1: f32,
    _padding2: f32,
};

@group(0) @binding(0) var<storage, read_write> particles: array<Particle>;
@group(0) @binding(1) var<uniform> params: SimParams;

@compute @workgroup_size(256)
fn main(@builtin(global_invocation_id) gid: vec3u) {
    let idx = gid.x;
    if (idx >= params.particle_count) {
        return;
    }

    var p = particles[idx];

    let velocity = (p.position - p.prev_position) * params.damping;
    p.prev_position = p.position;
    p.position = p.position + velocity + p.acceleration * params.dt * params.dt;

    p.acceleration = vec2f(0.0, params.gravity);

    if (p.position.x < 0.0) {
        p.position.x = 0.0;
        p.prev_position.x = p.position.x + velocity.x * 0.5;
    }
    if (p.position.x > params.bounds_x) {
        p.position.x = params.bounds_x;
        p.prev_position.x = p.position.x + velocity.x * 0.5;
    }
    if (p.position.y < 0.0) {
        p.position.y = 0.0;
        p.prev_position.y = p.position.y + velocity.y * 0.5;
    }
    if (p.position.y > params.bounds_y) {
        p.position.y = params.bounds_y;
        p.prev_position.y = p.position.y + velocity.y * 0.5;
    }

    particles[idx] = p;
}
`;

const COLLISION_DETECT_WGSL = `
struct Particle {
    position: vec2f,
    prev_position: vec2f,
    acceleration: vec2f,
    mass: f32,
    _padding: f32,
};

struct SimParams {
    dt: f32,
    gravity: f32,
    damping: f32,
    constraint_iterations: u32,
    bounds_x: f32,
    bounds_y: f32,
    particle_count: u32,
    collision_radius: f32,
    grid_cell_size: f32,
    grid_width: u32,
    grid_height: u32,
};

@group(0) @binding(0) var<storage, read_write> particles: array<Particle>;
@group(0) @binding(1) var<uniform> params: SimParams;
@group(0) @binding(2) var<storage, read_write> grid_counts: array<atomic<u32>>;
@group(0) @binding(3) var<storage, read_write> grid_cells: array<u32>;

const MAX_PER_CELL: u32 = 8u;

fn hash_position(pos: vec2f) -> vec2u {
    let cell = vec2u(pos / params.grid_cell_size);
    return clamp(cell, vec2u(0u), vec2u(params.grid_width - 1u, params.grid_height - 1u));
}

fn cell_index(cell: vec2u) -> u32 {
    return cell.y * params.grid_width + cell.x;
}

@compute @workgroup_size(256)
fn main(@builtin(global_invocation_id) gid: vec3u) {
    let idx = gid.x;
    if (idx >= params.particle_count) {
        return;
    }

    var p = particles[idx];
    let cell = hash_position(p.position);
    let ci = cell_index(cell);

    let count = atomicAdd(&grid_counts[ci], 1u);
    if (count < MAX_PER_CELL) {
        grid_cells[ci * MAX_PER_CELL + count] = idx;
    }

    for (var dy: i32 = -1; dy <= 1; dy = dy + 1) {
        for (var dx: i32 = -1; dx <= 1; dx = dx + 1) {
            let neighbor = vec2i(cell) + vec2i(dx, dy);
            if (neighbor.x < 0 || neighbor.y < 0 ||
                neighbor.x >= i32(params.grid_width) ||
                neighbor.y >= i32(params.grid_height)) {
                continue;
            }
            let ni = cell_index(vec2u(neighbor));
            let n_count = min(atomicLoad(&grid_counts[ni]), MAX_PER_CELL);

            for (var j: u32 = 0u; j < n_count; j = j + 1u) {
                let other_idx = grid_cells[ni * MAX_PER_CELL + j];
                if (other_idx <= idx) {
                    continue;
                }

                let other = particles[other_idx];
                let diff = p.position - other.position;
                let dist = length(diff);
                let min_dist = params.collision_radius * 2.0;

                if (dist < min_dist && dist > 0.0001) {
                    let overlap = (min_dist - dist) * 0.5;
                    let correction = normalize(diff) * overlap;
                    p.position = p.position + correction;
                    particles[other_idx].position = other.position - correction;
                }
            }
        }
    }

    particles[idx] = p;
}
`;

const STATE_SERIALIZE_WGSL = `
struct Particle {
    position: vec2f,
    prev_position: vec2f,
    acceleration: vec2f,
    mass: f32,
    _padding: f32,
};

struct SimParams {
    dt: f32,
    gravity: f32,
    damping: f32,
    constraint_iterations: u32,
    bounds_x: f32,
    bounds_y: f32,
    particle_count: u32,
    collision_radius: f32,
    grid_cell_size: f32,
    grid_width: u32,
    grid_height: u32,
};

struct SerializedParticle {
    pos_x: f32,
    pos_y: f32,
    prev_x: f32,
    prev_y: f32,
    acc_x: f32,
    acc_y: f32,
    mass: f32,
};

@group(0) @binding(0) var<storage, read> particles: array<Particle>;
@group(0) @binding(1) var<uniform> params: SimParams;
@group(0) @binding(2) var<storage, read_write> output: array<SerializedParticle>;

@compute @workgroup_size(256)
fn main(@builtin(global_invocation_id) gid: vec3u) {
    let idx = gid.x;
    if (idx >= params.particle_count) {
        return;
    }

    let p = particles[idx];
    output[idx] = SerializedParticle(
        p.position.x, p.position.y,
        p.prev_position.x, p.prev_position.y,
        p.acceleration.x, p.acceleration.y,
        p.mass
    );
}
`;

const RENDERER_WGSL = `
struct Particle {
    position: vec2f,
    prev_position: vec2f,
    acceleration: vec2f,
    mass: f32,
    _padding: f32,
};

struct SimParams {
    dt: f32,
    gravity: f32,
    damping: f32,
    constraint_iterations: u32,
    bounds_x: f32,
    bounds_y: f32,
    particle_count: u32,
    collision_radius: f32,
    grid_cell_size: f32,
    grid_width: u32,
    grid_height: u32,
};

struct VertexOutput {
    @builtin(position) position: vec4f,
    @location(0) speed: f32,
};

@group(0) @binding(0) var<storage, read> particles: array<Particle>;
@group(0) @binding(1) var<uniform> params: SimParams;

@vertex
fn vs_main(@builtin(vertex_index) vid: u32) -> VertexOutput {
    var out: VertexOutput;
    if (vid >= params.particle_count) {
        out.position = vec4f(0.0, 0.0, -2.0, 1.0);
        out.speed = 0.0;
        return out;
    }

    let p = particles[vid];
    let velocity = p.position - p.prev_position;
    let speed = length(velocity) * 60.0;

    let ndc_x = (p.position.x / params.bounds_x) * 2.0 - 1.0;
    let ndc_y = 1.0 - (p.position.y / params.bounds_y) * 2.0;

    out.position = vec4f(ndc_x, ndc_y, 0.0, 1.0);
    out.speed = clamp(speed, 0.0, 1.0);
    return out;
}

@fragment
fn fs_main(in: VertexOutput) -> @location(0) vec4f {
    let slow = vec3f(0.2, 0.5, 1.0);
    let fast = vec3f(1.0, 0.3, 0.1);
    let color = mix(slow, fast, in.speed);
    return vec4f(color, 1.0);
}
`;
