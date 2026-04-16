/**
 * ALEPH State Serializer — WGSL Compute Kernel
 *
 * This is the Smalltalk/Lisp Machine principle:
 * "Image-based state" where the entire simulation state can be
 * dumped and restored at the exact microsecond.
 *
 * In Smalltalk, you didn't save files — you saved the *image*
 * (the entire live state of the machine). ALEPH does the same
 * for GPU simulation state:
 *
 *   dump:  GPU buffer → serialized byte array
 *   load:  serialized byte array → GPU buffer
 *
 * This enables:
 *   - Transfer simulation state between browser tabs
 *   - Persist simulation to IndexedDB
 *   - Network-sync: send state to another user, they resume
 *     at the exact microsecond you left off
 *
 * The serialize kernel copies particle data into a compact
 * output buffer suitable for readback to CPU.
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
