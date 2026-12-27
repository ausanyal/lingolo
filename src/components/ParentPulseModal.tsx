"use client";

import React, { useState } from "react";
import { Award, ShieldCheck, UserPlus, Sparkles, Mic } from "lucide-react";
import { BuddyId, LanguageCode, LearnerMode, LearnerProfile } from "@/types/lingolo";
import { BUDDIES, createProfile } from "@/lib/storage";
import { LANGUAGE_MAP } from "@/data/languages";
import { ModalDialog } from "./ModalDialog";

interface ParentPulseModalProps {
  open: boolean;
  onClose: () => void;
  profiles: LearnerProfile[];
  activeProfile: LearnerProfile;
  onSwitchProfile: (id: string) => void;
  onCreateProfile: (p: LearnerProfile) => void;
  onUpdateProfile: (updater: (p: LearnerProfile) => LearnerProfile) => void;
}

export function ParentPulseModal({
  open,
  onClose,
  profiles,
  activeProfile,
  onSwitchProfile,
  onCreateProfile,
  onUpdateProfile,
}: ParentPulseModalProps) {
  const [newName, setNewName] = useState("");
  const [newMode, setNewMode] = useState<LearnerMode>("kid");
  const [newBuddy, setNewBuddy] = useState<BuddyId>("pip");

  const metrics = [
    { label: "Speaking Confidence", value: activeProfile.fluencyMetrics.speaking, color: "bg-orange-500" },
    { label: "Listening Comprehension", value: activeProfile.fluencyMetrics.listening, color: "bg-teal-500" },
    { label: "Active Vocabulary Recall", value: activeProfile.fluencyMetrics.activeRecall, color: "bg-violet-500" },
    { label: "Script & Sound Literacy", value: activeProfile.fluencyMetrics.scriptLiteracy, color: "bg-sky-500" },
  ];

  function handleAddProfile(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    const p = createProfile({
      id: `profile-${Date.now()}`,
      name: trimmed,
      mode: newMode,
      buddy: newBuddy,
      nativeLanguage: activeProfile.nativeLanguage,
      targetLanguage: activeProfile.targetLanguage as LanguageCode,
    });
    onCreateProfile(p);
    setNewName("");
  }

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Family Profiles & Parent Pulse"
      subtitle="Switch seamlessly between Kid Explorer & Adult Mastery — track real speaking milestones."
    >
      <div className="space-y-6">
        {/* Profile Switcher */}
        <div>
          <div className="mb-2 text-xs font-extrabold uppercase tracking-wider opacity-65">
            Family Learner Profiles
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {profiles.map((p) => {
              const buddy = BUDDIES[p.buddy];
              const isActive = p.id === activeProfile.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onSwitchProfile(p.id)}
                  className={`btn-tactile flex items-center gap-3 rounded-2xl border-2 p-3.5 text-left ${
                    isActive
                      ? "border-orange-500 bg-orange-50/90 dark:bg-orange-950/40"
                      : "lingolo-card hover:border-orange-300"
                  }`}
                >
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-2xl shadow-sm dark:bg-slate-800">
                    {buddy.emoji}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate font-black">{p.name}</span>
                      <span className="rounded-full bg-slate-900 px-2 py-0.5 text-[10px] font-extrabold text-white dark:bg-orange-500">
                        {p.mode === "kid" ? "Kid Explorer" : "Adult Mastery"}
                      </span>
                    </div>
                    <div className="mt-0.5 text-xs opacity-70">
                      Learning {LANGUAGE_MAP[p.targetLanguage].flag}{" "}
                      {LANGUAGE_MAP[p.targetLanguage].name} •{" "}
                      {p.passportStamps.length} stamps
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Fluency Progress Bars (Not Vanity XP!) */}
        <div className="rounded-3xl lingolo-muted p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-teal-700 dark:text-teal-300">
              <Sparkles className="h-4 w-4" /> Real Fluency Pulse — {activeProfile.name}
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 dark:text-emerald-300">
              <ShieldCheck className="h-4 w-4" /> Ad-Free • Unlimited Hearts
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {metrics.map((m) => (
              <div key={m.label} className="rounded-2xl lingolo-card p-3">
                <div className="flex justify-between text-xs font-extrabold">
                  <span>{m.label}</span>
                  <span>{m.value}%</span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
                  <div
                    className={`h-full rounded-full ${m.color}`}
                    style={{ width: `${m.value}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Phonetic Training Wheels Control */}
        <div className="rounded-2xl border p-4" style={{ borderColor: "var(--border-soft)" }}>
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-extrabold">
                Phonetic Bridge (“Training Wheels”)
              </div>
              <p className="text-xs opacity-70">
                Show pronunciation guides under native scripts, then fade them off as reading mastery grows.
              </p>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-extrabold">
              <input
                type="checkbox"
                checked={activeProfile.showPhoneticBridge}
                onChange={(e) =>
                  onUpdateProfile((p) => ({
                    ...p,
                    showPhoneticBridge: e.target.checked,
                  }))
                }
                className="h-5 w-5 rounded"
              />
              <span>{activeProfile.showPhoneticBridge ? "On" : "Pure Script"}</span>
            </label>
          </div>
        </div>

        {/* Passport Stamps + Recent Speaking Milestones */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <div className="mb-2 inline-flex items-center gap-1 text-xs font-extrabold uppercase opacity-65">
              <Award className="h-3.5 w-3.5" /> Passport Stamps ({activeProfile.passportStamps.length})
            </div>
            <div className="flex flex-wrap gap-2">
              {activeProfile.passportStamps.map((s) => (
                <span
                  key={s.id}
                  className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-extrabold text-amber-950"
                >
                  {s.emoji} {s.title}
                </span>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-2 inline-flex items-center gap-1 text-xs font-extrabold uppercase opacity-65">
              <Mic className="h-3.5 w-3.5" /> Recent Practice Highlights
            </div>
            <div className="max-h-36 space-y-1.5 overflow-y-auto">
              {activeProfile.practiceLogs.slice(0, 6).map((log) => (
                <div
                  key={log.id}
                  className="rounded-xl lingolo-muted px-3 py-2 text-xs"
                >
                  <div className="font-bold">
                    {LANGUAGE_MAP[log.language].flag} {log.summary}
                  </div>
                  {log.spokenPhrase && (
                    <div className="mt-0.5 text-[11px] opacity-75">
                      Spoke: “{log.spokenPhrase}”
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Add New Family Member */}
        <form
          onSubmit={handleAddProfile}
          className="rounded-3xl border p-4 space-y-3"
          style={{ borderColor: "var(--border-soft)" }}
        >
          <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase opacity-70">
            <UserPlus className="h-4 w-4" /> Create a New Learner Profile
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Learner's name (e.g., Aria, Dad, Mom)..."
              className="flex-1 rounded-xl border px-3 py-2 text-sm font-semibold lingolo-muted"
              style={{ borderColor: "var(--border-soft)" }}
            />
            <select
              value={newMode}
              onChange={(e) => setNewMode(e.target.value as LearnerMode)}
              className="rounded-xl border px-3 py-2 text-xs font-extrabold lingolo-muted"
              style={{ borderColor: "var(--border-soft)" }}
            >
              <option value="kid">Kid Explorer</option>
              <option value="adult">Adult Mastery</option>
            </select>
            <select
              value={newBuddy}
              onChange={(e) => setNewBuddy(e.target.value as BuddyId)}
              className="rounded-xl border px-3 py-2 text-xs font-extrabold lingolo-muted"
              style={{ borderColor: "var(--border-soft)" }}
            >
              {Object.entries(BUDDIES).map(([id, b]) => (
                <option key={id} value={id}>
                  {b.emoji} {b.name}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={!newName.trim()}
              className="btn-tactile rounded-xl bg-orange-500 px-4 py-2 text-xs font-extrabold text-white disabled:opacity-40"
            >
              Add Profile
            </button>
          </div>
        </form>
      </div>
    </ModalDialog>
  );
}
