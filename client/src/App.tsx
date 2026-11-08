
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSocket, type LiveLog } from "./hooks/useSocket";
import "./App.css";
import ProjectCreateModal from "./components/ProjectCreateModal";
import AnalyticsPanel from "./components/AnalyticsPanel";
import { apiFetch } from "./lib/api";
import { useAuth } from "./context/AuthContext";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

type LogFilter = "ALL" | "INFO" | "WARN" | "ERROR" | "DEBUG";
type ErrorStatus = "OPEN" | "RESOLVED" | "IGNORED";
type ErrorFilter = "ALL" | ErrorStatus;

interface Project {
  _id: string;
  name: string;
  description?: string;
  apiKeyPrefix: string;
  isActive: boolean;
  createdAt: string;
}

interface ErrorGroup {
  _id: string;
  projectId: string;
  fingerprint: string;
  message: string;
  service: string;
  environment: string;
  count: number;
  status: ErrorStatus;
  firstSeen: string;
  lastSeen: string;
  lastLogId: string;
}

interface ProjectLog extends LiveLog {
  projectId?: string;
}

function App() {
  const { isAuthenticated } = useAuth();

  if (!isAuthenticated) {
    return null;
  }

  return <Dashboard />;
}

function Dashboard() {
  const { user, logout } = useAuth();

  // Log state
  const [logs, setLogs] = useState<LiveLog[]>([]);
  const [filter, setFilter] = useState<LogFilter>("ALL");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [totalLogs, setTotalLogs] = useState(0);
  const [isCreateProjectOpen, setIsCreateProjectOpen] = useState(false);

  // Project management state
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [projectsLoading, setProjectsLoading] = useState(true);
  const [projectsError, setProjectsError] = useState("");

  // Error Intelligence state
  const [errorGroups, setErrorGroups] = useState<ErrorGroup[]>([]);
  const [errorFilter, setErrorFilter] = useState<ErrorFilter>("ALL");
  const [errorsLoading, setErrorsLoading] = useState(true);
  const [errorsError, setErrorsError] = useState("");
  const [updatingErrorId, setUpdatingErrorId] = useState<string | null>(null);
  const [selectedError, setSelectedError] = useState<ErrorGroup | null>(null);

  // AI analysis state
  const [aiResults, setAiResults] = useState<Record<string, string>>({});
  const [aiErrors, setAiErrors] = useState<Record<string, string>>({});
  const [analyzingErrorId, setAnalyzingErrorId] = useState<string | null>(null);

  // Load monitored projects
  useEffect(() => {
    let isActive = true;

    const fetchProjects = async () => {
      try {
        setProjectsLoading(true);

        const response = await apiFetch(`${API_URL}/api/projects`);

        if (!response.ok) {
          throw new Error("Failed to fetch projects.");
        }

        const data = await response.json();

        if (isActive) {
          const fetchedProjects: Project[] = data.projects || [];

          setProjects(fetchedProjects);

          setSelectedProjectId((currentId) => {
            if (
              currentId &&
              fetchedProjects.some((project) => project._id === currentId)
            ) {
              return currentId;
            }

            return fetchedProjects[0]?._id || "";
          });

          setProjectsError("");
        }
      } catch (err) {
        console.error("Fetch projects failed:", err);

        if (isActive) {
          setProjectsError(
            err instanceof Error
              ? err.message
              : "Could not load monitored projects."
          );
        }
      } finally {
        if (isActive) {
          setProjectsLoading(false);
        }
      }
    };

    fetchProjects();

    return () => {
      isActive = false;
    };
  }, []);

  // Load logs belonging to the selected project
  useEffect(() => {
    if (projectsLoading) return;

    if (!selectedProjectId) {
      setLogs([]);
      setTotalLogs(0);
      setLoading(false);
      setError("");
      return;
    }

    let isActive = true;

    const fetchLogs = async () => {
      try {
        setLoading(true);
        setLogs([]);
        setTotalLogs(0);

        const response = await apiFetch(
          `${API_URL}/api/logs?projectId=${encodeURIComponent(
            selectedProjectId
          )}`
        );

        if (!response.ok) {
          throw new Error("Failed to fetch logs.");
        }

        const data = await response.json();

        if (isActive) {
          setLogs(data.logs || []);
          setTotalLogs(data.total ?? data.logs?.length ?? 0);
          setError("");
        }
      } catch (err) {
        console.error("Fetch logs error:", err);

        if (isActive) {
          setError("Could not reach the GhostTrace server.");
        }
      } finally {
        if (isActive) {
          setLoading(false);
        }
      }
    };

    fetchLogs();

    return () => {
      isActive = false;
    };
  }, [selectedProjectId, projectsLoading]);

  // Fetch errors belonging to the selected project
  const fetchErrorGroups = useCallback(async () => {
    if (!selectedProjectId) {
      setErrorGroups([]);
      setErrorsLoading(false);
      return;
    }

    try {
      setErrorsLoading(true);

      const response = await apiFetch(
        `${API_URL}/api/errors?projectId=${encodeURIComponent(
          selectedProjectId
        )}`
      );

      if (!response.ok) {
        throw new Error("Failed to fetch error groups.");
      }

      const data = await response.json();

      setErrorGroups(data.errors || []);
      setErrorsError("");
    } catch (err) {
      console.error("Fetch error groups failed:", err);
      setErrorsError("Could not load error intelligence.");
    } finally {
      setErrorsLoading(false);
    }
  }, [selectedProjectId]);

  useEffect(() => {
    setSelectedError(null);
    setErrorGroups([]);
    setErrorFilter("ALL");

    fetchErrorGroups();
  }, [fetchErrorGroups]);

  // Automatically load previously saved AI analysis
  useEffect(() => {
    const errorGroupId = selectedError?._id;

    if (!errorGroupId) return;

    let isActive = true;

    const loadSavedAIAnalysis = async () => {
      try {
        const response = await apiFetch(
          `${API_URL}/api/ai/${errorGroupId}`
        );

        if (response.status === 404) return;

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.message || "Failed to load saved AI analysis."
          );
        }

        if (data.analysis && isActive) {
          setAiResults((previous) => ({
            ...previous,
            [errorGroupId]: data.analysis,
          }));

          setAiErrors((previous) => ({
            ...previous,
            [errorGroupId]: "",
          }));
        }
      } catch (err) {
        console.error("Failed to load saved AI analysis:", err);

        if (isActive) {
          setAiErrors((previous) => ({
            ...previous,
            [errorGroupId]:
              err instanceof Error
                ? err.message
                : "Could not load saved AI analysis.",
          }));
        }
      }
    };

    loadSavedAIAnalysis();

    return () => {
      isActive = false;
    };
  }, [selectedError?._id]);

  // Update an error group's status
  const updateErrorStatus = async (
    errorId: string,
    status: ErrorStatus
  ) => {
    try {
      setUpdatingErrorId(errorId);

      const response = await apiFetch(
        `${API_URL}/api/errors/${errorId}/status`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ status }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to update error status.");
      }

      setErrorGroups((previous) =>
        previous.map((group) =>
          group._id === errorId ? data.errorGroup : group
        )
      );

      setSelectedError((previous) =>
        previous?._id === errorId ? data.errorGroup : previous
      );
    } catch (err) {
      console.error("Update error status failed:", err);

      alert(
        err instanceof Error
          ? err.message
          : "Could not update error status."
      );
    } finally {
      setUpdatingErrorId(null);
    }
  };

  // Analyze an error using Gemini AI and save the result
  const analyzeErrorWithAI = async (group: ErrorGroup) => {
    if (analyzingErrorId === group._id) return;

    try {
      setAnalyzingErrorId(group._id);

      setAiErrors((previous) => ({
        ...previous,
        [group._id]: "",
      }));

      setSelectedError(group);

      const errorContext = `
Error message: ${group.message}
Service: ${group.service}
Environment: ${group.environment}
Total occurrences: ${group.count}
First seen: ${group.firstSeen}
Last seen: ${group.lastSeen}

Please analyze this application error in detail.
Explain what it means, possible root causes, debugging steps,
and practical suggested fixes.
      `.trim();

      const response = await apiFetch(`${API_URL}/api/ai/analyze`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          errorGroupId: group._id,
          errorMessage: errorContext,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "AI analysis failed.");
      }

      if (!data.analysis) {
        throw new Error("Gemini did not return an analysis.");
      }

      setAiResults((previous) => ({
        ...previous,
        [group._id]: data.analysis,
      }));
    } catch (err) {
      console.error("AI analysis failed:", err);

      setAiErrors((previous) => ({
        ...previous,
        [group._id]:
          err instanceof Error
            ? err.message
            : "Could not analyze this error. Please try again.",
      }));
    } finally {
      setAnalyzingErrorId(null);
    }
  };

  // Receive real-time logs for the selected project
  const handleNewLog = useCallback(
    (newLog: LiveLog) => {
      const projectLog = newLog as ProjectLog;

      if (projectLog.projectId !== selectedProjectId) return;

      setLogs((previousLogs) => {
        const alreadyExists = previousLogs.some(
          (log) => log._id === newLog._id
        );

        if (alreadyExists) return previousLogs;

        setTotalLogs((previous) => previous + 1);

        return [newLog, ...previousLogs].slice(0, 100);
      });

      if (newLog.level === "ERROR") {
        fetchErrorGroups();
      }
    },
    [fetchErrorGroups, selectedProjectId]
  );

  const { isConnected } = useSocket(handleNewLog);

  // Search and filter logs
  const filteredLogs = useMemo(() => {
    return logs.filter((log) => {
      const matchesLevel = filter === "ALL" || log.level === filter;
      const searchText = search.toLowerCase();

      const matchesSearch =
        log.message.toLowerCase().includes(searchText) ||
        log.service.toLowerCase().includes(searchText) ||
        log.environment.toLowerCase().includes(searchText);

      return matchesLevel && matchesSearch;
    });
  }, [logs, filter, search]);

  // Filter grouped errors
  const filteredErrorGroups = useMemo(() => {
    if (errorFilter === "ALL") return errorGroups;

    return errorGroups.filter(
      (group) => group.status === errorFilter
    );
  }, [errorGroups, errorFilter]);

  // Calculate log statistics
  const stats = useMemo(
    () => ({
      errors: logs.filter((log) => log.level === "ERROR").length,
      warnings: logs.filter((log) => log.level === "WARN").length,
      info: logs.filter((log) => log.level === "INFO").length,
      debug: logs.filter((log) => log.level === "DEBUG").length,
    }),
    [logs]
  );

  // Calculate error statistics
  const errorStats = useMemo(
    () => ({
      total: errorGroups.length,
      open: errorGroups.filter((group) => group.status === "OPEN").length,
      resolved: errorGroups.filter(
        (group) => group.status === "RESOLVED"
      ).length,
      ignored: errorGroups.filter(
        (group) => group.status === "IGNORED"
      ).length,
    }),
    [errorGroups]
  );

  const formatTime = (timestamp: string) => {
    const date = new Date(timestamp);

    if (Number.isNaN(date.getTime())) return "Unknown time";

    return date.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  };

  const formatDateTime = (timestamp: string) => {
    const date = new Date(timestamp);

    if (Number.isNaN(date.getTime())) return "Unknown date";

    return date.toLocaleString();
  };

  const formatDate = () => {
    return new Date().toLocaleDateString([], {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  };

  const selectedProject = projects.find(
    (project) => project._id === selectedProjectId
  );

  // Handle successful project creation
  const handleProjectCreated = (project: Project) => {
    setProjects((previous) => [
      project,
      ...previous.filter((item) => item._id !== project._id),
    ]);

    setSelectedProjectId(project._id);

    setProjectsError("");
    setSelectedError(null);
    setSearch("");
    setFilter("ALL");
    setErrorFilter("ALL");
  };

  return (
    <main className="app-shell">
      <div className="ambient-grid" />

      {/* Navigation */}
      <header className="topbar">
        <a href="/" className="brand">
          <div className="brand-symbol">
            <span />
            <span />
            <span />
          </div>

          <div className="brand-copy">
            <h1>
              GHOST<span>TRACE</span>
            </h1>
            <p>APPLICATION OBSERVABILITY</p>
          </div>
        </a>

        <div className="topbar-right">
          <div className="project-switcher">
            <label htmlFor="project-select">MONITORED PROJECT</label>

            <div className="project-switcher-controls">
              <select
                id="project-select"
                value={selectedProjectId}
                onChange={(event) => {
                  setSelectedProjectId(event.target.value);
                  setSelectedError(null);
                  setSearch("");
                  setFilter("ALL");
                }}
                disabled={projectsLoading || projects.length === 0}
                title={projectsError || "Select a monitored project"}
              >
                {projectsLoading ? (
                  <option value="">Loading projects...</option>
                ) : projects.length === 0 ? (
                  <option value="">No projects available</option>
                ) : (
                  projects.map((project) => (
                    <option key={project._id} value={project._id}>
                      {project.name}
                    </option>
                  ))
                )}
              </select>

              <button
                type="button"
                className="project-create-button"
                onClick={() => setIsCreateProjectOpen(true)}
              >
                + NEW PROJECT
              </button>
            </div>
          </div>

          <div className="system-label">
            <span className="system-indicator" />
            SYSTEM ONLINE
          </div>

          <div className={`connection-pill ${isConnected ? "connected" : ""}`}>
            <span className="connection-dot" />
            {isConnected ? "LIVE LINK" : "CONNECTING"}
          </div>

          <div className="account-control">
            <span className="account-name" title={user?.email}>
              {user?.name || "Account"}
            </span>

            <button
              type="button"
              className="logout-button"
              onClick={logout}
            >
              SIGN OUT
            </button>
          </div>
        </div>
      </header>

      <div className="dashboard-content">
        {/* Hero */}
        <section className="hero-section">
          <div className="hero-copy">
            <div className="section-kicker">
              <span className="kicker-line" />
              YOUR COMMAND CENTER
            </div>

            <h2>
              Your apps are
              <br />
              <span className="hero-highlight">talking.</span>
              <span className="cursor">_</span>
            </h2>

            <p className="hero-description">
              Every event tells a story. Keep an eye on what's happening
              inside your applications.
            </p>

            <div className="hero-date">
              <span className="date-symbol">◷</span>
              {formatDate()}
            </div>

            {selectedProject && (
              <div className="hero-date">
                <span className="date-symbol">▣</span>
                Monitoring: {selectedProject.name}
              </div>
            )}
          </div>

          <div className="hero-console">
            <div className="console-top">
              <div className="console-lights">
                <i />
                <i />
                <i />
              </div>

              <span>GHOSTTRACE // MONITOR</span>
              <span className="console-version">v1.0</span>
            </div>

            <div className="console-content">
              <p>
                <span className="console-green">root@ghosttrace</span>
                :~$ system_check
              </p>

              <p className="console-muted">
                Initializing observability engine...
              </p>

              <p>
                <span className="console-green">[OK]</span> Database connection
              </p>

              <p>
                <span className={isConnected ? "console-green" : "console-orange"}>
                  [{isConnected ? "OK" : "WAIT"}]
                </span>
                {" "}Real-time event stream
              </p>

              <p>
                <span className="console-green">[OK]</span> Log collector
              </p>

              <p>
                <span className="console-green">[OK]</span> Error intelligence
              </p>

              <p className="console-prompt">
                root@ghosttrace:~$ <span className="typing-cursor">▋</span>
              </p>
            </div>
          </div>
        </section>

        {/* Project loading and errors */}
        {projectsError && (
          <div className="log-empty log-error-state">
            <span className="empty-symbol">!</span>
            <h4>Project connection interrupted</h4>
            <p>{projectsError}</p>
          </div>
        )}

        {/* Statistics */}
        <section className="metrics-section">
          <div className="section-heading">
            <div>
              <span className="section-index">01 / OVERVIEW</span>
              <h3>
                The pulse check<span>.</span>
              </h3>
            </div>

            <span className="metrics-note">
              {selectedProject
                ? `PROJECT: ${selectedProject.name.toUpperCase()}`
                : "NO PROJECT SELECTED"}
            </span>
          </div>

          <div className="metrics-grid">
            <article className="metric-card metric-total">
              <div className="metric-top">
                <span className="metric-icon">⌁</span>
                <span className="metric-tag">ALL EVENTS</span>
              </div>

              <strong>{totalLogs.toLocaleString()}</strong>

              <div className="metric-bottom">
                <span>Total collected</span>
                <span className="metric-decoration">01</span>
              </div>
            </article>

            <article className="metric-card metric-error">
              <div className="metric-top">
                <span className="metric-icon">✳</span>
                <span className="metric-tag">CRITICAL</span>
              </div>

              <strong>{stats.errors}</strong>

              <div className="metric-bottom">
                <span>Errors detected</span>
                <span className="metric-decoration">02</span>
              </div>
            </article>

            <article className="metric-card metric-warning">
              <div className="metric-top">
                <span className="metric-icon">△</span>
                <span className="metric-tag">ATTENTION</span>
              </div>

              <strong>{stats.warnings}</strong>

              <div className="metric-bottom">
                <span>Warnings detected</span>
                <span className="metric-decoration">03</span>
              </div>
            </article>

            <article className="metric-card metric-info">
              <div className="metric-top">
                <span className="metric-icon">↗</span>
                <span className="metric-tag">ACTIVITY</span>
              </div>

              <strong>{stats.info + stats.debug}</strong>

              <div className="metric-bottom">
                <span>Info + debug events</span>
                <span className="metric-decoration">04</span>
              </div>
            </article>
          </div>
        </section>

        {/* Analytics */}
        {selectedProjectId && (
          <AnalyticsPanel projectId={selectedProjectId} />
        )}

        {/* Activity feed */}
        <section className="activity-section">
          <div className="section-heading activity-heading">
            <div>
              <span className="section-index">02 / EVENT STREAM</span>
              <h3>
                Inside the machine<span>.</span>
              </h3>
            </div>

            <div className="stream-status">
              <span className="stream-pulse" />
              STREAM {isConnected ? "ACTIVE" : "WAITING"}
            </div>
          </div>

          <div className="terminal-window">
            <div className="terminal-header">
              <div className="terminal-title">
                <span className="terminal-prompt-icon">›_</span>
                <span>LIVE LOG EXPLORER</span>
              </div>

              <span className="terminal-path">
                /var/ghosttrace/events.log
              </span>

              <span className="terminal-live">
                <span />
                REC
              </span>
            </div>

            <div className="log-toolbar">
              <div className="filter-group">
                {(["ALL", "INFO", "WARN", "ERROR", "DEBUG"] as LogFilter[]).map(
                  (level) => (
                    <button
                      key={level}
                      className={`filter-button ${
                        filter === level ? "active" : ""
                      } filter-${level.toLowerCase()}`}
                      onClick={() => setFilter(level)}
                    >
                      {level}
                    </button>
                  )
                )}
              </div>

              <label className="log-search">
                <span>⌕</span>

                <input
                  type="text"
                  placeholder="Search events..."
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />

                <kbd>SEARCH</kbd>
              </label>
            </div>

            <div className="log-column-heading">
              <span>SEVERITY</span>
              <span>EVENT MESSAGE</span>
              <span>SERVICE</span>
              <span>TIME</span>
            </div>

            <div className="log-list">
              {loading ? (
                <div className="log-empty">
                  <span className="loading-symbol">◌</span>
                  <h4>Scanning the signal...</h4>
                  <p>Fetching your application's event history.</p>
                </div>
              ) : error ? (
                <div className="log-empty log-error-state">
                  <span className="empty-symbol">!</span>
                  <h4>Connection interrupted</h4>
                  <p>{error}</p>
                </div>
              ) : !selectedProjectId ? (
                <div className="log-empty">
                  <span className="empty-symbol">▣</span>
                  <h4>No project selected.</h4>
                  <p>Create a project to start monitoring application logs.</p>
                </div>
              ) : filteredLogs.length === 0 ? (
                <div className="log-empty">
                  <span className="empty-symbol">⌁</span>
                  <h4>No signals found.</h4>
                  <p>
                    {search || filter !== "ALL"
                      ? "Try another search or filter."
                      : "Your applications are quiet. New events will appear here."}
                  </p>
                </div>
              ) : (
                filteredLogs.map((log, index) => (
                  <article className="log-row" key={log._id}>
                    <div className="log-severity">
                      <span
                        className={`level-indicator ${log.level.toLowerCase()}`}
                      >
                        {log.level}
                      </span>
                    </div>

                    <div className="log-message">
                      <span className="log-row-number">
                        {(index + 1).toString().padStart(2, "0")}
                      </span>

                      <span title={log.message}>{log.message}</span>
                    </div>

                    <div className="log-service">
                      <span className="service-icon">▣</span>
                      {log.service}
                    </div>

                    <time className="log-time">
                      {formatTime(log.timestamp)}
                    </time>
                  </article>
                ))
              )}
            </div>

            <div className="terminal-footer">
              <span>
                <span className="footer-led" />
                {filteredLogs.length} EVENTS DISPLAYED
              </span>

              <span>BUFFER LIMIT: 100</span>
              <span>ENV: DEVELOPMENT</span>
            </div>
          </div>
        </section>

        {/* Error Intelligence */}
        <section className="error-intelligence-section">
          <div className="section-heading">
            <div>
              <span className="section-index">03 / ERROR INTELLIGENCE</span>
              <h3>
                Traces of trouble<span>.</span>
              </h3>
            </div>

            <button
              className="error-refresh-button"
              onClick={fetchErrorGroups}
              disabled={errorsLoading || !selectedProjectId}
            >
              ↻ {errorsLoading ? "SCANNING" : "REFRESH"}
            </button>
          </div>

          <div className="error-summary-grid">
            <article className="error-summary-card">
              <span>TOTAL GROUPS</span>
              <strong>{errorStats.total}</strong>
            </article>

            <article className="error-summary-card error-summary-open">
              <span>OPEN</span>
              <strong>{errorStats.open}</strong>
            </article>

            <article className="error-summary-card error-summary-resolved">
              <span>RESOLVED</span>
              <strong>{errorStats.resolved}</strong>
            </article>

            <article className="error-summary-card error-summary-ignored">
              <span>IGNORED</span>
              <strong>{errorStats.ignored}</strong>
            </article>
          </div>

          <div className="error-panel">
            <div className="error-panel-header">
              <div>
                <span className="terminal-prompt-icon">›_</span>
                <span>GROUPED ERROR EVENTS</span>
              </div>

              <span className="error-panel-count">
                {filteredErrorGroups.length} GROUPS
              </span>
            </div>

            <div className="error-filter-bar">
              {(["ALL", "OPEN", "RESOLVED", "IGNORED"] as ErrorFilter[]).map(
                (status) => (
                  <button
                    key={status}
                    className={`error-filter-button ${
                      errorFilter === status ? "active" : ""
                    }`}
                    onClick={() => setErrorFilter(status)}
                  >
                    {status}
                    {status === "ALL" && <span>{errorStats.total}</span>}
                    {status === "OPEN" && <span>{errorStats.open}</span>}
                    {status === "RESOLVED" && (
                      <span>{errorStats.resolved}</span>
                    )}
                    {status === "IGNORED" && (
                      <span>{errorStats.ignored}</span>
                    )}
                  </button>
                )
              )}
            </div>

            {errorsLoading ? (
              <div className="error-empty-state">
                <span className="loading-symbol">◌</span>
                <h4>Analyzing error signals...</h4>
                <p>Retrieving grouped errors from the database.</p>
              </div>
            ) : errorsError ? (
              <div className="error-empty-state">
                <span className="empty-symbol">!</span>
                <h4>Intelligence unavailable</h4>
                <p>{errorsError}</p>

                <button
                  className="error-action-button"
                  onClick={fetchErrorGroups}
                >
                  TRY AGAIN
                </button>
              </div>
            ) : filteredErrorGroups.length === 0 ? (
              <div className="error-empty-state">
                <span className="empty-symbol">✓</span>
                <h4>No errors in this category.</h4>
                <p>
                  {errorFilter === "ALL"
                    ? "No grouped errors have been detected yet."
                    : `There are no ${errorFilter.toLowerCase()} error groups.`}
                </p>
              </div>
            ) : (
              <div className="error-group-list">
                {filteredErrorGroups.map((group, index) => (
                  <article className="error-group-card" key={group._id}>
                    <div className="error-group-main">
                      <div className="error-group-index">
                        {(index + 1).toString().padStart(2, "0")}
                      </div>

                      <div className="error-group-content">
                        <div className="error-group-topline">
                          <span className="error-group-service">
                            {group.service}
                          </span>

                          <span
                            className={`error-status status-${group.status.toLowerCase()}`}
                          >
                            {group.status}
                          </span>
                        </div>

                        <h4 title={group.message}>{group.message}</h4>

                        <div className="error-group-meta">
                          <span>
                            <strong>{group.count}</strong> occurrences
                          </span>

                          <span>{group.environment}</span>

                          <span>
                            Last seen: {formatTime(group.lastSeen)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="error-group-actions">
                      <button
                        className="error-details-button"
                        onClick={() =>
                          setSelectedError(
                            selectedError?._id === group._id ? null : group
                          )
                        }
                      >
                        {selectedError?._id === group._id
                          ? "HIDE DETAILS"
                          : "DETAILS"}
                      </button>

                      <button
                        className="ai-analyze-button"
                        onClick={() => {
                          if (aiResults[group._id]) {
                            setSelectedError(group);
                          } else {
                            analyzeErrorWithAI(group);
                          }
                        }}
                        disabled={analyzingErrorId === group._id}
                      >
                        {analyzingErrorId === group._id
                          ? "◌ ANALYZING..."
                          : aiResults[group._id]
                            ? "✦ VIEW AI ANALYSIS"
                            : "✦ ANALYZE WITH AI"}
                      </button>

                      {group.status !== "RESOLVED" && (
                        <button
                          className="error-resolve-button"
                          onClick={() =>
                            updateErrorStatus(group._id, "RESOLVED")
                          }
                          disabled={updatingErrorId === group._id}
                        >
                          {updatingErrorId === group._id
                            ? "UPDATING..."
                            : "✓ RESOLVE"}
                        </button>
                      )}

                      {group.status === "RESOLVED" && (
                        <button
                          className="error-reopen-button"
                          onClick={() =>
                            updateErrorStatus(group._id, "OPEN")
                          }
                          disabled={updatingErrorId === group._id}
                        >
                          {updatingErrorId === group._id
                            ? "UPDATING..."
                            : "↺ REOPEN"}
                        </button>
                      )}
                    </div>

                    {selectedError?._id === group._id && (
                      <div className="error-detail-panel">
                        <div>
                          <span>FIRST SEEN</span>
                          <strong>{formatDateTime(group.firstSeen)}</strong>
                        </div>

                        <div>
                          <span>LAST SEEN</span>
                          <strong>{formatDateTime(group.lastSeen)}</strong>
                        </div>

                        <div>
                          <span>ENVIRONMENT</span>
                          <strong>{group.environment}</strong>
                        </div>

                        <div>
                          <span>ERROR GROUP ID</span>
                          <code>{group._id}</code>
                        </div>

                        <div>
                          <span>FINGERPRINT</span>
                          <code>{group.fingerprint}</code>
                        </div>

                        <div>
                          <span>LAST LOG ID</span>
                          <code>{group.lastLogId}</code>
                        </div>

                        {/* AI Analysis result */}
                        <div className="ai-analysis-section">
                          <div className="ai-analysis-heading">
                            <span>✦ GEMINI AI / ERROR ANALYSIS</span>

                            {aiResults[group._id] && (
                              <span className="ai-analysis-status">
                                ANALYSIS COMPLETE
                              </span>
                            )}
                          </div>

                          {analyzingErrorId === group._id ? (
                            <div className="ai-analysis-loading">
                              <span className="loading-symbol">◌</span>

                              <div>
                                <strong>Gemini is investigating...</strong>
                                <p>
                                  Examining the error and generating possible
                                  root causes and fixes.
                                </p>
                              </div>
                            </div>
                          ) : aiErrors[group._id] ? (
                            <div className="ai-analysis-error">
                              <strong>Analysis failed</strong>
                              <p>{aiErrors[group._id]}</p>

                              <button
                                className="error-action-button"
                                onClick={() => analyzeErrorWithAI(group)}
                              >
                                TRY AGAIN
                              </button>
                            </div>
                          ) : aiResults[group._id] ? (
                            <div className="ai-analysis-result">
                              <pre>{aiResults[group._id]}</pre>
                            </div>
                          ) : (
                            <div className="ai-analysis-empty">
                              <p>
                                No AI analysis has been generated for this
                                error yet.
                              </p>

                              <span>
                                Select ANALYZE WITH AI to investigate this
                                error.
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}

            <div className="error-panel-footer">
              <span>
                <span className="footer-led" />
                DATABASE SYNCHRONIZED
              </span>

              <span>POWERED BY GHOSTTRACE INTELLIGENCE</span>
            </div>
          </div>
        </section>

        {/* Bottom note */}
        <footer className="app-footer">
          <div className="footer-brand">
            GHOSTTRACE <span>®</span>
          </div>

          <p>
            Every error leaves a trace. Find it before it becomes a problem.
          </p>

          <span className="footer-build">BUILT FOR THE CURIOUS.</span>
        </footer>
      </div>

      {/* Create Project Modal */}
      {isCreateProjectOpen && (
        <ProjectCreateModal
          apiUrl={API_URL}
          onClose={() => setIsCreateProjectOpen(false)}
          onCreated={handleProjectCreated}
        />
      )}
    </main>
  );
}

export default App;
