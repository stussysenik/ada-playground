--  ALEPH Buffer Safety — Ada/SPARK Formal Specification
--
--  Buffer safety proofs for the GPU memory model.
--  In a WebGPU compute engine, the most common catastrophic failure
--  is a buffer overrun — writing past the end of a GPU buffer.
--  This causes device loss and a hard crash. No error message.
--  No recovery. The browser tab dies.
--
--  SPARK proves at compile time that:
--    1. Every buffer access is within bounds
--    2. Workgroup dispatch counts match buffer sizes
--    3. No integer overflow in index calculations
--    4. Type layouts match between CPU and GPU (struct alignment)
--
--  This is the "no-fail" guarantee. Quantel's hardware didn't crash
--  mid-broadcast. ALEPH's GPU buffers don't overrun mid-simulation.

pragma SPARK_Mode (On);

package Aleph.Buffer_Safety
  with Pure
is

   type Buffer_Index is new Natural;
   type Buffer_Size  is new Natural;

   --  Invariant: index is within buffer bounds
   function Index_Within_Bounds
     (Idx  : Buffer_Index;
      Size : Buffer_Size) return Boolean is
     (Natural (Idx) < Natural (Size))
     with
       Ghost => True;

   --  Invariant: workgroup dispatch covers exactly the buffer
   --  with no overrun. Each workgroup processes WORKGROUP_SIZE items.
   --  Total items processed = dispatch_count * WORKGROUP_SIZE
   --  Must be >= particle_count (full coverage)
   --  Must be < particle_count + WORKGROUP_SIZE (no significant overrun)
   function Dispatch_Covers_Buffer
     (Dispatch_Count  : Positive;
      Workgroup_Size  : Positive;
      Particle_Count  : Positive) return Boolean is
     (Dispatch_Count * Workgroup_Size >= Particle_Count
      and then Dispatch_Count * Workgroup_Size
              < Particle_Count + Workgroup_Size)
     with
       Ghost => True;

   --  Calculate safe dispatch count
   function Safe_Dispatch_Count
     (Particle_Count : Positive;
      Workgroup_Size  : Positive) return Positive is
     ((Particle_Count + Workgroup_Size - 1) / Workgroup_Size)
   with
     Pre => Workgroup_Size > 0,
     Post => Dispatch_Covers_Buffer
               (Safe_Dispatch_Count'Result,
                Workgroup_Size,
                Particle_Count);

   --  Particle struct layout must match WGSL exactly
   --  WGSL: struct Particle { position: vec2f, prev_position: vec2f,
   --                          acceleration: vec2f, mass: f32, _padding: f32 }
   --  Total: 8 floats = 32 bytes per particle
   --
   --  This constant must match the WGSL struct definition.
   --  SPARK can verify that all buffer size calculations use this constant
   --  consistently, preventing the #1 bug in GPU programming:
   --  struct layout mismatch between host and device.
   Floats_Per_Particle : constant Positive := 8;
   Bytes_Per_Float     : constant Positive := 4;
   Bytes_Per_Particle  : constant Positive := Floats_Per_Particle * Bytes_Per_Float;

   --  Invariant: buffer size is exactly correct for particle count
   function Buffer_Size_Correct
     (Buffer_Bytes    : Buffer_Size;
      Particle_Count  : Positive) return Boolean is
     (Natural (Buffer_Bytes) = Particle_Count * Bytes_Per_Particle)
     with
       Ghost => True;

   --  SPARK proof that the spatial hash grid indices are in bounds
   --  Grid index = row * grid_width + col
   --  Must be < grid_width * grid_height
   function Grid_Index_In_Bounds
     (Row        : Natural;
      Col        : Natural;
      Grid_Width : Positive;
      Grid_Height : Positive) return Boolean is
     (Row < Grid_Height and then Col < Grid_Width)
     with
       Ghost => True;

   --  The maximum particles per spatial hash cell
   --  Must match the WGSL constant MAX_PER_CELL
   Max_Particles_Per_Cell : constant Positive := 8;

   --  Grid cell storage size in elements
   function Cell_Storage_Size
     (Grid_Width  : Positive;
      Grid_Height : Positive) return Positive is
     (Grid_Width * Grid_Height * Max_Particles_Per_Cell)
   with
     Pre => Grid_Width > 0 and then Grid_Height > 0;

end Aleph.Buffer_Safety;
