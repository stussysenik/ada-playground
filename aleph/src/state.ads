with WGPU;
with System;
with WGPU.Safe;

package State is
   Gpu_Adapter : WGPU.Safe.Adapter;
   Gpu_Device  : WGPU.Safe.Device;
   Gpu_Surface : WGPU.Safe.Surface;
end State;
