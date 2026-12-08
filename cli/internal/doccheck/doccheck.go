// Package doccheck checks that agentclash commands shown in published
// content (blog posts, guides) exist in the real CLI command tree.
package doccheck

import (
	"errors"
	"fmt"
	"io"
	"strings"

	"github.com/spf13/cobra"
	"github.com/spf13/pflag"
)

// ExtractCommands returns every agentclash command line found inside
// bash, sh, shell or console fenced code blocks. A leading "$ " prompt is
// removed and lines ending in a backslash are joined with the next line.
func ExtractCommands(content string) []string {
	var (
		commands []string
		inShell  bool
		inFence  bool
		pending  string
	)
	for _, raw := range strings.Split(content, "\n") {
		line := strings.TrimSpace(raw)
		if strings.HasPrefix(line, "```") {
			if inFence {
				inFence, inShell, pending = false, false, ""
				continue
			}
			inFence = true
			lang := strings.ToLower(strings.TrimSpace(strings.TrimPrefix(line, "```")))
			inShell = lang == "bash" || lang == "sh" || lang == "shell" || lang == "console"
			continue
		}
		if !inShell {
			continue
		}
		if pending != "" {
			line = pending + " " + line
			pending = ""
		}
		if strings.HasSuffix(line, "\\") {
			pending = strings.TrimSpace(strings.TrimSuffix(line, "\\"))
			continue
		}
		line = strings.TrimPrefix(line, "$ ")
		for _, segment := range splitShellSegments(line) {
			fields := strings.Fields(segment)
			// Skip leading VAR=value environment assignments.
			for len(fields) > 0 && isEnvAssignment(fields[0]) {
				segment = strings.TrimSpace(strings.TrimPrefix(strings.TrimSpace(segment), fields[0]))
				fields = fields[1:]
			}
			if len(fields) > 0 && fields[0] == "agentclash" {
				commands = append(commands, segment)
			}
		}
	}
	return commands
}

// splitShellSegments splits line on unquoted &&, ||, ; and | so each
// command in a chain or pipeline is checked on its own. A # outside quotes
// starts a comment that runs to the end of the line. A $( ... ) command
// substitution, bare or inside double quotes, becomes its own segment, and
// the enclosing command sees the placeholder word substitutionPlaceholder in
// its place, so both ID=$(agentclash build create --json --query .id) and
// agentclash build get "$(cat id)" are checked. Unquoted ( ... ) subshell
// groups also split segments, and an unquoted backslash escapes the next
// character. A substitution or quote that spans several lines (without a
// trailing backslash) is not followed across lines; such a line is checked
// as if the substitution closed at the end of the line.
func splitShellSegments(line string) []string {
	type enclosing struct {
		text   string
		quote  byte
		groups int
	}
	var (
		segments []string
		current  strings.Builder
		quote    byte
		// groups counts open ( ... ) subshell groups at the current level.
		groups int
		// outer holds the enclosing command for each open $(.
		outer []enclosing
	)
	flush := func() {
		if s := strings.TrimSpace(current.String()); s != "" {
			segments = append(segments, s)
		}
		current.Reset()
	}
	closeSubstitution := func() {
		flush()
		last := outer[len(outer)-1]
		outer = outer[:len(outer)-1]
		current.WriteString(last.text)
		current.WriteString(substitutionPlaceholder)
		quote = last.quote
		groups = last.groups
	}
	for i := 0; i < len(line); i++ {
		c := line[i]
		switch {
		case c == '$' && quote != '\'' && i+1 < len(line) && line[i+1] == '(':
			outer = append(outer, enclosing{text: current.String(), quote: quote, groups: groups})
			current.Reset()
			quote = 0
			groups = 0
			i++
		case c == '\\' && quote == 0 && i+1 < len(line):
			current.WriteByte(c)
			i++
			current.WriteByte(line[i])
		case c == '(' && quote == 0:
			flush()
			groups++
		case c == ')' && quote == 0 && groups > 0:
			flush()
			groups--
		case c == ')' && quote == 0 && len(outer) > 0:
			closeSubstitution()
		case quote != 0:
			if c == quote {
				quote = 0
			} else if c == '\\' && quote == '"' && i+1 < len(line) {
				current.WriteByte(c)
				i++
				c = line[i]
			}
			current.WriteByte(c)
		case c == '\'' || c == '"':
			quote = c
			current.WriteByte(c)
		case c == '#' && (i == 0 || line[i-1] == ' ' || line[i-1] == '\t'):
			for len(outer) > 0 {
				closeSubstitution()
			}
			flush()
			return segments
		case c == ';' || c == '|' || c == '&':
			// && and || flush twice; the empty second segment is dropped.
			flush()
		default:
			current.WriteByte(c)
		}
	}
	for len(outer) > 0 {
		closeSubstitution()
	}
	flush()
	return segments
}

// substitutionPlaceholder stands in for a $( ... ) result inside the
// enclosing command. It is a number so that integer flags still parse.
const substitutionPlaceholder = "0"

func isEnvAssignment(word string) bool {
	name, _, ok := strings.Cut(word, "=")
	if !ok || name == "" {
		return false
	}
	for i := 0; i < len(name); i++ {
		c := name[i]
		if c != '_' && (c < 'A' || c > 'Z') && (c < 'a' || c > 'z') && (i == 0 || c < '0' || c > '9') {
			return false
		}
	}
	return true
}

// Tokenize splits a command line into words, honoring single and double
// quotes and backslash escapes inside double quotes.
func Tokenize(line string) ([]string, error) {
	var (
		tokens  []string
		current strings.Builder
		inWord  bool
		quote   byte
	)
	// Walk bytes, not runes: every special character is ASCII, and bytes keep
	// any invalid UTF-8 in the input exactly as written.
	for i := 0; i < len(line); i++ {
		c := line[i]
		switch {
		case quote == '\'':
			if c == '\'' {
				quote = 0
			} else {
				current.WriteByte(c)
			}
		case quote == '"':
			switch {
			case c == '"':
				quote = 0
			case c == '\\' && i+1 < len(line):
				i++
				current.WriteByte(line[i])
			default:
				current.WriteByte(c)
			}
		case c == '\'' || c == '"':
			quote = c
			inWord = true
		case c == ' ' || c == '\t':
			if inWord {
				tokens = append(tokens, current.String())
				current.Reset()
				inWord = false
			}
		default:
			current.WriteByte(c)
			inWord = true
		}
	}
	if quote != 0 {
		return nil, errors.New("unterminated quote")
	}
	if inWord {
		tokens = append(tokens, current.String())
	}
	return tokens, nil
}

// Check reports an error when line does not name a runnable command in the
// tree under root, or when its flags and arguments would not parse: unknown
// flags, values of the wrong type, missing values, required flags left out,
// or a positional-argument count the command rejects. Flags may come before,
// between or after subcommand names, as Cobra allows. Placeholders such as
// <run-id> count as positional arguments. Check parses a copy of each flag
// set, so it never changes the real command's flag values.
//
// Check does not run the command, so rules a command enforces inside its
// RunE (for example, two flags that cannot be combined) are not checked.
func Check(root *cobra.Command, line string) error {
	tokens, err := Tokenize(line)
	if err != nil {
		return err
	}
	if len(tokens) == 0 || tokens[0] != root.Name() {
		return fmt.Errorf("does not start with %q", root.Name())
	}

	cmd := root
	walking := true
	var rest []string
	for i := 1; i < len(tokens); i++ {
		tok := tokens[i]
		if tok == "--" {
			rest = append(rest, tokens[i:]...)
			break
		}
		if !isFlag(tok) {
			if walking {
				if child := findChild(cmd, tok); child != nil {
					cmd = child
					continue
				}
				walking = false
			}
			rest = append(rest, tok)
			continue
		}
		rest = append(rest, tok)
		// While still walking subcommand names, a flag's separate value must
		// not be mistaken for a subcommand name.
		if walking && takesSeparateValue(copyFlags(cmd), tok) && i+1 < len(tokens) {
			i++
			rest = append(rest, tokens[i])
		}
	}
	if cmd == root {
		return errors.New("names no subcommand")
	}
	if !cmd.Runnable() {
		return fmt.Errorf("%q is a command group, not a runnable command", cmd.CommandPath())
	}

	flags := copyFlags(cmd)
	if err := flags.Parse(rest); err != nil {
		return fmt.Errorf("%q: %w", cmd.CommandPath(), err)
	}
	var missing []string
	flags.VisitAll(func(f *pflag.Flag) {
		if req := f.Annotations[cobra.BashCompOneRequiredFlag]; len(req) > 0 && req[0] == "true" && !f.Changed {
			missing = append(missing, "--"+f.Name)
		}
	})
	if len(missing) > 0 {
		return fmt.Errorf("%q: required flag(s) not set: %s", cmd.CommandPath(), strings.Join(missing, ", "))
	}
	if cmd.Args != nil {
		if err := cmd.Args(cmd, flags.Args()); err != nil {
			return fmt.Errorf("%q: %w", cmd.CommandPath(), err)
		}
	}
	return nil
}

func isFlag(tok string) bool {
	return strings.HasPrefix(tok, "-") && tok != "-"
}

func findChild(cmd *cobra.Command, name string) *cobra.Command {
	for _, child := range cmd.Commands() {
		if child.Name() == name || child.HasAlias(name) {
			return child
		}
	}
	return nil
}

// takesSeparateValue reports whether tok is a known flag whose value is the
// next token (--name value or -o value, but not --name=value or -ovalue).
func takesSeparateValue(flags *pflag.FlagSet, tok string) bool {
	var flag *pflag.Flag
	if strings.HasPrefix(tok, "--") {
		name := strings.TrimPrefix(tok, "--")
		if strings.Contains(name, "=") {
			return false
		}
		flag = flags.Lookup(name)
	} else {
		if len(tok) != 2 {
			return false
		}
		flag = flags.ShorthandLookup(tok[1:])
	}
	return flag != nil && flag.NoOptDefVal == ""
}

// copyFlags returns a new flag set with the same names, shorthands, types,
// no-value defaults and annotations as every flag cmd accepts (its own and
// inherited ones), but with fresh values, so parsing it leaves cmd alone.
func copyFlags(cmd *cobra.Command) *pflag.FlagSet {
	flags := pflag.NewFlagSet(cmd.CommandPath(), pflag.ContinueOnError)
	flags.SetOutput(io.Discard)
	flags.SetNormalizeFunc(cmd.GlobalNormalizationFunc())
	add := func(f *pflag.Flag) {
		if flags.Lookup(f.Name) != nil {
			return
		}
		copied := flags.VarPF(freshValue(f.Value.Type()), f.Name, f.Shorthand, f.Usage)
		copied.NoOptDefVal = f.NoOptDefVal
		copied.Annotations = f.Annotations
	}
	cmd.Flags().VisitAll(add)
	cmd.InheritedFlags().VisitAll(add)
	return flags
}

// freshValue returns a zero value of the named pflag type. Types it does not
// know are treated as strings, which accept any value.
func freshValue(typ string) pflag.Value {
	tmp := pflag.NewFlagSet("tmp", pflag.ContinueOnError)
	switch typ {
	case "bool":
		tmp.Bool("v", false, "")
	case "int":
		tmp.Int("v", 0, "")
	case "int64":
		tmp.Int64("v", 0, "")
	case "uint":
		tmp.Uint("v", 0, "")
	case "float64":
		tmp.Float64("v", 0, "")
	case "duration":
		tmp.Duration("v", 0, "")
	case "count":
		tmp.Count("v", "")
	case "stringSlice":
		tmp.StringSlice("v", nil, "")
	case "stringArray":
		tmp.StringArray("v", nil, "")
	default:
		tmp.String("v", "", "")
	}
	return tmp.Lookup("v").Value
}
