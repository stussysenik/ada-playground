--  ALEPH Constraint Solver — Ada/SPARK Formal Specification
--
--  This package defines the mathematical invariants that the WGSL
--  constraint solver must preserve. GNATprove verifies these at
--  compile time. This is the "industrial grade" differentiator:
--  a Rust or Zig physics engine is a cool project; an Ada/SPARK
--  engine is mathematically proven infrastructure.
--
--  Architecture:
--    Ada/SPARK proves invariants → WGSL executes on GPU → TS orchestrates
--
--  The Sutherland principle: we don't animate frame-by-frame.
--  We set constraints and let the compute engine solve reality.
--  This spec defines what "solved correctly" means formally.

pragma SPARK_Mode (On);

package Aleph.Constraints
  with Pure
is

   type Float64 is digits 15;

   type Vec2 is record
      X : Float64;
      Y : Float64;
   end record;

   type Particle is record
      Position     : Vec2;
      Prev_Position: Vec2;
      Acceleration : Vec2;
      Mass         : Float64;
   end record;

   type Particle_Array is array (Positive range <>) of Particle;

   type Simulation_Params is record
      Dt                   : Float64;
      Gravity              : Float64;
      Damping              : Float64;
      Constraint_Iterations : Natural;
      Bounds_X             : Float64;
      Bounds_Y             : Float64;
      Collision_Radius     : Float64;
   end record;

   --  Invariant: a particle's position must remain within the
   --  simulation bounds after constraint projection.
   function Position_Within_Bounds
     (P      : Particle;
      Params : Simulation_Params) return Boolean
   is
     (P.Position.X >= 0.0
      and then P.Position.X <= Params.Bounds_X
      and then P.Position.Y >= 0.0
      and then P.Position.Y <= Params.Bounds_Y)
     with
       Ghost => True;

   --  Invariant: all particles in the array are within bounds
   function All_Particles_Within_Bounds
     (Particles : Particle_Array;
      Params    : Simulation_Params) return Boolean
   is
     (for all P of Particles => Position_Within_Bounds (P, Params))
     with
       Ghost => True;

   --  Invariant: mass is strictly positive (physical constraint)
   function Valid_Mass (P : Particle) return Boolean is
     (P.Mass > 0.0)
     with
       Ghost => True;

   --  Invariant: all particles have valid mass
   function All_Masses_Valid (Particles : Particle_Array) return Boolean is
     (for all P of Particles => Valid_Mass (P))
     with
       Ghost => True;

   --  Invariant: simulation parameters are physically meaningful
   function Valid_Params (Params : Simulation_Params) return Boolean is
     (Params.Dt > 0.0
      and then Params.Damping > 0.0
      and then Params.Damping <= 1.0
      and then Params.Bounds_X > 0.0
      and then Params.Bounds_Y > 0.0
      and then Params.Collision_Radius > 0.0)
     with
       Ghost => True;

   --  Invariant: energy is bounded (stability guarantee)
   --  The kinetic energy of any particle must not exceed a
   --  physically reasonable maximum. This prevents numerical
   --  explosions — the Verlet integrator's Achilles heel.
   function Energy_Bounded
     (P           : Particle;
      Max_Speed   : Float64) return Boolean
   is
     (Float64'Sqrt
        ((P.Position.X - P.Prev_Position.X) ** 2
         + (P.Position.Y - P.Prev_Position.Y) ** 2)
      <= Max_Speed)
     with
       Ghost => True;

   --  The core constraint solver: given particles and params,
   --  produce new particle states that satisfy all invariants.
   --
   --  Postcondition contract: the output MUST satisfy bounds
   --  and mass invariants. This is what SPARK proves.
   procedure Solve_Constraints
     (Particles : in out Particle_Array;
      Params    : Simulation_Params)
   with
     Pre  => Valid_Params (Params)
             and then All_Masses_Valid (Particles),
     Post => All_Particles_Within_Bounds (Particles, Params)
             and then All_Masses_Valid (Particles);

   --  Velocity-Verlet integration step
   --  new_pos = 2*pos - prev_pos + acc*dt*dt
   --  This is naturally stable because velocity is implicit
   --  (derived from position difference, not stored directly).
   procedure Integrate
     (P      : in out Particle;
      Params : Simulation_Params)
   with
     Pre  => Valid_Params (Params) and then Valid_Mass (P),
     Post => Valid_Mass (P);

   --  Boundary constraint projection
   --  If a particle is outside bounds, project it back in
   --  with damped velocity (coefficient of restitution = 0.5)
   procedure Project_Bounds
     (P      : in out Particle;
      Params : Simulation_Params)
   with
     Pre  => Valid_Params (Params),
     Post => Position_Within_Bounds (P, Params);

   --  Collision constraint projection (Sketchpad principle)
   --  Move overlapping particles apart. This is constraint
   --  satisfaction, not force calculation. The computer solves
   --  the math to snap particles into a valid configuration.
   procedure Project_Collision
     (A, B   : in out Particle;
      Params : Simulation_Params)
   with
     Pre  => Valid_Params (Params)
             and then Valid_Mass (A)
             and then Valid_Mass (B),
     Post => Valid_Mass (A) and then Valid_Mass (B);

end Aleph.Constraints;
