package api

import (
	"context"
	"encoding/json"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/agentclash/agentclash/backend/internal/billing"
	"github.com/agentclash/agentclash/backend/internal/productanalytics"
	"github.com/agentclash/agentclash/backend/internal/repository"
	"github.com/agentclash/agentclash/runtime/domain"
	"github.com/google/uuid"
)

func TestRunCreationManagerCreatesQueuedRunAndStartsWorkflow(t *testing.T) {
	workspaceID := uuid.New()
	challengePackVersionID := uuid.New()
	deploymentID := uuid.New()
	snapshotID := uuid.New()
	runID := uuid.New()
	organizationID := uuid.New()
	caller := Caller{
		UserID: uuid.New(),
		WorkspaceMemberships: map[uuid.UUID]WorkspaceMembership{
			workspaceID: {WorkspaceID: workspaceID, Role: "workspace_member"},
		},
	}
	prNumber := int32(42)
	ciMetadata := &domain.RunCIMetadata{
		Provider:          "github_actions",
		Repository:        "acme/agent",
		PullRequestNumber: &prNumber,
		Branch:            "feature/gate",
		CommitSHA:         "abc123",
		DefaultBranch:     "main",
	}

	repo := &fakeRunCreationRepository{
		challengePackVersion: repository.RunnableChallengePackVersion{ID: challengePackVersionID},
		deployments: []repository.RunnableDeployment{
			{
				ID:                        deploymentID,
				OrganizationID:            organizationID,
				WorkspaceID:               workspaceID,
				Name:                      "Support Agent Deployment",
				AgentDeploymentSnapshotID: snapshotID,
			},
		},
		createResult: repository.CreateQueuedRunResult{
			Run: domain.Run{
				ID:                     runID,
				OrganizationID:         organizationID,
				WorkspaceID:            workspaceID,
				ChallengePackVersionID: challengePackVersionID,
				Status:                 domain.RunStatusQueued,
				ExecutionMode:          "single_agent",
				CreatedAt:              time.Date(2026, 3, 13, 12, 0, 0, 0, time.UTC),
			},
			RunAgents: []domain.RunAgent{{ID: uuid.New(), RunID: runID}},
		},
	}
	starter := &fakeRunWorkflowStarter{}
	analytics := &capturingProductAnalytics{}
	manager := NewRunCreationManager(NewCallerWorkspaceAuthorizer(), repo, starter, nil).
		WithProductAnalytics(analytics)
	manager.now = func() time.Time {
		return time.Date(2026, 3, 13, 12, 0, 0, 0, time.UTC)
	}

	result, err := manager.CreateRun(context.Background(), caller, CreateRunInput{
		WorkspaceID:            workspaceID,
		ChallengePackVersionID: challengePackVersionID,
		AgentDeploymentIDs:     []uuid.UUID{deploymentID},
		CIMetadata:             ciMetadata,
	})
	if err != nil {
		t.Fatalf("CreateRun returned error: %v", err)
	}

	if result.Run.ID != runID {
		t.Fatalf("run id = %s, want %s", result.Run.ID, runID)
	}
	if repo.createParams == nil {
		t.Fatalf("expected CreateQueuedRun to be called")
	}
	if repo.createParams.ExecutionMode != "single_agent" {
		t.Fatalf("execution mode = %q, want single_agent", repo.createParams.ExecutionMode)
	}
	if repo.createParams.Name != "Run 2026-03-13T12:00:00Z" {
		t.Fatalf("run name = %q, want default generated name", repo.createParams.Name)
	}
	if len(repo.createParams.RunAgents) != 1 {
		t.Fatalf("run agent count = %d, want 1", len(repo.createParams.RunAgents))
	}
	if repo.createParams.RunAgents[0].AgentDeploymentSnapshotID != snapshotID {
		t.Fatalf("snapshot id = %s, want %s", repo.createParams.RunAgents[0].AgentDeploymentSnapshotID, snapshotID)
	}
	if repo.createParams.CIMetadata == nil || repo.createParams.CIMetadata.Repository != "acme/agent" || repo.createParams.CIMetadata.PullRequestNumber == nil || *repo.createParams.CIMetadata.PullRequestNumber != prNumber || repo.createParams.CIMetadata.DefaultBranch != "main" {
		t.Fatalf("ci metadata = %+v, want copied GitHub metadata", repo.createParams.CIMetadata)
	}
	if repo.createParams.CIMetadata == ciMetadata {
		t.Fatal("ci metadata was not cloned before repository handoff")
	}
	if starter.startedRunID != runID {
		t.Fatalf("started run id = %s, want %s", starter.startedRunID, runID)
	}
	if len(analytics.events) != 1 {
		t.Fatalf("product events = %d, want 1", len(analytics.events))
	}
	event := analytics.events[0]
	if event.Name != productanalytics.RunCreated || event.EntityID != runID || event.WorkspaceID != workspaceID || event.OrganizationID != organizationID {
		t.Fatalf("run-created event = %#v", event)
	}
}

func TestRunCreationManagerAddsMaxIterationsToExecutionPlan(t *testing.T) {
	workspaceID := uuid.New()
	challengePackVersionID := uuid.New()
	deploymentID := uuid.New()
	snapshotID := uuid.New()
	runID := uuid.New()
	maxIterations := int32(7)
	caller := Caller{
		UserID: uuid.New(),
		WorkspaceMemberships: map[uuid.UUID]WorkspaceMembership{
			workspaceID: {WorkspaceID: workspaceID, Role: "workspace_member"},
		},
	}

	repo := &fakeRunCreationRepository{
		challengePackVersion: repository.RunnableChallengePackVersion{ID: challengePackVersionID},
		deployments: []repository.RunnableDeployment{
			{
				ID:                        deploymentID,
				OrganizationID:            uuid.New(),
				WorkspaceID:               workspaceID,
				Name:                      "Support Agent Deployment",
				AgentDeploymentSnapshotID: snapshotID,
			},
		},
		createResult: repository.CreateQueuedRunResult{
			Run: domain.Run{
				ID:                     runID,
				WorkspaceID:            workspaceID,
				ChallengePackVersionID: challengePackVersionID,
				Status:                 domain.RunStatusQueued,
				ExecutionMode:          "single_agent",
			},
		},
	}
	manager := NewRunCreationManager(NewCallerWorkspaceAuthorizer(), repo, &fakeRunWorkflowStarter{}, nil)

	_, err := manager.CreateRun(context.Background(), caller, CreateRunInput{
		WorkspaceID:            workspaceID,
		ChallengePackVersionID: challengePackVersionID,
		AgentDeploymentIDs:     []uuid.UUID{deploymentID},
		MaxIterations:          &maxIterations,
	})
	if err != nil {
		t.Fatalf("CreateRun returned error: %v", err)
	}

	if got := executionPlanTestMaxIterations(t, repo.createParams.ExecutionPlan); got != 7 {
		t.Fatalf("execution plan max_iterations = %d, want 7", got)
	}
}

func TestRunCreationManagerAcceptsTextSimForVoicePack(t *testing.T) {
	workspaceID := uuid.New()
	challengePackVersionID := uuid.New()
	deploymentID := uuid.New()
	caller := Caller{
		UserID: uuid.New(),
		WorkspaceMemberships: map[uuid.UUID]WorkspaceMembership{
			workspaceID: {WorkspaceID: workspaceID, Role: "workspace_member"},
		},
	}
	repo := &fakeRunCreationRepository{
		challengePackVersion: repository.RunnableChallengePackVersion{
			ID:       challengePackVersionID,
			Manifest: json.RawMessage(`{"modality":"voice","interface_spec":{"transports":["text_sim","sip"]}}`),
		},
		deployments: []repository.RunnableDeployment{
			{
				ID:                        deploymentID,
				OrganizationID:            uuid.New(),
				WorkspaceID:               workspaceID,
				Name:                      "Voice Agent",
				AgentDeploymentSnapshotID: uuid.New(),
			},
		},
		createResult: repository.CreateQueuedRunResult{Run: domain.Run{ID: uuid.New(), WorkspaceID: workspaceID}},
	}
	manager := NewRunCreationManager(NewCallerWorkspaceAuthorizer(), repo, &fakeRunWorkflowStarter{}, nil)

	_, err := manager.CreateRun(context.Background(), caller, CreateRunInput{
		WorkspaceID:            workspaceID,
		ChallengePackVersionID: challengePackVersionID,
		AgentDeploymentIDs:     []uuid.UUID{deploymentID},
		Mode:                   "text-sim",
	})
	if err != nil {
		t.Fatalf("CreateRun returned error: %v", err)
	}

	mode, modality, voice := executionPlanTestVoiceMetadata(t, repo.createParams.ExecutionPlan)
	if mode != "text-sim" || modality != "voice" {
		t.Fatalf("execution plan mode/modality = %q/%q, want text-sim/voice", mode, modality)
	}
	if voice == nil || voice.Mode != "text-sim" || voice.Transport != "text_sim" {
		t.Fatalf("execution plan voice = %+v, want text-sim/text_sim", voice)
	}
}

func TestRunCreationManagerRejectsFutureVoiceMode(t *testing.T) {
	workspaceID := uuid.New()
	repo := &fakeRunCreationRepository{}
	manager := NewRunCreationManager(NewCallerWorkspaceAuthorizer(), repo, &fakeRunWorkflowStarter{}, nil)

	_, err := manager.CreateRun(context.Background(), Caller{
		UserID: uuid.New(),
		WorkspaceMemberships: map[uuid.UUID]WorkspaceMembership{
			workspaceID: {WorkspaceID: workspaceID, Role: "workspace_member"},
		},
	}, CreateRunInput{
		WorkspaceID:            workspaceID,
		ChallengePackVersionID: uuid.New(),
		AgentDeploymentIDs:     []uuid.UUID{uuid.New()},
		Mode:                   "live-call",
	})
	var validationErr RunCreationValidationError
	if !errors.As(err, &validationErr) {
		t.Fatalf("error = %v, want RunCreationValidationError", err)
	}
	if validationErr.Code != "unsupported_mode" || !strings.Contains(validationErr.Message, "future voice eval support") {
		t.Fatalf("validation error = %+v, want unsupported future mode", validationErr)
	}
	if repo.createParams != nil {
		t.Fatalf("CreateQueuedRun was called for unsupported mode")
	}
}

func TestRunCreationManagerRejectsTextSimForNonVoicePack(t *testing.T) {
	workspaceID := uuid.New()
	challengePackVersionID := uuid.New()
	repo := &fakeRunCreationRepository{
		challengePackVersion: repository.RunnableChallengePackVersion{
			ID:       challengePackVersionID,
			Manifest: json.RawMessage(`{"pack":{"slug":"text-pack"}}`),
		},
	}
	manager := NewRunCreationManager(NewCallerWorkspaceAuthorizer(), repo, &fakeRunWorkflowStarter{}, nil)

	_, err := manager.CreateRun(context.Background(), Caller{
		UserID: uuid.New(),
		WorkspaceMemberships: map[uuid.UUID]WorkspaceMembership{
			workspaceID: {WorkspaceID: workspaceID, Role: "workspace_member"},
		},
	}, CreateRunInput{
		WorkspaceID:            workspaceID,
		ChallengePackVersionID: challengePackVersionID,
		AgentDeploymentIDs:     []uuid.UUID{uuid.New()},
		Mode:                   "text-sim",
	})
	var validationErr RunCreationValidationError
	if !errors.As(err, &validationErr) {
		t.Fatalf("error = %v, want RunCreationValidationError", err)
	}
	if validationErr.Code != "incompatible_mode" || !strings.Contains(validationErr.Message, "requires a voice challenge pack") {
		t.Fatalf("validation error = %+v, want non-voice incompatibility", validationErr)
	}
	if repo.createParams != nil {
		t.Fatalf("CreateQueuedRun was called for incompatible non-voice pack")
	}
}

func TestRunCreationManagerRejectsTextSimWithoutTransport(t *testing.T) {
	workspaceID := uuid.New()
	challengePackVersionID := uuid.New()
	repo := &fakeRunCreationRepository{
		challengePackVersion: repository.RunnableChallengePackVersion{
			ID:       challengePackVersionID,
			Manifest: json.RawMessage(`{"modality":"voice","interface_spec":{"transports":["sip"]}}`),
		},
	}
	manager := NewRunCreationManager(NewCallerWorkspaceAuthorizer(), repo, &fakeRunWorkflowStarter{}, nil)

	_, err := manager.CreateRun(context.Background(), Caller{
		UserID: uuid.New(),
		WorkspaceMemberships: map[uuid.UUID]WorkspaceMembership{
			workspaceID: {WorkspaceID: workspaceID, Role: "workspace_member"},
		},
	}, CreateRunInput{
		WorkspaceID:            workspaceID,
		ChallengePackVersionID: challengePackVersionID,
		AgentDeploymentIDs:     []uuid.UUID{uuid.New()},
		Mode:                   "text-sim",
	})
	var validationErr RunCreationValidationError
	if !errors.As(err, &validationErr) {
		t.Fatalf("error = %v, want RunCreationValidationError", err)
	}
	if validationErr.Code != "incompatible_mode" || !strings.Contains(validationErr.Message, "requires voice transport text_sim") {
		t.Fatalf("validation error = %+v, want missing transport incompatibility", validationErr)
	}
	if repo.createParams != nil {
		t.Fatalf("CreateQueuedRun was called for voice pack without text_sim transport")
	}
}

func TestRunCreationManagerUsesChallengePackMaxIterationsDefault(t *testing.T) {
	workspaceID := uuid.New()
	challengePackVersionID := uuid.New()
	deploymentID := uuid.New()
	caller := Caller{
		UserID: uuid.New(),
		WorkspaceMemberships: map[uuid.UUID]WorkspaceMembership{
			workspaceID: {WorkspaceID: workspaceID, Role: "workspace_member"},
		},
	}

	repo := &fakeRunCreationRepository{
		challengePackVersion: repository.RunnableChallengePackVersion{
			ID:       challengePackVersionID,
			Manifest: json.RawMessage(`{"runtime_limits":{"max_iterations":4}}`),
		},
		deployments: []repository.RunnableDeployment{
			{
				ID:                        deploymentID,
				OrganizationID:            uuid.New(),
				WorkspaceID:               workspaceID,
				Name:                      "Support Agent Deployment",
				AgentDeploymentSnapshotID: uuid.New(),
			},
		},
		createResult: repository.CreateQueuedRunResult{Run: domain.Run{ID: uuid.New(), WorkspaceID: workspaceID}},
	}
	manager := NewRunCreationManager(NewCallerWorkspaceAuthorizer(), repo, &fakeRunWorkflowStarter{}, nil)

	_, err := manager.CreateRun(context.Background(), caller, CreateRunInput{
		WorkspaceID:            workspaceID,
		ChallengePackVersionID: challengePackVersionID,
		AgentDeploymentIDs:     []uuid.UUID{deploymentID},
	})
	if err != nil {
		t.Fatalf("CreateRun returned error: %v", err)
	}

	if got := executionPlanTestMaxIterations(t, repo.createParams.ExecutionPlan); got != 4 {
		t.Fatalf("execution plan max_iterations = %d, want 4", got)
	}
}

func TestRunCreationManagerPrefersEvaluationSpecMaxIterationsDefault(t *testing.T) {
	workspaceID := uuid.New()
	challengePackVersionID := uuid.New()
	deploymentID := uuid.New()
	caller := Caller{
		UserID: uuid.New(),
		WorkspaceMemberships: map[uuid.UUID]WorkspaceMembership{
			workspaceID: {WorkspaceID: workspaceID, Role: "workspace_member"},
		},
	}

	repo := &fakeRunCreationRepository{
		challengePackVersion: repository.RunnableChallengePackVersion{
			ID: challengePackVersionID,
			Manifest: json.RawMessage(`{
				"runtime_limits":{"max_iterations":4},
				"evaluation_spec":{"runtime_limits":{"max_iterations":6}}
			}`),
		},
		deployments: []repository.RunnableDeployment{
			{
				ID:                        deploymentID,
				OrganizationID:            uuid.New(),
				WorkspaceID:               workspaceID,
				Name:                      "Support Agent Deployment",
				AgentDeploymentSnapshotID: uuid.New(),
			},
		},
		createResult: repository.CreateQueuedRunResult{Run: domain.Run{ID: uuid.New(), WorkspaceID: workspaceID}},
	}
	manager := NewRunCreationManager(NewCallerWorkspaceAuthorizer(), repo, &fakeRunWorkflowStarter{}, nil)

	_, err := manager.CreateRun(context.Background(), caller, CreateRunInput{
		WorkspaceID:            workspaceID,
		ChallengePackVersionID: challengePackVersionID,
		AgentDeploymentIDs:     []uuid.UUID{deploymentID},
	})
	if err != nil {
		t.Fatalf("CreateRun returned error: %v", err)
	}

	if got := executionPlanTestMaxIterations(t, repo.createParams.ExecutionPlan); got != 6 {
		t.Fatalf("execution plan max_iterations = %d, want 6", got)
	}
}

func TestRunCreationManagerExplicitMaxIterationsWinsOverChallengePackDefault(t *testing.T) {
	workspaceID := uuid.New()
	challengePackVersionID := uuid.New()
	deploymentID := uuid.New()
	explicitMaxIterations := int32(7)
	caller := Caller{
		UserID: uuid.New(),
		WorkspaceMemberships: map[uuid.UUID]WorkspaceMembership{
			workspaceID: {WorkspaceID: workspaceID, Role: "workspace_member"},
		},
	}

	repo := &fakeRunCreationRepository{
		challengePackVersion: repository.RunnableChallengePackVersion{
			ID:       challengePackVersionID,
			Manifest: json.RawMessage(`{"evaluation_spec":{"runtime_limits":{"max_iterations":4}}}`),
		},
		deployments: []repository.RunnableDeployment{
			{
				ID:                        deploymentID,
				OrganizationID:            uuid.New(),
				WorkspaceID:               workspaceID,
				Name:                      "Support Agent Deployment",
				AgentDeploymentSnapshotID: uuid.New(),
			},
		},
		createResult: repository.CreateQueuedRunResult{Run: domain.Run{ID: uuid.New(), WorkspaceID: workspaceID}},
	}
	manager := NewRunCreationManager(NewCallerWorkspaceAuthorizer(), repo, &fakeRunWorkflowStarter{}, nil)

	_, err := manager.CreateRun(context.Background(), caller, CreateRunInput{
		WorkspaceID:            workspaceID,
		ChallengePackVersionID: challengePackVersionID,
		AgentDeploymentIDs:     []uuid.UUID{deploymentID},
		MaxIterations:          &explicitMaxIterations,
	})
	if err != nil {
		t.Fatalf("CreateRun returned error: %v", err)
	}

	if got := executionPlanTestMaxIterations(t, repo.createParams.ExecutionPlan); got != 7 {
		t.Fatalf("execution plan max_iterations = %d, want 7", got)
	}
}

func TestRunCreationManagerUsesEvaluationSpecMaxIterationsDefault(t *testing.T) {
	workspaceID := uuid.New()
	challengePackVersionID := uuid.New()
	deploymentID := uuid.New()
	caller := Caller{
		UserID: uuid.New(),
		WorkspaceMemberships: map[uuid.UUID]WorkspaceMembership{
			workspaceID: {WorkspaceID: workspaceID, Role: "workspace_member"},
		},
	}

	repo := &fakeRunCreationRepository{
		challengePackVersion: repository.RunnableChallengePackVersion{
			ID:       challengePackVersionID,
			Manifest: json.RawMessage(`{"evaluation_spec":{"runtime_limits":{"max_iterations":5}}}`),
		},
		deployments: []repository.RunnableDeployment{
			{
				ID:                        deploymentID,
				OrganizationID:            uuid.New(),
				WorkspaceID:               workspaceID,
				Name:                      "Support Agent Deployment",
				AgentDeploymentSnapshotID: uuid.New(),
			},
		},
		createResult: repository.CreateQueuedRunResult{Run: domain.Run{ID: uuid.New(), WorkspaceID: workspaceID}},
	}
	manager := NewRunCreationManager(NewCallerWorkspaceAuthorizer(), repo, &fakeRunWorkflowStarter{}, nil)

	_, err := manager.CreateRun(context.Background(), caller, CreateRunInput{
		WorkspaceID:            workspaceID,
		ChallengePackVersionID: challengePackVersionID,
		AgentDeploymentIDs:     []uuid.UUID{deploymentID},
	})
	if err != nil {
		t.Fatalf("CreateRun returned error: %v", err)
	}

	if got := executionPlanTestMaxIterations(t, repo.createParams.ExecutionPlan); got != 5 {
		t.Fatalf("execution plan max_iterations = %d, want 5", got)
	}
}

func TestRunCreationManagerRejectsEntitlementGateBeforeQueue(t *testing.T) {
	workspaceID := uuid.New()
	challengePackVersionID := uuid.New()
	deploymentIDs := []uuid.UUID{uuid.New(), uuid.New(), uuid.New(), uuid.New(), uuid.New()}
	caller := Caller{
		UserID: uuid.New(),
		WorkspaceMemberships: map[uuid.UUID]WorkspaceMembership{
			workspaceID: {WorkspaceID: workspaceID, Role: "workspace_member"},
		},
	}

	deployments := make([]repository.RunnableDeployment, 0, len(deploymentIDs))
	orgID := uuid.New()
	for _, deploymentID := range deploymentIDs {
		deployments = append(deployments, repository.RunnableDeployment{
			ID:                        deploymentID,
			OrganizationID:            orgID,
			WorkspaceID:               workspaceID,
			Name:                      "Deployment",
			AgentDeploymentSnapshotID: uuid.New(),
		})
	}
	repo := &fakeRunCreationRepository{
		challengePackVersion: repository.RunnableChallengePackVersion{ID: challengePackVersionID},
		deployments:          deployments,
	}
	entitlements := billing.MaterializeEntitlements(billing.MustPlan(billing.PlanFree), billing.PeriodMonthly, 1, "active")
	manager := NewRunCreationManager(NewCallerWorkspaceAuthorizer(), repo, &fakeRunWorkflowStarter{}, nil).
		WithEntitlementGateService(&fakeEntitlementGateService{
			err: billing.GateError{Decision: billing.CheckMaxModels(entitlements, len(deploymentIDs))},
		})

	_, err := manager.CreateRun(context.Background(), caller, CreateRunInput{
		WorkspaceID:            workspaceID,
		ChallengePackVersionID: challengePackVersionID,
		AgentDeploymentIDs:     deploymentIDs,
	})
	if err == nil {
		t.Fatal("expected entitlement gate error")
	}
	var gateErr billing.GateError
	if !errors.As(err, &gateErr) {
		t.Fatalf("error = %v, want billing.GateError", err)
	}
	if gateErr.Decision.Code != billing.GateCodePlanLimitExceeded {
		t.Fatalf("gate code = %q, want %q", gateErr.Decision.Code, billing.GateCodePlanLimitExceeded)
	}
	if repo.createParams != nil {
		t.Fatal("CreateQueuedRun should not be called when entitlement gate rejects")
	}
}

func TestRunCreationManagerReturnsQueuedRunOnWorkflowStartFailure(t *testing.T) {
	workspaceID := uuid.New()
	challengePackVersionID := uuid.New()
	deploymentID := uuid.New()
	runID := uuid.New()
	caller := Caller{
		UserID: uuid.New(),
		WorkspaceMemberships: map[uuid.UUID]WorkspaceMembership{
			workspaceID: {WorkspaceID: workspaceID, Role: "workspace_member"},
		},
	}

	repo := &fakeRunCreationRepository{
		challengePackVersion: repository.RunnableChallengePackVersion{ID: challengePackVersionID},
		deployments: []repository.RunnableDeployment{
			{
				ID:                        deploymentID,
				OrganizationID:            uuid.New(),
				WorkspaceID:               workspaceID,
				Name:                      "Support Agent Deployment",
				AgentDeploymentSnapshotID: uuid.New(),
			},
		},
		createResult: repository.CreateQueuedRunResult{
			Run: domain.Run{
				ID:                     runID,
				WorkspaceID:            workspaceID,
				ChallengePackVersionID: challengePackVersionID,
				Status:                 domain.RunStatusQueued,
				ExecutionMode:          "single_agent",
				CreatedAt:              time.Date(2026, 3, 13, 12, 0, 0, 0, time.UTC),
			},
		},
	}
	starter := &fakeRunWorkflowStarter{err: errors.New("temporal unavailable")}
	manager := NewRunCreationManager(NewCallerWorkspaceAuthorizer(), repo, starter, nil)

	_, err := manager.CreateRun(context.Background(), caller, CreateRunInput{
		WorkspaceID:            workspaceID,
		ChallengePackVersionID: challengePackVersionID,
		AgentDeploymentIDs:     []uuid.UUID{deploymentID},
	})
	if err == nil {
		t.Fatalf("expected workflow start error")
	}

	var workflowStartErr RunWorkflowStartError
	if !errors.As(err, &workflowStartErr) {
		t.Fatalf("error = %v, want RunWorkflowStartError", err)
	}
	if workflowStartErr.Run.ID != runID {
		t.Fatalf("run id = %s, want %s", workflowStartErr.Run.ID, runID)
	}
}

func TestRunCreationManagerRejectsDuplicateDeployments(t *testing.T) {
	workspaceID := uuid.New()
	challengePackVersionID := uuid.New()
	deploymentID := uuid.New()
	caller := Caller{
		UserID: uuid.New(),
		WorkspaceMemberships: map[uuid.UUID]WorkspaceMembership{
			workspaceID: {WorkspaceID: workspaceID, Role: "workspace_member"},
		},
	}

	manager := NewRunCreationManager(NewCallerWorkspaceAuthorizer(), &fakeRunCreationRepository{}, &fakeRunWorkflowStarter{}, nil)

	_, err := manager.CreateRun(context.Background(), caller, CreateRunInput{
		WorkspaceID:            workspaceID,
		ChallengePackVersionID: challengePackVersionID,
		AgentDeploymentIDs:     []uuid.UUID{deploymentID, deploymentID},
	})
	if err == nil {
		t.Fatalf("expected validation error")
	}

	var validationErr RunCreationValidationError
	if !errors.As(err, &validationErr) {
		t.Fatalf("error = %v, want RunCreationValidationError", err)
	}
	if validationErr.Code != "invalid_agent_deployment_ids" {
		t.Fatalf("validation code = %q, want invalid_agent_deployment_ids", validationErr.Code)
	}
}

func TestRunCreationManagerRejectsEmptyDeployments(t *testing.T) {
	workspaceID := uuid.New()
	manager := NewRunCreationManager(NewCallerWorkspaceAuthorizer(), &fakeRunCreationRepository{}, &fakeRunWorkflowStarter{}, nil)

	_, err := manager.CreateRun(context.Background(), Caller{
		UserID: uuid.New(),
		WorkspaceMemberships: map[uuid.UUID]WorkspaceMembership{
			workspaceID: {WorkspaceID: workspaceID, Role: "workspace_member"},
		},
	}, CreateRunInput{
		WorkspaceID:            workspaceID,
		ChallengePackVersionID: uuid.New(),
		AgentDeploymentIDs:     nil,
	})
	if err == nil {
		t.Fatalf("expected validation error")
	}

	var validationErr RunCreationValidationError
	if !errors.As(err, &validationErr) {
		t.Fatalf("error = %v, want RunCreationValidationError", err)
	}
	if validationErr.Code != "invalid_agent_deployment_ids" {
		t.Fatalf("validation code = %q, want invalid_agent_deployment_ids", validationErr.Code)
	}
}

func TestRunCreationManagerRejectsRaceContextWithSingleAgent(t *testing.T) {
	workspaceID := uuid.New()
	manager := NewRunCreationManager(NewCallerWorkspaceAuthorizer(), &fakeRunCreationRepository{}, &fakeRunWorkflowStarter{}, nil)

	_, err := manager.CreateRun(context.Background(), Caller{
		UserID: uuid.New(),
		WorkspaceMemberships: map[uuid.UUID]WorkspaceMembership{
			workspaceID: {WorkspaceID: workspaceID, Role: "workspace_member"},
		},
	}, CreateRunInput{
		WorkspaceID:            workspaceID,
		ChallengePackVersionID: uuid.New(),
		AgentDeploymentIDs:     []uuid.UUID{uuid.New()},
		RaceContext:            true,
	})
	if err == nil {
		t.Fatalf("expected validation error when race_context is enabled with one agent")
	}

	var validationErr RunCreationValidationError
	if !errors.As(err, &validationErr) {
		t.Fatalf("error = %v, want RunCreationValidationError", err)
	}
	if validationErr.Code != "invalid_race_context" {
		t.Fatalf("validation code = %q, want invalid_race_context", validationErr.Code)
	}
}

func TestRunCreationManagerRejectsChallengePackVersionNotFound(t *testing.T) {
	workspaceID := uuid.New()
	deploymentID := uuid.New()
	manager := NewRunCreationManager(NewCallerWorkspaceAuthorizer(), &fakeRunCreationRepository{
		challengePackVersionErr: repository.ErrChallengePackVersionNotFound,
	}, &fakeRunWorkflowStarter{}, nil)

	_, err := manager.CreateRun(context.Background(), Caller{
		UserID: uuid.New(),
		WorkspaceMemberships: map[uuid.UUID]WorkspaceMembership{
			workspaceID: {WorkspaceID: workspaceID, Role: "workspace_member"},
		},
	}, CreateRunInput{
		WorkspaceID:            workspaceID,
		ChallengePackVersionID: uuid.New(),
		AgentDeploymentIDs:     []uuid.UUID{deploymentID},
	})
	if err == nil {
		t.Fatalf("expected validation error")
	}

	var validationErr RunCreationValidationError
	if !errors.As(err, &validationErr) {
		t.Fatalf("error = %v, want RunCreationValidationError", err)
	}
	if validationErr.Code != "invalid_challenge_pack_version_id" {
		t.Fatalf("validation code = %q, want invalid_challenge_pack_version_id", validationErr.Code)
	}
}

func TestRunCreationManagerRejectsGlobalChallengePackWhenPublicPacksDisabled(t *testing.T) {
	workspaceID := uuid.New()
	deploymentID := uuid.New()
	manager := NewRunCreationManager(NewCallerWorkspaceAuthorizer(), &fakeRunCreationRepository{
		challengePackVersion: repository.RunnableChallengePackVersion{
			ID:          uuid.New(),
			WorkspaceID: nil,
		},
		publicPacksDisabled: true,
	}, &fakeRunWorkflowStarter{}, nil)

	_, err := manager.CreateRun(context.Background(), Caller{
		UserID: uuid.New(),
		WorkspaceMemberships: map[uuid.UUID]WorkspaceMembership{
			workspaceID: {WorkspaceID: workspaceID, Role: "workspace_member"},
		},
	}, CreateRunInput{
		WorkspaceID:            workspaceID,
		ChallengePackVersionID: uuid.New(),
		AgentDeploymentIDs:     []uuid.UUID{deploymentID},
	})
	if err == nil {
		t.Fatalf("expected validation error")
	}

	var validationErr RunCreationValidationError
	if !errors.As(err, &validationErr) {
		t.Fatalf("error = %v, want RunCreationValidationError", err)
	}
	if validationErr.Code != "invalid_challenge_pack_version_id" {
		t.Fatalf("validation code = %q, want invalid_challenge_pack_version_id", validationErr.Code)
	}
}

func TestRunCreationManagerCreateEvalSessionCreatesQueuedRuns(t *testing.T) {
	workspaceID := uuid.New()
	challengePackVersionID := uuid.New()
	challengeInputSetID := uuid.New()
	deploymentID := uuid.New()
	sessionID := uuid.New()
	firstRunID := uuid.New()
	secondRunID := uuid.New()
	caller := Caller{
		UserID: uuid.New(),
		WorkspaceMemberships: map[uuid.UUID]WorkspaceMembership{
			workspaceID: {WorkspaceID: workspaceID, Role: "workspace_member"},
		},
	}

	repo := &fakeRunCreationRepository{
		challengePackVersion:        repository.RunnableChallengePackVersion{ID: challengePackVersionID},
		defaultChallengeInputSetIDs: []uuid.UUID{challengeInputSetID},
		challengeIdentityIDs:        []uuid.UUID{uuid.New(), uuid.New()},
		deployments: []repository.RunnableDeployment{
			{
				ID:                        deploymentID,
				OrganizationID:            uuid.New(),
				WorkspaceID:               workspaceID,
				Name:                      "Support Agent Deployment",
				AgentDeploymentSnapshotID: uuid.New(),
			},
		},
		createEvalSessionWithRunsResult: repository.CreateEvalSessionWithQueuedRunsResult{
			Session: domain.EvalSession{
				ID:            sessionID,
				Status:        domain.EvalSessionStatusQueued,
				Repetitions:   2,
				SchemaVersion: 1,
			},
			Runs: []domain.Run{
				{ID: firstRunID, EvalSessionID: &sessionID, WorkspaceID: workspaceID, ChallengePackVersionID: challengePackVersionID, ExecutionMode: "single_agent", CreatedByUserID: &caller.UserID, ExecutionPlan: json.RawMessage(`{"participants":[{}]}`)},
				{ID: secondRunID, EvalSessionID: &sessionID, WorkspaceID: workspaceID, ChallengePackVersionID: challengePackVersionID, ExecutionMode: "single_agent", CreatedByUserID: &caller.UserID, ExecutionPlan: json.RawMessage(`{"participants":[{}]}`)},
			},
		},
	}
	analytics := &capturingProductAnalytics{}
	manager := NewRunCreationManager(NewCallerWorkspaceAuthorizer(), repo, &fakeRunWorkflowStarter{}, nil).WithProductAnalytics(analytics)
	manager.now = func() time.Time {
		return time.Date(2026, 4, 20, 12, 0, 0, 0, time.UTC)
	}

	result, err := manager.CreateEvalSession(context.Background(), caller, CreateEvalSessionInput{
		WorkspaceID:            workspaceID,
		ChallengePackVersionID: challengePackVersionID,
		Participants: []EvalSessionParticipantInput{
			{AgentDeploymentID: &deploymentID, Label: "Primary"},
		},
		ExecutionMode: "single_agent",
		Name:          "Repeated support eval",
		EvalSession: CreateEvalSessionConfigInput{
			Repetitions: 2,
			Aggregation: EvalSessionAggregationInput{
				Method:             "mean",
				ReportVariance:     true,
				ConfidenceInterval: 0.95,
			},
			RoutingTaskSnapshot: EvalSessionRoutingTaskSnapshotInput{
				Routing: json.RawMessage(`{"mode":"single_agent"}`),
				Task:    json.RawMessage(`{"pack_version":"v1"}`),
			},
			SchemaVersion: 1,
		},
	})
	if err != nil {
		t.Fatalf("CreateEvalSession returned error: %v", err)
	}

	if result.Session.ID != sessionID {
		t.Fatalf("session id = %s, want %s", result.Session.ID, sessionID)
	}
	if len(result.RunIDs) != 2 || result.RunIDs[0] != firstRunID || result.RunIDs[1] != secondRunID {
		t.Fatalf("run ids = %v, want [%s %s]", result.RunIDs, firstRunID, secondRunID)
	}
	if len(analytics.events) != 2 {
		t.Fatalf("run creation events = %d, want 2", len(analytics.events))
	}
	for i, event := range analytics.events {
		if event.Name != productanalytics.RunCreated || event.EntityID != result.RunIDs[i] || event.DistinctID != caller.UserID || event.Properties["agent_count"] != 1 || event.Properties["challenge_pack_version_id"] != challengePackVersionID.String() || event.Properties["execution_mode"] != "single_agent" {
			t.Fatalf("run creation event %d = %+v", i, event)
		}
	}
	if repo.createEvalSessionWithRunsParams == nil {
		t.Fatal("expected CreateEvalSessionWithQueuedRuns to be called")
	}
	if len(repo.createEvalSessionWithRunsParams.Runs) != 2 {
		t.Fatalf("queued run count = %d, want 2", len(repo.createEvalSessionWithRunsParams.Runs))
	}
	if repo.createEvalSessionWithRunsParams.Runs[0].ExecutionMode != "single_agent" {
		t.Fatalf("execution mode = %q, want single_agent", repo.createEvalSessionWithRunsParams.Runs[0].ExecutionMode)
	}
	if repo.createEvalSessionWithRunsParams.Runs[0].Name != "Repeated support eval [1/2]" {
		t.Fatalf("first run name = %q, want repeated session suffix", repo.createEvalSessionWithRunsParams.Runs[0].Name)
	}
	if repo.createEvalSessionWithRunsParams.Session.Repetitions != 2 {
		t.Fatalf("session repetitions = %d, want 2", repo.createEvalSessionWithRunsParams.Session.Repetitions)
	}
}

func TestRunCreationManagerCreateEvalSessionSelectsInputSet(t *testing.T) {
	workspaceID, packVersionID, deploymentID := uuid.New(), uuid.New(), uuid.New()
	normalID, datasetInputSetID := uuid.New(), uuid.New()
	caller := Caller{
		UserID: uuid.New(),
		WorkspaceMemberships: map[uuid.UUID]WorkspaceMembership{
			workspaceID: {WorkspaceID: workspaceID, Role: "workspace_member"},
		},
	}

	for _, tc := range []struct {
		name       string
		defaultIDs []uuid.UUID
		explicitID *uuid.UUID
		wantID     *uuid.UUID
		wantCode   string
	}{
		{name: "normal and dataset sets", defaultIDs: []uuid.UUID{normalID}, wantID: &normalID},
		{name: "only a dataset set"},
		{name: "two normal sets", defaultIDs: []uuid.UUID{normalID, uuid.New()}, wantCode: "missing_challenge_input_set_id"},
		{name: "explicit dataset set", defaultIDs: []uuid.UUID{normalID}, explicitID: &datasetInputSetID, wantID: &datasetInputSetID},
	} {
		t.Run(tc.name, func(t *testing.T) {
			repo := &fakeRunCreationRepository{
				challengePackVersion:        repository.RunnableChallengePackVersion{ID: packVersionID},
				challengeInputSet:           repository.ChallengeInputSet{ID: datasetInputSetID, ChallengePackVersionID: packVersionID},
				defaultChallengeInputSetIDs: tc.defaultIDs,
				challengeIdentityIDs:        []uuid.UUID{uuid.New()},
				deployments: []repository.RunnableDeployment{{
					ID:                        deploymentID,
					OrganizationID:            uuid.New(),
					WorkspaceID:               workspaceID,
					AgentDeploymentSnapshotID: uuid.New(),
				}},
			}
			manager := NewRunCreationManager(NewCallerWorkspaceAuthorizer(), repo, &fakeRunWorkflowStarter{}, nil)
			_, err := manager.CreateEvalSession(context.Background(), caller, CreateEvalSessionInput{
				WorkspaceID:            workspaceID,
				ChallengePackVersionID: packVersionID,
				ChallengeInputSetID:    tc.explicitID,
				Participants:           []EvalSessionParticipantInput{{AgentDeploymentID: &deploymentID, Label: "Primary"}},
				EvalSession:            CreateEvalSessionConfigInput{Repetitions: 1},
				SkipWorkflowStart:      true,
			})
			if tc.wantCode != "" {
				var validationErr RunCreationValidationError
				if !errors.As(err, &validationErr) || validationErr.Code != tc.wantCode {
					t.Fatalf("CreateEvalSession error = %v, want code %s", err, tc.wantCode)
				}
				if repo.createEvalSessionWithRunsParams != nil {
					t.Fatal("queued runs despite ambiguous input sets")
				}
				return
			}
			if err != nil {
				t.Fatalf("CreateEvalSession returned error: %v", err)
			}
			params := repo.createEvalSessionWithRunsParams
			if params == nil || len(params.Runs) != 1 {
				t.Fatalf("expected one queued run, got %+v", params)
			}
			got := params.Runs[0].ChallengeInputSetID
			switch {
			case tc.wantID == nil && got != nil:
				t.Fatalf("queued run input set = %s, want none", *got)
			case tc.wantID != nil && got == nil:
				t.Fatalf("queued run has no input set, want %s", *tc.wantID)
			case tc.wantID != nil && *got != *tc.wantID:
				t.Fatalf("queued run input set = %s, want %s", *got, *tc.wantID)
			}
		})
	}
}

func TestRunCreationManagerCreateEvalSessionPersistsSeedFanout(t *testing.T) {
	workspaceID := uuid.New()
	challengePackVersionID := uuid.New()
	challengeInputSetID := uuid.New()
	deploymentID := uuid.New()
	sessionID := uuid.New()
	firstRunID := uuid.New()
	secondRunID := uuid.New()
	maxIterations := int32(3)
	caller := Caller{
		UserID: uuid.New(),
		WorkspaceMemberships: map[uuid.UUID]WorkspaceMembership{
			workspaceID: {WorkspaceID: workspaceID, Role: "workspace_member"},
		},
	}

	repo := &fakeRunCreationRepository{
		challengePackVersion:        repository.RunnableChallengePackVersion{ID: challengePackVersionID},
		defaultChallengeInputSetIDs: []uuid.UUID{challengeInputSetID},
		challengeIdentityIDs:        []uuid.UUID{uuid.New()},
		deployments: []repository.RunnableDeployment{
			{
				ID:                        deploymentID,
				OrganizationID:            uuid.New(),
				WorkspaceID:               workspaceID,
				Name:                      "Support Agent Deployment",
				AgentDeploymentSnapshotID: uuid.New(),
			},
		},
		createEvalSessionWithRunsResult: repository.CreateEvalSessionWithQueuedRunsResult{
			Session: domain.EvalSession{ID: sessionID, Status: domain.EvalSessionStatusQueued, Repetitions: 2, SchemaVersion: 1},
			Runs: []domain.Run{
				{ID: secondRunID, EvalSessionID: &sessionID, ExecutionPlan: json.RawMessage(`{"seed":2}`)},
				{ID: firstRunID, EvalSessionID: &sessionID, ExecutionPlan: json.RawMessage(`{"seed":1}`)},
			},
		},
	}
	manager := NewRunCreationManager(NewCallerWorkspaceAuthorizer(), repo, &fakeRunWorkflowStarter{}, nil)

	result, err := manager.CreateEvalSession(context.Background(), caller, CreateEvalSessionInput{
		WorkspaceID:            workspaceID,
		ChallengePackVersionID: challengePackVersionID,
		Participants: []EvalSessionParticipantInput{
			{AgentDeploymentID: &deploymentID, Label: "Primary"},
		},
		ExecutionMode: "single_agent",
		Name:          "Seeded eval",
		MaxIterations: &maxIterations,
		EvalSession: CreateEvalSessionConfigInput{
			Repetitions: 2,
			Aggregation: EvalSessionAggregationInput{
				Method:             "mean",
				ReportVariance:     true,
				ConfidenceInterval: 0.95,
			},
			RoutingTaskSnapshot: EvalSessionRoutingTaskSnapshotInput{
				Routing: json.RawMessage(`{"mode":"single_agent"}`),
				Task:    json.RawMessage(`{"pack_version":"v1"}`),
			},
			SeedFanout:    []int64{1, 2},
			SchemaVersion: 1,
		},
	})
	if err != nil {
		t.Fatalf("CreateEvalSession returned error: %v", err)
	}

	if len(result.SeededRuns) != 2 || result.SeededRuns[0].RunID != secondRunID || result.SeededRuns[0].Seed != 2 || result.SeededRuns[1].RunID != firstRunID || result.SeededRuns[1].Seed != 1 {
		t.Fatalf("seeded runs = %+v, want run/seed pairs extracted from execution plans", result.SeededRuns)
	}
	if got := executionPlanTestSeed(t, repo.createEvalSessionWithRunsParams.Runs[0].ExecutionPlan); got != 1 {
		t.Fatalf("first execution plan seed = %d, want 1", got)
	}
	if got := executionPlanTestSeed(t, repo.createEvalSessionWithRunsParams.Runs[1].ExecutionPlan); got != 2 {
		t.Fatalf("second execution plan seed = %d, want 2", got)
	}
	if got := executionPlanTestMaxIterations(t, repo.createEvalSessionWithRunsParams.Runs[0].ExecutionPlan); got != 3 {
		t.Fatalf("execution plan max_iterations = %d, want 3", got)
	}
	var routingSnapshot struct {
		SeedFanout struct {
			Strategy string  `json:"strategy"`
			Seeds    []int64 `json:"seeds"`
		} `json:"seed_fanout"`
	}
	if err := json.Unmarshal(repo.createEvalSessionWithRunsParams.Session.RoutingTaskSnapshot, &routingSnapshot); err != nil {
		t.Fatalf("decode routing task snapshot: %v", err)
	}
	if routingSnapshot.SeedFanout.Strategy != "explicit" || len(routingSnapshot.SeedFanout.Seeds) != 2 || routingSnapshot.SeedFanout.Seeds[1] != 2 {
		t.Fatalf("seed fanout snapshot = %+v, want explicit [1 2]", routingSnapshot.SeedFanout)
	}
}

func TestRunCreationManagerCreateEvalSessionExpandsRunMatrix(t *testing.T) {
	workspaceID := uuid.New()
	challengePackVersionID := uuid.New()
	challengeInputSetID := uuid.New()
	defaultDeploymentID := uuid.New()
	smokeDeploymentID := uuid.New()
	sessionID := uuid.New()
	defaultRunID := uuid.New()
	smokeRunID := uuid.New()
	maxIterations := int32(5)
	caller := Caller{
		UserID: uuid.New(),
		WorkspaceMemberships: map[uuid.UUID]WorkspaceMembership{
			workspaceID: {WorkspaceID: workspaceID, Role: "workspace_member"},
		},
	}

	repo := &fakeRunCreationRepository{
		challengePackVersion:        repository.RunnableChallengePackVersion{ID: challengePackVersionID},
		defaultChallengeInputSetIDs: []uuid.UUID{challengeInputSetID},
		challengeIdentityIDs:        []uuid.UUID{uuid.New()},
		deployments: []repository.RunnableDeployment{
			{
				ID:                        defaultDeploymentID,
				OrganizationID:            uuid.MustParse("00000000-0000-0000-0000-000000000111"),
				WorkspaceID:               workspaceID,
				Name:                      "Default Agent",
				AgentDeploymentSnapshotID: uuid.New(),
			},
			{
				ID:                        smokeDeploymentID,
				OrganizationID:            uuid.MustParse("00000000-0000-0000-0000-000000000111"),
				WorkspaceID:               workspaceID,
				Name:                      "Smoke Agent",
				AgentDeploymentSnapshotID: uuid.New(),
			},
		},
		createEvalSessionWithRunsResult: repository.CreateEvalSessionWithQueuedRunsResult{
			Session: domain.EvalSession{ID: sessionID, Status: domain.EvalSessionStatusQueued, Repetitions: 2, SchemaVersion: 1},
			Runs: []domain.Run{
				{ID: smokeRunID, EvalSessionID: &sessionID, ExecutionPlan: json.RawMessage(`{"seed":1,"series":{"matrix_key":"smoke:seed-1","deployment_lineup":"smoke"}}`)},
				{ID: defaultRunID, EvalSessionID: &sessionID, ExecutionPlan: json.RawMessage(`{"seed":1,"series":{"matrix_key":"default:seed-1","deployment_lineup":"default"}}`)},
			},
		},
	}
	manager := NewRunCreationManager(NewCallerWorkspaceAuthorizer(), repo, &fakeRunWorkflowStarter{}, nil)

	result, err := manager.CreateEvalSession(context.Background(), caller, CreateEvalSessionInput{
		WorkspaceID:            workspaceID,
		ChallengePackVersionID: challengePackVersionID,
		ExecutionMode:          "single_agent",
		Name:                   "Lineup race",
		MaxIterations:          &maxIterations,
		EvalSession: CreateEvalSessionConfigInput{
			Repetitions: 2,
			Aggregation: EvalSessionAggregationInput{
				Method:             "mean",
				ReportVariance:     true,
				ConfidenceInterval: 0.95,
			},
			RoutingTaskSnapshot: EvalSessionRoutingTaskSnapshotInput{
				Routing: json.RawMessage(`{"mode":"series"}`),
				Task:    json.RawMessage(`{"pack_version":"v1"}`),
			},
			RunMatrix: []EvalSessionRunMatrixEntryInput{
				{
					Key:              "default:seed-1",
					DeploymentLineup: "default",
					Seed:             int64Ptr(1),
					Participants: []EvalSessionParticipantInput{
						{AgentDeploymentID: &defaultDeploymentID, Label: "Primary"},
					},
				},
				{
					Key:              "smoke:seed-1",
					DeploymentLineup: "smoke",
					Seed:             int64Ptr(1),
					Participants: []EvalSessionParticipantInput{
						{AgentDeploymentID: &smokeDeploymentID, Label: "Primary"},
					},
				},
			},
			SchemaVersion: 1,
		},
	})
	if err != nil {
		t.Fatalf("CreateEvalSession returned error: %v", err)
	}

	if len(repo.createEvalSessionWithRunsParams.Runs) != 2 {
		t.Fatalf("queued run count = %d, want 2", len(repo.createEvalSessionWithRunsParams.Runs))
	}
	firstRun := repo.createEvalSessionWithRunsParams.Runs[0]
	secondRun := repo.createEvalSessionWithRunsParams.Runs[1]
	if firstRun.RunAgents[0].AgentDeploymentID != defaultDeploymentID || secondRun.RunAgents[0].AgentDeploymentID != smokeDeploymentID {
		t.Fatalf("run matrix deployments = %s/%s, want %s/%s", firstRun.RunAgents[0].AgentDeploymentID, secondRun.RunAgents[0].AgentDeploymentID, defaultDeploymentID, smokeDeploymentID)
	}
	if firstRun.Name != "Lineup race [1/2]" || secondRun.Name != "Lineup race [2/2]" {
		t.Fatalf("child names = %q/%q, want suffixed names", firstRun.Name, secondRun.Name)
	}
	if got := executionPlanTestSeed(t, firstRun.ExecutionPlan); got != 1 {
		t.Fatalf("first execution plan seed = %d, want 1", got)
	}
	if got := executionPlanTestMaxIterations(t, secondRun.ExecutionPlan); got != 5 {
		t.Fatalf("second execution plan max_iterations = %d, want 5", got)
	}
	matrixKey, lineup := executionPlanTestSeries(t, firstRun.ExecutionPlan)
	if matrixKey != "default:seed-1" || lineup != "default" {
		t.Fatalf("first execution plan series = %q/%q, want default metadata", matrixKey, lineup)
	}
	matrixKey, lineup = executionPlanTestSeries(t, secondRun.ExecutionPlan)
	if matrixKey != "smoke:seed-1" || lineup != "smoke" {
		t.Fatalf("second execution plan series = %q/%q, want smoke metadata", matrixKey, lineup)
	}
	if len(result.SeriesRuns) != 2 ||
		result.SeriesRuns[0].RunID != smokeRunID ||
		result.SeriesRuns[0].DeploymentLineup != "smoke" ||
		result.SeriesRuns[0].MatrixKey != "smoke:seed-1" ||
		result.SeriesRuns[1].RunID != defaultRunID ||
		result.SeriesRuns[1].DeploymentLineup != "default" ||
		result.SeriesRuns[1].MatrixKey != "default:seed-1" {
		t.Fatalf("series runs = %+v, want metadata from each run execution plan", result.SeriesRuns)
	}
	var routingSnapshot struct {
		RunMatrix []struct {
			Key              string `json:"key"`
			DeploymentLineup string `json:"deployment_lineup"`
			Seed             int64  `json:"seed"`
		} `json:"run_matrix"`
	}
	if err := json.Unmarshal(repo.createEvalSessionWithRunsParams.Session.RoutingTaskSnapshot, &routingSnapshot); err != nil {
		t.Fatalf("decode routing task snapshot: %v", err)
	}
	if len(routingSnapshot.RunMatrix) != 2 || routingSnapshot.RunMatrix[1].DeploymentLineup != "smoke" {
		t.Fatalf("routing run_matrix = %+v, want matrix metadata persisted", routingSnapshot.RunMatrix)
	}
}

func TestRunCreationManagerCreateEvalSessionStartsEvalSessionWorkflow(t *testing.T) {
	workspaceID := uuid.New()
	challengePackVersionID := uuid.New()
	challengeInputSetID := uuid.New()
	deploymentID := uuid.New()
	sessionID := uuid.New()
	caller := Caller{
		UserID: uuid.New(),
		WorkspaceMemberships: map[uuid.UUID]WorkspaceMembership{
			workspaceID: {WorkspaceID: workspaceID, Role: "workspace_member"},
		},
	}

	repo := &fakeRunCreationRepository{
		challengePackVersion:        repository.RunnableChallengePackVersion{ID: challengePackVersionID},
		defaultChallengeInputSetIDs: []uuid.UUID{challengeInputSetID},
		challengeIdentityIDs:        []uuid.UUID{uuid.New()},
		deployments: []repository.RunnableDeployment{
			{
				ID:                        deploymentID,
				OrganizationID:            uuid.New(),
				WorkspaceID:               workspaceID,
				Name:                      "Support Agent Deployment",
				AgentDeploymentSnapshotID: uuid.New(),
			},
		},
		createEvalSessionWithRunsResult: repository.CreateEvalSessionWithQueuedRunsResult{
			Session: domain.EvalSession{
				ID:            sessionID,
				Status:        domain.EvalSessionStatusQueued,
				Repetitions:   1,
				SchemaVersion: 1,
			},
			Runs: []domain.Run{
				{ID: uuid.New(), EvalSessionID: &sessionID},
			},
		},
	}
	evalStarter := &fakeEvalSessionWorkflowStarter{}
	manager := NewRunCreationManager(NewCallerWorkspaceAuthorizer(), repo, &fakeRunWorkflowStarter{}, nil).
		WithEvalSessionWorkflowStarter(evalStarter)

	_, err := manager.CreateEvalSession(context.Background(), caller, CreateEvalSessionInput{
		WorkspaceID:            workspaceID,
		ChallengePackVersionID: challengePackVersionID,
		Participants: []EvalSessionParticipantInput{
			{AgentDeploymentID: &deploymentID, Label: "Primary"},
		},
		ExecutionMode: "single_agent",
		EvalSession: CreateEvalSessionConfigInput{
			Repetitions: 1,
			Aggregation: EvalSessionAggregationInput{
				Method:             "mean",
				ReportVariance:     true,
				ConfidenceInterval: 0.95,
			},
			RoutingTaskSnapshot: EvalSessionRoutingTaskSnapshotInput{
				Routing: json.RawMessage(`{"mode":"single_agent"}`),
				Task:    json.RawMessage(`{"pack_version":"v1"}`),
			},
			SchemaVersion: 1,
		},
	})
	if err != nil {
		t.Fatalf("CreateEvalSession returned error: %v", err)
	}
	if evalStarter.startedEvalSessionID != sessionID {
		t.Fatalf("started eval session id = %s, want %s", evalStarter.startedEvalSessionID, sessionID)
	}
}

func TestRunCreationManagerCreateEvalSessionPersistsAggregationReliabilityWeight(t *testing.T) {
	workspaceID := uuid.New()
	challengePackVersionID := uuid.New()
	challengeInputSetID := uuid.New()
	deploymentID := uuid.New()
	sessionID := uuid.New()
	caller := Caller{
		UserID: uuid.New(),
		WorkspaceMemberships: map[uuid.UUID]WorkspaceMembership{
			workspaceID: {WorkspaceID: workspaceID, Role: "workspace_member"},
		},
	}

	repo := &fakeRunCreationRepository{
		challengePackVersion:        repository.RunnableChallengePackVersion{ID: challengePackVersionID},
		defaultChallengeInputSetIDs: []uuid.UUID{challengeInputSetID},
		challengeIdentityIDs:        []uuid.UUID{uuid.New()},
		deployments: []repository.RunnableDeployment{
			{
				ID:                        deploymentID,
				OrganizationID:            uuid.New(),
				WorkspaceID:               workspaceID,
				Name:                      "Support Agent Deployment",
				AgentDeploymentSnapshotID: uuid.New(),
			},
		},
		createEvalSessionWithRunsResult: repository.CreateEvalSessionWithQueuedRunsResult{
			Session: domain.EvalSession{
				ID:            sessionID,
				Status:        domain.EvalSessionStatusQueued,
				Repetitions:   1,
				SchemaVersion: 1,
			},
			Runs: []domain.Run{
				{ID: uuid.New(), EvalSessionID: &sessionID},
			},
		},
	}

	manager := NewRunCreationManager(NewCallerWorkspaceAuthorizer(), repo, &fakeRunWorkflowStarter{}, nil)
	reliabilityWeight := 0.85

	_, err := manager.CreateEvalSession(context.Background(), caller, CreateEvalSessionInput{
		WorkspaceID:            workspaceID,
		ChallengePackVersionID: challengePackVersionID,
		Participants: []EvalSessionParticipantInput{
			{AgentDeploymentID: &deploymentID, Label: "Primary"},
		},
		ExecutionMode: "single_agent",
		EvalSession: CreateEvalSessionConfigInput{
			Repetitions: 1,
			Aggregation: EvalSessionAggregationInput{
				Method:             "mean",
				ReportVariance:     true,
				ConfidenceInterval: 0.95,
				ReliabilityWeight:  &reliabilityWeight,
			},
			RoutingTaskSnapshot: EvalSessionRoutingTaskSnapshotInput{
				Routing: json.RawMessage(`{"mode":"single_agent"}`),
				Task:    json.RawMessage(`{"pack_version":"v1"}`),
			},
			SchemaVersion: 1,
		},
	})
	if err != nil {
		t.Fatalf("CreateEvalSession returned error: %v", err)
	}
	if got := string(repo.createEvalSessionWithRunsParams.Session.AggregationConfig); got != `{"confidence_interval":0.95,"method":"mean","reliability_weight":0.85,"report_variance":true,"schema_version":1}` {
		t.Fatalf("aggregation config = %s, want reliability_weight persisted", got)
	}
}

func TestRunCreationManagerCreateEvalSessionRejectsUnresolvedDeployment(t *testing.T) {
	workspaceID := uuid.New()
	challengePackVersionID := uuid.New()
	missingDeploymentID := uuid.New()
	manager := NewRunCreationManager(NewCallerWorkspaceAuthorizer(), &fakeRunCreationRepository{
		challengePackVersion: repository.RunnableChallengePackVersion{ID: challengePackVersionID},
	}, &fakeRunWorkflowStarter{}, nil)

	_, err := manager.CreateEvalSession(context.Background(), Caller{
		UserID: uuid.New(),
		WorkspaceMemberships: map[uuid.UUID]WorkspaceMembership{
			workspaceID: {WorkspaceID: workspaceID, Role: "workspace_member"},
		},
	}, CreateEvalSessionInput{
		WorkspaceID:            workspaceID,
		ChallengePackVersionID: challengePackVersionID,
		Participants: []EvalSessionParticipantInput{
			{AgentDeploymentID: &missingDeploymentID, Label: "Primary"},
		},
		ExecutionMode: "single_agent",
		EvalSession: CreateEvalSessionConfigInput{
			Repetitions: 1,
			Aggregation: EvalSessionAggregationInput{
				Method:             "mean",
				ReportVariance:     true,
				ConfidenceInterval: 0.95,
			},
			RoutingTaskSnapshot: EvalSessionRoutingTaskSnapshotInput{
				Routing: json.RawMessage(`{"mode":"single_agent"}`),
				Task:    json.RawMessage(`{"pack_version":"v1"}`),
			},
			SchemaVersion: 1,
		},
	})
	if err == nil {
		t.Fatal("expected validation error")
	}

	var validationErr evalSessionValidationError
	if !errors.As(err, &validationErr) {
		t.Fatalf("error = %v, want evalSessionValidationError", err)
	}
	if len(validationErr.Errors) != 1 || validationErr.Errors[0].Code != "participants.agent_deployment_id.unresolved" {
		t.Fatalf("validation errors = %+v, want unresolved participant deployment", validationErr.Errors)
	}
}

func TestRunCreationManagerRejectsChallengeInputSetFromAnotherPackVersion(t *testing.T) {
	workspaceID := uuid.New()
	challengePackVersionID := uuid.New()
	challengeInputSetID := uuid.New()
	deploymentID := uuid.New()
	caller := Caller{
		UserID: uuid.New(),
		WorkspaceMemberships: map[uuid.UUID]WorkspaceMembership{
			workspaceID: {WorkspaceID: workspaceID, Role: "workspace_member"},
		},
	}

	manager := NewRunCreationManager(NewCallerWorkspaceAuthorizer(), &fakeRunCreationRepository{
		challengePackVersion: repository.RunnableChallengePackVersion{ID: challengePackVersionID},
		challengeInputSet: repository.ChallengeInputSet{
			ID:                     challengeInputSetID,
			ChallengePackVersionID: uuid.New(),
		},
		deployments: []repository.RunnableDeployment{
			{
				ID:                        deploymentID,
				OrganizationID:            uuid.New(),
				WorkspaceID:               workspaceID,
				Name:                      "Support Agent Deployment",
				AgentDeploymentSnapshotID: uuid.New(),
			},
		},
	}, &fakeRunWorkflowStarter{}, nil)

	_, err := manager.CreateRun(context.Background(), caller, CreateRunInput{
		WorkspaceID:            workspaceID,
		ChallengePackVersionID: challengePackVersionID,
		ChallengeInputSetID:    &challengeInputSetID,
		AgentDeploymentIDs:     []uuid.UUID{deploymentID},
	})
	if err == nil {
		t.Fatalf("expected validation error")
	}

	var validationErr RunCreationValidationError
	if !errors.As(err, &validationErr) {
		t.Fatalf("error = %v, want RunCreationValidationError", err)
	}
	if validationErr.Code != "invalid_challenge_input_set_id" {
		t.Fatalf("validation code = %q, want invalid_challenge_input_set_id", validationErr.Code)
	}
}

func TestRunCreationManagerRejectsMissingChallengeInputSet(t *testing.T) {
	workspaceID := uuid.New()
	challengePackVersionID := uuid.New()
	challengeInputSetID := uuid.New()
	deploymentID := uuid.New()
	manager := NewRunCreationManager(NewCallerWorkspaceAuthorizer(), &fakeRunCreationRepository{
		challengePackVersion: repository.RunnableChallengePackVersion{ID: challengePackVersionID},
		challengeInputSetErr: repository.ErrChallengeInputSetNotFound,
		deployments: []repository.RunnableDeployment{
			{
				ID:                        deploymentID,
				OrganizationID:            uuid.New(),
				WorkspaceID:               workspaceID,
				Name:                      "Support Agent Deployment",
				AgentDeploymentSnapshotID: uuid.New(),
			},
		},
	}, &fakeRunWorkflowStarter{}, nil)

	_, err := manager.CreateRun(context.Background(), Caller{
		UserID: uuid.New(),
		WorkspaceMemberships: map[uuid.UUID]WorkspaceMembership{
			workspaceID: {WorkspaceID: workspaceID, Role: "workspace_member"},
		},
	}, CreateRunInput{
		WorkspaceID:            workspaceID,
		ChallengePackVersionID: challengePackVersionID,
		ChallengeInputSetID:    &challengeInputSetID,
		AgentDeploymentIDs:     []uuid.UUID{deploymentID},
	})
	if err == nil {
		t.Fatalf("expected validation error")
	}

	var validationErr RunCreationValidationError
	if !errors.As(err, &validationErr) {
		t.Fatalf("error = %v, want RunCreationValidationError", err)
	}
	if validationErr.Code != "invalid_challenge_input_set_id" {
		t.Fatalf("validation code = %q, want invalid_challenge_input_set_id", validationErr.Code)
	}
}

func TestRunCreationManagerRejectsDeploymentOutsideWorkspace(t *testing.T) {
	workspaceID := uuid.New()
	challengePackVersionID := uuid.New()
	deploymentID := uuid.New()
	manager := NewRunCreationManager(NewCallerWorkspaceAuthorizer(), &fakeRunCreationRepository{
		challengePackVersion: repository.RunnableChallengePackVersion{ID: challengePackVersionID},
		deployments:          nil,
	}, &fakeRunWorkflowStarter{}, nil)

	_, err := manager.CreateRun(context.Background(), Caller{
		UserID: uuid.New(),
		WorkspaceMemberships: map[uuid.UUID]WorkspaceMembership{
			workspaceID: {WorkspaceID: workspaceID, Role: "workspace_member"},
		},
	}, CreateRunInput{
		WorkspaceID:            workspaceID,
		ChallengePackVersionID: challengePackVersionID,
		AgentDeploymentIDs:     []uuid.UUID{deploymentID},
	})
	if err == nil {
		t.Fatalf("expected validation error")
	}

	var validationErr RunCreationValidationError
	if !errors.As(err, &validationErr) {
		t.Fatalf("error = %v, want RunCreationValidationError", err)
	}
	if validationErr.Code != "invalid_agent_deployment_ids" {
		t.Fatalf("validation code = %q, want invalid_agent_deployment_ids", validationErr.Code)
	}
}

func TestRunCreationManagerRejectsForbiddenWorkspaceAccess(t *testing.T) {
	workspaceID := uuid.New()
	manager := NewRunCreationManager(NewCallerWorkspaceAuthorizer(), &fakeRunCreationRepository{}, &fakeRunWorkflowStarter{}, nil)

	_, err := manager.CreateRun(context.Background(), Caller{
		UserID:               uuid.New(),
		WorkspaceMemberships: map[uuid.UUID]WorkspaceMembership{},
	}, CreateRunInput{
		WorkspaceID:            workspaceID,
		ChallengePackVersionID: uuid.New(),
		AgentDeploymentIDs:     []uuid.UUID{uuid.New()},
	})
	if err == nil {
		t.Fatalf("expected forbidden error")
	}
	if !errors.Is(err, ErrForbidden) {
		t.Fatalf("error = %v, want ErrForbidden", err)
	}
}

func TestRunCreationManagerAutoSelectsSingleInputSet(t *testing.T) {
	workspaceID := uuid.New()
	challengePackVersionID := uuid.New()
	inputSetID := uuid.New()
	deploymentID := uuid.New()
	snapshotID := uuid.New()
	runID := uuid.New()
	caller := Caller{
		UserID: uuid.New(),
		WorkspaceMemberships: map[uuid.UUID]WorkspaceMembership{
			workspaceID: {WorkspaceID: workspaceID, Role: "workspace_member"},
		},
	}

	repo := &fakeRunCreationRepository{
		challengePackVersion:        repository.RunnableChallengePackVersion{ID: challengePackVersionID},
		defaultChallengeInputSetIDs: []uuid.UUID{inputSetID},
		deployments: []repository.RunnableDeployment{
			{
				ID:                        deploymentID,
				OrganizationID:            uuid.New(),
				WorkspaceID:               workspaceID,
				Name:                      "Agent",
				AgentDeploymentSnapshotID: snapshotID,
			},
		},
		createResult: repository.CreateQueuedRunResult{
			Run: domain.Run{
				ID:                     runID,
				WorkspaceID:            workspaceID,
				ChallengePackVersionID: challengePackVersionID,
				ChallengeInputSetID:    &inputSetID,
				Status:                 domain.RunStatusQueued,
				ExecutionMode:          "single_agent",
			},
		},
	}
	starter := &fakeRunWorkflowStarter{}
	manager := NewRunCreationManager(NewCallerWorkspaceAuthorizer(), repo, starter, nil)

	// Create a run WITHOUT specifying challenge_input_set_id.
	_, err := manager.CreateRun(context.Background(), caller, CreateRunInput{
		WorkspaceID:            workspaceID,
		ChallengePackVersionID: challengePackVersionID,
		AgentDeploymentIDs:     []uuid.UUID{deploymentID},
	})
	if err != nil {
		t.Fatalf("CreateRun returned error: %v", err)
	}

	if repo.createParams == nil {
		t.Fatal("expected CreateQueuedRun to be called")
	}
	if repo.createParams.ChallengeInputSetID == nil {
		t.Fatal("expected auto-selected challenge_input_set_id, got nil")
	}
	if *repo.createParams.ChallengeInputSetID != inputSetID {
		t.Fatalf("auto-selected input set = %s, want %s", *repo.createParams.ChallengeInputSetID, inputSetID)
	}
}

func TestRunCreationManagerSelectsDatasetInputSetsByWorkspace(t *testing.T) {
	ownerID, otherWorkspaceID := uuid.New(), uuid.New()
	versionID, inputSetID, deploymentID := uuid.New(), uuid.New(), uuid.New()
	unknownSet := RunCreationValidationError{
		Code:    "invalid_challenge_input_set_id",
		Message: "challenge_input_set_id must reference an active challenge input set",
	}
	tests := []struct {
		name        string
		workspaceID uuid.UUID
		requested   *uuid.UUID
		setVersion  uuid.UUID
		want        *uuid.UUID
		wantErr     error
	}{
		{name: "owner explicit", workspaceID: ownerID, requested: &inputSetID, want: &inputSetID},
		// A dataset input set is never a default input set, also for the owner.
		{name: "owner default", workspaceID: ownerID},
		{name: "other workspace explicit", workspaceID: otherWorkspaceID, requested: &inputSetID, wantErr: unknownSet},
		{name: "other workspace explicit on another version", workspaceID: otherWorkspaceID, requested: &inputSetID, setVersion: uuid.New(), wantErr: unknownSet},
		{name: "other workspace default", workspaceID: otherWorkspaceID},
	}

	for _, tt := range tests {
		newRepo := func() *fakeRunCreationRepository {
			setVersion := tt.setVersion
			if setVersion == uuid.Nil {
				setVersion = versionID
			}
			return &fakeRunCreationRepository{
				challengePackVersion:  repository.RunnableChallengePackVersion{ID: versionID},
				challengeInputSet:     repository.ChallengeInputSet{ID: inputSetID, ChallengePackVersionID: setVersion},
				datasetInputSetOwners: map[uuid.UUID]uuid.UUID{inputSetID: ownerID},
				deployments: []repository.RunnableDeployment{{
					ID: deploymentID, WorkspaceID: tt.workspaceID,
					OrganizationID: uuid.New(), AgentDeploymentSnapshotID: uuid.New(),
				}},
			}
		}
		caller := datasetEvalCaller(tt.workspaceID)
		check := func(t *testing.T, err error, queued *repository.CreateQueuedRunParams) {
			t.Helper()
			if !errors.Is(err, tt.wantErr) {
				t.Fatalf("error = %v, want %v", err, tt.wantErr)
			}
			if tt.wantErr != nil {
				if queued != nil {
					t.Fatal("queued a run for an unavailable input set")
				}
				return
			}
			if queued == nil {
				t.Fatal("expected a queued run")
			}
			got := queued.ChallengeInputSetID
			if (got == nil) != (tt.want == nil) || (got != nil && *got != *tt.want) {
				t.Fatalf("queued input set = %v, want %v", got, tt.want)
			}
		}

		t.Run("run/"+tt.name, func(t *testing.T) {
			repo := newRepo()
			manager := NewRunCreationManager(NewCallerWorkspaceAuthorizer(), repo, &fakeRunWorkflowStarter{}, nil)
			_, err := manager.CreateRun(context.Background(), caller, CreateRunInput{
				WorkspaceID: tt.workspaceID, ChallengePackVersionID: versionID,
				ChallengeInputSetID: tt.requested, AgentDeploymentIDs: []uuid.UUID{deploymentID},
			})
			check(t, err, repo.createParams)
		})

		t.Run("eval session/"+tt.name, func(t *testing.T) {
			repo := newRepo()
			manager := NewRunCreationManager(NewCallerWorkspaceAuthorizer(), repo, &fakeRunWorkflowStarter{}, nil)
			_, err := manager.CreateEvalSession(context.Background(), caller, CreateEvalSessionInput{
				WorkspaceID: tt.workspaceID, ChallengePackVersionID: versionID, ChallengeInputSetID: tt.requested,
				Participants: []EvalSessionParticipantInput{{AgentDeploymentID: &deploymentID}},
				EvalSession:  CreateEvalSessionConfigInput{Repetitions: 1, SchemaVersion: 1},
			})
			var queued *repository.CreateQueuedRunParams
			if params := repo.createEvalSessionWithRunsParams; params != nil {
				if len(params.Runs) != 1 {
					t.Fatalf("queued %d runs, want 1", len(params.Runs))
				}
				queued = &params.Runs[0]
			}
			check(t, err, queued)
		})
	}
}

func TestRunCreationManagerRejectsAmbiguousInputSets(t *testing.T) {
	workspaceID := uuid.New()
	challengePackVersionID := uuid.New()
	deploymentID := uuid.New()
	caller := Caller{
		UserID: uuid.New(),
		WorkspaceMemberships: map[uuid.UUID]WorkspaceMembership{
			workspaceID: {WorkspaceID: workspaceID, Role: "workspace_member"},
		},
	}

	repo := &fakeRunCreationRepository{
		challengePackVersion:        repository.RunnableChallengePackVersion{ID: challengePackVersionID},
		defaultChallengeInputSetIDs: []uuid.UUID{uuid.New(), uuid.New()},
		deployments: []repository.RunnableDeployment{
			{
				ID:                        deploymentID,
				OrganizationID:            uuid.New(),
				WorkspaceID:               workspaceID,
				Name:                      "Agent",
				AgentDeploymentSnapshotID: uuid.New(),
			},
		},
	}
	manager := NewRunCreationManager(NewCallerWorkspaceAuthorizer(), repo, &fakeRunWorkflowStarter{}, nil)

	_, err := manager.CreateRun(context.Background(), caller, CreateRunInput{
		WorkspaceID:            workspaceID,
		ChallengePackVersionID: challengePackVersionID,
		AgentDeploymentIDs:     []uuid.UUID{deploymentID},
	})
	if err == nil {
		t.Fatal("expected validation error for ambiguous input sets")
	}

	var validationErr RunCreationValidationError
	if !errors.As(err, &validationErr) {
		t.Fatalf("error = %v, want RunCreationValidationError", err)
	}
	if validationErr.Code != "missing_challenge_input_set_id" {
		t.Fatalf("validation code = %q, want missing_challenge_input_set_id", validationErr.Code)
	}
}

func TestRunCreationManagerProceedsWithoutInputSetsWhenNoneExist(t *testing.T) {
	workspaceID := uuid.New()
	challengePackVersionID := uuid.New()
	deploymentID := uuid.New()
	runID := uuid.New()
	caller := Caller{
		UserID: uuid.New(),
		WorkspaceMemberships: map[uuid.UUID]WorkspaceMembership{
			workspaceID: {WorkspaceID: workspaceID, Role: "workspace_member"},
		},
	}

	repo := &fakeRunCreationRepository{
		challengePackVersion: repository.RunnableChallengePackVersion{ID: challengePackVersionID},
		deployments: []repository.RunnableDeployment{
			{
				ID:                        deploymentID,
				OrganizationID:            uuid.New(),
				WorkspaceID:               workspaceID,
				Name:                      "Agent",
				AgentDeploymentSnapshotID: uuid.New(),
			},
		},
		createResult: repository.CreateQueuedRunResult{
			Run: domain.Run{
				ID:                     runID,
				WorkspaceID:            workspaceID,
				ChallengePackVersionID: challengePackVersionID,
				Status:                 domain.RunStatusQueued,
				ExecutionMode:          "single_agent",
			},
		},
	}
	manager := NewRunCreationManager(NewCallerWorkspaceAuthorizer(), repo, &fakeRunWorkflowStarter{}, nil)

	_, err := manager.CreateRun(context.Background(), caller, CreateRunInput{
		WorkspaceID:            workspaceID,
		ChallengePackVersionID: challengePackVersionID,
		AgentDeploymentIDs:     []uuid.UUID{deploymentID},
	})
	if err != nil {
		t.Fatalf("CreateRun returned error: %v", err)
	}

	if repo.createParams == nil {
		t.Fatal("expected CreateQueuedRun to be called")
	}
	if repo.createParams.ChallengeInputSetID != nil {
		t.Fatalf("expected nil challenge_input_set_id, got %s", *repo.createParams.ChallengeInputSetID)
	}
}

func TestRunCreationManagerResolvesRegressionSelectionsWithOfficialPackMode(t *testing.T) {
	workspaceID := uuid.New()
	challengePackVersionID := uuid.New()
	challengePackID := uuid.New()
	deploymentID := uuid.New()
	runID := uuid.New()
	suiteID := uuid.New()
	directCaseID := uuid.New()
	suiteCaseID := uuid.New()
	challengeA := uuid.New()
	challengeB := uuid.New()
	challengeC := uuid.New()

	repo := &fakeRunCreationRepository{
		challengePackVersion: repository.RunnableChallengePackVersion{
			ID:              challengePackVersionID,
			ChallengePackID: challengePackID,
		},
		challengeIdentityIDs: []uuid.UUID{challengeA, challengeC},
		deployments: []repository.RunnableDeployment{
			{
				ID:                        deploymentID,
				OrganizationID:            uuid.New(),
				WorkspaceID:               workspaceID,
				Name:                      "Agent",
				AgentDeploymentSnapshotID: uuid.New(),
			},
		},
		regressionSuites: map[uuid.UUID]repository.RegressionSuite{
			suiteID: {
				ID:                    suiteID,
				WorkspaceID:           workspaceID,
				SourceChallengePackID: challengePackID,
				Status:                domain.RegressionSuiteStatusActive,
			},
		},
		regressionCasesBySuite: map[uuid.UUID][]repository.RegressionCase{
			suiteID: {
				{ID: directCaseID, SuiteID: suiteID, WorkspaceID: workspaceID, Status: domain.RegressionCaseStatusActive, SourceChallengeIdentityID: challengeA},
				{ID: suiteCaseID, SuiteID: suiteID, WorkspaceID: workspaceID, Status: domain.RegressionCaseStatusActive, SourceChallengeIdentityID: challengeB},
			},
		},
		regressionCases: map[uuid.UUID]repository.RegressionCase{
			directCaseID: {ID: directCaseID, SuiteID: suiteID, WorkspaceID: workspaceID, Status: domain.RegressionCaseStatusActive, SourceChallengeIdentityID: challengeA},
		},
		createResult: repository.CreateQueuedRunResult{
			Run: domain.Run{
				ID:               runID,
				WorkspaceID:      workspaceID,
				OfficialPackMode: domain.OfficialPackModeFull,
				Status:           domain.RunStatusQueued,
				ExecutionMode:    "single_agent",
			},
		},
	}

	manager := NewRunCreationManager(NewCallerWorkspaceAuthorizer(), repo, &fakeRunWorkflowStarter{}, nil)
	_, err := manager.CreateRun(context.Background(), Caller{
		UserID: uuid.New(),
		WorkspaceMemberships: map[uuid.UUID]WorkspaceMembership{
			workspaceID: {WorkspaceID: workspaceID, Role: "workspace_member"},
		},
	}, CreateRunInput{
		WorkspaceID:            workspaceID,
		ChallengePackVersionID: challengePackVersionID,
		OfficialPackMode:       domain.OfficialPackModeFull,
		AgentDeploymentIDs:     []uuid.UUID{deploymentID},
		RegressionSuiteIDs:     []uuid.UUID{suiteID},
		RegressionCaseIDs:      []uuid.UUID{directCaseID},
	})
	if err != nil {
		t.Fatalf("CreateRun returned error: %v", err)
	}

	if repo.createParams == nil {
		t.Fatal("expected CreateQueuedRun to be called")
	}
	if repo.createParams.OfficialPackMode != domain.OfficialPackModeFull {
		t.Fatalf("official pack mode = %q, want %q", repo.createParams.OfficialPackMode, domain.OfficialPackModeFull)
	}

	var (
		sawDirectA   bool
		sawSuiteA    bool
		sawSuiteB    bool
		sawOfficialC bool
	)
	for _, selection := range repo.createParams.CaseSelections {
		switch {
		case selection.RegressionCaseID != nil &&
			*selection.RegressionCaseID == directCaseID &&
			selection.SelectionOrigin == repository.RunCaseSelectionOriginRegressionCase:
			sawDirectA = true
		case selection.RegressionCaseID != nil &&
			*selection.RegressionCaseID == directCaseID &&
			selection.SelectionOrigin == repository.RunCaseSelectionOriginRegressionSuite:
			sawSuiteA = true
		case selection.RegressionCaseID != nil &&
			*selection.RegressionCaseID == suiteCaseID &&
			selection.SelectionOrigin == repository.RunCaseSelectionOriginRegressionSuite:
			sawSuiteB = true
		case selection.RegressionCaseID == nil &&
			selection.ChallengeIdentityID == challengeC &&
			selection.SelectionOrigin == repository.RunCaseSelectionOriginOfficial:
			sawOfficialC = true
		}
	}

	if !sawDirectA {
		t.Fatal("expected direct regression-case selection for challenge A")
	}
	if !sawSuiteA {
		t.Fatal("expected suite-backed selection for challenge A")
	}
	if !sawSuiteB {
		t.Fatal("expected suite-backed selection for challenge B")
	}
	if !sawOfficialC {
		t.Fatal("expected official selection for challenge C")
	}
}

func TestRunCreationManagerRejectsSuiteOnlyWithoutRegressionSelection(t *testing.T) {
	workspaceID := uuid.New()
	manager := NewRunCreationManager(NewCallerWorkspaceAuthorizer(), &fakeRunCreationRepository{}, &fakeRunWorkflowStarter{}, nil)

	_, err := manager.CreateRun(context.Background(), Caller{
		UserID: uuid.New(),
		WorkspaceMemberships: map[uuid.UUID]WorkspaceMembership{
			workspaceID: {WorkspaceID: workspaceID, Role: "workspace_member"},
		},
	}, CreateRunInput{
		WorkspaceID:            workspaceID,
		ChallengePackVersionID: uuid.New(),
		OfficialPackMode:       domain.OfficialPackModeSuiteOnly,
		AgentDeploymentIDs:     []uuid.UUID{uuid.New()},
	})
	if err == nil {
		t.Fatal("expected validation error")
	}

	var validationErr RunCreationValidationError
	if !errors.As(err, &validationErr) {
		t.Fatalf("error = %v, want RunCreationValidationError", err)
	}
	if validationErr.Code != "missing_regression_selection" {
		t.Fatalf("validation code = %q, want missing_regression_selection", validationErr.Code)
	}
}

func TestRunCreationManagerRejectsRegressionCaseOutsideWorkspace(t *testing.T) {
	workspaceID := uuid.New()
	challengePackVersionID := uuid.New()
	challengePackID := uuid.New()
	deploymentID := uuid.New()
	regressionCaseID := uuid.New()
	suiteID := uuid.New()

	repo := &fakeRunCreationRepository{
		challengePackVersion: repository.RunnableChallengePackVersion{
			ID:              challengePackVersionID,
			ChallengePackID: challengePackID,
		},
		deployments: []repository.RunnableDeployment{
			{
				ID:                        deploymentID,
				OrganizationID:            uuid.New(),
				WorkspaceID:               workspaceID,
				Name:                      "Agent",
				AgentDeploymentSnapshotID: uuid.New(),
			},
		},
		regressionSuites: map[uuid.UUID]repository.RegressionSuite{
			suiteID: {
				ID:                    suiteID,
				WorkspaceID:           uuid.New(),
				SourceChallengePackID: challengePackID,
				Status:                domain.RegressionSuiteStatusActive,
			},
		},
		regressionCases: map[uuid.UUID]repository.RegressionCase{
			regressionCaseID: {
				ID:                        regressionCaseID,
				SuiteID:                   suiteID,
				WorkspaceID:               uuid.New(),
				Status:                    domain.RegressionCaseStatusActive,
				SourceChallengeIdentityID: uuid.New(),
			},
		},
	}

	manager := NewRunCreationManager(NewCallerWorkspaceAuthorizer(), repo, &fakeRunWorkflowStarter{}, nil)
	_, err := manager.CreateRun(context.Background(), Caller{
		UserID: uuid.New(),
		WorkspaceMemberships: map[uuid.UUID]WorkspaceMembership{
			workspaceID: {WorkspaceID: workspaceID, Role: "workspace_member"},
		},
	}, CreateRunInput{
		WorkspaceID:            workspaceID,
		ChallengePackVersionID: challengePackVersionID,
		AgentDeploymentIDs:     []uuid.UUID{deploymentID},
		RegressionCaseIDs:      []uuid.UUID{regressionCaseID},
	})
	if err == nil {
		t.Fatal("expected validation error")
	}

	var validationErr RunCreationValidationError
	if !errors.As(err, &validationErr) {
		t.Fatalf("error = %v, want RunCreationValidationError", err)
	}
	if validationErr.Code != "invalid_regression_case_ids" {
		t.Fatalf("validation code = %q, want invalid_regression_case_ids", validationErr.Code)
	}
}

func TestRunCreationManagerRejectsRegressionSuiteFromDifferentPack(t *testing.T) {
	workspaceID := uuid.New()
	challengePackVersionID := uuid.New()
	challengePackID := uuid.New()
	deploymentID := uuid.New()
	suiteID := uuid.New()

	repo := &fakeRunCreationRepository{
		challengePackVersion: repository.RunnableChallengePackVersion{
			ID:              challengePackVersionID,
			ChallengePackID: challengePackID,
		},
		deployments: []repository.RunnableDeployment{
			{
				ID:                        deploymentID,
				OrganizationID:            uuid.New(),
				WorkspaceID:               workspaceID,
				Name:                      "Agent",
				AgentDeploymentSnapshotID: uuid.New(),
			},
		},
		regressionSuites: map[uuid.UUID]repository.RegressionSuite{
			suiteID: {
				ID:                    suiteID,
				WorkspaceID:           workspaceID,
				SourceChallengePackID: uuid.New(),
				Status:                domain.RegressionSuiteStatusActive,
			},
		},
	}

	manager := NewRunCreationManager(NewCallerWorkspaceAuthorizer(), repo, &fakeRunWorkflowStarter{}, nil)
	_, err := manager.CreateRun(context.Background(), Caller{
		UserID: uuid.New(),
		WorkspaceMemberships: map[uuid.UUID]WorkspaceMembership{
			workspaceID: {WorkspaceID: workspaceID, Role: "workspace_member"},
		},
	}, CreateRunInput{
		WorkspaceID:            workspaceID,
		ChallengePackVersionID: challengePackVersionID,
		AgentDeploymentIDs:     []uuid.UUID{deploymentID},
		RegressionSuiteIDs:     []uuid.UUID{suiteID},
	})
	if err == nil {
		t.Fatal("expected validation error")
	}

	var validationErr RunCreationValidationError
	if !errors.As(err, &validationErr) {
		t.Fatalf("error = %v, want RunCreationValidationError", err)
	}
	if validationErr.Code != "invalid_regression_suite_ids" {
		t.Fatalf("validation code = %q, want invalid_regression_suite_ids", validationErr.Code)
	}
}

func TestRunCreationManagerRejectsInactiveRegressionSuite(t *testing.T) {
	workspaceID := uuid.New()
	challengePackVersionID := uuid.New()
	challengePackID := uuid.New()
	deploymentID := uuid.New()
	suiteID := uuid.New()

	repo := &fakeRunCreationRepository{
		challengePackVersion: repository.RunnableChallengePackVersion{
			ID:              challengePackVersionID,
			ChallengePackID: challengePackID,
		},
		deployments: []repository.RunnableDeployment{
			{
				ID:                        deploymentID,
				OrganizationID:            uuid.New(),
				WorkspaceID:               workspaceID,
				Name:                      "Agent",
				AgentDeploymentSnapshotID: uuid.New(),
			},
		},
		regressionSuites: map[uuid.UUID]repository.RegressionSuite{
			suiteID: {
				ID:                    suiteID,
				WorkspaceID:           workspaceID,
				SourceChallengePackID: challengePackID,
				Status:                domain.RegressionSuiteStatusArchived,
			},
		},
	}

	manager := NewRunCreationManager(NewCallerWorkspaceAuthorizer(), repo, &fakeRunWorkflowStarter{}, nil)
	_, err := manager.CreateRun(context.Background(), Caller{
		UserID: uuid.New(),
		WorkspaceMemberships: map[uuid.UUID]WorkspaceMembership{
			workspaceID: {WorkspaceID: workspaceID, Role: "workspace_member"},
		},
	}, CreateRunInput{
		WorkspaceID:            workspaceID,
		ChallengePackVersionID: challengePackVersionID,
		AgentDeploymentIDs:     []uuid.UUID{deploymentID},
		RegressionSuiteIDs:     []uuid.UUID{suiteID},
	})
	if err == nil {
		t.Fatal("expected validation error")
	}

	var validationErr RunCreationValidationError
	if !errors.As(err, &validationErr) {
		t.Fatalf("error = %v, want RunCreationValidationError", err)
	}
	if validationErr.Code != "inactive_regression_suite_ids" {
		t.Fatalf("validation code = %q, want inactive_regression_suite_ids", validationErr.Code)
	}
}

func TestRunCreationManagerRejectsInactiveRegressionCase(t *testing.T) {
	workspaceID := uuid.New()
	challengePackVersionID := uuid.New()
	challengePackID := uuid.New()
	deploymentID := uuid.New()
	regressionCaseID := uuid.New()
	suiteID := uuid.New()

	repo := &fakeRunCreationRepository{
		challengePackVersion: repository.RunnableChallengePackVersion{
			ID:              challengePackVersionID,
			ChallengePackID: challengePackID,
		},
		deployments: []repository.RunnableDeployment{
			{
				ID:                        deploymentID,
				OrganizationID:            uuid.New(),
				WorkspaceID:               workspaceID,
				Name:                      "Agent",
				AgentDeploymentSnapshotID: uuid.New(),
			},
		},
		regressionSuites: map[uuid.UUID]repository.RegressionSuite{
			suiteID: {
				ID:                    suiteID,
				WorkspaceID:           workspaceID,
				SourceChallengePackID: challengePackID,
				Status:                domain.RegressionSuiteStatusActive,
			},
		},
		regressionCases: map[uuid.UUID]repository.RegressionCase{
			regressionCaseID: {
				ID:                        regressionCaseID,
				SuiteID:                   suiteID,
				WorkspaceID:               workspaceID,
				Status:                    domain.RegressionCaseStatusMuted,
				SourceChallengeIdentityID: uuid.New(),
			},
		},
	}

	manager := NewRunCreationManager(NewCallerWorkspaceAuthorizer(), repo, &fakeRunWorkflowStarter{}, nil)
	_, err := manager.CreateRun(context.Background(), Caller{
		UserID: uuid.New(),
		WorkspaceMemberships: map[uuid.UUID]WorkspaceMembership{
			workspaceID: {WorkspaceID: workspaceID, Role: "workspace_member"},
		},
	}, CreateRunInput{
		WorkspaceID:            workspaceID,
		ChallengePackVersionID: challengePackVersionID,
		AgentDeploymentIDs:     []uuid.UUID{deploymentID},
		RegressionCaseIDs:      []uuid.UUID{regressionCaseID},
	})
	if err == nil {
		t.Fatal("expected validation error")
	}

	var validationErr RunCreationValidationError
	if !errors.As(err, &validationErr) {
		t.Fatalf("error = %v, want RunCreationValidationError", err)
	}
	if validationErr.Code != "inactive_regression_case_ids" {
		t.Fatalf("validation code = %q, want inactive_regression_case_ids", validationErr.Code)
	}
}

func TestRunCreationManagerSkipsInactiveSuiteCasesWhenExpandingSelections(t *testing.T) {
	workspaceID := uuid.New()
	challengePackVersionID := uuid.New()
	challengePackID := uuid.New()
	deploymentID := uuid.New()
	runID := uuid.New()
	suiteID := uuid.New()
	activeCaseID := uuid.New()
	proposedCaseID := uuid.New()
	archivedCaseID := uuid.New()
	activeChallengeID := uuid.New()

	repo := &fakeRunCreationRepository{
		challengePackVersion: repository.RunnableChallengePackVersion{
			ID:              challengePackVersionID,
			ChallengePackID: challengePackID,
		},
		deployments: []repository.RunnableDeployment{
			{
				ID:                        deploymentID,
				OrganizationID:            uuid.New(),
				WorkspaceID:               workspaceID,
				Name:                      "Agent",
				AgentDeploymentSnapshotID: uuid.New(),
			},
		},
		regressionSuites: map[uuid.UUID]repository.RegressionSuite{
			suiteID: {
				ID:                    suiteID,
				WorkspaceID:           workspaceID,
				SourceChallengePackID: challengePackID,
				Status:                domain.RegressionSuiteStatusActive,
			},
		},
		regressionCasesBySuite: map[uuid.UUID][]repository.RegressionCase{
			suiteID: {
				{
					ID:                        activeCaseID,
					SuiteID:                   suiteID,
					WorkspaceID:               workspaceID,
					Status:                    domain.RegressionCaseStatusActive,
					SourceChallengeIdentityID: activeChallengeID,
				},
				{
					ID:                        archivedCaseID,
					SuiteID:                   suiteID,
					WorkspaceID:               workspaceID,
					Status:                    domain.RegressionCaseStatusArchived,
					SourceChallengeIdentityID: uuid.New(),
				},
				{
					ID:                        proposedCaseID,
					SuiteID:                   suiteID,
					WorkspaceID:               workspaceID,
					Status:                    domain.RegressionCaseStatusProposed,
					SourceChallengeIdentityID: uuid.New(),
				},
			},
		},
		createResult: repository.CreateQueuedRunResult{
			Run: domain.Run{
				ID:               runID,
				WorkspaceID:      workspaceID,
				OfficialPackMode: domain.OfficialPackModeSuiteOnly,
				Status:           domain.RunStatusQueued,
				ExecutionMode:    "single_agent",
			},
		},
	}

	manager := NewRunCreationManager(NewCallerWorkspaceAuthorizer(), repo, &fakeRunWorkflowStarter{}, nil)
	_, err := manager.CreateRun(context.Background(), Caller{
		UserID: uuid.New(),
		WorkspaceMemberships: map[uuid.UUID]WorkspaceMembership{
			workspaceID: {WorkspaceID: workspaceID, Role: "workspace_member"},
		},
	}, CreateRunInput{
		WorkspaceID:            workspaceID,
		ChallengePackVersionID: challengePackVersionID,
		OfficialPackMode:       domain.OfficialPackModeSuiteOnly,
		AgentDeploymentIDs:     []uuid.UUID{deploymentID},
		RegressionSuiteIDs:     []uuid.UUID{suiteID},
	})
	if err != nil {
		t.Fatalf("CreateRun returned error: %v", err)
	}

	if repo.createParams == nil {
		t.Fatal("expected CreateQueuedRun to be called")
	}
	if len(repo.createParams.CaseSelections) != 1 {
		t.Fatalf("case selection count = %d, want 1", len(repo.createParams.CaseSelections))
	}
	if repo.createParams.CaseSelections[0].RegressionCaseID == nil || *repo.createParams.CaseSelections[0].RegressionCaseID != activeCaseID {
		t.Fatalf("selected regression case = %v, want %s", repo.createParams.CaseSelections[0].RegressionCaseID, activeCaseID)
	}
}

func TestRunCreationManagerRejectsProposedRegressionCaseUnlessValidationEnabled(t *testing.T) {
	workspaceID := uuid.New()
	challengePackVersionID := uuid.New()
	challengePackID := uuid.New()
	deploymentID := uuid.New()
	regressionCaseID := uuid.New()
	suiteID := uuid.New()

	repo := &fakeRunCreationRepository{
		challengePackVersion: repository.RunnableChallengePackVersion{
			ID:              challengePackVersionID,
			ChallengePackID: challengePackID,
		},
		deployments: []repository.RunnableDeployment{
			{
				ID:                        deploymentID,
				OrganizationID:            uuid.New(),
				WorkspaceID:               workspaceID,
				Name:                      "Agent",
				AgentDeploymentSnapshotID: uuid.New(),
			},
		},
		regressionSuites: map[uuid.UUID]repository.RegressionSuite{
			suiteID: {
				ID:                    suiteID,
				WorkspaceID:           workspaceID,
				SourceChallengePackID: challengePackID,
				Status:                domain.RegressionSuiteStatusActive,
			},
		},
		regressionCases: map[uuid.UUID]repository.RegressionCase{
			regressionCaseID: {
				ID:                        regressionCaseID,
				SuiteID:                   suiteID,
				WorkspaceID:               workspaceID,
				Status:                    domain.RegressionCaseStatusProposed,
				SourceChallengeIdentityID: uuid.New(),
			},
		},
	}

	manager := NewRunCreationManager(NewCallerWorkspaceAuthorizer(), repo, &fakeRunWorkflowStarter{}, nil)
	_, err := manager.CreateRun(context.Background(), Caller{
		UserID: uuid.New(),
		WorkspaceMemberships: map[uuid.UUID]WorkspaceMembership{
			workspaceID: {WorkspaceID: workspaceID, Role: "workspace_member"},
		},
	}, CreateRunInput{
		WorkspaceID:            workspaceID,
		ChallengePackVersionID: challengePackVersionID,
		AgentDeploymentIDs:     []uuid.UUID{deploymentID},
		RegressionCaseIDs:      []uuid.UUID{regressionCaseID},
	})
	if err == nil {
		t.Fatal("expected validation error")
	}
	var validationErr RunCreationValidationError
	if !errors.As(err, &validationErr) {
		t.Fatalf("error = %v, want RunCreationValidationError", err)
	}
	if validationErr.Code != "proposed_regression_case_ids" {
		t.Fatalf("validation code = %q, want proposed_regression_case_ids", validationErr.Code)
	}
}

func TestRunCreationManagerIncludesProposedRegressionCasesForValidationRuns(t *testing.T) {
	workspaceID := uuid.New()
	challengePackVersionID := uuid.New()
	challengePackID := uuid.New()
	deploymentID := uuid.New()
	runID := uuid.New()
	suiteID := uuid.New()
	directProposedCaseID := uuid.New()
	suiteProposedCaseID := uuid.New()
	mutedCaseID := uuid.New()

	repo := &fakeRunCreationRepository{
		challengePackVersion: repository.RunnableChallengePackVersion{
			ID:              challengePackVersionID,
			ChallengePackID: challengePackID,
		},
		deployments: []repository.RunnableDeployment{
			{
				ID:                        deploymentID,
				OrganizationID:            uuid.New(),
				WorkspaceID:               workspaceID,
				Name:                      "Agent",
				AgentDeploymentSnapshotID: uuid.New(),
			},
		},
		regressionSuites: map[uuid.UUID]repository.RegressionSuite{
			suiteID: {
				ID:                    suiteID,
				WorkspaceID:           workspaceID,
				SourceChallengePackID: challengePackID,
				Status:                domain.RegressionSuiteStatusActive,
			},
		},
		regressionCases: map[uuid.UUID]repository.RegressionCase{
			directProposedCaseID: {
				ID:                        directProposedCaseID,
				SuiteID:                   suiteID,
				WorkspaceID:               workspaceID,
				Status:                    domain.RegressionCaseStatusProposed,
				SourceChallengeIdentityID: uuid.New(),
			},
		},
		regressionCasesBySuite: map[uuid.UUID][]repository.RegressionCase{
			suiteID: {
				{
					ID:                        suiteProposedCaseID,
					SuiteID:                   suiteID,
					WorkspaceID:               workspaceID,
					Status:                    domain.RegressionCaseStatusProposed,
					SourceChallengeIdentityID: uuid.New(),
				},
				{
					ID:                        mutedCaseID,
					SuiteID:                   suiteID,
					WorkspaceID:               workspaceID,
					Status:                    domain.RegressionCaseStatusMuted,
					SourceChallengeIdentityID: uuid.New(),
				},
			},
		},
		createResult: repository.CreateQueuedRunResult{
			Run: domain.Run{
				ID:               runID,
				WorkspaceID:      workspaceID,
				OfficialPackMode: domain.OfficialPackModeSuiteOnly,
				Status:           domain.RunStatusQueued,
				ExecutionMode:    "single_agent",
			},
		},
	}

	manager := NewRunCreationManager(NewCallerWorkspaceAuthorizer(), repo, &fakeRunWorkflowStarter{}, nil)
	_, err := manager.CreateRun(context.Background(), Caller{
		UserID: uuid.New(),
		WorkspaceMemberships: map[uuid.UUID]WorkspaceMembership{
			workspaceID: {WorkspaceID: workspaceID, Role: "workspace_member"},
		},
	}, CreateRunInput{
		WorkspaceID:                workspaceID,
		ChallengePackVersionID:     challengePackVersionID,
		OfficialPackMode:           domain.OfficialPackModeSuiteOnly,
		AgentDeploymentIDs:         []uuid.UUID{deploymentID},
		RegressionSuiteIDs:         []uuid.UUID{suiteID},
		RegressionCaseIDs:          []uuid.UUID{directProposedCaseID},
		IncludeProposedRegressions: true,
	})
	if err != nil {
		t.Fatalf("CreateRun returned error: %v", err)
	}

	selected := map[uuid.UUID]bool{}
	for _, selection := range repo.createParams.CaseSelections {
		if selection.RegressionCaseID != nil {
			selected[*selection.RegressionCaseID] = true
		}
	}
	if !selected[directProposedCaseID] || !selected[suiteProposedCaseID] {
		t.Fatalf("selected regression cases = %#v, want direct and suite proposed cases", selected)
	}
	if selected[mutedCaseID] {
		t.Fatalf("selected muted case %s", mutedCaseID)
	}
}

type fakeRunCreationRepository struct {
	challengePackVersion            repository.RunnableChallengePackVersion
	challengePackVersionErr         error
	publicPacksDisabled             bool
	challengeInputSet               repository.ChallengeInputSet
	challengeInputSetErr            error
	defaultChallengeInputSetIDs     []uuid.UUID
	datasetInputSetOwners           map[uuid.UUID]uuid.UUID
	challengeIdentityIDs            []uuid.UUID
	deployments                     []repository.RunnableDeployment
	deploymentsByBuildVersion       []repository.BuildVersionRunnableDeployment
	regressionSuites                map[uuid.UUID]repository.RegressionSuite
	regressionCasesBySuite          map[uuid.UUID][]repository.RegressionCase
	regressionCases                 map[uuid.UUID]repository.RegressionCase
	createResult                    repository.CreateQueuedRunResult
	createParams                    *repository.CreateQueuedRunParams
	createEvalSessionWithRunsResult repository.CreateEvalSessionWithQueuedRunsResult
	createEvalSessionWithRunsParams *repository.CreateEvalSessionWithQueuedRunsParams
}

func executionPlanTestMaxIterations(t *testing.T, payload json.RawMessage) int32 {
	t.Helper()
	var plan struct {
		RuntimeLimits struct {
			MaxIterations int32 `json:"max_iterations"`
		} `json:"runtime_limits"`
	}
	if err := json.Unmarshal(payload, &plan); err != nil {
		t.Fatalf("decode execution plan: %v", err)
	}
	return plan.RuntimeLimits.MaxIterations
}

func executionPlanTestSeed(t *testing.T, payload json.RawMessage) int64 {
	t.Helper()
	var plan struct {
		Seed int64 `json:"seed"`
	}
	if err := json.Unmarshal(payload, &plan); err != nil {
		t.Fatalf("decode execution plan: %v", err)
	}
	return plan.Seed
}

func executionPlanTestSeries(t *testing.T, payload json.RawMessage) (string, string) {
	t.Helper()
	var plan struct {
		Series struct {
			MatrixKey        string `json:"matrix_key"`
			DeploymentLineup string `json:"deployment_lineup"`
		} `json:"series"`
	}
	if err := json.Unmarshal(payload, &plan); err != nil {
		t.Fatalf("decode execution plan: %v", err)
	}
	return plan.Series.MatrixKey, plan.Series.DeploymentLineup
}

func executionPlanTestVoiceMetadata(t *testing.T, payload json.RawMessage) (string, string, *runVoiceMetadataResponse) {
	t.Helper()
	var plan struct {
		Mode     string                    `json:"mode"`
		Modality string                    `json:"modality"`
		Voice    *runVoiceMetadataResponse `json:"voice"`
	}
	if err := json.Unmarshal(payload, &plan); err != nil {
		t.Fatalf("decode execution plan: %v", err)
	}
	return plan.Mode, plan.Modality, plan.Voice
}

func (f *fakeRunCreationRepository) GetRunnableChallengePackVersionByID(_ context.Context, _ uuid.UUID) (repository.RunnableChallengePackVersion, error) {
	return f.challengePackVersion, f.challengePackVersionErr
}

func (f *fakeRunCreationRepository) WorkspacePublicPacksEnabled(context.Context, uuid.UUID) (bool, error) {
	return !f.publicPacksDisabled, nil
}

func (f *fakeRunCreationRepository) GetChallengeInputSetByID(_ context.Context, _ uuid.UUID) (repository.ChallengeInputSet, error) {
	return f.challengeInputSet, f.challengeInputSetErr
}

func (f *fakeRunCreationRepository) ListDefaultChallengeInputSetIDsByVersionID(_ context.Context, _ uuid.UUID) ([]uuid.UUID, error) {
	return f.defaultChallengeInputSetIDs, nil
}

func (f *fakeRunCreationRepository) ChallengeInputSetVisibleToWorkspace(_ context.Context, id, workspaceID uuid.UUID) (bool, error) {
	owner, isDatasetSet := f.datasetInputSetOwners[id]
	return !isDatasetSet || owner == workspaceID, nil
}

func (f *fakeRunCreationRepository) ListChallengeIdentityIDsByPackVersionID(_ context.Context, _ uuid.UUID) ([]uuid.UUID, error) {
	return append([]uuid.UUID(nil), f.challengeIdentityIDs...), nil
}

func (f *fakeRunCreationRepository) ListRunnableDeploymentsWithLatestSnapshot(_ context.Context, _ uuid.UUID, _ []uuid.UUID) ([]repository.RunnableDeployment, error) {
	return f.deployments, nil
}

func (f *fakeRunCreationRepository) ListRunnableDeploymentsByBuildVersionID(_ context.Context, _ uuid.UUID, _ []uuid.UUID) ([]repository.BuildVersionRunnableDeployment, error) {
	return append([]repository.BuildVersionRunnableDeployment(nil), f.deploymentsByBuildVersion...), nil
}

func (f *fakeRunCreationRepository) GetRegressionSuiteByID(_ context.Context, id uuid.UUID) (repository.RegressionSuite, error) {
	if suite, ok := f.regressionSuites[id]; ok {
		return suite, nil
	}
	return repository.RegressionSuite{}, repository.ErrRegressionSuiteNotFound
}

func (f *fakeRunCreationRepository) ListRegressionCasesBySuiteID(_ context.Context, suiteID uuid.UUID) ([]repository.RegressionCase, error) {
	return append([]repository.RegressionCase(nil), f.regressionCasesBySuite[suiteID]...), nil
}

func (f *fakeRunCreationRepository) GetRegressionCaseByID(_ context.Context, id uuid.UUID) (repository.RegressionCase, error) {
	if regressionCase, ok := f.regressionCases[id]; ok {
		return regressionCase, nil
	}
	return repository.RegressionCase{}, repository.ErrRegressionCaseNotFound
}

func (f *fakeRunCreationRepository) CreateQueuedRun(_ context.Context, params repository.CreateQueuedRunParams) (repository.CreateQueuedRunResult, error) {
	cloned := params
	f.createParams = &cloned
	return f.createResult, nil
}

func (f *fakeRunCreationRepository) CreateEvalSessionWithQueuedRuns(_ context.Context, params repository.CreateEvalSessionWithQueuedRunsParams) (repository.CreateEvalSessionWithQueuedRunsResult, error) {
	cloned := params
	f.createEvalSessionWithRunsParams = &cloned
	return f.createEvalSessionWithRunsResult, nil
}

type fakeRunWorkflowStarter struct {
	startedRunID uuid.UUID
	err          error
}

func (f *fakeRunWorkflowStarter) StartRunWorkflow(_ context.Context, runID uuid.UUID) error {
	f.startedRunID = runID
	return f.err
}

type fakeEvalSessionWorkflowStarter struct {
	startedEvalSessionID uuid.UUID
	err                  error
}

func (f *fakeEvalSessionWorkflowStarter) StartEvalSessionWorkflow(_ context.Context, evalSessionID uuid.UUID) error {
	f.startedEvalSessionID = evalSessionID
	return f.err
}

type fakeEntitlementGateService struct {
	gate *repository.RunEntitlementGate
	err  error
}

func (f *fakeEntitlementGateService) BuildRunGate(_ context.Context, _ uuid.UUID, _ int, _ int) (*repository.RunEntitlementGate, error) {
	return f.gate, f.err
}

func (f *fakeEntitlementGateService) BuildWorkspaceCreationGate(context.Context, uuid.UUID) (*repository.OrganizationEntitlementGate, error) {
	return nil, f.err
}

func (f *fakeEntitlementGateService) BuildSeatGate(context.Context, uuid.UUID, bool) (*repository.OrganizationEntitlementGate, error) {
	return nil, f.err
}

func (f *fakeEntitlementGateService) CheckWorkspaceFeature(context.Context, uuid.UUID, string) error {
	return f.err
}
