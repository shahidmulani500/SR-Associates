import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDown,
  ArrowUp,
  Camera,
  FolderOpen,
  GripVertical,
  Loader2,
  Pencil,
  Plus,
  Save,
  Trash2,
  Upload,
  User,
  X,
  Phone,
  Mail,
  Award,
  Briefcase,
} from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useApp } from '../../contexts/AppContext';
import { ImageEditorModal, type EditedImageResult } from './ImageEditorModal';
import { MediaPickerModal } from './MediaPickerModal';

export interface AdminTeamMember {
  id: number;
  name: string;
  roleTitle: string;
  phone: string;
  email?: string | null;
  specialization?: string | null;
  photoData?: string | null;
  photoMime?: string | null;
  shortBio?: string;
  qualification?: string;
  experience?: string;
  expertise?: string;
  responsibilities?: string;
  detailedBio?: string;
  sortOrder?: number;
  active: boolean;
}

const EMPTY_FORM: Omit<AdminTeamMember, 'id'> = {
  name: '',
  roleTitle: 'Field Surveyor',
  phone: '',
  email: '',
  specialization: '',
  photoData: null,
  photoMime: null,
  shortBio: '',
  qualification: '',
  experience: '',
  expertise: '',
  responsibilities: '',
  detailedBio: '',
  sortOrder: 0,
  active: true,
};

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'SR';
}

interface TeamProfilesManagerProps {
  onUpdated?: () => void;
}

export const TeamProfilesManager: React.FC<TeamProfilesManagerProps> = ({ onUpdated }) => {
  const { pushToast } = useApp();
  const [members, setMembers] = useState<AdminTeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<number | 'new' | null>(null);
  const [form, setForm] = useState<Omit<AdminTeamMember, 'id'>>(EMPTY_FORM);
  const [removePhotoFlag, setRemovePhotoFlag] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const quickPhotoInputRef = useRef<HTMLInputElement | null>(null);
  const [quickPhotoTargetId, setQuickPhotoTargetId] = useState<number | null>(null);
  const [dragMemberId, setDragMemberId] = useState<number | null>(null);
  const [reordering, setReordering] = useState(false);
  const [pickerTarget, setPickerTarget] = useState<null | 'form' | number>(null);
  const [editorTarget, setEditorTarget] = useState<{
    mode: 'form' | 'quick';
    memberId?: number;
    file: File;
  } | null>(null);

  const loadTeam = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ team: AdminTeamMember[] }>('/api/admin/team');
      setMembers(res.team || []);
    } catch (err) {
      pushToast((err as Error).message || 'Could not load team members.', 'error');
    } finally {
      setLoading(false);
    }
  }, [pushToast]);

  useEffect(() => {
    void loadTeam();
  }, [loadTeam]);

  const openCreate = () => {
    setEditingId('new');
    setForm({ ...EMPTY_FORM, sortOrder: members.length + 1 });
    setRemovePhotoFlag(false);
  };

  const openEdit = (m: AdminTeamMember) => {
    setEditingId(m.id);
    setForm({
      name: m.name || '',
      roleTitle: m.roleTitle || '',
      phone: m.phone || '',
      email: m.email || '',
      specialization: m.specialization || '',
      photoData: m.photoData || null,
      photoMime: m.photoMime || null,
      shortBio: m.shortBio || '',
      qualification: m.qualification || '',
      experience: m.experience || '',
      expertise: m.expertise || '',
      responsibilities: m.responsibilities || '',
      detailedBio: m.detailedBio || '',
      sortOrder: m.sortOrder ?? 0,
      active: m.active,
    });
    setRemovePhotoFlag(false);
  };

  const handlePhotoFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setEditorTarget({ mode: 'form', file });
  };

  const handleQuickReplacePhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    const targetId = quickPhotoTargetId;
    setQuickPhotoTargetId(null);
    if (!file || !targetId) return;
    setEditorTarget({ mode: 'quick', memberId: targetId, file });
  };

  const handleEditorConfirm = async (result: EditedImageResult) => {
    const target = editorTarget;
    setEditorTarget(null);
    if (!target) return;
    const dataUrl = `data:${result.mimeType};base64,${result.base64}`;
    if (target.mode === 'form') {
      setForm((prev) => ({ ...prev, photoData: dataUrl, photoMime: result.mimeType }));
      setRemovePhotoFlag(false);
      pushToast(`Portrait cropped (${result.width}×${result.height}, ${Math.round(result.sizeBytes / 1024)} KB)`, 'info');
      return;
    }
    if (target.mode === 'quick' && target.memberId) {
      try {
        await apiFetch(`/api/admin/team/${target.memberId}`, {
          method: 'PATCH',
          body: JSON.stringify({ photoData: dataUrl, photoMime: result.mimeType }),
        });
        pushToast('Updated Successfully', 'success');
        await loadTeam();
        onUpdated?.();
      } catch (err) {
        pushToast((err as Error).message || 'Could not update photo.', 'error');
      }
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      pushToast('Please enter the team member name.', 'warning');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        ...(removePhotoFlag ? { removePhoto: true, photoData: null, photoMime: null } : {}),
      };
      if (editingId === 'new') {
        await apiFetch('/api/admin/team', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      } else if (typeof editingId === 'number') {
        await apiFetch(`/api/admin/team/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      }
      pushToast('Updated Successfully', 'success');
      setEditingId(null);
      await loadTeam();
      onUpdated?.();
    } catch (err) {
      pushToast((err as Error).message || 'Could not save team member.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await apiFetch(`/api/admin/team/${id}`, { method: 'DELETE' });
      pushToast('Updated Successfully', 'success');
      setConfirmDeleteId(null);
      await loadTeam();
      onUpdated?.();
    } catch (err) {
      pushToast((err as Error).message || 'Could not delete team member.', 'error');
    }
  };

  const persistOrder = async (nextList: AdminTeamMember[]) => {
    const ordered = nextList.map((m, i) => ({ ...m, sortOrder: i + 1 }));
    setMembers(ordered);
    setReordering(true);
    try {
      await apiFetch('/api/admin/team/reorder', {
        method: 'POST',
        body: JSON.stringify({ orderedIds: ordered.map((m) => m.id) }),
      });
      pushToast('Team order saved.', 'success');
      onUpdated?.();
    } catch (err) {
      pushToast((err as Error).message || 'Could not save team order.', 'error');
      await loadTeam();
    } finally {
      setReordering(false);
    }
  };

  const moveMember = (id: number, dir: -1 | 1) => {
    const idx = members.findIndex((m) => m.id === id);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= members.length) return;
    const copy = [...members];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    void persistOrder(copy);
  };

  const handleDropMember = (targetId: number) => {
    if (!dragMemberId || dragMemberId === targetId) {
      setDragMemberId(null);
      return;
    }
    const fromIdx = members.findIndex((m) => m.id === dragMemberId);
    const toIdx = members.findIndex((m) => m.id === targetId);
    setDragMemberId(null);
    if (fromIdx < 0 || toIdx < 0) return;
    const copy = [...members];
    const [moved] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, moved);
    void persistOrder(copy);
  };

  return (
    <div className="space-y-5">
      <input
        ref={quickPhotoInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={(e) => void handleQuickReplacePhoto(e)}
        className="hidden"
      />

      {/* Section Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-5 shadow-sm">
        <div>
          <h2 className="font-display text-lg font-bold text-[#181411] dark:text-white">
            Team Member Profiles
          </h2>
          <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA] mt-0.5">
            Upload individual photos and edit qualifications, experience, expertise, and bio for every member. Changes appear live on the website and mobile app.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-[#181411] hover:bg-[#2C241E] dark:bg-[#168BFF] dark:hover:bg-[#0E74E0] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition-colors"
        >
          <Plus className="w-4 h-4 text-[#D49B2A] dark:text-white" />
          Add New Member
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12 gap-2 text-xs text-[#6E5A49] dark:text-[#A1A1AA]">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading team profiles…
        </div>
      ) : members.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-10 text-center space-y-3">
          <div className="mx-auto h-12 w-12 rounded-2xl bg-[#FDF1E6] dark:bg-[#111111] flex items-center justify-center text-[#B47B1B] dark:text-[#00C8FF]">
            <User className="w-6 h-6" />
          </div>
          <p className="font-display text-base font-bold text-[#181411] dark:text-white">
            No custom team profiles added yet
          </p>
          <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA] max-w-md mx-auto">
            Click &ldquo;Add New Member&rdquo; to upload a photo, designation, qualification, and full biography for each team member.
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#181411] dark:bg-[#168BFF] px-4 py-2 text-xs font-bold text-white"
          >
            <Plus className="w-3.5 h-3.5" /> Add First Member
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {members.map((m, idx) => (
            <article
              key={m.id}
              draggable={!reordering}
              onDragStart={() => setDragMemberId(m.id)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => handleDropMember(m.id)}
              className={`rounded-2xl border bg-white dark:bg-[#0A0A0A] overflow-hidden shadow-sm flex flex-col justify-between transition-all ${
                dragMemberId === m.id
                  ? 'border-[#D49B2A] dark:border-[#168BFF] opacity-70 scale-[0.98]'
                  : 'border-[#EAD8C5] dark:border-[#242424]'
              }`}
            >
              <div>
                <div className="relative aspect-[4/3] w-full bg-[#FDF1E6] dark:bg-[#111111] flex items-center justify-center overflow-hidden">
                  {m.photoData ? (
                    <img
                      src={m.photoData}
                      alt={m.name}
                      className="h-full w-full object-cover object-top"
                    />
                  ) : (
                    <div className="flex flex-col items-center justify-center gap-1.5 text-[#6E5A49] dark:text-[#A1A1AA]">
                      <div className="h-16 w-16 rounded-2xl bg-[#181411] dark:bg-[#168BFF] text-white font-display text-2xl font-bold flex items-center justify-center">
                        {getInitials(m.name)}
                      </div>
                      <span className="text-[11px] font-medium">No photo uploaded</span>
                    </div>
                  )}
                  <div className="absolute top-3 left-3 flex items-center gap-1">
                    <span
                      title="Drag card to reorder"
                      className="inline-flex h-7 w-7 cursor-grab items-center justify-center rounded-lg bg-black/65 text-white"
                    >
                      <GripVertical className="w-3.5 h-3.5" />
                    </span>
                    <span className="rounded-lg bg-black/65 px-2 py-1 text-[10px] font-bold text-white tabular-nums">
                      #{idx + 1}
                    </span>
                  </div>
                  <span
                    className={`absolute top-3 right-3 rounded-lg px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                      m.active
                        ? 'bg-emerald-700 text-white'
                        : 'bg-[#181411]/80 text-white'
                    }`}
                  >
                    {m.active ? 'Visible' : 'Hidden'}
                  </span>
                </div>

                <div className="p-4 space-y-2">
                  <div>
                    <h3 className="font-display text-base font-bold text-[#181411] dark:text-white truncate">
                      {m.name}
                    </h3>
                    <p className="text-xs font-semibold text-[#B47B1B] dark:text-[#00C8FF]">
                      {m.roleTitle}
                    </p>
                  </div>
                  {(m.shortBio || m.specialization) && (
                    <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA] line-clamp-2">
                      {m.shortBio || m.specialization}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2 pt-1 text-[11px] text-[#6E5A49] dark:text-[#A1A1AA]">
                    {m.qualification && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-[#FDF1E6] dark:bg-[#111111] px-2 py-0.5">
                        <Award className="w-3 h-3 text-[#B47B1B] dark:text-[#00C8FF]" />
                        {m.qualification}
                      </span>
                    )}
                    {m.experience && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-[#FDF1E6] dark:bg-[#111111] px-2 py-0.5">
                        <Briefcase className="w-3 h-3 text-[#B47B1B] dark:text-[#00C8FF]" />
                        {m.experience}
                      </span>
                    )}
                  </div>
                  <div className="space-y-0.5 pt-1 text-[11px] text-[#6E5A49] dark:text-[#A1A1AA]">
                    {m.phone && (
                      <p className="flex items-center gap-1.5 tabular-nums">
                        <Phone className="w-3 h-3" /> {m.phone}
                      </p>
                    )}
                    {m.email && (
                      <p className="flex items-center gap-1.5 truncate">
                        <Mail className="w-3 h-3" /> {m.email}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <div className="border-t border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] p-3 flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={idx === 0 || reordering}
                  onClick={() => moveMember(m.id, -1)}
                  title="Move earlier"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] disabled:opacity-35"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === members.length - 1 || reordering}
                  onClick={() => moveMember(m.id, 1)}
                  title="Move later"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] disabled:opacity-35"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => openEdit(m)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#181411] hover:bg-[#2C241E] dark:bg-[#168BFF] dark:hover:bg-[#0E74E0] px-3 py-2 text-xs font-bold text-white"
                >
                  <Pencil className="w-3.5 h-3.5" /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setQuickPhotoTargetId(m.id);
                    quickPhotoInputRef.current?.click();
                  }}
                  className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] px-2.5 py-2 text-xs font-semibold text-[#181411] dark:text-white hover:border-[#D49B2A]"
                >
                  <Camera className="w-3.5 h-3.5 text-[#B47B1B] dark:text-[#00C8FF]" />
                  Photo
                </button>
                {confirmDeleteId === m.id ? (
                  <div className="w-full flex items-center justify-between gap-2 pt-1">
                    <span className="text-[11px] font-semibold text-red-600 dark:text-red-400">Delete member?</span>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleDelete(m.id)}
                        className="rounded-lg bg-red-600 px-2.5 py-1 text-[11px] font-bold text-white"
                      >
                        Yes, Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded-lg border border-[#EAD8C5] dark:border-[#242424] px-2.5 py-1 text-[11px] font-semibold"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(m.id)}
                    aria-label={`Delete ${m.name}`}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Simple Edit / Add Modal */}
      {editingId !== null && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/70 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={editingId === 'new' ? 'Add Team Member' : 'Edit Team Member'}
        >
          <form
            onSubmit={handleSave}
            className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#0A0A0A] shadow-2xl my-auto"
          >
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#050505] px-6 py-4">
              <div>
                <h3 className="font-display text-lg font-bold text-[#181411] dark:text-white">
                  {editingId === 'new' ? 'Add New Team Member' : `Edit Profile — ${form.name || 'Member'}`}
                </h3>
                <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA]">
                  All fields save directly to your website and mobile app.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingId(null)}
                aria-label="Close team member editor"
                className="h-9 w-9 rounded-lg border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FFF9F2] dark:bg-[#141414] flex items-center justify-center text-[#181411] dark:text-white hover:bg-[#FDF1E6] dark:hover:bg-[#1F1F1F]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5 text-xs">
              {/* Photo Upload Preview */}
              <div className="flex flex-col sm:flex-row items-center gap-4 rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#050505] p-4">
                <div className="h-24 w-24 rounded-2xl overflow-hidden bg-[#FDF1E6] dark:bg-[#111111] border border-[#EAD8C5] dark:border-[#242424] flex items-center justify-center shrink-0">
                  {form.photoData && !removePhotoFlag ? (
                    <img src={form.photoData} alt="Preview" className="h-full w-full object-cover object-top" />
                  ) : (
                    <span className="font-display text-2xl font-bold text-[#181411] dark:text-white">
                      {getInitials(form.name || 'SR')}
                    </span>
                  )}
                </div>
                <div className="space-y-2 text-center sm:text-left">
                  <p className="font-bold text-[#181411] dark:text-white text-sm">Member Photograph</p>
                  <p className="text-[#6E5A49] dark:text-[#A1A1AA]">
                    Upload a clear portrait photo (JPG, PNG, or WebP). Never use the company logo here.
                  </p>
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => void handlePhotoFile(e)}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#181411] dark:bg-[#168BFF] px-3.5 py-2 text-xs font-bold text-white"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      {form.photoData && !removePhotoFlag ? 'Replace Photo' : 'Upload Photo'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPickerTarget('form')}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] px-3 py-2 text-xs font-semibold text-[#181411] dark:text-white"
                    >
                      <FolderOpen className="w-3.5 h-3.5" /> Pick Library
                    </button>
                    {form.photoData && !removePhotoFlag && (
                      <button
                        type="button"
                        onClick={() => {
                          setRemovePhotoFlag(true);
                          setForm((prev) => ({ ...prev, photoData: null, photoMime: null }));
                        }}
                        className="inline-flex items-center gap-1 rounded-xl border border-red-300 dark:border-red-900 px-3 py-2 text-xs font-semibold text-red-600 dark:text-red-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Remove
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="space-y-1">
                  <span className="font-bold text-[#181411] dark:text-white">Full Name *</span>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. Amir Mulani"
                    className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#050505] px-3 py-2.5"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-[#181411] dark:text-white">Designation / Role *</span>
                  <input
                    required
                    value={form.roleTitle}
                    onChange={(e) => setForm({ ...form, roleTitle: e.target.value })}
                    placeholder="e.g. Senior Surveyor"
                    className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#050505] px-3 py-2.5"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-[#181411] dark:text-white">Phone Number</span>
                  <input
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="+91 99757 65600"
                    className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#050505] px-3 py-2.5"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-[#181411] dark:text-white">Email Address</span>
                  <input
                    type="email"
                    value={form.email || ''}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="name@example.com"
                    className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#050505] px-3 py-2.5"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-[#181411] dark:text-white">Qualification</span>
                  <input
                    value={form.qualification || ''}
                    onChange={(e) => setForm({ ...form, qualification: e.target.value })}
                    placeholder="e.g. Diploma in Civil Engineering"
                    className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#050505] px-3 py-2.5"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-[#181411] dark:text-white">Experience</span>
                  <input
                    value={form.experience || ''}
                    onChange={(e) => setForm({ ...form, experience: e.target.value })}
                    placeholder="e.g. 12+ Years in Land Surveying"
                    className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#050505] px-3 py-2.5"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="font-bold text-[#181411] dark:text-white">Short Introduction (Shown on Team Card)</span>
                <input
                  value={form.shortBio || ''}
                  onChange={(e) => setForm({ ...form, shortBio: e.target.value })}
                  placeholder="One or two crisp sentences introducing this team member."
                  className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#050505] px-3 py-2.5"
                />
              </label>

              <label className="block space-y-1">
                <span className="font-bold text-[#181411] dark:text-white">Areas of Expertise (Comma separated)</span>
                <input
                  value={form.expertise || ''}
                  onChange={(e) => setForm({ ...form, expertise: e.target.value })}
                  placeholder="Total Station, GNSS/RTK, Boundary Marking, AutoCAD Contours"
                  className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#050505] px-3 py-2.5"
                />
              </label>

              <label className="block space-y-1">
                <span className="font-bold text-[#181411] dark:text-white">Role &amp; Responsibilities (One per line)</span>
                <textarea
                  rows={3}
                  value={form.responsibilities || ''}
                  onChange={(e) => setForm({ ...form, responsibilities: e.target.value })}
                  placeholder="Lead field traverse and boundary verification&#10;Verify final CAD drawing accuracy before handover"
                  className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#050505] px-3 py-2.5"
                />
              </label>

              <label className="block space-y-1">
                <span className="font-bold text-[#181411] dark:text-white">Detailed Biography &amp; Additional Details</span>
                <textarea
                  rows={4}
                  value={form.detailedBio || ''}
                  onChange={(e) => setForm({ ...form, detailedBio: e.target.value })}
                  placeholder="Full background, notable project types, certifications, and client approach."
                  className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#050505] px-3 py-2.5"
                />
              </label>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[#EAD8C5] dark:border-[#242424]">
                <label className="inline-flex items-center gap-2 cursor-pointer font-semibold text-[#181411] dark:text-white">
                  <input
                    type="checkbox"
                    checked={form.active}
                    onChange={(e) => setForm({ ...form, active: e.target.checked })}
                    className="h-4 w-4 accent-[#181411]"
                  />
                  Show publicly on Team page
                </label>

                <label className="inline-flex items-center gap-2 text-[#6E5A49] dark:text-[#A1A1AA]">
                  Display Order:
                  <input
                    type="number"
                    value={form.sortOrder ?? 0}
                    onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) || 0 })}
                    className="w-16 rounded-lg border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#050505] px-2 py-1 text-center"
                  />
                </label>
              </div>
            </div>

            <div className="sticky bottom-0 flex items-center justify-end gap-2.5 border-t border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#050505] px-6 py-4">
              <button
                type="button"
                onClick={() => setEditingId(null)}
                className="rounded-xl border border-[#EAD8C5] dark:border-[#242424] px-4 py-2.5 text-xs font-semibold text-[#6E5A49] hover:text-[#181411]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-[#181411] hover:bg-[#2C241E] dark:bg-[#168BFF] dark:hover:bg-[#0E74E0] px-5 py-2.5 text-xs font-bold text-white disabled:opacity-60"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4 text-[#D49B2A] dark:text-white" />}
                Save Changes
              </button>
            </div>
          </form>
        </div>,
        document.body
      )}

      <ImageEditorModal
        open={editorTarget !== null}
        file={editorTarget?.file || null}
        initialAspect="1:1"
        title="Crop & Optimize Portrait Photo"
        onCancel={() => setEditorTarget(null)}
        onConfirm={(res) => void handleEditorConfirm(res)}
      />

      <MediaPickerModal
        open={pickerTarget !== null}
        title="Select Team Portrait from Media Library"
        onClose={() => setPickerTarget(null)}
        onSelect={async (asset) => {
          const target = pickerTarget;
          setPickerTarget(null);
          if (target === 'form') {
            setForm((prev) => ({ ...prev, photoData: asset.url, photoMime: 'image/jpeg' }));
            setRemovePhotoFlag(false);
            pushToast('Portrait selected from Media Library.', 'info');
          } else if (typeof target === 'number') {
            try {
              await apiFetch(`/api/admin/team/${target}`, {
                method: 'PATCH',
                body: JSON.stringify({ photoData: asset.url, photoMime: 'image/jpeg' }),
              });
              pushToast('Updated Successfully', 'success');
              await loadTeam();
              onUpdated?.();
            } catch (err) {
              pushToast((err as Error).message || 'Could not update photo.', 'error');
            }
          }
        }}
      />
    </div>
  );
};

export default TeamProfilesManager;
