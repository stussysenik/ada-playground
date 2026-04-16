/**
 * ALEPH Constraint Solver — WGSL Compute Kernel
 *
 * This is the heart of the "virtual Quantel machine."
 * All simulation state lives in GPU buffers. The CPU never touches
 * particle positions during simulation.
 *
 * Physics model: Velocity-Verlet integration with constraint projection.
 * Inspired by Ivan Sutherland's Sketchpad — you don't animate frame-by-frame.
 * You set constraints (gravity, collision rules, spring tensions) and let
 * the compute engine solve reality.
 *
 * Each particle has:
 *   - position (vec2f): current world position
 *   - prev_position (vec2f): position at t-1 (Verlet integration)
 *   - acceleration (vec2f): accumulated forces this frame
 *
 * Verlet integration: new_pos = 2*pos - prev_pos + acc*dt*dt
 * This is naturally stable and handles constraints elegantly —
 * just move positions to satisfy constraints, velocities emerge implicitly.
 */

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
