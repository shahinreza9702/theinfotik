"use client";

import { useEffect, useState } from "react";
import { ApiError, apiFetch, getMe, User } from "@/lib/api";

export default function AccountSettingsPage() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState({ name: "", username: "", bio: "", avatarUrl: "" });
  const [profileMessage, setProfileMessage] = useState("");
  const [profileError, setProfileError] = useState("");
  const [profileSaving, setProfileSaving] = useState(false);

  const [passwords, setPasswords] = useState({ currentPassword: "", newPassword: "", confirm: "" });
  const [passwordMessage, setPasswordMessage] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [passwordSaving, setPasswordSaving] = useState(false);

  useEffect(() => {
    getMe()
      .then((me) => {
        if (!me) return;
        setUser(me);
        setProfile({
          name: me.name,
          username: me.username,
          bio: me.bio || "",
          avatarUrl: me.avatarUrl || "",
        });
      })
      .catch(() => undefined);
  }, []);

  async function saveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProfileSaving(true);
    setProfileMessage("");
    setProfileError("");
    try {
      const payload = await apiFetch<{ user: User }>("/users/me", {
        method: "PATCH",
        body: {
          name: profile.name,
          username: profile.username,
          bio: profile.bio || null,
          avatarUrl: profile.avatarUrl || null,
        },
      });
      setUser(payload.data.user);
      setProfileMessage("Profile updated successfully.");
    } catch (err) {
      setProfileError(err instanceof ApiError ? err.message : "Could not update profile");
    } finally {
      setProfileSaving(false);
    }
  }

  async function savePassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordMessage("");
    setPasswordError("");
    if (passwords.newPassword !== passwords.confirm) {
      setPasswordError("New passwords do not match.");
      return;
    }
    setPasswordSaving(true);
    try {
      const payload = await apiFetch<{ message: string }>("/users/me/password", {
        method: "PATCH",
        body: { currentPassword: passwords.currentPassword, newPassword: passwords.newPassword },
      });
      setPasswordMessage(payload.data.message);
      setPasswords({ currentPassword: "", newPassword: "", confirm: "" });
    } catch (err) {
      setPasswordError(err instanceof ApiError ? err.message : "Could not update password");
    } finally {
      setPasswordSaving(false);
    }
  }

  return (
    <div className="account-page">
      <h1 className="account-page__title">Profile &amp; security</h1>
      <p className="account-page__subtitle">Update how you appear to readers and keep your account secure.</p>

      <section className="panel">
        <h2>Profile</h2>
        <form className="form-grid" onSubmit={saveProfile}>
          <div className="field">
            <label htmlFor="profile-name">Display name</label>
            <input
              id="profile-name"
              className="input"
              required
              minLength={2}
              maxLength={80}
              value={profile.name}
              onChange={(event) => setProfile({ ...profile, name: event.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="profile-username">Username</label>
            <input
              id="profile-username"
              className="input"
              required
              pattern="[a-z0-9_]{3,30}"
              value={profile.username}
              onChange={(event) => setProfile({ ...profile, username: event.target.value.toLowerCase() })}
            />
          </div>
          <div className="field field--full">
            <label htmlFor="profile-avatar">Avatar URL (optional)</label>
            <input
              id="profile-avatar"
              className="input"
              type="url"
              value={profile.avatarUrl}
              onChange={(event) => setProfile({ ...profile, avatarUrl: event.target.value })}
              placeholder="https://…"
            />
          </div>
          <div className="field field--full">
            <label htmlFor="profile-bio">Bio</label>
            <textarea
              id="profile-bio"
              className="input"
              rows={3}
              maxLength={500}
              value={profile.bio}
              onChange={(event) => setProfile({ ...profile, bio: event.target.value })}
              placeholder="A short introduction shown on your author page"
            />
          </div>
          {profileMessage && <p className="form-success field--full">{profileMessage}</p>}
          {profileError && <p className="form-error field--full">{profileError}</p>}
          <div className="field--full form-actions">
            <button className="btn btn--primary" type="submit" disabled={profileSaving}>
              {profileSaving ? "Saving…" : "Save profile"}
            </button>
          </div>
        </form>
        {user?.email && <p className="muted">Signed in as {user.email}</p>}
      </section>

      <section className="panel">
        <h2>Change password</h2>
        <form className="form-grid" onSubmit={savePassword}>
          <div className="field field--full">
            <label htmlFor="current-password">Current password</label>
            <input
              id="current-password"
              className="input"
              type="password"
              required
              autoComplete="current-password"
              value={passwords.currentPassword}
              onChange={(event) => setPasswords({ ...passwords, currentPassword: event.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="new-password">New password</label>
            <input
              id="new-password"
              className="input"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={passwords.newPassword}
              onChange={(event) => setPasswords({ ...passwords, newPassword: event.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="confirm-new-password">Confirm new password</label>
            <input
              id="confirm-new-password"
              className="input"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={passwords.confirm}
              onChange={(event) => setPasswords({ ...passwords, confirm: event.target.value })}
            />
          </div>
          {passwordMessage && <p className="form-success field--full">{passwordMessage}</p>}
          {passwordError && <p className="form-error field--full">{passwordError}</p>}
          <div className="field--full form-actions">
            <button className="btn btn--primary" type="submit" disabled={passwordSaving}>
              {passwordSaving ? "Updating…" : "Update password"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
