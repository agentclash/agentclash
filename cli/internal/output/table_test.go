package output

import (
	"bytes"
	"regexp"
	"strings"
	"testing"

	"github.com/fatih/color"
)

func TestRenderTableFormatsColumns(t *testing.T) {
	var buf bytes.Buffer
	cols := []Column{{Header: "ID"}, {Header: "Name"}, {Header: "Status"}}
	rows := [][]string{
		{"1", "Alice", "active"},
		{"2", "Bob", "archived"},
	}

	RenderTable(&buf, cols, rows)
	output := buf.String()
	lines := strings.Split(strings.TrimSpace(output), "\n")

	if len(lines) != 3 {
		t.Fatalf("expected 3 lines (header + 2 rows), got %d:\n%s", len(lines), output)
	}

	// Header should be uppercase.
	if !strings.Contains(lines[0], "ID") {
		t.Fatalf("header should contain 'ID', got: %s", lines[0])
	}
	if !strings.Contains(lines[0], "NAME") {
		t.Fatalf("header should contain 'NAME', got: %s", lines[0])
	}
	if !strings.Contains(lines[0], "STATUS") {
		t.Fatalf("header should contain 'STATUS', got: %s", lines[0])
	}
}

func TestRenderTableAlignColumns(t *testing.T) {
	var buf bytes.Buffer
	cols := []Column{{Header: "Short"}, {Header: "Long Column"}}
	rows := [][]string{
		{"a", "x"},
		{"bb", "yy"},
	}

	RenderTable(&buf, cols, rows)
	output := buf.String()
	lines := strings.Split(strings.TrimSpace(output), "\n")

	// All lines should have consistent column alignment.
	// The "SHORT" header and "a"/"bb" values should be padded to the same width.
	headerParts := strings.Fields(lines[0])
	if headerParts[0] != "SHORT" {
		t.Fatalf("first header = %q, want 'SHORT'", headerParts[0])
	}
}

func TestRenderTableHandlesEmptyColumns(t *testing.T) {
	var buf bytes.Buffer
	RenderTable(&buf, []Column{}, nil)
	if buf.Len() != 0 {
		t.Fatalf("empty columns should produce no output, got:\n%s", buf.String())
	}
}

func TestRenderTableHandlesMissingCells(t *testing.T) {
	var buf bytes.Buffer
	cols := []Column{{Header: "A"}, {Header: "B"}, {Header: "C"}}
	rows := [][]string{
		{"1", "2"}, // Missing third cell
		{"x"},      // Missing second and third
	}

	RenderTable(&buf, cols, rows)
	output := buf.String()
	lines := strings.Split(strings.TrimSpace(output), "\n")

	if len(lines) != 3 {
		t.Fatalf("expected 3 lines, got %d:\n%s", len(lines), output)
	}
	// Should not panic — missing cells rendered as empty.
}

func setColor(t *testing.T, enabled bool) {
	t.Helper()
	previous := color.NoColor
	color.NoColor = !enabled
	t.Cleanup(func() { color.NoColor = previous })
}

func TestTableAndDetailKeepServerTextOnOneLine(t *testing.T) {
	setColor(t, false)
	const value = "https://a.test/abc\nURL:\thttps://b.test\x1b[2J"
	const want = "https://a.test/abc URL: https://b.test[2J"
	for name, render := range map[string]func(*bytes.Buffer){
		"table": func(buf *bytes.Buffer) {
			RenderTable(buf, []Column{{Header: "URL"}, {Header: "ID"}}, [][]string{{value, "1"}})
		},
		"bordered table": func(buf *bytes.Buffer) {
			RenderBorderedTable(buf, []Column{{Header: "URL"}, {Header: "ID"}}, [][]string{{value, "1"}})
		},
		"detail value": func(buf *bytes.Buffer) {
			(&Formatter{writer: buf}).PrintDetail("URL", value)
		},
		"detail key": func(buf *bytes.Buffer) {
			(&Formatter{writer: buf}).PrintDetail(value, "1")
		},
	} {
		t.Run(name, func(t *testing.T) {
			var buf bytes.Buffer
			render(&buf)
			lines := 0
			for _, line := range strings.Split(buf.String(), "\n") {
				if strings.Contains(line, "b.test") {
					lines++
					if !strings.Contains(line, want) {
						t.Errorf("line = %q, want %q", line, want)
					}
				}
			}
			if lines != 1 || strings.ContainsAny(buf.String(), "\t\x1b") {
				t.Errorf("output = %q, want the value on one line with no control bytes", buf.String())
			}
		})
	}
}

func TestRenderTableDoesNotChangeRowsAndUsesCleanWidth(t *testing.T) {
	setColor(t, false)
	rows := [][]string{{"a\x1b\x1b\x1b\x1b", "x"}, {"bb", "y"}}
	var buf bytes.Buffer
	RenderTable(&buf, []Column{{Header: "A"}, {Header: "B"}}, rows)
	if want := "A   B\na   x\nbb  y\n"; buf.String() != want {
		t.Errorf("table = %q, want %q", buf.String(), want)
	}
	if rows[0][0] != "a\x1b\x1b\x1b\x1b" {
		t.Errorf("RenderTable changed the rows of the caller: %q", rows)
	}
}

func TestSanitizeCellKeepsCLIColors(t *testing.T) {
	setColor(t, true)
	// Do not use Green and the others here: with NO_COLOR they add no color.
	paintWith := func(attribute color.Attribute) func(...any) string {
		c := color.New(attribute)
		c.EnableColor()
		return c.SprintFunc()
	}
	red := paintWith(color.FgRed)
	for _, attribute := range []color.Attribute{
		color.FgGreen, color.FgRed, color.FgYellow, color.FgCyan, color.Bold, color.Faint, color.FgMagenta,
	} {
		paint := paintWith(attribute)
		if !strings.HasPrefix(paint("x"), "\x1b[") {
			t.Fatalf("attribute %d added no color", attribute)
		}
		painted := "a " + paint("active") + " b " + paint("x")
		if got := sanitizeCell(painted); got != painted {
			t.Errorf("sanitizeCell(%q) = %q, want no change", painted, got)
		}
		if got, want := sanitizeCell(paint("a\nb")), paint("a b"); got != want {
			t.Errorf("sanitizeCell = %q, want %q", got, want)
		}
	}
	for value, want := range map[string]string{
		"\x1b[31mno reset":             "[31mno reset",
		"\x1b[5mblink\x1b[0m":          "[5mblink[0m",
		"\x1b[2J" + red("a\x1b[Hb"):    "[2J[31ma[Hb[0m",
		"\x1b]8;;https://b.test\x07go": "]8;;https://b.testgo",
	} {
		if got := sanitizeCell(value); got != want {
			t.Errorf("sanitizeCell(%q) = %q, want %q", value, got, want)
		}
	}
}

func FuzzSanitizeCell(f *testing.F) {
	for _, seed := range []string{"", "a\nb\tc", "\x1b[32mactive\x1b[0m", "\x1b[1m\x1b[2J\x1b[22m", "\x1b[31m\x1b[31mx\x1b[0m"} {
		f.Add(seed, true)
		f.Add(seed, false)
	}
	span := regexp.MustCompile("\x1b\\[(1|2|3[1-6])m[^\x1b]*\x1b\\[(0|22)m")
	f.Fuzz(func(t *testing.T, value string, colors bool) {
		setColor(t, colors)
		got := sanitizeCell(value)
		if colors {
			got = span.ReplaceAllString(got, "")
		}
		for _, r := range got {
			if r < 0x20 || r == 0x7f {
				t.Fatalf("sanitizeCell(%q) keeps control byte %#x in %q", value, r, got)
			}
		}
		if again := sanitizeCell(sanitizeCell(value)); again != sanitizeCell(value) {
			t.Fatalf("sanitizeCell(%q) is not stable: %q", value, again)
		}
	})
}
