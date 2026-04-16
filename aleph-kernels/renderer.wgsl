/**
 * ALEPH Renderer — WGSL Vertex/Fragment Shader
 *
 * The SGI principle: the render pass is a *thin visualizer* over
 * the compute output. It reads particle positions from the GPU
 * buffer and draws points. That's it.
 *
 * The simulation ran on the GPU. The positions are on the GPU.
 * Rendering just makes them visible. There is no CPU round-trip.
 * This is what makes it a "virtual Quantel machine" —
 * the data never leaves the hardware.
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
