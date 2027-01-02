# Translations

> Provisional. Written from practice, not yet weathered.

- A translation is the same document, read in another tongue.  
  The language changes the reading, never the identity.
- English keeps the bare name; the other adds its code.  
  `layers.md` and `layers.es.md`, side by side.
- Each pair links the other near the title.  
  A reader should not have to search.
- The README indexes each language in its own file.  
  `README.md` and `README.es.md`.
- A change of meaning edits both halves in one commit.  
  A pair that drifts is two documents, not one.
- A link stays inside its language.  
  English points to English; the `.es.md` points to its own.
- A rename moves both halves and every link to them.  
  A link into another repository is checked there, not here.

The check runs in one loop.  
Each English file may name its own pair, and no other `.es.md`.

```sh
for f in $(git ls-files '*.md' | grep -v '\.es\.md$'); do
  grep -Hn ']([^)]*\.es\.md' "$f" | grep -v "$(basename "$f" .md)\.es\.md"
done
```

Any line it prints is a pair already broken.
