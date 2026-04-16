# wgpu-native Ada Binding Debugging Notes

## Problem Description
The application consistently encounters a panic within the `wgpu-native` Rust library when attempting to request an adapter, specifically with the error message "Surface[Id(...)] does not exist". This indicates that `wgpu-native` is losing track of, or is unable to find, a previously created `WGPUSurface` handle in its internal storage.

## Debugging Steps Taken and Outcomes

1.  **Enabled all logging (Ada `Put_Line` and `WGPU.Set_Log_Level(Trace)`):**
    *   **Outcome:** Confirmed `wgpu-native` was successfully finding an adapter and attempting to invoke Ada callbacks.

2.  **Simplified callbacks (`On_Adapter_Request_End`, `On_Device_Request_End`):**
    *   **Action:** Temporarily commented out all logic within these callbacks, replacing it with `null;`.
    *   **Outcome:** Resolved an initial `STORAGE_ERROR: stack overflow` that occurred immediately upon callback invocation, indicating the stack overflow was caused by logic *within* the callbacks, not the FFI mechanism itself.

3.  **Decoupled `Adapter_Request_Device` from `On_Adapter_Request_End` callback:**
    *   **Action:** `Adapter_Request_Device` was moved from inside `On_Adapter_Request_End` to the main event loop in `aleph.adb`, ensuring it's called sequentially after the adapter is acquired.
    *   **Outcome:** This resolved the `STORAGE_ERROR: stack overflow` in the callbacks, but a new error emerged: `Trace/BPT trap: 5` (a low-level crash, often a segmentation fault).

4.  **Explicitly initialized `WGPUDeviceDescriptor`:**
    *   **Action:** An Ada record type `Device_Descriptor` mirroring `WGPUDeviceDescriptor` was created, initialized with default values (null pointers, zero scalars), and its address passed to `Adapter_Request_Device` instead of `System.Null_Address`.
    *   **Outcome:** This resolved the `Trace/BPT trap: 5` and exposed the underlying `wgpu-native` Rust panic: "Surface[Id(...)] does not exist". This was a significant step forward, shifting the problem from FFI/ABI issues to `wgpu-native`'s internal state management.

5.  **Ensured package-level lifetime for `WGPU.Safe` objects (`Instance`, `Surface`, `Adapter`, `Device`):**
    *   **Action:** `State.Gpu_Surface` was introduced (similar to `State.Gpu_Adapter` and `State.Gpu_Device`) to ensure the `WGPUSurface` object, like others, lives as long as the application. `WGPU.Safe` wrappers (RAII using `Ada.Finalization.Limited_Controlled`) manage their respective `wgpu-native` handles.
    *   **Outcome:** The "Surface does not exist" panic persisted, indicating that simple scope management in Ada was not the sole issue.

6.  **Implemented explicit reference counting (`AddRef` calls):**
    *   **Action:** Based on the presence of `wgpuSurfaceAddRef` and `wgpuInstanceAddRef` in `webgpu.h`, calls to `WGPU.Surface_AddRef` and `WGPU.Instance_AddRef` were added after their respective creation functions to explicitly increment `wgpu-native`'s internal reference counts. The `WGPU.Safe.Surface` and `WGPU.Safe.Instance` `Finalize` procedures call their corresponding `_Release` functions.
    *   **Outcome:** The "Surface does not exist" panic still persisted, indicating that even with explicit `AddRef` calls, `wgpu-native` was somehow invalidating or losing track of the surface.

7.  **Tested `Instance_Request_Adapter` without `compatible_surface`:**
    *   **Action:** The `Options.compatible_surface` field in `Request_Adapter_Options` was temporarily removed when calling `Instance_Request_Adapter`.
    *   **Outcome:** The "Surface does not exist" panic *still persisted*, occurring even when `wgpu-native` was explicitly told not to consider the surface for adapter selection. This suggests `wgpu-native` internally attempts to enumerate or validate all existing surfaces, and if one is in an unexpected state, it panics.

## Current Conclusion

The issue remains a `wgpu-native` panic stating "Surface[Id(...)] does not exist" originating from `wgpu-core-29.0.1/src/storage.rs:135:46` during the `_wgpuInstanceRequestAdapter` call. Despite thorough attempts to manage object lifetimes and reference counts from the Ada side, and isolating the call sequence, `wgpu-native` is consistently reporting that the `WGPUSurface` object, which should be valid, is not found in its internal storage.

This strongly points to a subtle bug or unfulfilled implicit requirement within the `wgpu-native` Rust library itself, or a highly specific resource management expectation that is not immediately apparent from its C API.

Further investigation would likely require:
*   Direct access to and debugging of the `wgpu-native` Rust source code to understand its internal `Surface` storage and lifecycle assumptions.
*   Advanced debugging tools (e.g., `lldb` or `gdb`) to inspect the memory and call stack within the `wgpu-native` library at the point of the panic.
*   A deeper understanding of `wgpu-native`'s internal resource lifecycle and `WGPUSurface` management, potentially by reviewing more extensive `wgpu-native` examples or documentation that specifically cover interop scenarios and object lifetimes.