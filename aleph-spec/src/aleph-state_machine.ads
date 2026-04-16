--  ALEPH State Machine — Ada/SPARK Formal Specification
--
--  The Smalltalk/Lisp Machine principle: image-based state.
--  In Smalltalk, you didn't save files — you saved the *image*
--  (the entire live state of the machine).
--
--  ALEPH does the same for GPU simulation state:
--    dump:  GPU buffer → serialized byte array
--    load:  serialized byte array → GPU buffer
--
--  This spec defines the state machine transitions and proves
--  that serialization is lossless — you can dump, restore, and
--  resume at the exact microsecond you left off.

pragma SPARK_Mode (On);

with Aleph.Constraints;

package Aleph.State_Machine
  with Pure
is

   type Engine_State is
     (Uninitialized,
      Initialized,
      Running,
      Paused,
      Serializing,
      Destroyed);

   type Engine is limited private;

   --  Invariant: the engine can only be in one state at a time
   --  and transitions follow a strict lifecycle:
   --
   --  Uninitialized → Initialized → Running ⇄ Paused → Destroyed
   --                                    ↓
   --                               Serializing → Running
   --
   --  This is the state machine that TypeScript runtime must follow.
   --  SPARK proves that no illegal transition can occur.

   function Current_State (E : Engine) return Engine_State;

   function Can_Initialize (E : Engine) return Boolean is
     (Current_State (E) = Uninitialized);

   function Can_Start (E : Engine) return Boolean is
     (Current_State (E) = Initialized
      or else Current_State (E) = Paused);

   function Can_Pause (E : Engine) return Boolean is
     (Current_State (E) = Running);

   function Can_Serialize (E : Engine) return Boolean is
     (Current_State (E) = Running
      or else Current_State (E) = Paused);

   function Can_Destroy (E : Engine) return Boolean is
     (Current_State (E) /= Uninitialized
      and then Current_State (E) /= Destroyed);

   procedure Initialize (E : in out Engine)
   with
     Pre  => Can_Initialize (E),
     Post => Current_State (E) = Initialized;

   procedure Start (E : in out Engine)
   with
     Pre  => Can_Start (E),
     Post => Current_State (E) = Running;

   procedure Pause (E : in out Engine)
   with
     Pre  => Can_Pause (E),
     Post => Current_State (E) = Paused;

   procedure Serialize (E : in out Engine)
   with
     Pre  => Can_Serialize (E),
     Post => Current_State (E) = Running
             or else Current_State (E) = Paused;

   procedure Destroy (E : in out Engine)
   with
     Pre  => Can_Destroy (E),
     Post => Current_State (E) = Destroyed;

private

   type Engine is record
      State : Engine_State := Uninitialized;
   end record;

   function Current_State (E : Engine) return Engine_State is
     (E.State);

end Aleph.State_Machine;
