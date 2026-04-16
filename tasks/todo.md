# ALEPH — WebGPU Compute Engine

## Vision

ALEPH is a **constraint-based WebGPU compute engine** that runs physics simulations entirely on the GPU. It is the modern software equivalent of Quantel's parallel hardware: bypassing the browser's "CPU" (JavaScript/DOM) and writing instructions directly to the GPU's compute units.

**The wedge**: Built with Ada/SPARK formal specifications, ALEPH is mathematically proven infrastructure — not a hacker project, but industrial-grade spatial compute.

## Context

The designers of Quantel, SGI, and the Xerox Alto understood that **frictionless interface to raw power is the ultimate product**. ALEPH applies this principle:

- **Sketchpad (1963)**: Constraint-based, not frame-by-frame. You set physics rules; the engine solves reality.
- **SGI Geometry Engine**: Math in silicon. ALEPH puts math in GPU compute units.
- **Smalltalk/Lisp Machines**: Image-based state. ALEPH's state lives on GPU — dump it, send it, restore it at the exact microsecond.
- **Quantel Paintbox**: Real-time manipulation via parallel hardware. ALEPH is a virtual Quantel machine in a browser tab.

## Architecture

```mermaid
flowchart TD
    subgraph L1["L1: SPARK Formal Specification"]
        SP[Constraint Invariants]
        SM[State Machine Proofs]
        BS[Buffer Safety Proofs]
    end

    subgraph L2["L2: WGSL Compute Kernels — The Virtual Quantel Machine"]
        CS[Constraint Solver]
        CD[Collision Detection]
        SH[Spatial Hashing]
        SS[State Serializer]
    end

    subgraph L3["L3: TypeScript WebGPU Runtime"]
        PO[Pipeline Orchestrator]
        BM[Buffer Manager — All State on GPU]
        SR[State Dump/Restore — Image-Based State Machine]
        RP[Render Pass — Thin Visualizer]
    end

    subgraph L4["L4: Application / Demo"]
        PS[Particle Simulation]
        UI[Constraint Editor]
        SV[State Save/Load]
    end

    SP -->|proves| CS
    SM -->|proves| PO
    BS -->|proves| BM

    CS --> PO
    CD --> PO
    SH --> PO
    SS --> SR

    PO --> PS
    BM --> PS
    SR --> SV
    RP --> PS
```

## Key Architectural Decisions

1. **ALL simulation state lives in GPU buffers** — CPU never touches particle positions during simulation
2. **Constraint-based physics**, not timeline-based animation — set rules, let compute solve reality
3. **Compute-first rendering** — render pass is just "visualize the GPU buffer"
4. **State is serializable** — dump GPU buffer → `Uint8Array` → transfer over network → restore on another machine at the exact microsecond
5. **Ada/SPARK proves what matters** — the constraint solver invariants, the state machine transitions, the buffer bounds. WGSL is the execution; Ada is the proof.

## Compilation Path

```
Ada/SPARK (formal specification)
    ↓ proves invariants
WGSL compute shaders (GPU execution)
    ↓ dispatched by
TypeScript runtime (WebGPU orchestration)
    ↓ renders to
<canvas> (the appliance)
```

## Milestones

### M1: The Quantel Moment — First Light
**Goal**: A particle simulation running entirely on GPU compute, rendered to canvas, with constraint-based physics.

- [ ] Project structure set up (monorepo)
- [ ] WGSL constraint solver kernel
- [ ] WGSL collision detection kernel
- [ ] TypeScript WebGPU runtime (pipeline creation, buffer management)
- [ ] Particle simulation demo (10K+ particles, 60fps)
- [ ] Visual verification in browser

### M2: Image-Based State Machine
**Goal**: GPU state serialization — dump and restore simulation state.

- [ ] WGSL state serialization kernel
- [ ] TypeScript state dump/restore API
- [ ] Demo: save state, reload page, resume from exact microsecond
- [ ] Demo: transfer state to another browser tab via `postMessage`

### M3: The SPARK Proof Layer
**Goal**: Ada/SPARK formal specifications proving the critical invariants.

- [ ] Ada package spec for constraint solver (with SPARK_Mode => On)
- [ ] Proof of constraint invariant preservation
- [ ] Proof of state machine transition correctness
- [ ] Proof of buffer bounds safety
- [ ] Documentation mapping SPARK proofs → WGSL kernels

### M4: The Bicycle — Interactive Constraints
**Goal**: Real-time constraint editing. Not animation — programming by physics.

- [ ] Constraint editor UI
- [ ] Live constraint modification (gravity, springs, collision rules)
- [ ] Spatial hashing for O(n log n) collision detection
- [ ] 100K+ particle demo at 60fps

## Project Structure

```
aleph/
├── aleph-spec/           # Ada/SPARK formal specifications
│   ├── src/
│   │   ├── aleph-constraints.ads    # Constraint solver spec
│   │   ├── aleph-state_machine.ads  # State machine spec
│   │   └── aleph-buffer_safety.ads  # Buffer bounds proofs
│   └── proof/
│       └── ...                      # GNATprove proofs
├── aleph-kernels/        # WGSL compute shaders
│   ├── constraint_solver.wgsl
│   ├── collision_detect.wgsl
│   ├── spatial_hash.wgsl
│   └── state_serialize.wgsl
├── aleph-runtime/        # TypeScript WebGPU runtime
│   ├── src/
│   │   ├── engine.ts               # Core engine
│   │   ├── pipeline.ts             # WebGPU pipeline orchestration
│   │   ├── buffer-manager.ts       # GPU buffer management
│   │   ├── state-manager.ts        # State dump/restore
│   │   └── renderer.ts             # Thin render pass
│   └── tsconfig.json
├── aleph-demo/           # Demo application
│   ├── index.html
│   ├── main.ts
│   └── style.css
├── tasks/
│   ├── todo.md
│   └── lessons.md
└── README.md
```
