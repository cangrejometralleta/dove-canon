# Shapes

- The entity is never the DTO.  
  One shape arrives untrusted; the other holds the truth.
- Three shapes carry one record,  
  and each one answers to a different layer.

```text
StudentBody   the wire      untrusted, weak types
Student       the business  trusted, named types
StudentRow    the storage   trusted, table types
```

- Bind the wire shape, never the entity.  
  A framework that fills an entity from a body  
  hands the caller a setter for every column.
- The identity comes from the path or the store,  
  never from the body.  
  A client that can send an ID can overwrite a stranger.
- The weak shape holds strings where the strong shape holds types.  
  Promotion is the border, and it belongs to the core.
- One crossing each way, both named.  
  Build promotes, render demotes.
- A shape that serves two layers serves neither.  
  It grows the fields of both and the guarantees of one.

```java
// The before Binds the entity, so the wire reaches the table.
public Student create(@RequestBody @Valid Student student)
```

```go
// The Handler binds a wire shape and maps it into a business shape.
func (a Handler) readStudentBody(req transport.Request, id school.StudentID) (school.Student, error) {
	body, err := app.ReadJSONBody[wire.StudentBody](req)
	if err != nil {
		return school.Student{}, err
	}

	return buildStudentRecord(body, id), nil
}
```

The annotation saved four lines and spent the boundary.  
Both versions live in [examples/school](../examples/school),  
the before read in [BEFORE.md](../examples/school/BEFORE.md).
