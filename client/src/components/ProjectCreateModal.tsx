
import { useState, type FormEvent } from "react";
import { apiFetch } from "../lib/api";

interface Project {
  _id: string;
  name: string;
  description?: string;
  apiKeyPrefix: string;
  isActive: boolean;
  createdAt: string;
}

interface ProjectCreateModalProps {
  apiUrl: string;
  onClose: () => void;
  onCreated: (project: Project) => void;
}

function ProjectCreateModal({
  apiUrl,
  onClose,
  onCreated,
}: ProjectCreateModalProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const [createdApiKey, setCreatedApiKey] = useState("");
  const [copied, setCopied] = useState(false);

  const handleCreateProject = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (name.trim().length < 2) {
      setError("Project name must contain at least 2 characters.");
      return;
    }

    try {
      setCreating(true);
      setError("");

      const response = await apiFetch(`${apiUrl}/api/projects`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim(),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not create project.");
      }

      // Backend returns project.id and project.apiKey.
      const rawProject = data.project;
      const apiKey = rawProject?.apiKey;
      const projectId = rawProject?.id ?? rawProject?._id;

      if (!rawProject || !projectId || !apiKey) {
        throw new Error(
          "Project was created, but the server response is incomplete. Check the server response."
        );
      }

      // Normalize the backend response for the frontend.
      const newProject: Project = {
        _id: String(projectId),
        name: rawProject.name,
        description: rawProject.description ?? "",
        apiKeyPrefix: rawProject.apiKeyPrefix,
        isActive: rawProject.isActive,
        createdAt: rawProject.createdAt,
      };

      onCreated(newProject);

      // Keep the full API key only in this modal's temporary state.
      setCreatedApiKey(apiKey);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setCreating(false);
    }
  };

  const copyApiKey = async () => {
    try {
      await navigator.clipboard.writeText(createdApiKey);
      setCopied(true);
      setError("");
    } catch {
      setError("Could not copy the key. Please copy it manually.");
    }
  };

  // Project creation success screen
  if (createdApiKey) {
    return (
      <div className="project-modal-backdrop">
        <div className="project-modal">
          <button
            className="project-modal-close"
            onClick={onClose}
            aria-label="Close"
          >
            ×
          </button>

          <div className="project-modal-kicker">
            <span className="project-modal-led" />
            PROJECT CREATED
          </div>

          <h2>You're connected.</h2>

          <p className="project-modal-description">
            Your project is ready. Use this API key to send application logs
            to GhostTrace.
          </p>

          <div className="api-key-warning">
            <strong>IMPORTANT</strong>
            <span>
              This key will only be shown once. Copy and store it somewhere
              safe.
            </span>
          </div>

          <label className="project-field-label">
            YOUR PROJECT API KEY
          </label>

          <div className="api-key-display">
            <code>{createdApiKey}</code>

            <button onClick={copyApiKey}>
              {copied ? "COPIED" : "COPY KEY"}
            </button>
          </div>

          {error && <p className="project-form-error">{error}</p>}

          <button
            className="project-submit-button"
            onClick={onClose}
          >
            DONE — OPEN PROJECT
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="project-modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !creating) {
          onClose();
        }
      }}
    >
      <div className="project-modal">
        <button
          className="project-modal-close"
          onClick={onClose}
          aria-label="Close"
          disabled={creating}
        >
          ×
        </button>

        <div className="project-modal-kicker">
          <span className="project-modal-led" />
          PROJECT CONFIGURATION
        </div>

        <h2>Create a project.</h2>

        <p className="project-modal-description">
          Connect an application and start monitoring its logs with
          GhostTrace.
        </p>

        <form onSubmit={handleCreateProject}>
          <label className="project-field-label" htmlFor="project-name">
            PROJECT NAME
          </label>

          <input
            id="project-name"
            className="project-form-input"
            type="text"
            placeholder="e.g. Payment Service"
            value={name}
            onChange={(event) => setName(event.target.value)}
            minLength={2}
            maxLength={80}
            required
          />

          <label
            className="project-field-label"
            htmlFor="project-description"
          >
            DESCRIPTION <span>(OPTIONAL)</span>
          </label>

          <textarea
            id="project-description"
            className="project-form-input project-form-textarea"
            placeholder="What does this application do?"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            maxLength={500}
            rows={3}
          />

          {error && <p className="project-form-error">{error}</p>}

          <div className="project-modal-actions">
            <button
              type="button"
              className="project-cancel-button"
              onClick={onClose}
              disabled={creating}
            >
              CANCEL
            </button>

            <button
              type="submit"
              className="project-submit-button"
              disabled={creating || name.trim().length < 2}
            >
              {creating ? "CREATING..." : "+ CREATE PROJECT"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default ProjectCreateModal;
