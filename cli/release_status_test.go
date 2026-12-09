package main

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"testing"
	"time"
)

// The README states the latest CLI release so that people and answer engines
// reading the repository can see it. Release Please keeps that line current
// through the generic updater (the x-release-please-version-date annotation
// plus the /README.md extra file in .github/release-please-config.json). These
// tests fail if the README, the manifest and cli/CHANGELOG.md disagree, which
// would mean the release PR did not update the README.

const readmeReleaseAnnotation = "x-release-please-version-date"

var (
	changelogReleaseHeading = regexp.MustCompile(`^## (?:\[(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)\]\([^)\s]+\)|(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)) \((\d{4}-\d{2}-\d{2})\)\s*$`)
	// Same patterns the Release Please generic updater replaces.
	semverPattern = regexp.MustCompile(`\d+\.\d+\.\d+(-[\w.]+)?(\+[-\w.]+)?`)
	isoDate       = regexp.MustCompile(`\d{4}-\d{2}-\d{2}`)
	// A Markdown h2 is "##" followed by a space, a tab or the end of the line.
	markdownH2 = regexp.MustCompile(`^##(?:[ \t]|$)`)
)

type cliRelease struct {
	Version string
	Date    string
}

// latestChangelogRelease returns the release in the first level-2 heading.
func latestChangelogRelease(changelog string) (cliRelease, error) {
	for _, line := range strings.Split(changelog, "\n") {
		line = strings.TrimRight(line, "\r")
		if !markdownH2.MatchString(line) {
			continue
		}
		m := changelogReleaseHeading.FindStringSubmatch(line)
		if m == nil {
			return cliRelease{}, fmt.Errorf("first changelog heading is not a release heading: %q", line)
		}
		version := m[1]
		if version == "" {
			version = m[2]
		}
		if _, err := time.Parse("2006-01-02", m[3]); err != nil {
			return cliRelease{}, fmt.Errorf("changelog heading has an invalid date: %q", line)
		}
		return cliRelease{Version: version, Date: m[3]}, nil
	}
	return cliRelease{}, fmt.Errorf("changelog has no release heading")
}

// readmeRelease returns the version and date on the single annotated README line.
func readmeRelease(readme string) (cliRelease, error) {
	var lines []string
	for _, line := range strings.Split(readme, "\n") {
		if strings.Contains(line, readmeReleaseAnnotation) {
			lines = append(lines, strings.TrimRight(line, "\r"))
		}
	}
	if len(lines) != 1 {
		return cliRelease{}, fmt.Errorf("want exactly one README line with %s, found %d", readmeReleaseAnnotation, len(lines))
	}
	line := lines[0]
	// The generic updater replaces only the first version and the first date
	// on the line, so a second one would silently go stale.
	versions := semverPattern.FindAllString(line, -1)
	if len(versions) != 1 {
		return cliRelease{}, fmt.Errorf("README release line must contain exactly one version, found %q", versions)
	}
	dates := isoDate.FindAllString(line, -1)
	if len(dates) != 1 {
		return cliRelease{}, fmt.Errorf("README release line must contain exactly one date, found %q", dates)
	}
	return cliRelease{Version: versions[0], Date: dates[0]}, nil
}

func readRepoFile(t *testing.T, parts ...string) string {
	t.Helper()
	body, err := os.ReadFile(filepath.Join(append([]string{".."}, parts...)...))
	if err != nil {
		t.Fatalf("read %s: %v", filepath.Join(parts...), err)
	}
	return string(body)
}

func TestReadmeReleaseMatchesManifestAndChangelog(t *testing.T) {
	var manifest map[string]string
	if err := json.Unmarshal([]byte(readRepoFile(t, ".github", ".release-please-manifest.json")), &manifest); err != nil {
		t.Fatalf("parse manifest: %v", err)
	}
	manifestVersion := manifest["cli"]
	if manifestVersion == "" {
		t.Fatal("manifest has no cli version")
	}

	changelog, err := latestChangelogRelease(readRepoFile(t, "cli", "CHANGELOG.md"))
	if err != nil {
		t.Fatal(err)
	}
	if changelog.Version != manifestVersion {
		t.Fatalf("cli/CHANGELOG.md latest is %s, manifest says %s", changelog.Version, manifestVersion)
	}

	readme, err := readmeRelease(readRepoFile(t, "README.md"))
	if err != nil {
		t.Fatal(err)
	}
	if err := sameRelease(readme, changelog); err != nil {
		t.Fatal(err)
	}
}

// sameRelease compares the README line with the changelog entry. Release
// Please takes the changelog date and the README date from two separate
// clock reads, so a run that crosses midnight can leave them one day apart.
func sameRelease(readme, changelog cliRelease) error {
	if readme.Version != changelog.Version {
		return fmt.Errorf("README says v%s; cli/CHANGELOG.md says v%s", readme.Version, changelog.Version)
	}
	r, err := time.Parse("2006-01-02", readme.Date)
	if err != nil {
		return fmt.Errorf("README release date %q: %v", readme.Date, err)
	}
	c, err := time.Parse("2006-01-02", changelog.Date)
	if err != nil {
		return fmt.Errorf("changelog release date %q: %v", changelog.Date, err)
	}
	if gap := r.Sub(c); gap < -24*time.Hour || gap > 24*time.Hour {
		return fmt.Errorf("README dates v%s %s; cli/CHANGELOG.md dates it %s", readme.Version, readme.Date, changelog.Date)
	}
	return nil
}

func TestSameRelease(t *testing.T) {
	base := cliRelease{"3.0.0", "2026-11-24"}
	for _, ok := range []cliRelease{base, {"3.0.0", "2026-11-25"}, {"3.0.0", "2026-11-23"}} {
		if err := sameRelease(ok, base); err != nil {
			t.Errorf("%+v: %v", ok, err)
		}
	}
	for _, bad := range []cliRelease{{"3.0.1", "2026-11-24"}, {"3.0.0", "2026-11-26"}, {"3.0.0", "2026-11-22"}, {"3.0.0", "2026-13-01"}} {
		if err := sameRelease(bad, base); err == nil {
			t.Errorf("%+v: want error", bad)
		}
	}
	if err := sameRelease(base, cliRelease{"3.0.0", "bad"}); err == nil {
		t.Error("bad changelog date: want error")
	}
}

func TestReleasePleaseUpdatesReadme(t *testing.T) {
	var config struct {
		Packages map[string]struct {
			ExtraFiles []json.RawMessage `json:"extra-files"`
		} `json:"packages"`
	}
	if err := json.Unmarshal([]byte(readRepoFile(t, ".github", "release-please-config.json")), &config); err != nil {
		t.Fatalf("parse release-please config: %v", err)
	}
	for _, raw := range config.Packages["cli"].ExtraFiles {
		var entry struct {
			Type string `json:"type"`
			Path string `json:"path"`
		}
		if json.Unmarshal(raw, &entry) == nil && entry.Type == "generic" && entry.Path == "/README.md" {
			return
		}
	}
	t.Fatal(`release-please-config.json must list {"type": "generic", "path": "/README.md"} under packages.cli.extra-files`)
}

func TestLatestChangelogRelease(t *testing.T) {
	cases := []struct {
		name    string
		in      string
		want    cliRelease
		wantErr bool
	}{
		{name: "linked", in: "# Changelog\n\n## [3.0.0](https://x/compare/v2.13.1...v3.0.0) (2026-11-24)\n\n## [2.13.1](https://x) (2026-11-20)\n", want: cliRelease{"3.0.0", "2026-11-24"}},
		{name: "bare first release", in: "# Changelog\n\n## 0.1.0 (2026-04-01)\n", want: cliRelease{"0.1.0", "2026-04-01"}},
		{name: "prerelease", in: "## [1.0.0-rc.1](https://x) (2026-01-02)\r\n", want: cliRelease{"1.0.0-rc.1", "2026-01-02"}},
		{name: "first heading malformed", in: "## Unreleased\n\n## [2.0.0](https://x) (2026-01-01)\n", wantErr: true},
		{name: "invalid date", in: "## [2.0.0](https://x) (2026-02-30)\n", wantErr: true},
		{name: "no heading", in: "# Changelog\n", wantErr: true},
		{name: "tab h2 counts as first heading", in: "##\tUnreleased\n## [2.0.0](https://x) (2026-01-01)\n", wantErr: true},
		{name: "bare h2 counts as first heading", in: "##\n## [2.0.0](https://x) (2026-01-01)\n", wantErr: true},
		{name: "h3 ignored", in: "### [9.9.9](https://x) (2026-01-01)\n## [2.0.0](https://x) (2026-01-01)\n", want: cliRelease{"2.0.0", "2026-01-01"}},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			got, err := latestChangelogRelease(tc.in)
			if tc.wantErr {
				if err == nil {
					t.Fatalf("want error, got %+v", got)
				}
				return
			}
			if err != nil {
				t.Fatal(err)
			}
			if got != tc.want {
				t.Fatalf("got %+v, want %+v", got, tc.want)
			}
		})
	}
}

func TestReadmeRelease(t *testing.T) {
	good := "intro\nLatest CLI release: [v3.0.0](https://example.com/releases/latest), dated 2026-11-24 in [cli/CHANGELOG.md](cli/CHANGELOG.md). <!-- x-release-please-version-date -->\nmore\n"
	got, err := readmeRelease(good)
	if err != nil {
		t.Fatal(err)
	}
	if got != (cliRelease{"3.0.0", "2026-11-24"}) {
		t.Fatalf("got %+v", got)
	}
	for name, in := range map[string]string{
		"missing":        "no release line\n",
		"duplicate":      good + good,
		"two versions":   "v3.0.0 and v2.0.0 on 2026-11-24 <!-- x-release-please-version-date -->\n",
		"two dates":      "v3.0.0 on 2026-11-24 and 2026-11-25 <!-- x-release-please-version-date -->\n",
		"no version":     "published 2026-11-24 <!-- x-release-please-version-date -->\n",
		"no date":        "v3.0.0 <!-- x-release-please-version-date -->\n",
		"tagged url too": "[v3.0.0](https://x/releases/tag/v3.0.0) 2026-11-24 <!-- x-release-please-version-date -->\n",
	} {
		t.Run(name, func(t *testing.T) {
			if got, err := readmeRelease(in); err == nil {
				t.Fatalf("want error, got %+v", got)
			}
		})
	}
}

// TestReadmeReleaseLineSurvivesReleasePleaseBump applies the same edit the
// Release Please generic updater makes for x-release-please-version-date
// (first date and first version on the line, no global flag) and checks the
// README line then reports the new release.
func TestReadmeReleaseLineSurvivesReleasePleaseBump(t *testing.T) {
	lines := strings.Split(readRepoFile(t, "README.md"), "\n")
	for i, line := range lines {
		if !strings.Contains(line, readmeReleaseAnnotation) {
			continue
		}
		line = strings.Replace(line, isoDate.FindString(line), "2027-01-15", 1)
		lines[i] = strings.Replace(line, semverPattern.FindString(line), "3.1.0", 1)
	}
	got, err := readmeRelease(strings.Join(lines, "\n"))
	if err != nil {
		t.Fatal(err)
	}
	if got != (cliRelease{"3.1.0", "2027-01-15"}) {
		t.Fatalf("after simulated bump got %+v", got)
	}
}

func FuzzLatestChangelogRelease(f *testing.F) {
	f.Add("## [3.0.0](https://x/compare/v2.13.1...v3.0.0) (2026-11-24)\n")
	f.Add("## 0.1.0 (2026-04-01)\n")
	f.Add("## [1.0.0-rc.1](https://x) (2026-02-30)\n")
	f.Fuzz(func(t *testing.T, in string) {
		got, err := latestChangelogRelease(in)
		if err != nil {
			return
		}
		if !semverPattern.MatchString(got.Version) || strings.ContainsAny(got.Version, " []()") {
			t.Fatalf("bad version %q from %q", got.Version, in)
		}
		if _, perr := time.Parse("2006-01-02", got.Date); perr != nil {
			t.Fatalf("bad date %q from %q", got.Date, in)
		}
		if !strings.Contains(in, got.Version) || !strings.Contains(in, "("+got.Date+")") {
			t.Fatalf("result %+v not taken from input %q", got, in)
		}
	})
}
