"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch, ApiError } from "@/lib/api";

interface AuditLogItem {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  user: { name: string; username: string } | null;
  createdAt: string;
  ipAddress: string | null;
}

export default function AdminAuditLogsPage() {
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchLogs = useCallback(() => {
    let active = true;
    apiFetch<AuditLogItem[]>("/audit-logs?limit=100")
      .then((payload) => {
        if (!active) return;
        setLogs(payload.data);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : "Failed to load audit logs");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  if (loading) return <div className="admin-loading" role="status"><p>Loading audit logs…</p></div>;
  if (error) return <div className="admin-card"><h1 className="admin-page-title">Audit Logs</h1><p className="form-error">{error}</p></div>;

  return (
    <div className="admin-page">
      <header className="admin-page-head">
        <div>
          <h1 className="admin-page-title">Audit Logs</h1>
          <p className="admin-page-subtitle">Record of administrative actions across the platform.</p>
        </div>
      </header>

      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Action</th>
              <th>Entity</th>
              <th>User</th>
              <th>IP Address</th>
              <th>Created</th>
            </tr>
          </thead>
          <tbody>
            {logs.length === 0 ? (
              <tr><td colSpan={5} className="muted">No audit log entries found.</td></tr>
            ) : (
              logs.map((log) => (
                <tr key={log.id}>
                  <td>{log.action.replace(/_/g, " ")}</td>
                  <td>{log.entityType}</td>
                  <td>{log.user ? `${log.user.name} (@${log.user.username})` : "System"}</td>
                  <td>{log.ipAddress || "—"}</td>
                  <td>{new Date(log.createdAt).toLocaleDateString()}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
