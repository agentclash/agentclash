package challengepack_test

import (
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/agentclash/agentclash/runtime/challengepack"
)

// The catalog rows come from the pack files, so the README cannot drift from
// them. When this test fails, paste the table that it prints.
func TestExamplePacks_ReadmeCatalogMatchesPacks(t *testing.T) {
	paths, err := filepath.Glob(repoRelative(t, "examples/challenge-packs/*.yaml"))
	if err != nil {
		t.Fatal(err)
	}
	if len(paths) == 0 {
		t.Fatal("no example packs found")
	}
	var table strings.Builder
	table.WriteString("| Pack | File | Family | Description |\n| --- | --- | --- | --- |\n")
	for _, path := range paths {
		data, err := os.ReadFile(path)
		if err != nil {
			t.Fatal(err)
		}
		bundle, err := challengepack.ParseYAML(data)
		if err != nil {
			t.Fatalf("%s: %v", filepath.Base(path), err)
		}
		if bundle.Pack.Description == nil {
			t.Fatalf("%s: pack.description is required for the catalog", filepath.Base(path))
		}
		// The catalog shows the first sentence of the description.
		summary, _, _ := strings.Cut(strings.Join(strings.Fields(*bundle.Pack.Description), " "), ". ")
		fmt.Fprintf(&table, "| %s | [`%[2]s`](%[2]s) | %s | %s. |\n",
			bundle.Pack.Name, filepath.Base(path), bundle.Pack.Family, strings.TrimSuffix(summary, "."))
	}

	readme, err := os.ReadFile(repoRelative(t, "examples/challenge-packs/README.md"))
	if err != nil {
		t.Fatal(err)
	}
	_, rest, found := strings.Cut(string(readme), "<!-- catalog:start -->\n")
	got, _, closed := strings.Cut(rest, "<!-- catalog:end -->")
	if !found || !closed {
		t.Fatal("examples/challenge-packs/README.md has no catalog markers")
	}
	if got != table.String() {
		t.Error("the catalog in examples/challenge-packs/README.md is out of date; replace it with the table printed here")
		fmt.Print(table.String()) // t.Error indents each line, which breaks the paste.
	}

	rootReadme, err := os.ReadFile(repoRelative(t, "README.md"))
	if err != nil {
		t.Fatal(err)
	}
	if want := fmt.Sprintf("(%d included)", len(paths)); !strings.Contains(string(rootReadme), want) {
		t.Errorf("README.md does not say %q", want)
	}
}
