package cmd

import (
	"math/big"
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"testing"

	"github.com/spf13/cobra"
	"github.com/spf13/pflag"
)

// Each integer flag of each command must read base 10. A flag that a pflag
// Int, Int32 or Int64 call declares reads "010" as 8 and fails here.
func TestIntegerFlagsReadBase10(t *testing.T) {
	isolateCLIEnv(t)
	cmdMu.Lock()
	defer cmdMu.Unlock()

	checked := 0
	var walk func(cmd *cobra.Command)
	walk = func(cmd *cobra.Command) {
		check := func(f *pflag.Flag) {
			if !regexp.MustCompile(`^u?int(8|16|32|64)?$`).MatchString(f.Value.Type()) {
				return
			}
			checked++
			defer resetFlagValue(f)
			if err := f.Value.Set("010"); err != nil || f.Value.String() != "10" {
				t.Errorf("%s --%s reads 010 as %s (err: %v), want 10; declare it with Var(newDecimal(...))", cmd.CommandPath(), f.Name, f.Value, err)
			}
			if err := f.Value.Set("0x10"); err == nil {
				t.Errorf("%s --%s accepts 0x10; declare it with Var(newDecimal(...))", cmd.CommandPath(), f.Name)
			}
		}
		cmd.LocalFlags().VisitAll(check)
		for _, child := range cmd.Commands() {
			walk(child)
		}
	}
	walk(rootCmd)
	if checked == 0 {
		t.Fatal("found no integer flags")
	}
}

func TestDecimalValueKeepsDefaultAndPflagType(t *testing.T) {
	flags := pflag.NewFlagSet("test", pflag.ContinueOnError)
	flags.Var(newDecimal(-1), "a", "")
	flags.Var(newDecimal[int32](20), "b", "")
	flags.Var(newDecimal[int64](30), "c", "")

	if def := flags.Lookup("a").DefValue; def != "-1" {
		t.Fatalf("default = %q, want -1", def)
	}
	a, errA := flags.GetInt("a")
	b, errB := flags.GetInt32("b")
	c, errC := flags.GetInt64("c")
	if errA != nil || errB != nil || errC != nil || a != -1 || b != 20 || c != 30 {
		t.Fatalf("got %d (%v), %d (%v), %d (%v), want -1, 20, 30", a, errA, b, errB, c, errC)
	}
}

func TestDecimalValueRejectsBadInput(t *testing.T) {
	for input, want := range map[string]string{
		"": "base-10", "abc": "base-10", "0x10": "base-10", "0b11": "base-10", "0o7": "base-10",
		"1_000": "base-10", " 1": "base-10", "1.5": "base-10",
		"2147483648": "out of range", "-2147483649": "out of range",
	} {
		v := newDecimal[int32](7)
		err := v.Set(input)
		if err == nil || !strings.Contains(err.Error(), want) {
			t.Errorf("Set(%q) error = %v, want it to contain %q", input, err, want)
		}
		if v.n != 7 {
			t.Errorf("Set(%q) changed the value to %d after an error", input, v.n)
		}
	}
}

// The value that the server gets is the number that the user typed.
func TestLeadingZeroFlagReachesRequestAsDecimal(t *testing.T) {
	isolateCLIEnv(t)
	var got string
	srv := fakeAPI(t, map[string]http.HandlerFunc{
		"GET /v1/workspaces/ws-1/agent-tryouts": func(w http.ResponseWriter, r *http.Request) {
			got = r.URL.Query().Get("limit")
			jsonHandler(http.StatusOK, map[string]any{"items": []any{}})(w, r)
		},
	})
	defer srv.Close()

	if err := executeCommand(t, []string{"tryout", "list", "--limit", "010", "-w", "ws-1", "--json"}, srv.URL); err != nil {
		t.Fatalf("tryout list: %v", err)
	}
	if got != "10" {
		t.Fatalf("limit = %q, want 10", got)
	}

	err := executeCommand(t, []string{"tryout", "list", "--limit", "0x10", "-w", "ws-1"}, srv.URL)
	assertExitCode(t, err, exitValidationError)
}

// Set accepts exactly the plain decimal integers that fit in the type.
func FuzzDecimalValue(f *testing.F) {
	for _, seed := range []string{"010", "0x10", "0b11", "-08", "+5", "1_0", "", "-", "2147483647", "2147483648", "99999999999999999999"} {
		f.Add(seed)
	}
	plain := regexp.MustCompile(`^[+-]?[0-9]+$`)
	f.Fuzz(func(t *testing.T, input string) {
		v := newDecimal[int32](0)
		err := v.Set(input)
		want, ok := new(big.Int), false
		if plain.MatchString(input) {
			want, ok = want.SetString(input, 10)
			ok = ok && want.IsInt64() && int64(int32(want.Int64())) == want.Int64()
		}
		if (err == nil) != ok {
			t.Fatalf("Set(%q) error = %v, want accepted = %t", input, err, ok)
		}
		if ok && v.String() != strconv.FormatInt(want.Int64(), 10) {
			t.Fatalf("Set(%q) = %s, want %s", input, v, want)
		}
	})
}
