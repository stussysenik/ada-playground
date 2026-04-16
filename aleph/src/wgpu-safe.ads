with Ada.Finalization;
with WGPU;

package WGPU.Safe is

   -- RAII wrapper for WGPUInstance
   type Instance is new Ada.Finalization.Limited_Controlled with record
      Handle : WGPU.Instance_Handle;
   end record;

   -- Override Initialize and Finalize for automatic resource management
   overriding
   procedure Initialize (Object : in out Instance);

   overriding
   procedure Finalize (Object : in out Instance);
   
   -- RAII wrapper for WGPUSurface
   type Surface is new Ada.Finalization.Limited_Controlled with record
      Handle : WGPU.Surface_Handle;
   end record;

   overriding
   procedure Initialize (Object : in out Surface);

   overriding
   procedure Finalize (Object : in out Surface);

   -- RAII wrapper for WGPUAdapter
   type Adapter is new Ada.Finalization.Limited_Controlled with record
      Handle : WGPU.Adapter_Handle;
   end record;

   overriding
   procedure Initialize (Object : in out Adapter);

   overriding
   procedure Finalize (Object : in out Adapter);

   -- RAII wrapper for WGPUDevice
   type Device is new Ada.Finalization.Limited_Controlled with record
      Handle : WGPU.Device_Handle;
   end record;

   overriding
   procedure Initialize (Object : in out Device);

   overriding
   procedure Finalize (Object : in out Device);

end WGPU.Safe;
