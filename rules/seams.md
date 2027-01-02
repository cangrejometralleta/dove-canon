# Seams

- Break where the grammar bends.  
  A sentence shows its own joints: a conjunction, a comma, a preposition.
- Never break inside a unit that reads as one.  
  An article holds its noun.
- Symmetry is not the cause.  
  A joint near the middle just happens to land there.
- Among the legal joints, choose by meaning.  
  A short line emphasises.
- Go has the same joints:  
  && and ||, the comma in a list, the dot in a chain.
- Better than breaking a long expression, name its parts.  
  A named condition documents while it breaks.

```go
// CheckOrderRecord Names each Condition, then reads them together.
// The break is not in the expression, it is in the Vocabulary.
func CheckOrderRecord(o Order) bool {
	identified := o.ID != ""
	assigned := o.MemberID != ""
	filled := len(o.Items) > 0

	return identified && assigned && filled
}
```

Three conditions, three names, one return.  
The chain in [store_gorm.go](../examples/school/go/store/store_gorm.go)  
Breaks at the dot for the same reason.
