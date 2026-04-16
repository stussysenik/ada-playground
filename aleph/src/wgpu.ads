with Interfaces.C;
with System;
with Interfaces.C.Strings;

package WGPU is
   pragma Preelaborate;

   -- Opaque Handles
   subtype Instance_Handle          is System.Address;
   subtype Adapter_Handle           is System.Address;
   subtype Device_Handle            is System.Address;
   subtype Queue_Handle             is System.Address;
   subtype Surface_Handle           is System.Address;
   subtype Buffer_Handle            is System.Address;
   subtype Shader_Module_Handle     is System.Address;
   subtype Pipeline_Layout_Handle   is System.Address;
   subtype Render_Pipeline_Handle   is System.Address;
   subtype Compute_Pipeline_Handle  is System.Address;
   subtype Command_Encoder_Handle   is System.Address;
   subtype Command_Buffer_Handle    is System.Address;
   subtype Texture_Handle           is System.Address;
   subtype Texture_View_Handle      is System.Address;
   subtype Sampler_Handle           is System.Address;
   subtype Bind_Group_Handle        is System.Address;
   subtype Bind_Group_Layout_Handle is System.Address;

   -- Basic types
   subtype Bool is Interfaces.C.unsigned_char;
   True  : constant Bool := 1;
   False : constant Bool := 0;

   -- Enums
   type Power_Preference is (Undefined, Low_Power, High_Performance);
   pragma Convention (C, Power_Preference);
   
   type Request_Status is (Success, Error, Unknown);
   pragma Convention (C, Request_Status);
   
   type Log_Level is (Off, Error, Warn, Info, Debug, Trace);
   pragma Convention (C, Log_Level);

   -- Structs for requesting adapter
   type Request_Adapter_Options is record
      next_in_chain      : System.Address;
      compatible_surface   : Surface_Handle;
      power_preference   : Interfaces.C.int;
      force_fallback_adapter : Bool;
   end record;
   pragma Convention (C, Request_Adapter_Options);
   
   type Device_Descriptor is record
      next_in_chain      : System.Address := System.Null_Address;
      label              : Interfaces.C.Strings.chars_ptr := Interfaces.C.Strings.Null_Ptr;
      default_queue      : System.Address := System.Null_Address;
      features           : Interfaces.C.int := 0; -- Assuming WGPUFeatures maps to int
      limits             : System.Address := System.Null_Address; -- Assuming WGPULimits will be Null_Address for now
      uncaptured_error_callback_info : System.Address := System.Null_Address;
   end record;
   pragma Convention (C, Device_Descriptor);

   type Request_Adapter_Callback_Info is access procedure
     (status           : Request_Status;
      adapter          : Adapter_Handle;
      message          : Interfaces.C.Strings.chars_ptr);
   pragma Convention(C, Request_Adapter_Callback_Info);


   -- Functions
   function Create_Instance (descriptor : in System.Address) return Instance_Handle;
   pragma Import (C, Create_Instance, "wgpuCreateInstance");

   procedure Instance_AddRef (instance : in Instance_Handle);
   pragma Import (C, Instance_AddRef, "wgpuInstanceAddRef");
   
   procedure Instance_Release (instance : in Instance_Handle);
   pragma Import (C, Instance_Release, "wgpuInstanceRelease");

   procedure Instance_Process_Events (instance : in Instance_Handle);
   pragma Import (C, Instance_Process_Events, "wgpuInstanceProcessEvents");

   procedure Instance_Request_Adapter
     (instance       : in Instance_Handle;
      options        : in Request_Adapter_Options;
      callback       : in Request_Adapter_Callback_Info);
   pragma Import (C, Instance_Request_Adapter, "wgpuInstanceRequestAdapter");

   type Request_Device_Callback is access procedure
     (status   : Request_Status;
      device   : Device_Handle;
      message  : Interfaces.C.Strings.chars_ptr);
   pragma Convention(C, Request_Device_Callback);

   procedure Adapter_Request_Device
     (adapter        : in Adapter_Handle;
      descriptor     : in System.Address;
      callback       : in Request_Device_Callback);
   pragma Import (C, Adapter_Request_Device, "wgpuAdapterRequestDevice");

   procedure Set_Log_Level (level : Log_Level);
   pragma Import (C, Set_Log_Level, "wgpuSetLogLevel");

   type Log_Callback is access procedure
     (level    : Log_Level;
      message  : Interfaces.C.Strings.chars_ptr);
   pragma Convention (C, Log_Callback);

   procedure Set_Log_Callback (callback : Log_Callback);
   pragma Import (C, Set_Log_Callback, "wgpuSetLogCallback");

   procedure Surface_Release (surface : in Surface_Handle);
   pragma Import (C, Surface_Release, "wgpuSurfaceRelease");
   
   procedure Surface_AddRef (surface : in Surface_Handle);
   pragma Import (C, Surface_AddRef, "wgpuSurfaceAddRef");

   procedure Adapter_Release (adapter : in Adapter_Handle);
   pragma Import (C, Adapter_Release, "wgpuAdapterRelease");

   procedure Device_Release (device : in Device_Handle);
   pragma Import (C, Device_Release, "wgpuDeviceRelease");

end WGPU;
