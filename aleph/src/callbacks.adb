with Ada.Text_IO;
with Interfaces.C;
with WGPU;
with State;
with Interfaces.C.Strings;

package body Callbacks is
   use Ada.Text_IO;
   use Interfaces.C;
   use WGPU;
   use Interfaces.C.Strings;

procedure On_Device_Request_End
  (status   : Request_Status;
   device   : Device_Handle;
   message  : chars_ptr) is
begin
   if status = Success then
      State.Gpu_Device.Handle := device;
   else
      Put_Line ("Failed to acquire device: " & Value (message));
   end if;
end On_Device_Request_End;


procedure On_Adapter_Request_End
  (status   : Request_Status;
   adapter  : Adapter_Handle;
   message  : chars_ptr) is
   Device_Callback : constant Request_Device_Callback := On_Device_Request_End'Access;
begin
   if status = Success then
      Put_Line ("Adapter acquired. Handle: " & System.Address'Image(adapter));
      State.Gpu_Adapter.Handle := adapter;
      Put_Line ("Requesting device...");
      Adapter_Request_Device (adapter, System.Null_Address, Device_Callback);
   else
      Put_Line ("Failed to acquire adapter: " & Value (message));
   end if;
end On_Adapter_Request_End;

procedure On_Log
  (level    : WGPU.Log_Level;
   message  : chars_ptr)
is
begin
   Put_Line ("[WGPU] " & Value (message));
end On_Log;
end Callbacks;
