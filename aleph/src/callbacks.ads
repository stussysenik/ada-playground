with WGPU;
with Interfaces.C;
with System;
with Interfaces.C.Strings;

package Callbacks is

   procedure On_Adapter_Request_End
     (status   : WGPU.Request_Status;
      adapter  : WGPU.Adapter_Handle;
      message  : Interfaces.C.Strings.chars_ptr);
   pragma Convention (C, On_Adapter_Request_End);

   procedure On_Device_Request_End
     (status   : WGPU.Request_Status;
      device   : WGPU.Device_Handle;
      message  : Interfaces.C.Strings.chars_ptr);
   pragma Convention (C, On_Device_Request_End);

   procedure On_Log
     (level    : WGPU.Log_Level;
      message  : Interfaces.C.Strings.chars_ptr);
   pragma Convention (C, On_Log);

end Callbacks;
