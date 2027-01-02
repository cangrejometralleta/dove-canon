# Layers

> Provisional. Written from practice, not yet weathered.

- The core names no vendor and no socket.  
  It compiles against the language, and against nothing else.
- Let the compiler hold the boundary.  
  A package the core cannot import  
  is stronger than a rule the core agrees to follow.
- The shapes the layers speak in import nothing.  
  Everything can depend on them, and nothing couples through them.
- A handler answers with a value, or it fails.  
  It builds no reply and names no status.
- The route declares the happy status.  
  Read the table and you know the service.
- Validation of form is not validation of meaning.  
  A broken path belongs to the application;  
  an age below the floor belongs to the business.
- The caller was named before the story started.  
  A handler reads the caller and trusts it.
- Adapters hold every vendor, and one place composes them.  
  Swapping one edits its adapter and the composition.
- A package is earned by what it does, never by its length.  
  Files split the reading; packages split the dependencies.  
  The tests move with the responsibility they prove.

```text
transport   the Shapes; imports nothing
core        the Business; no HTTP, no driver
app         services, Store Ports, crossing, form, caller
handler     the Script
adapters    THE ONLY PACKAGES THAT NAME A VENDOR
```

The check runs in one command.  
`go list -deps ./school`, or a grep for the import.  
A vendor in the answer is a boundary already crossed.
