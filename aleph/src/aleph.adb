with Ada.Text_IO;
with Interfaces.C;
with System;
with GLFW;
with WGPU;
with WGPU.Safe;
with State;
with Callbacks;

use Ada.Text_IO;
use Interfaces.C;
use System;
use WGPU;

procedure Aleph is
   Window_Width  : constant := 800;
   Window_Height : constant := 600;

   Instance : WGPU.Safe.Instance;
   Window   : GLFW.Window_Handle;
begin
   -- Set WGPU log level and callback as early as possible.
   Set_Log_Callback (Callbacks.On_Log'Access);
   Set_Log_Level (Trace);
   
   -- Initialize GLFW
   if GLFW.Init = 0 then
      Put_Line ("Failed to initialize GLFW.");
      return;
   end if;
   Put_Line ("GLFW Initialized.");

   -- Create a window
   GLFW.Window_Hint (GLFW.CLIENT_API, GLFW.NO_API);
   Window := GLFW.Create_Window
     (width    => Window_Width,
      height   => Window_Height,
      title    => To_C ("Project ALEPH"),
      monitor  => Null_Address,
      share    => Null_Address);

   if Window = Null_Address then
      Put_Line ("Failed to create GLFW window.");
      GLFW.Terminate_GLFW;
      return;
   end if;
   Put_Line ("Window Created.");

   -- The WGPU.Safe.Instance is automatically initialized here.
   if Instance.Handle = Null_Address then
      Put_Line ("Failed to create WGPU instance.");
      return;
   end if;
   Put_Line ("WGPU Instance Created.");
   
   -- Create Surface
   State.Gpu_Surface.Handle := GLFW.Create_Window_WGPU_Surface (Instance.Handle, Window);
   if State.Gpu_Surface.Handle = Null_Address then
      Put_Line ("Failed to create WGPU surface.");
      return;
   end if;
   WGPU.Surface_AddRef (State.Gpu_Surface.Handle);
   Put_Line ("WGPU Surface Created.");

   -- Request Adapter
   declare
      Options    : Request_Adapter_Options;
      Callback   : constant Request_Adapter_Callback_Info := Callbacks.On_Adapter_Request_End'Access;
   begin
      Options.next_in_chain := System.Null_Address;
      Options.compatible_surface := State.Gpu_Surface.Handle;
      Options.power_preference := Interfaces.C.int(Power_Preference'Pos(Undefined));
      Options.force_fallback_adapter := WGPU.False;
      
      Put_Line ("Requesting adapter...");
      Instance_Request_Adapter (Instance.Handle, Options, Callback);
   end;

   -- Wait for adapter
   while State.Gpu_Adapter.Handle = Null_Address loop -- Check Handle
      Instance_Process_Events (Instance.Handle);
   end loop;
   
   Put_Line("GPU Adapter acquired.");

   -- Request device
   declare
      Device_Callback : constant Request_Device_Callback := Callbacks.On_Device_Request_End'Access;
      Device_Desc     : aliased WGPU.Device_Descriptor; -- Create an aliased instance
   begin
      -- Device_Desc is implicitly initialized to default values (Null_Address for pointers, 0 for int)
      Adapter_Request_Device (State.Gpu_Adapter.Handle, Device_Desc'Address, Device_Callback);
   end;

   -- Wait for device
   while State.Gpu_Device.Handle = Null_Address loop -- Check Handle
      Instance_Process_Events (Instance.Handle);
   end loop;

   Put_Line("GPU Device acquired.");

   -- Main loop
   while GLFW.Window_Should_Close (Window) = 0 loop
      GLFW.Poll_Events;
   end loop;

   Put_Line ("Closing window.");

   -- Cleanup
   GLFW.Destroy_Window (Window);
   GLFW.Terminate_GLFW;
   -- Instance, Surface, Adapter, Device are finalized automatically.

end Aleph;
