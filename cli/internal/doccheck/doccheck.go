// Package doccheck checks that agentclash commands shown in published
// content (blog posts, guides) exist in the real CLI command tree.
package doccheck

import (
	"errors"
	"fmt"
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
		if line == "agentclash" || strings.HasPrefix(line, "agentclash ") {
			commands = append(commands, line)
		}
	}
	return commands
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
// tree under root, uses a flag that command does not define, or passes a
// number of positional arguments the command rejects. Placeholders such as
// <run-id> count as positional arguments.
func Check(root *cobra.Command, line string) error {
	tokens, err := Tokenize(line)
	if err != nil {
		return err
	}
	if len(tokens) == 0 || tokens[0] != root.Name() {
		return fmt.Errorf("does not start with %q", root.Name())
	}

	cmd := root
	i := 1
	for ; i < len(tokens); i++ {
		next := findChild(cmd, tokens[i])
		if next == nil {
			break
		}
		cmd = next
	}
	if cmd == root {
		return errors.New("names no subcommand")
	}
	if !cmd.Runnable() {
		return fmt.Errorf("%q is a command group, not a runnable command", cmd.CommandPath())
	}

	var positional []string
	for ; i < len(tokens); i++ {
		tok := tokens[i]
		if tok == "--" {
			positional = append(positional, tokens[i+1:]...)
			break
		}
		if !strings.HasPrefix(tok, "-") || tok == "-" {
			positional = append(positional, tok)
			continue
		}
		consumesNext, err := checkFlag(cmd, tok)
		if err != nil {
			return err
		}
		if consumesNext {
			if i+1 >= len(tokens) {
				return fmt.Errorf("flag %s needs a value", tok)
			}
			i++
		}
	}

	if cmd.Args != nil {
		if err := cmd.Args(cmd, positional); err != nil {
			return fmt.Errorf("%q: %w", cmd.CommandPath(), err)
		}
	}
	return nil
}

func findChild(cmd *cobra.Command, name string) *cobra.Command {
	for _, child := range cmd.Commands() {
		if child.Name() == name || child.HasAlias(name) {
			return child
		}
	}
	return nil
}

// checkFlag validates one flag token and reports whether the following
// token is the flag's value.
func checkFlag(cmd *cobra.Command, tok string) (bool, error) {
	flags := pflag.NewFlagSet(cmd.Name(), pflag.ContinueOnError)
	flags.AddFlagSet(cmd.Flags())
	flags.AddFlagSet(cmd.InheritedFlags())

	if strings.HasPrefix(tok, "--") {
		name, _, hasValue := strings.Cut(strings.TrimPrefix(tok, "--"), "=")
		flag := flags.Lookup(name)
		if flag == nil {
			return false, fmt.Errorf("%q has no flag --%s", cmd.CommandPath(), name)
		}
		return !hasValue && flag.NoOptDefVal == "", nil
	}

	short := strings.TrimPrefix(tok, "-")
	if len(short) != 1 {
		return false, fmt.Errorf("unsupported short flag form %q", tok)
	}
	flag := flags.ShorthandLookup(short)
	if flag == nil {
		return false, fmt.Errorf("%q has no flag -%s", cmd.CommandPath(), short)
	}
	return flag.NoOptDefVal == "", nil
}
