/**
 * ALEPH Collision Detection — WGSL Compute Kernel
 *
 * Spatial-hash based collision detection running entirely on GPU.
 * This is the SGI Geometry Engine principle applied to WebGPU:
 * the math for collision resolution lives in the compute units,
 * not in JavaScript.
 *
 * Algorithm:
 *   1. Each particle hashes its position into a grid cell
 *   2. Each cell stores a list of particle indices (atomic append)
 *   3. For each particle, check neighboring cells for collisions
 *   4. Resolve collisions by pushing overlapping particles apart
 *
 * The constraint solver (Sketchpad principle): we don't calculate
 * collision responses analytically. We *project* positions to satisfy
 * the "no overlap" constraint. This is iteratively stable.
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
