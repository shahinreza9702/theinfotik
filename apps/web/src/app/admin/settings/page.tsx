"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch, ApiError } from "@/lib/api";

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const fetchSettings = useCallback(() => {
    let active = true;
    apiFetch<Record<string, string>>("/settings")
      .then((payload) => {
        if (!active) return;
        setSettings(payload.data);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : "Failed to load settings");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const entries = Object.entries(settings);
      await apiFetch("/settings", {
        method: "PATCH",
        body: { settings: entries.map(([key, value]) => ({ key, value })) },
      });
      // Fall through to re-fetch
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="admin-loading" role="status"><p>Loading settings…</p></div>;
  if (error) return <div className="admin-card"><h1 className="admin-page-title">Site Settings</h1><p className="form-error">{error}</p></div>;

  return (
    <div className="admin-page">
      <header className="admin-page-head">
        <div>
          <h1 className="admin-page-title">Site Settings</h1>
          <p className="admin-page-subtitle">Configure site-wide metadata and contact details.</p>
        </div>
      </header>

      <form onSubmit={handleSave} className="admin-form">
        <div className="admin-form-grid">
          {Object.entries(settings).map(([key, value]) => (
            <div key={key} className="admin-form-field">
              <label className="admin-form-label">{key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}</label>
              <input
                type="text"
                name={key}
                defaultValue={value}
                className="admin-form-input"
              />
            </div>
          ))}
        </div>
        <div className="admin-form-actions">
          <button type="submit" className="btn btn--primary" disabled={saving}>
            {saving ? "Saving…" : "Save Settings"}
          </button>
        </div>
      </form>
    </div>
  );
}
