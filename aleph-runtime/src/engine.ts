export interface SimParams {
  dt: number;
  gravity: number;
  damping: number;
  constraintIterations: number;
  boundsX: number;
  boundsY: number;
  particleCount: number;
  collisionRadius: number;
  gridCellSize: number;
  gridWidth: number;
  gridHeight: number;
}

export interface ParticleData {
  position: [number, number];
  prevPosition: [number, number];
  acceleration: [number, number];
  mass: number;
}

export interface SerializedState {
  params: SimParams;
  particles: ArrayBuffer;
  timestamp: number;
}

const PARTICLE_SIZE = 8;
const PARAMS_SIZE = 48;

export class AlephEngine {
  private device!: GPUDevice;
  private context!: GPUCanvasContext;
  private format!: GPUTextureFormat;

  private particleBuffer!: GPUBuffer;
  private paramsBuffer!: GPUBuffer;
  private gridCountsBuffer!: GPUBuffer;
  private gridCellsBuffer!: GPUBuffer;
  private stagingBuffer!: GPUBuffer;

  private solverPipeline!: GPUComputePipeline;
  private collisionPipeline!: GPUComputePipeline;
  private renderPipeline!: GPURenderPipeline;
  private serializerPipeline!: GPUComputePipeline;

  private solverBindGroup!: GPUBindGroup;
  private collisionBindGroup!: GPUBindGroup;
  private renderBindGroup!: GPUBindGroup;
  private serializerBindGroup!: GPUBindGroup;

  private params!: SimParams;
  private running = false;
  private animFrameId = 0;

  get isRunning(): boolean {
    return this.running;
  }

  get particleCount(): number {
    return this.params.particleCount;
  }

  async init(canvas: HTMLCanvasElement, params: SimParams): Promise<void> {
    this.params = { ...params };

    if (!navigator.gpu) {
      throw new Error("WebGPU is not supported in this browser");
    }

    const adapter = await navigator.gpu.requestAdapter();
    if (!adapter) {
      throw new Error("Failed to get GPU adapter");
    }

    this.device = await adapter.requestDevice();
    this.device.lost.then((info) => {
      console.error(`WebGPU device lost: ${info.message}`);
    });

    this.context = canvas.getContext("webgpu") as GPUCanvasContext;
    this.format = navigator.gpu.getPreferredCanvasFormat();
    this.context.configure({
      device: this.device,
      format: this.format,
      alphaMode: "premultiplied",
    });

    canvas.width = params.boundsX;
    canvas.height = params.boundsY;

    await this.createBuffers();
    await this.createPipelines();
    await this.createBindGroups();
  }

  private async createBuffers(): Promise<void> {
    const particleByteSize = this.params.particleCount * PARTICLE_SIZE * 4;

    this.particleBuffer = this.device.createBuffer({
      label: "aleph-particles",
      size: particleByteSize,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC,
    });

    this.paramsBuffer = this.device.createBuffer({
      label: "aleph-params",
      size: PARAMS_SIZE,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });

    const gridCellCount = this.params.gridWidth * this.params.gridHeight;
    this.gridCountsBuffer = this.device.createBuffer({
      label: "aleph-grid-counts",
      size: gridCellCount * 4,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
    });

    this.gridCellsBuffer = this.device.createBuffer({
      label: "aleph-grid-cells",
      size: gridCellCount * 8 * 4,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
    });

    this.stagingBuffer = this.device.createBuffer({
      label: "aleph-staging",
      size: particleByteSize,
      usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST,
    });

    this.initParticles();
    this.uploadParams();
  }

  private initParticles(): void {
    const data = new Float32Array(this.params.particleCount * PARTICLE_SIZE);
    const cols = Math.ceil(Math.sqrt(this.params.particleCount));

    for (let i = 0; i < this.params.particleCount; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = (col / cols) * this.params.boundsX * 0.8 + this.params.boundsX * 0.1;
      const y = (row / cols) * this.params.boundsY * 0.5 + this.params.boundsY * 0.1;
      const offset = i * PARTICLE_SIZE;
      data[offset + 0] = x;
      data[offset + 1] = y;
      data[offset + 2] = x;
      data[offset + 3] = y;
      data[offset + 4] = 0;
      data[offset + 5] = this.params.gravity;
      data[offset + 6] = 1.0;
      data[offset + 7] = 0;
    }

    this.device.queue.writeBuffer(this.particleBuffer, 0, data);
  }

  private uploadParams(): void {
    const data = new Float32Array([
      this.params.dt,
      this.params.gravity,
      this.params.damping,
      this.params.constraintIterations,
      this.params.boundsX,
      this.params.boundsY,
      this.params.particleCount,
      this.params.collisionRadius,
      this.params.gridCellSize,
      this.params.gridWidth,
      this.params.gridHeight,
      0,
    ]);

    this.device.queue.writeBuffer(this.paramsBuffer, 0, data);
  }

  private async createPipelines(): Promise<void> {
    const [solverCode, collisionCode, renderCode, serializeCode] = await Promise.all([
      this.loadShader("constraint_solver.wgsl"),
      this.loadShader("collision_detect.wgsl"),
      this.loadShader("renderer.wgsl"),
      this.loadShader("state_serialize.wgsl"),
    ]);

    const solverModule = this.device.createShaderModule({ code: solverCode });
    const collisionModule = this.device.createShaderModule({ code: collisionCode });
    const renderModule = this.device.createShaderModule({ code: renderCode });
    const serializeModule = this.device.createShaderModule({ code: serializeCode });

    const computeBindGroupLayout = this.device.createBindGroupLayout({
      label: "aleph-compute-layout",
      entries: [
        { binding: 0, visibility: GPUShaderStage.COMPUTE, buffer: { type: "storage" } },
        { binding: 1, visibility: GPUShaderStage.COMPUTE, buffer: { type: "uniform" } },
        { binding: 2, visibility: GPUShaderStage.COMPUTE, buffer: { type: "storage" } },
        { binding: 3, visibility: GPUShaderStage.COMPUTE, buffer: { type: "storage" } },
      ],
    });

    this.solverPipeline = this.device.createComputePipeline({
      label: "aleph-solver-pipeline",
      layout: this.device.createPipelineLayout({
        bindGroupLayouts: [this.device.createBindGroupLayout({
          entries: [
            { binding: 0, visibility: GPUShaderStage.COMPUTE, buffer: { type: "storage" } },
            { binding: 1, visibility: GPUShaderStage.COMPUTE, buffer: { type: "uniform" } },
          ],
        })],
      }),
      compute: { module: solverModule, entryPoint: "main" },
    });

    this.collisionPipeline = this.device.createComputePipeline({
      label: "aleph-collision-pipeline",
      layout: this.device.createPipelineLayout({ bindGroupLayouts: [computeBindGroupLayout] }),
      compute: { module: collisionModule, entryPoint: "main" },
    });

    this.serializerPipeline = this.device.createComputePipeline({
      label: "aleph-serializer-pipeline",
      layout: this.device.createPipelineLayout({
        bindGroupLayouts: [this.device.createBindGroupLayout({
          entries: [
            { binding: 0, visibility: GPUShaderStage.COMPUTE, buffer: { type: "read-only-storage" } },
            { binding: 1, visibility: GPUShaderStage.COMPUTE, buffer: { type: "uniform" } },
            { binding: 2, visibility: GPUShaderStage.COMPUTE, buffer: { type: "storage" } },
          ],
        })],
      }),
      compute: { module: serializeModule, entryPoint: "main" },
    });

    const renderBindGroupLayout = this.device.createBindGroupLayout({
      label: "aleph-render-layout",
      entries: [
        { binding: 0, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: { type: "read-only-storage" } },
        { binding: 1, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: { type: "uniform" } },
      ],
    });

    this.renderPipeline = this.device.createRenderPipeline({
      label: "aleph-render-pipeline",
      layout: this.device.createPipelineLayout({ bindGroupLayouts: [renderBindGroupLayout] }),
      vertex: {
        module: renderModule,
        entryPoint: "vs_main",
      },
      fragment: {
        module: renderModule,
        entryPoint: "fs_main",
        targets: [{ format: this.format }],
      },
      primitive: { topology: "point-list" },
    });
  }

  private async createBindGroups(): Promise<void> {
    this.solverBindGroup = this.device.createBindGroup({
      label: "aleph-solver-bindgroup",
      layout: this.solverPipeline.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: { buffer: this.particleBuffer } },
        { binding: 1, resource: { buffer: this.paramsBuffer } },
      ],
    });

    this.collisionBindGroup = this.device.createBindGroup({
      label: "aleph-collision-bindgroup",
      layout: this.collisionPipeline.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: { buffer: this.particleBuffer } },
        { binding: 1, resource: { buffer: this.paramsBuffer } },
        { binding: 2, resource: { buffer: this.gridCountsBuffer } },
        { binding: 3, resource: { buffer: this.gridCellsBuffer } },
      ],
    });

    this.renderBindGroup = this.device.createBindGroup({
      label: "aleph-render-bindgroup",
      layout: this.renderPipeline.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: { buffer: this.particleBuffer } },
        { binding: 1, resource: { buffer: this.paramsBuffer } },
      ],
    });

    this.serializerBindGroup = this.device.createBindGroup({
      label: "aleph-serializer-bindgroup",
      layout: this.serializerPipeline.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: { buffer: this.particleBuffer } },
        { binding: 1, resource: { buffer: this.paramsBuffer } },
        { binding: 2, resource: { buffer: this.stagingBuffer } },
      ],
    });
  }

  private async loadShader(name: string): Promise<string> {
    const base = import.meta.env?.BASE_URL ?? ".";
    const url = `${base}/shaders/${name}`;
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Failed to load shader: ${name}`);
    }
    return response.text();
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.loop();
  }

  stop(): void {
    this.running = false;
    if (this.animFrameId) {
      cancelAnimationFrame(this.animFrameId);
    }
  }

  private loop = (): void => {
    if (!this.running) return;

    const commandEncoder = this.device.createCommandEncoder();
    const gridCellCount = this.params.gridWidth * this.params.gridHeight;

    const clearPass = commandEncoder.beginComputePass();
    clearPass.setPipeline(this.collisionPipeline);
    const clearData = new Uint32Array(gridCellCount);
    this.device.queue.writeBuffer(this.gridCountsBuffer, 0, clearData);
    clearPass.end();

    const solverPass = commandEncoder.beginComputePass();
    solverPass.setPipeline(this.solverPipeline);
    solverPass.setBindGroup(0, this.solverBindGroup);
    const workgroups = Math.ceil(this.params.particleCount / 256);
    solverPass.dispatchWorkgroups(workgroups);
    solverPass.end();

    const collisionPass = commandEncoder.beginComputePass();
    collisionPass.setPipeline(this.collisionPipeline);
    collisionPass.setBindGroup(0, this.collisionBindGroup);
    collisionPass.dispatchWorkgroups(workgroups);
    collisionPass.end();

    const texture = this.context.getCurrentTexture();
    const renderPass = commandEncoder.beginRenderPass({
      colorAttachments: [{
        view: texture.createView(),
        clearValue: { r: 0.02, g: 0.02, b: 0.06, a: 1.0 },
        loadOp: "clear",
        storeOp: "store",
      }],
    });
    renderPass.setPipeline(this.renderPipeline);
    renderPass.setBindGroup(0, this.renderBindGroup);
    renderPass.draw(this.params.particleCount);
    renderPass.end();

    this.device.queue.submit([commandEncoder.finish()]);
    this.animFrameId = requestAnimationFrame(this.loop);
  };

  async dumpState(): Promise<SerializedState> {
    const commandEncoder = this.device.createCommandEncoder();

    const serializePass = commandEncoder.beginComputePass();
    serializePass.setPipeline(this.serializerPipeline);
    serializePass.setBindGroup(0, this.serializerBindGroup);
    const workgroups = Math.ceil(this.params.particleCount / 256);
    serializePass.dispatchWorkgroups(workgroups);
    serializePass.end();

    commandEncoder.copyBufferToBuffer(
      this.stagingBuffer, 0,
      this.device.createBuffer({
        size: this.params.particleCount * PARTICLE_SIZE * 4,
        usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
      }),
      0,
      this.params.particleCount * PARTICLE_SIZE * 4,
    );

    this.device.queue.submit([commandEncoder.finish()]);

    await this.stagingBuffer.mapAsync(GPUMapMode.READ);
    const copy = new ArrayBuffer(this.stagingBuffer.getMappedRange().byteLength);
    new Uint8Array(copy).set(new Uint8Array(this.stagingBuffer.getMappedRange()));
    this.stagingBuffer.unmap();

    return {
      params: { ...this.params },
      particles: copy,
      timestamp: performance.now(),
    };
  }

  async restoreState(state: SerializedState): Promise<void> {
    this.params = { ...state.params };
    this.uploadParams();

    const data = new Float32Array(state.particles);
    this.device.queue.writeBuffer(this.particleBuffer, 0, data);
  }

  updateParams(partial: Partial<SimParams>): void {
    Object.assign(this.params, partial);
    this.uploadParams();
  }

  destroy(): void {
    this.stop();
    this.particleBuffer.destroy();
    this.paramsBuffer.destroy();
    this.gridCountsBuffer.destroy();
    this.gridCellsBuffer.destroy();
    this.stagingBuffer.destroy();
    this.device.destroy();
  }
}
