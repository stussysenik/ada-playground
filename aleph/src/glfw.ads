with Interfaces.C;
with System;
with WGPU;

package GLFW is
   pragma Preelaborate;

   -- Opaque pointer types
   subtype Window_Handle is System.Address;
   subtype Monitor_Handle is System.Address;

   -- Constants for window hints
   -- From glfw3.h: #define GLFW_CLIENT_API 0x00022001
   CLIENT_API : constant Interfaces.C.int := 16#00022001#;
   -- From glfw3.h: #define GLFW_NO_API 0
   NO_API     : constant Interfaces.C.int := 0;


   function Init return Interfaces.C.int;
   pragma Import (C, Init, "glfwInit");

   procedure Terminate_GLFW;
   pragma Import (C, Terminate_GLFW, "glfwTerminate");

   procedure Window_Hint (hint : Interfaces.C.int; value : Interfaces.C.int);
   pragma Import (C, Window_Hint, "glfwWindowHint");

   function Create_Window
     (width    : Interfaces.C.int;
      height   : Interfaces.C.int;
      title    : Interfaces.C.char_array;
      monitor  : Monitor_Handle;
      share    : Window_Handle) return Window_Handle;
   pragma Import (C, Create_Window, "glfwCreateWindow");

   procedure Destroy_Window (window : Window_Handle);
   pragma Import (C, Destroy_Window, "glfwDestroyWindow");

   function Window_Should_Close (window : Window_Handle) return Interfaces.C.int;
   pragma Import (C, Window_Should_Close, "glfwWindowShouldClose");

   procedure Poll_Events;
   pragma Import (C, Poll_Events, "glfwPollEvents");

   procedure Swap_Buffers (window : Window_Handle);
   pragma Import (C, Swap_Buffers, "glfwSwapBuffers");

   function Create_Window_WGPU_Surface
     (instance : WGPU.Instance_Handle;
      window   : Window_Handle) return WGPU.Surface_Handle;
   pragma Import (C, Create_Window_WGPU_Surface, "glfwCreateWindowWGPUSurface");

end GLFW;
