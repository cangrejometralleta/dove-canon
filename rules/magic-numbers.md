# Magic Numbers

> Provisional. Written from practice, not yet weathered.

- A number with a meaning carries a name.  
  The index counts; the name explains.
- `400` says where it fell in a list someone else wrote.  
  `HTTP_BAD_REQUEST` says what happened.
- Look for the name before you write one.  
  A vendor already named it, almost always.

```java
// The literal Costs a reader one lookup, every time.
return new Fault(409, reason);

// The JDK already Named it.
return new Fault(HTTP_CONFLICT, reason);
```

- Take the name from the narrowest source that owns it.  
  The standard library first, the framework second,  
  and your own constant only when neither knows.
- A constant in the core must not drag a vendor in.  
  `java.net.HttpURLConnection` Costs nothing.  
  `org.springframework.http.HttpStatus` Costs the boundary.
- The exceptions are the numbers that mean themselves.  
  Zero, one, the index in a loop.  
  A weight table keeps its digits and names the table.
- Two literals with one meaning are one missing name.  
  Find the second occurrence and the name writes itself.

The test is mechanical.  
Read the literal alone, out of its line.  
If it cannot say what it means, it wants a name.
