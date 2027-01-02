# Structure

- Three-line functions  
  are the ideal size target.
- Three lines means three beats, not three newlines.  
  A beat is one thought:  
  receive, transform and return.
- A language with explicit errors spends newlines.  
  Count the thoughts instead.
- One unit owns one concern.  
  A function does one thing.
- More lines signal a missing abstraction layer.
- When the body earns more lines,  
  group them into three,  
  one blank line between each section.
- Three sections read like three lines.  
  The rhythm survives.

```go
// ShowStudentRecord Spends thirteen lines on three beats.
// Receive the path, read the service, return the wire view.
// The errors Cost lines, they never cost thoughts.
func (a Handler) ShowStudentRecord(req transport.Request) (any, error) {
	id, err := app.ReadPathNumber(req)
	if err != nil {
		return nil, err
	}

	student, err := a.School.ReadStudent(school.StudentID(id))
	if err != nil {
		return nil, err
	}

	return renderStudentView(student), nil
}
```

Count the beats and you get three.

Count the newlines and you get thirteen.

Only one of those numbers means anything.
