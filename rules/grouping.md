# Grouping

> Provisional. Written from practice, not yet weathered.

- Four is four, or two times two; the abstraction decides.  
  The check is not the number. It is where the grouping comes from.
- Count at the joints the work already built.  
  A joint is a seam the material already has:  
  the comma in a sentence, a boundary of responsibility,  
  two items closer to each other than to the rest.  
  Remove it, and the two sides stop making sense.
- The bias runs both ways.  
  Forcing a fourth into three imposes a shape;  
  trimming a three to two, to look unbiased, imposes one too.
- In an odd count, find the pairs first.  
  Let the loose one choose the geometry, and keep it as the perspective.

Four, read as two times two. One exchange has two joints;
cut by direction or cut by part, and the pairs differ.

```mermaid
flowchart LR
    subgraph Request
        RqH["header"]
        RqB["body"]
    end
    subgraph Response
        RsH["header"]
        RsB["body"]
    end
    Request ~~~ Response
```

- The same geometry works in reverse.  
  A complex system, read by its joints, breaks into simpler entities;  
  the shape you found becomes the structure you build.

```mermaid
flowchart LR
    Tangled["one Handler<br/>parses · decides · stores"]
    Tangled -->|"read the Joints"| Handler
    subgraph Built
        direction LR
        Handler["handler<br/>speaks HTTP"] --> App["app<br/>speaks business"] --> Store["store<br/>speaks machine"]
    end
```

The pattern lives in [The Geometry of Grouping](../patterns/the-geometry-of-grouping.md).
