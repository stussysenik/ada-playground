with System;
use System;

package body WGPU.Safe is

   ----------------
   -- Initialize --
   ----------------

   overriding
   procedure Initialize (Object : in out Instance) is
   begin
      -- Create a WGPU instance with a null descriptor.
      Object.Handle := WGPU.Create_Instance (System.Null_Address);
      WGPU.Instance_AddRef (Object.Handle);
   end Initialize;

   --------------
   -- Finalize --
   --------------

   overriding
   procedure Finalize (Object : in out Instance) is
   begin
      if Object.Handle /= Null_Address then
         WGPU.Instance_Release (Object.Handle);
         Object.Handle := Null_Address;
      end if;
   end Finalize;

   -- Surface
   overriding
   procedure Initialize (Object : in out Surface) is
   begin
      Object.Handle := Null_Address;
   end Initialize;

   overriding
   procedure Finalize (Object : in out Surface) is
   begin
      if Object.Handle /= Null_Address then
         WGPU.Surface_Release (Object.Handle);
         Object.Handle := Null_Address;
      end if;
   end Finalize;

   -- Adapter
   overriding
   procedure Initialize (Object : in out Adapter) is
   begin
      Object.Handle := Null_Address;
   end Initialize;

   overriding
   procedure Finalize (Object : in out Adapter) is
   begin
      if Object.Handle /= Null_Address then
         WGPU.Adapter_Release (Object.Handle);
         Object.Handle := Null_Address;
      end if;
   end Finalize;

   -- Device
   overriding
   procedure Initialize (Object : in out Device) is
   begin
      Object.Handle := Null_Address;
   end Initialize;

   overriding
   procedure Finalize (Object : in out Device) is
   begin
      if Object.Handle /= Null_Address then
         WGPU.Device_Release (Object.Handle);
         Object.Handle := Null_Address;
      end if;
   end Finalize;

end WGPU.Safe;
