var L=Object.defineProperty;var U=(i,e,t)=>e in i?L(i,e,{enumerable:!0,configurable:!0,writable:!0,value:t}):i[e]=t;var s=(i,e,t)=>U(i,typeof e!="symbol"?e+"":e,t);(function(){const e=document.createElement("link").relList;if(e&&e.supports&&e.supports("modulepreload"))return;for(const r of document.querySelectorAll('link[rel="modulepreload"]'))a(r);new MutationObserver(r=>{for(const n of r)if(n.type==="childList")for(const l of n.addedNodes)l.tagName==="LINK"&&l.rel==="modulepreload"&&a(l)}).observe(document,{childList:!0,subtree:!0});function t(r){const n={};return r.integrity&&(n.integrity=r.integrity),r.referrerPolicy&&(n.referrerPolicy=r.referrerPolicy),r.crossOrigin==="use-credentials"?n.credentials="include":r.crossOrigin==="anonymous"?n.credentials="omit":n.credentials="same-origin",n}function a(r){if(r.ep)return;r.ep=!0;const n=t(r);fetch(r.href,n)}})();const p=8,A=48;class M{constructor(){s(this,"device");s(this,"context");s(this,"format");s(this,"particleBuffer");s(this,"paramsBuffer");s(this,"gridCountsBuffer");s(this,"gridCellsBuffer");s(this,"stagingBuffer");s(this,"solverPipeline");s(this,"collisionPipeline");s(this,"renderPipeline");s(this,"serializerPipeline");s(this,"solverBindGroup");s(this,"collisionBindGroup");s(this,"renderBindGroup");s(this,"serializerBindGroup");s(this,"params");s(this,"running",!1);s(this,"animFrameId",0);s(this,"loop",()=>{if(!this.running)return;const e=this.device.createCommandEncoder(),t=this.params.gridWidth*this.params.gridHeight,a=e.beginComputePass();a.setPipeline(this.collisionPipeline);const r=new Uint32Array(t);this.device.queue.writeBuffer(this.gridCountsBuffer,0,r),a.end();const n=e.beginComputePass();n.setPipeline(this.solverPipeline),n.setBindGroup(0,this.solverBindGroup);const l=Math.ceil(this.params.particleCount/256);n.dispatchWorkgroups(l),n.end();const c=e.beginComputePass();c.setPipeline(this.collisionPipeline),c.setBindGroup(0,this.collisionBindGroup),c.dispatchWorkgroups(l),c.end();const d=this.context.getCurrentTexture(),u=e.beginRenderPass({colorAttachments:[{view:d.createView(),clearValue:{r:.02,g:.02,b:.06,a:1},loadOp:"clear",storeOp:"store"}]});u.setPipeline(this.renderPipeline),u.setBindGroup(0,this.renderBindGroup),u.draw(this.params.particleCount),u.end(),this.device.queue.submit([e.finish()]),this.animFrameId=requestAnimationFrame(this.loop)})}get isRunning(){return this.running}get particleCount(){return this.params.particleCount}async init(e,t){if(this.params={...t},!navigator.gpu)throw new Error("WebGPU is not supported in this browser");const a=await navigator.gpu.requestAdapter();if(!a)throw new Error("Failed to get GPU adapter");this.device=await a.requestDevice(),this.device.lost.then(r=>{console.error(`WebGPU device lost: ${r.message}`)}),this.context=e.getContext("webgpu"),this.format=navigator.gpu.getPreferredCanvasFormat(),this.context.configure({device:this.device,format:this.format,alphaMode:"premultiplied"}),e.width=t.boundsX,e.height=t.boundsY,await this.createBuffers(),await this.createPipelines(),await this.createBindGroups()}async createBuffers(){const e=this.params.particleCount*p*4;this.particleBuffer=this.device.createBuffer({label:"aleph-particles",size:e,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST|GPUBufferUsage.COPY_SRC}),this.paramsBuffer=this.device.createBuffer({label:"aleph-params",size:A,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});const t=this.params.gridWidth*this.params.gridHeight;this.gridCountsBuffer=this.device.createBuffer({label:"aleph-grid-counts",size:t*4,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),this.gridCellsBuffer=this.device.createBuffer({label:"aleph-grid-cells",size:t*8*4,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),this.stagingBuffer=this.device.createBuffer({label:"aleph-staging",size:e,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST}),this.initParticles(),this.uploadParams()}initParticles(){const e=new Float32Array(this.params.particleCount*p),t=Math.ceil(Math.sqrt(this.params.particleCount));for(let a=0;a<this.params.particleCount;a++){const r=a%t,n=Math.floor(a/t),l=r/t*this.params.boundsX*.8+this.params.boundsX*.1,c=n/t*this.params.boundsY*.5+this.params.boundsY*.1,d=a*p;e[d+0]=l,e[d+1]=c,e[d+2]=l,e[d+3]=c,e[d+4]=0,e[d+5]=this.params.gravity,e[d+6]=1,e[d+7]=0}this.device.queue.writeBuffer(this.particleBuffer,0,e)}uploadParams(){const e=new Float32Array([this.params.dt,this.params.gravity,this.params.damping,this.params.constraintIterations,this.params.boundsX,this.params.boundsY,this.params.particleCount,this.params.collisionRadius,this.params.gridCellSize,this.params.gridWidth,this.params.gridHeight,0]);this.device.queue.writeBuffer(this.paramsBuffer,0,e)}async createPipelines(){const[e,t,a,r]=await Promise.all([this.loadShader("constraint_solver.wgsl"),this.loadShader("collision_detect.wgsl"),this.loadShader("renderer.wgsl"),this.loadShader("state_serialize.wgsl")]),n=this.device.createShaderModule({code:e}),l=this.device.createShaderModule({code:t}),c=this.device.createShaderModule({code:a}),d=this.device.createShaderModule({code:r}),u=this.device.createBindGroupLayout({label:"aleph-compute-layout",entries:[{binding:0,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:1,visibility:GPUShaderStage.COMPUTE,buffer:{type:"uniform"}},{binding:2,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:3,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}}]});this.solverPipeline=this.device.createComputePipeline({label:"aleph-solver-pipeline",layout:this.device.createPipelineLayout({bindGroupLayouts:[this.device.createBindGroupLayout({entries:[{binding:0,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:1,visibility:GPUShaderStage.COMPUTE,buffer:{type:"uniform"}}]})]}),compute:{module:n,entryPoint:"main"}}),this.collisionPipeline=this.device.createComputePipeline({label:"aleph-collision-pipeline",layout:this.device.createPipelineLayout({bindGroupLayouts:[u]}),compute:{module:l,entryPoint:"main"}}),this.serializerPipeline=this.device.createComputePipeline({label:"aleph-serializer-pipeline",layout:this.device.createPipelineLayout({bindGroupLayouts:[this.device.createBindGroupLayout({entries:[{binding:0,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:1,visibility:GPUShaderStage.COMPUTE,buffer:{type:"uniform"}},{binding:2,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}}]})]}),compute:{module:d,entryPoint:"main"}});const w=this.device.createBindGroupLayout({label:"aleph-render-layout",entries:[{binding:0,visibility:GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT,buffer:{type:"read-only-storage"}},{binding:1,visibility:GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT,buffer:{type:"uniform"}}]});this.renderPipeline=this.device.createRenderPipeline({label:"aleph-render-pipeline",layout:this.device.createPipelineLayout({bindGroupLayouts:[w]}),vertex:{module:c,entryPoint:"vs_main"},fragment:{module:c,entryPoint:"fs_main",targets:[{format:this.format}]},primitive:{topology:"point-list"}})}async createBindGroups(){this.solverBindGroup=this.device.createBindGroup({label:"aleph-solver-bindgroup",layout:this.solverPipeline.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:this.particleBuffer}},{binding:1,resource:{buffer:this.paramsBuffer}}]}),this.collisionBindGroup=this.device.createBindGroup({label:"aleph-collision-bindgroup",layout:this.collisionPipeline.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:this.particleBuffer}},{binding:1,resource:{buffer:this.paramsBuffer}},{binding:2,resource:{buffer:this.gridCountsBuffer}},{binding:3,resource:{buffer:this.gridCellsBuffer}}]}),this.renderBindGroup=this.device.createBindGroup({label:"aleph-render-bindgroup",layout:this.renderPipeline.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:this.particleBuffer}},{binding:1,resource:{buffer:this.paramsBuffer}}]}),this.serializerBindGroup=this.device.createBindGroup({label:"aleph-serializer-bindgroup",layout:this.serializerPipeline.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:this.particleBuffer}},{binding:1,resource:{buffer:this.paramsBuffer}},{binding:2,resource:{buffer:this.stagingBuffer}}]})}async loadShader(e){const a=`//shaders/${e}`,r=await fetch(a);if(!r.ok)throw new Error(`Failed to load shader: ${e}`);return r.text()}start(){this.running||(this.running=!0,this.loop())}stop(){this.running=!1,this.animFrameId&&cancelAnimationFrame(this.animFrameId)}async dumpState(){const e=this.device.createCommandEncoder(),t=e.beginComputePass();t.setPipeline(this.serializerPipeline),t.setBindGroup(0,this.serializerBindGroup);const a=Math.ceil(this.params.particleCount/256);t.dispatchWorkgroups(a),t.end(),e.copyBufferToBuffer(this.stagingBuffer,0,this.device.createBuffer({size:this.params.particleCount*p*4,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ}),0,this.params.particleCount*p*4),this.device.queue.submit([e.finish()]),await this.stagingBuffer.mapAsync(GPUMapMode.READ);const r=new ArrayBuffer(this.stagingBuffer.getMappedRange().byteLength);return new Uint8Array(r).set(new Uint8Array(this.stagingBuffer.getMappedRange())),this.stagingBuffer.unmap(),{params:{...this.params},particles:r,timestamp:performance.now()}}async restoreState(e){this.params={...e.params},this.uploadParams();const t=new Float32Array(e.particles);this.device.queue.writeBuffer(this.particleBuffer,0,t)}updateParams(e){Object.assign(this.params,e),this.uploadParams()}destroy(){this.stop(),this.particleBuffer.destroy(),this.paramsBuffer.destroy(),this.gridCountsBuffer.destroy(),this.gridCellsBuffer.destroy(),this.stagingBuffer.destroy(),this.device.destroy()}}const B=1e4,S=960,E=720,v=32,R=Math.ceil(S/v),O=Math.ceil(E/v),I=document.getElementById("aleph-canvas"),z=document.getElementById("fps"),T=document.getElementById("count"),y=document.getElementById("gravity"),b=document.getElementById("damping"),_=document.getElementById("radius"),F=document.getElementById("gravity-val"),D=document.getElementById("damping-val"),W=document.getElementById("radius-val"),f=document.getElementById("btn-start"),g=document.getElementById("btn-pause"),V=document.getElementById("btn-reset"),N=document.getElementById("btn-dump"),q=document.getElementById("btn-restore");let o,m=null;const x={dt:1/60,gravity:980,damping:.999,constraintIterations:1,boundsX:S,boundsY:E,particleCount:B,collisionRadius:3,gridCellSize:v,gridWidth:R,gridHeight:O};async function C(){o=new M,o.loadShader.bind(o),o.loadShader=async i=>{const e={"constraint_solver.wgsl":X,"collision_detect.wgsl":Y,"state_serialize.wgsl":k,"renderer.wgsl":$};if(e[i])return e[i];throw new Error(`Unknown shader: ${i}`)},await o.init(I,x),T.textContent=`${B} particles`,o.start(),f.disabled=!0,g.disabled=!1}let h=0,P=performance.now();function G(){h++;const i=performance.now();i-P>=1e3&&(z.textContent=`${h} fps`,h=0,P=i),requestAnimationFrame(G)}G();y.addEventListener("input",()=>{const i=parseFloat(y.value);F.textContent=String(i),o.updateParams({gravity:i})});b.addEventListener("input",()=>{const i=parseFloat(b.value);D.textContent=String(i),o.updateParams({damping:i})});_.addEventListener("input",()=>{const i=parseFloat(_.value);W.textContent=String(i),o.updateParams({collisionRadius:i})});f.addEventListener("click",()=>{o.start(),f.disabled=!0,g.disabled=!1});g.addEventListener("click",()=>{o.stop(),f.disabled=!1,g.disabled=!0});V.addEventListener("click",async()=>{o.stop(),o.destroy(),await C()});N.addEventListener("click",async()=>{const i=await o.dumpState();m=i.particles,console.log(`[ALEPH] State dumped at t=${i.timestamp}ms (${i.particles.byteLength} bytes)`)});q.addEventListener("click",async()=>{m&&(await o.restoreState({params:x,particles:m,timestamp:performance.now()}),console.log("[ALEPH] State restored — resumed at exact microsecond"))});if(navigator.gpu)C().catch(console.error);else{const i=document.getElementById("no-webgpu");i&&i.classList.add("visible")}const X=`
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
`,Y=`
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
`,k=`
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
`,$=`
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
