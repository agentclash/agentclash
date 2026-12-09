package cmd

import (
	"fmt"
	"os"
	"strings"

	"github.com/agentclash/agentclash/cli/internal/auth"
	"github.com/agentclash/agentclash/cli/internal/output"
	"github.com/spf13/cobra"
)

var flagDevice bool
var flagForceLogin bool
var flagTokenName string

func init() {
	rootCmd.AddCommand(authCmd)
	authCmd.AddCommand(authLoginCmd)
	authCmd.AddCommand(authLogoutCmd)
	authCmd.AddCommand(authStatusCmd)
	authCmd.AddCommand(authTokensCmd)
	authTokensCmd.AddCommand(authTokensCreateCmd)
	authTokensCmd.AddCommand(authTokensListCmd)
	authTokensCmd.AddCommand(authTokensRevokeCmd)

	authLoginCmd.Flags().BoolVar(&flagDevice, "device", false, "Print the verification URL instead of opening the browser automatically")
	authLoginCmd.Flags().BoolVar(&flagForceLogin, "force", false, "Start a new browser login even if existing credentials are valid")

	authTokensCreateCmd.Flags().StringVar(&flagTokenName, "name", "", "Label for the token, shown by auth tokens list (the server uses \"CLI Token\" when empty)")
}

var authCmd = &cobra.Command{
	Use:   "auth",
	Short: "Manage authentication",
}

var authLoginCmd = &cobra.Command{
	Use:   "login",
	Short: "Log in to AgentClash",
	Long: `Log in to your AgentClash account by verifying the login in your browser.

The CLI prints a verification link, opens it in your default browser when possible,
and waits for you to approve the login in your AgentClash instance.

For headless or remote shells, pass --device to print the link without auto-opening.
Pass --force to create a fresh CLI token even when you are already logged in.
For CI/CD, set the AGENTCLASH_TOKEN environment variable instead; create a
token for it with "agentclash auth tokens create --name <label>".`,
	RunE: func(cmd *cobra.Command, args []string) error {
		rc := GetRunContext(cmd)

		envTokenSet := os.Getenv("AGENTCLASH_TOKEN") != ""
		if !flagForceLogin && rc.Client.Token() != "" {
			result, err := auth.ValidateToken(cmd.Context(), rc.Client)
			if err == nil {
				if rc.Output.IsStructured() {
					return rc.Output.PrintRaw(map[string]string{
						"status":  "already_authenticated",
						"source":  authSource(envTokenSet),
						"user_id": result.UserID,
						"email":   result.Email,
					})
				}

				name := loginIdentityLabel(result)
				if envTokenSet {
					rc.Output.PrintSuccess(fmt.Sprintf("Already logged in as %s using AGENTCLASH_TOKEN", name))
				} else {
					rc.Output.PrintSuccess(fmt.Sprintf("Already logged in as %s", name))
				}
				return nil
			}
			if envTokenSet {
				return fmt.Errorf("AGENTCLASH_TOKEN is set but could not be validated: %w", err)
			}
			rc.Output.PrintWarning("Stored credentials are invalid; starting a new browser login.")
		}

		// Everything past this point is the browser device flow, which a
		// non-interactive/headless context can never complete — fail fast no
		// matter how we got here (no credential, invalid stored credential, or
		// --force explicitly requesting a fresh browser login).
		if nonInteractiveMode() {
			nextStep := "Set AGENTCLASH_TOKEN to a CLI token (a logged-in user creates one with `agentclash auth tokens create`), or run `agentclash auth login` in an interactive terminal."
			if flagForceLogin && rc.Client.Token() != "" {
				nextStep = "Drop --force to reuse the existing credential, or run `agentclash auth login --force` in an interactive terminal."
			}
			return &cliError{
				Code:     "interactive_input_required",
				Message:  "browser login needs an interactive terminal; set AGENTCLASH_TOKEN for headless or CI use",
				Details:  map[string]any{"env": "AGENTCLASH_TOKEN"},
				NextStep: nextStep,
			}
		}

		autoOpen := !flagDevice && auth.CanOpenBrowser()
		result, token, err := auth.VerificationLogin(cmd.Context(), rc.Client, autoOpen)
		if err != nil {
			return err
		}

		creds := auth.Credentials{
			Token:  token,
			UserID: result.UserID,
			Email:  result.Email,
		}
		if err := auth.SaveCredentials(creds); err != nil {
			return fmt.Errorf("saving credentials: %w", err)
		}
		if envTokenSet {
			rc.Output.PrintWarning("Saved new credentials, but AGENTCLASH_TOKEN is still set and will take precedence.")
		}

		if rc.Output.IsStructured() {
			return rc.Output.PrintRaw(map[string]string{
				"user_id": result.UserID,
				"email":   result.Email,
			})
		}

		name := loginIdentityLabel(result)
		rc.Output.PrintSuccess(fmt.Sprintf("Logged in as %s", name))
		return nil
	},
}

func loginIdentityLabel(result *auth.LoginResult) string {
	if result == nil {
		return "authenticated user"
	}
	for _, candidate := range []string{result.Display, result.Email, result.UserID} {
		if value := strings.TrimSpace(candidate); value != "" {
			return value
		}
	}
	return "authenticated user"
}

func authSource(envTokenSet bool) string {
	if envTokenSet {
		return "env"
	}
	return "credentials"
}

var authLogoutCmd = &cobra.Command{
	Use:   "logout",
	Short: "Log out and remove stored credentials",
	RunE: func(cmd *cobra.Command, args []string) error {
		rc := GetRunContext(cmd)
		if err := auth.DeleteCredentials(); err != nil {
			return err
		}
		rc.Output.PrintSuccess("Logged out successfully")
		return nil
	},
}

var authStatusCmd = &cobra.Command{
	Use:   "status",
	Short: "Show current authentication status",
	RunE: func(cmd *cobra.Command, args []string) error {
		rc := GetRunContext(cmd)

		resp, err := rc.Client.Get(cmd.Context(), "/v1/auth/session", nil)
		if err != nil {
			return fmt.Errorf("checking auth: %w", err)
		}
		if apiErr := resp.ParseError(); apiErr != nil {
			// In structured mode, return the API error directly so the JSON
			// envelope carries the real auth code (e.g. 401/unauthorized) and a
			// next_step — never a stray prose line on stderr alongside the JSON.
			if rc.Output.IsStructured() {
				return apiErr
			}
			rc.Output.PrintError("Not logged in. Run 'agentclash auth login' to authenticate.")
			// Silent: the human-readable message is already printed above.
			return &ExitCodeError{Code: 1}
		}

		var session map[string]any
		if err := resp.DecodeJSON(&session); err != nil {
			return err
		}

		if rc.Output.IsStructured() {
			return rc.Output.PrintRaw(session)
		}

		rc.Output.PrintDetail("User ID", str(session["user_id"]))
		if email, ok := session["email"].(string); ok && email != "" {
			rc.Output.PrintDetail("Email", email)
		}
		if name, ok := session["display_name"].(string); ok && name != "" {
			rc.Output.PrintDetail("Display Name", name)
		}
		if orgs, ok := session["organization_memberships"].([]any); ok {
			rc.Output.PrintDetail("Organizations", fmt.Sprintf("%d membership(s)", len(orgs)))
		}
		if wss, ok := session["workspace_memberships"].([]any); ok {
			rc.Output.PrintDetail("Workspaces", fmt.Sprintf("%d membership(s)", len(wss)))
		}
		return nil
	},
}

var authTokensCmd = &cobra.Command{
	Use:   "tokens",
	Short: "Manage CLI access tokens",
}

var authTokensCreateCmd = &cobra.Command{
	Use:   "create",
	Short: "Create a CLI token for CI or another machine",
	Long: `Create a long-lived CLI token owned by the logged-in user.

The raw token is returned once and cannot be shown again. In the default
output mode the command prints only the token on stdout, so it can be piped
into a secret store; the token ID and name go to stderr. Pass --output table
in pipelines so a saved "output: json" config cannot change that. Use --json
to get the full response (id, token, name, created_at).

Set the token as AGENTCLASH_TOKEN where the CLI runs. It acts as you, with
your organization and workspace access. Revoke it with
"agentclash auth tokens revoke <token-id>".`,
	Example: `  agentclash auth tokens create --name github-actions
  agentclash auth tokens create --name github-actions --output table | gh secret set AGENTCLASH_TOKEN
  agentclash auth tokens create --name ci --json`,
	Args: cobra.NoArgs,
	RunE: func(cmd *cobra.Command, args []string) error {
		rc := GetRunContext(cmd)

		body := map[string]string{"name": strings.TrimSpace(flagTokenName)}
		resp, err := rc.Client.Post(cmd.Context(), "/v1/cli-auth/tokens", body)
		if err != nil {
			return err
		}
		if apiErr := resp.ParseError(); apiErr != nil {
			return apiErr
		}

		var result map[string]any
		if err := resp.DecodeJSON(&result); err != nil {
			return err
		}
		token, _ := result["token"].(string)
		if token == "" {
			return fmt.Errorf("server response did not include a token")
		}
		// A token with whitespace, control or non-ASCII characters would be
		// stored wrong in a secret manager or garble a terminal. Refuse it
		// rather than print an altered value.
		if !isPrintableASCIIToken(token) {
			return fmt.Errorf("server returned a malformed token; revoke token %s with \"agentclash auth tokens revoke\"", output.SanitizeLine(str(result["id"])))
		}

		if rc.Output.IsStructured() {
			return rc.Output.PrintRaw(result)
		}

		if _, err := fmt.Fprintln(rc.Output.Writer(), token); err != nil {
			return fmt.Errorf("writing the new token failed (%w); token %s was created but not delivered, so revoke it with \"agentclash auth tokens revoke\"", err, output.SanitizeLine(str(result["id"])))
		}
		rc.Output.PrintSuccess(fmt.Sprintf("Created token %s (%s)", output.SanitizeLine(str(result["id"])), output.SanitizeLine(str(result["name"]))))
		rc.Output.PrintWarning("This is the only time the token is shown. Store it now, for example as the AGENTCLASH_TOKEN secret in CI.")
		return nil
	},
}

// isPrintableASCIIToken reports whether token is non-empty and made only of
// visible ASCII characters (0x21-0x7e). CLI tokens are "clitok_" followed by
// base64url text, so anything else means the response is not a real token.
func isPrintableASCIIToken(token string) bool {
	if token == "" {
		return false
	}
	for i := 0; i < len(token); i++ {
		if token[i] < 0x21 || token[i] > 0x7e {
			return false
		}
	}
	return true
}

var authTokensListCmd = &cobra.Command{
	Use:   "list",
	Short: "List your CLI tokens",
	RunE: func(cmd *cobra.Command, args []string) error {
		rc := GetRunContext(cmd)

		resp, err := rc.Client.Get(cmd.Context(), "/v1/cli-auth/tokens", nil)
		if err != nil {
			return err
		}
		if apiErr := resp.ParseError(); apiErr != nil {
			return apiErr
		}

		var result struct {
			Items []map[string]any `json:"items"`
		}
		if err := resp.DecodeJSON(&result); err != nil {
			return err
		}

		if rc.Output.IsStructured() {
			return rc.Output.PrintRaw(result)
		}

		cols := []output.Column{{Header: "ID"}, {Header: "Name"}, {Header: "Last Used"}, {Header: "Created"}}
		rows := make([][]string, len(result.Items))
		for i, item := range result.Items {
			lastUsed := str(item["last_used_at"])
			if lastUsed == "" || lastUsed == "<nil>" {
				lastUsed = "never"
			}
			rows[i] = []string{
				str(item["id"]),
				str(item["name"]),
				lastUsed,
				str(item["created_at"]),
			}
		}
		rc.Output.PrintTable(cols, rows)
		return nil
	},
}

var authTokensRevokeCmd = &cobra.Command{
	Use:   "revoke <token-id>",
	Short: "Revoke a CLI token",
	Args:  cobra.ExactArgs(1),
	RunE: func(cmd *cobra.Command, args []string) error {
		rc := GetRunContext(cmd)

		resp, err := rc.Client.Delete(cmd.Context(), "/v1/cli-auth/tokens/"+args[0])
		if err != nil {
			return err
		}
		if apiErr := resp.ParseError(); apiErr != nil {
			return apiErr
		}

		rc.Output.PrintSuccess(fmt.Sprintf("Token %s revoked", args[0]))
		return nil
	},
}
