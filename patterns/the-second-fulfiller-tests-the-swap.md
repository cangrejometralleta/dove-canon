# The Second Fulfiller Tests the Swap

A contract with one fulfiller describes one working implementation.
It says nothing about another taking its place.

Run the same contract suite against each adapter.
When two independent adapters pass it, the tested behavior travels across
the boundary.

A contract cannot prove what it does not observe.
A passing pair supports a swap only for the cases the suite covers.

- Keep the suite independent of each adapter.
- Run the same suite against every fulfiller.
- Treat failures and behavior outside the contract separately.

In this repository, the shared
[adapter suite](../examples/school/go/serving/adaptertest/adaptertest.go)
runs against [Stdlib](../examples/school/go/serving/stdlib_test.go),
[Chi](../examples/school/go/serving/chiserver/chi_test.go) and
[Gin](../examples/school/go/serving/ginserver/gin_test.go).

The contract belongs to the core; each adapter fulfils it.
See [Providers](../rules/providers.md) and [Layers](../rules/layers.md).
