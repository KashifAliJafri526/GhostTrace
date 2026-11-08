
import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "../lib/api";
import "./AnalyticsPanel.css";

interface AnalyticsProps {
  projectId: string;
}

type AnalyticsRange = "24h" | "7d" | "30d";

interface AnalyticsData {
  success: boolean;
  project: {
    id: string;
    name: string;
  };
  range: AnalyticsRange;
  interval: "hour" | "day";
  generatedAt: string;
  summary: {
    total: number;
    errors: number;
    warnings: number;
    info: number;
    debug: number;
    errorRate: number;
  };
  trend: {
    _id: string;
    total: number;
    errors: number;
  }[];
  topServices: {
    _id: string;
    total: number;
    errors: number;
  }[];
}

const AnalyticsPanel = ({ projectId }: AnalyticsProps) => {
  const [range, setRange] = useState<AnalyticsRange>("7d");
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryCount, setRetryCount] = useState(0);

  const fetchAnalytics = useCallback(
    async (signal: AbortSignal) => {
      if (!projectId) {
        setData(null);
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError("");

        const response = await apiFetch(
          `/api/analytics?projectId=${encodeURIComponent(
            projectId
          )}&range=${range}`,
          { signal }
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(
            result.message || "Failed to load analytics."
          );
        }

        if (!signal.aborted) {
          setData(result as AnalyticsData);
        }
      } catch (err) {
        if (signal.aborted) return;

        setError(
          err instanceof Error
            ? err.message
            : "Something went wrong while loading analytics."
        );
      } finally {
        if (!signal.aborted) {
          setLoading(false);
        }
      }
    },
    [projectId, range]
  );

  useEffect(() => {
    const controller = new AbortController();

    fetchAnalytics(controller.signal);

    return () => controller.abort();
  }, [fetchAnalytics, retryCount]);

  const handleRetry = () => {
    setRetryCount((count) => count + 1);
  };

  const formatDate = (value: string) => {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "";

    return range === "24h"
      ? date.toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        })
      : date.toLocaleDateString([], {
          day: "numeric",
          month: "short",
        });
  };

  const maxTrendValue = Math.max(
    1,
    ...(data?.trend.map((item) => item.total) ?? [])
  );

  const maxServiceValue = Math.max(
    1,
    ...(data?.topServices.map((item) => item.total) ?? [])
  );

  if (!projectId) {
    return (
      <section className="analytics-panel">
        <div className="analytics-message">
          Select a project to view analytics.
        </div>
      </section>
    );
  }

  if (loading) {
    return (
      <section className="analytics-panel">
        <div className="analytics-message">
          <span className="analytics-loader" />
          Loading analytics...
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="analytics-panel">
        <div className="analytics-error">
          <div>
            <h3>Unable to load analytics</h3>
            <p>{error}</p>
          </div>

          <button onClick={handleRetry} type="button">
            Retry
          </button>
        </div>
      </section>
    );
  }

  if (!data) return null;

  const metrics = [
    {
      label: "TOTAL EVENTS",
      value: data.summary.total.toLocaleString(),
      className: "metric-total",
    },
    {
      label: "ERRORS",
      value: data.summary.errors.toLocaleString(),
      className: "metric-error",
    },
    {
      label: "ERROR RATE",
      value: `${data.summary.errorRate}%`,
      className: "metric-warning",
    },
    {
      label: "WARNINGS",
      value: data.summary.warnings.toLocaleString(),
      className: "metric-warning",
    },
  ];

  const distribution = [
    {
      label: "INFO",
      value: data.summary.info,
      color: "#76d9a8",
    },
    {
      label: "WARN",
      value: data.summary.warnings,
      color: "#e5aa46",
    },
    {
      label: "ERROR",
      value: data.summary.errors,
      color: "#e66b45",
    },
    {
      label: "DEBUG",
      value: data.summary.debug,
      color: "#929b96",
    },
  ];

  return (
    <section className="analytics-panel">
      {/* Header */}
      <div className="analytics-header">
        <div>
          <span className="analytics-eyebrow">
            OBSERVABILITY
          </span>

          <h2>Analytics</h2>

          <p>
            Monitor event activity and service health.
          </p>
        </div>

        <div className="analytics-range">
          {(["24h", "7d", "30d"] as const).map((item) => (
            <button
              key={item}
              type="button"
              className={range === item ? "active" : ""}
              onClick={() => setRange(item)}
              aria-pressed={range === item}
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      {/* Summary Metrics */}
      <div className="analytics-metrics">
        {metrics.map((metric) => (
          <article
            className="analytics-card"
            key={metric.label}
          >
            <span>{metric.label}</span>

            <strong className={metric.className}>
              {metric.value}
            </strong>
          </article>
        ))}
      </div>

      {/* Distribution and Services */}
      <div className="analytics-grid">
        {/* Event Distribution */}
        <article className="analytics-section">
          <h3>Event Distribution</h3>

          <div className="distribution-list">
            {distribution.map((item) => {
              const percentage =
                data.summary.total > 0
                  ? (item.value / data.summary.total) * 100
                  : 0;

              return (
                <div
                  className="distribution-item"
                  key={item.label}
                >
                  <div className="distribution-heading">
                    <span>
                      <i
                        style={{
                          backgroundColor: item.color,
                        }}
                      />

                      {item.label}
                    </span>

                    <strong>
                      {item.value.toLocaleString()}
                    </strong>
                  </div>

                  <div className="distribution-track">
                    <div
                      className="distribution-fill"
                      style={{
                        width: `${percentage}%`,
                        backgroundColor: item.color,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </article>

        {/* Top Services */}
        <article className="analytics-section">
          <h3>Top Services</h3>

          {data.topServices.length === 0 ? (
            <p className="analytics-empty">
              No service activity in this period.
            </p>
          ) : (
            <div className="service-list">
              {data.topServices.map((service) => (
                <div
                  className="service-item"
                  key={service._id || "unknown"}
                >
                  <div className="service-heading">
                    <span>
                      {service._id || "Unknown"}
                    </span>

                    <strong>
                      {service.total.toLocaleString()}
                    </strong>
                  </div>

                  <div className="service-track">
                    <div
                      className="service-fill"
                      style={{
                        width: `${
                          (service.total / maxServiceValue) * 100
                        }%`,
                      }}
                    />
                  </div>

                  <small>
                    {service.errors} errors
                  </small>
                </div>
              ))}
            </div>
          )}
        </article>
      </div>

      {/* Activity Trend */}
      <article className="analytics-section analytics-trend">
        <h3>Activity Over Time</h3>

        {data.trend.length === 0 ? (
          <p className="analytics-empty">
            No activity recorded in this period.
          </p>
        ) : (
          <div className="trend-chart">
            {data.trend.map((item) => (
              <div
                className="trend-column"
                key={item._id}
              >
                <div className="trend-bars">
                  <div
                    className="trend-total"
                    style={{
                      height: `${
                        (item.total / maxTrendValue) * 100
                      }%`,
                    }}
                    title={`${item.total} total events`}
                  >
                    <div
                      className="trend-errors"
                      style={{
                        height: `${
                          item.total > 0
                            ? (item.errors / item.total) * 100
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                </div>

                <span>{formatDate(item._id)}</span>

                <small>{item.total}</small>
              </div>
            ))}
          </div>
        )}

        <div className="trend-legend">
          <span>
            <i className="legend-total" />
            Total events
          </span>

          <span>
            <i className="legend-errors" />
            Errors
          </span>
        </div>
      </article>

      {/* Footer */}
      <div className="analytics-footer">
        <span>
          Project: {data.project.name}
        </span>

        <span>
          Updated:{" "}
          {new Date(data.generatedAt).toLocaleString()}
        </span>
      </div>
    </section>
  );
};

export default AnalyticsPanel;
