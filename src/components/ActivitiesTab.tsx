import React, { useState } from 'react';
import {
  Layers,
  Plus,
  Users,
  Edit3,
  Check,
  X,
  UserPlus,
  ArrowRightLeft,
  Camera,
  CheckSquare,
  Square,
  Sun,
  Sunset,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  ActivitySection,
  Worker,
  toggleActivityPhotoStatus,
  computeActivityPhotoProgress,
  isWorkerPresentOnDay,
  formatManilaTime,
} from '../utils/dmrLogic';
import {
  ConfirmDialogConfig,
  createDeleteConfirmation,
  createActionConfirmation,
} from '../utils/confirmLogic';
import { ConfirmActionModal } from './ConfirmActionModal';

interface ActivitiesTabProps {
  activities: ActivitySection[];
  workers: Worker[];
  onUpdateActivity: (activity: ActivitySection) => void;
  onAddActivity: (activity: ActivitySection) => void;
  onDeleteActivity?: (code: string) => void;
  onUpdateWorker: (worker: Worker) => void;
}

export const ActivitiesTab: React.FC<ActivitiesTabProps> = ({
  activities,
  workers,
  onUpdateActivity,
  onAddActivity,
  onDeleteActivity,
  onUpdateWorker,
}) => {
  const [editingCode, setEditingCode] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editHasSubGroups, setEditHasSubGroups] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogConfig | null>(
    null
  );

  const [showAddActivityModal, setShowAddActivityModal] = useState(false);
  const [newActCode, setNewActCode] = useState('');
  const [newActTitle, setNewActTitle] = useState('');
  const [newActSubGroups, setNewActSubGroups] = useState(false);

  const [assignModalActivityCode, setAssignModalActivityCode] = useState<string | null>(null);

  const photoProgress = computeActivityPhotoProgress(activities);

  const startEditing = (act: ActivitySection) => {
    setEditingCode(act.code);
    setEditTitle(act.title);
    setEditHasSubGroups(!!act.hasSubGroups);
  };

  const saveEditing = (act: ActivitySection) => {
    if (!editTitle.trim()) return;
    onUpdateActivity({
      ...act,
      title: editTitle.trim(),
      hasSubGroups: editHasSubGroups,
    });
    setEditingCode(null);
  };

  const handleOpenNewActivity = () => {
    const nextCharCode = 65 + activities.length;
    const defaultLetter =
      nextCharCode <= 90 ? String.fromCharCode(nextCharCode) : `J${activities.length}`;
    setNewActCode(defaultLetter);
    setNewActTitle('');
    setNewActSubGroups(false);
    setShowAddActivityModal(true);
  };

  const handleCreateActivity = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newActCode.trim() || !newActTitle.trim()) return;
    onAddActivity({
      code: newActCode.trim().toUpperCase(),
      punctuation: ')',
      title: newActTitle.trim(),
      hasSubGroups: newActSubGroups,
      morningPhotoTaken: false,
      afternoonPhotoTaken: false,
    });
    setShowAddActivityModal(false);
  };

  const handleMarkAllShiftPhotos = (period: 'morning' | 'afternoon') => {
    const nowTime = formatManilaTime();
    activities.forEach((act) => {
      if (period === 'morning' && !act.morningPhotoTaken) {
        onUpdateActivity({
          ...act,
          morningPhotoTaken: true,
          morningPhotoTime: nowTime,
        });
      } else if (period === 'afternoon' && !act.afternoonPhotoTaken) {
        onUpdateActivity({
          ...act,
          afternoonPhotoTaken: true,
          afternoonPhotoTime: nowTime,
        });
      }
    });
  };

  const handleResetAllPhotoChecks = () => {
    activities.forEach((act) => {
      if (act.morningPhotoTaken || act.afternoonPhotoTaken) {
        onUpdateActivity({
          ...act,
          morningPhotoTaken: false,
          afternoonPhotoTaken: false,
          morningPhotoTime: undefined,
          afternoonPhotoTime: undefined,
        });
      }
    });
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-white border border-slate-200 p-3.5 sm:p-5 space-y-3">
        <div className="flex items-start sm:items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] sm:text-xs font-medium text-slate-500">
              Morning & Afternoon Work Breakdown
            </p>
            <h2
              data-testid="activities-main-heading"
              className="text-[13px] sm:text-lg font-bold text-slate-900 leading-snug mt-0.5"
            >
              Site Activities & Crew Deployment (A – I)
            </h2>
          </div>

          <button
            type="button"
            onClick={handleOpenNewActivity}
            className="min-h-[34px] sm:min-h-[38px] px-2.5 sm:px-3 py-1 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-[11px] sm:text-xs font-semibold flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            <span>Add Activity</span>
          </button>
        </div>

        {/* Compact Timestamp & Location Photo Check Reference Bar (Morning & Afternoon) */}
        <div
          data-testid="photo-check-reference-bar"
          className="rounded-xl bg-slate-50 border border-slate-200 px-2.5 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-6 h-6 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700 shrink-0">
              <Camera className="w-3.5 h-3.5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] sm:text-xs font-bold text-slate-900 leading-snug">
                Timestamp & Location Photo Check Reference
              </p>
              <p className="text-[11px] text-slate-500 leading-tight mt-0.5">
                Morning (AM):{' '}
                <strong className="text-slate-900 font-mono">
                  {photoProgress.morningDoneCount}/{photoProgress.totalActivities}
                </strong>{' '}
                · Afternoon (PM):{' '}
                <strong className="text-slate-900 font-mono">
                  {photoProgress.afternoonDoneCount}/{photoProgress.totalActivities}
                </strong>
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 sm:flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-testid="check-all-am-btn"
              onClick={() =>
                setConfirmDialog(
                  createActionConfirmation(
                    'Check All Morning (AM) Photos?',
                    `Mark all ${activities.length} site activities as Morning (AM) photo taken?`,
                    'Check All AM',
                    'primary',
                    () => handleMarkAllShiftPhotos('morning')
                  )
                )
              }
              className="min-h-[32px] sm:min-h-[34px] px-2 sm:px-2.5 py-1 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[11px] font-semibold flex items-center justify-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sun className="w-3 h-3 shrink-0" />
              <span>Check All AM</span>
            </button>

            <button
              type="button"
              data-testid="check-all-pm-btn"
              onClick={() =>
                setConfirmDialog(
                  createActionConfirmation(
                    'Check All Afternoon (PM) Photos?',
                    `Mark all ${activities.length} site activities as Afternoon (PM) photo taken?`,
                    'Check All PM',
                    'primary',
                    () => handleMarkAllShiftPhotos('afternoon')
                  )
                )
              }
              className="min-h-[32px] sm:min-h-[34px] px-2 sm:px-2.5 py-1 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[11px] font-semibold flex items-center justify-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sunset className="w-3 h-3 shrink-0" />
              <span>Check All PM</span>
            </button>

            <button
              type="button"
              data-testid="reset-photo-checks-btn"
              onClick={() =>
                setConfirmDialog(
                  createActionConfirmation(
                    'Reset All Photo Checks?',
                    'Are you sure you want to clear all Morning (AM) and Afternoon (PM) photo check marks across all activities?',
                    'Reset Checks',
                    'warning',
                    () => handleResetAllPhotoChecks()
                  )
                )
              }
              title="Clear all photo check marks for a new day"
              className="min-h-[32px] sm:min-h-[34px] px-2 sm:px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 text-[11px] font-semibold flex items-center justify-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3 shrink-0" />
              <span>Reset Checks</span>
            </button>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {activities.map((act) => {
          const assignedWorkers = workers.filter(
            (w) => w.activityCode === act.code && isWorkerPresentOnDay(w, 'full_day')
          );
          const isEditing = editingCode === act.code;
          const amDone = !!act.morningPhotoTaken;
          const pmDone = !!act.afternoonPhotoTaken;

          return (
            <div
              key={act.code}
              className={`rounded-2xl bg-white border p-4 sm:p-5 flex flex-col justify-between gap-4 transition-colors ${
                amDone && pmDone
                  ? 'border-emerald-300'
                  : 'border-slate-200'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <div
                      className={`w-10 h-10 rounded-xl border font-bold font-mono text-base flex items-center justify-center shrink-0 ${
                        amDone && pmDone
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          : 'bg-amber-50 border-amber-200 text-amber-800'
                      }`}
                    >
                      {act.code}
                      {act.punctuation}
                    </div>

                    {isEditing ? (
                      <div className="flex-1 space-y-2.5">
                        <input
                          type="text"
                          aria-label={`Activity ${act.code} description`}
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-amber-500 text-sm font-medium text-slate-900"
                        />
                        <label className="flex items-center gap-2 text-xs text-slate-700 font-medium cursor-pointer">
                          <input
                            type="checkbox"
                            checked={editHasSubGroups}
                            onChange={(e) => setEditHasSubGroups(e.target.checked)}
                            className="w-4 h-4 rounded border-slate-300 text-amber-600"
                          />
                          <span>Split crew into 2 sub-groups (Group 1 & Group 2)</span>
                        </label>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => saveEditing(act)}
                            className="min-h-[40px] px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Save</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingCode(null)}
                            className="min-h-[40px] px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>Cancel</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="min-w-0 flex-1">
                        <h3 className="text-sm sm:text-base font-bold text-slate-900 leading-snug">
                          {act.title}
                        </h3>
                        <p className="text-xs text-slate-500 mt-1">
                          <span>{assignedWorkers.length} Present Pax</span>
                          {act.hasSubGroups && (
                            <>
                              <span aria-hidden="true"> · </span>
                              <span>2 Sub-Groups</span>
                            </>
                          )}
                          <span aria-hidden="true"> · </span>
                          <span
                            className={
                              amDone && pmDone
                                ? 'font-semibold text-emerald-700'
                                : 'text-slate-500'
                            }
                          >
                            {amDone && pmDone
                              ? 'AM & PM Photos Taken'
                              : amDone
                              ? 'AM Photo Taken · PM Pending'
                              : pmDone
                              ? 'PM Photo Taken · AM Pending'
                              : 'AM & PM Photos Pending'}
                          </span>
                        </p>
                      </div>
                    )}
                  </div>

                  {!isEditing && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEditing(act)}
                        aria-label={`Edit activity ${act.code}`}
                        className="min-h-[40px] min-w-[40px] rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      {onDeleteActivity && (
                        <button
                          type="button"
                          data-testid={`delete-activity-btn-${act.code}`}
                          onClick={() =>
                            setConfirmDialog(
                              createDeleteConfirmation(
                                'Activity',
                                `Activity ${act.code}) ${act.title}`,
                                () => onDeleteActivity(act.code),
                                'Delete Activity'
                              )
                            )
                          }
                          aria-label={`Delete activity ${act.code}`}
                          className="min-h-[40px] min-w-[40px] rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Morning (AM) & Afternoon (PM) Timestamp Photo Check Mark Row */}
                <div
                  role="group"
                  aria-label={`Timestamp camera photo check reference for Activity ${act.code}`}
                  className="mt-3.5 grid grid-cols-2 gap-2"
                >
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={amDone}
                    data-testid={`am-photo-check-${act.code}`}
                    onClick={() =>
                      onUpdateActivity(toggleActivityPhotoStatus(act, 'morning'))
                    }
                    className={`min-h-[44px] px-2.5 py-2 rounded-xl border text-xs font-semibold flex items-center justify-between gap-1.5 transition-colors cursor-pointer ${
                      amDone
                        ? 'bg-emerald-700 border-emerald-700 text-white'
                        : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 whitespace-nowrap shrink-0">
                      {amDone ? (
                        <CheckSquare className="w-4 h-4 shrink-0" />
                      ) : (
                        <Square className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                      <span>AM Photo</span>
                    </span>
                    <span className="font-mono text-[11px] font-bold whitespace-nowrap shrink-0">
                      {amDone ? 'Taken' : 'Pending'}
                    </span>
                  </button>

                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={pmDone}
                    data-testid={`pm-photo-check-${act.code}`}
                    onClick={() =>
                      onUpdateActivity(toggleActivityPhotoStatus(act, 'afternoon'))
                    }
                    className={`min-h-[44px] px-2.5 py-2 rounded-xl border text-xs font-semibold flex items-center justify-between gap-1.5 transition-colors cursor-pointer ${
                      pmDone
                        ? 'bg-emerald-700 border-emerald-700 text-white'
                        : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 whitespace-nowrap shrink-0">
                      {pmDone ? (
                        <CheckSquare className="w-4 h-4 shrink-0" />
                      ) : (
                        <Square className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                      <span>PM Photo</span>
                    </span>
                    <span className="font-mono text-[11px] font-bold whitespace-nowrap shrink-0">
                      {pmDone ? 'Taken' : 'Pending'}
                    </span>
                  </button>
                </div>

                {/* Assigned Workers List */}
                <div className="mt-3.5 pt-3 border-t border-slate-100 space-y-2">
                  {assignedWorkers.length === 0 ? (
                    <p className="text-xs text-slate-400 italic py-2">
                      No present workers assigned to Activity {act.code}.
                    </p>
                  ) : act.hasSubGroups ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {[1, 2].map((grp) => {
                        const grpWorkers = assignedWorkers.filter(
                          (w) => (w.subGroup || 1) === grp
                        );
                        return (
                          <div
                            key={grp}
                            className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 space-y-1.5"
                          >
                            <p className="text-xs font-bold text-slate-700">
                              Group {grp} ({grpWorkers.length} Pax)
                            </p>
                            {grpWorkers.map((w, idx) => (
                              <div
                                key={w.id}
                                className="flex items-center justify-between gap-2 text-xs text-slate-800 py-1 border-b border-slate-200/50 last:border-b-0"
                              >
                                <span className="font-mono font-medium truncate">
                                  {idx + 1}. {w.name}
                                  {w.roleLabel ? ` - ${w.roleLabel}` : ''}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onUpdateWorker({
                                      ...w,
                                      subGroup: grp === 1 ? 2 : 1,
                                    })
                                  }
                                  title="Switch Group"
                                  className="min-h-[36px] px-2 py-1 rounded-lg bg-white border border-slate-200 text-[11px] font-semibold text-slate-600 hover:text-slate-900 flex items-center gap-1 shrink-0 cursor-pointer"
                                >
                                  <ArrowRightLeft className="w-3 h-3" />
                                  <span>Grp {grp === 1 ? 2 : 1}</span>
                                </button>
                              </div>
                            ))}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {assignedWorkers.map((w, idx) => (
                        <div
                          key={w.id}
                          className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs sm:text-sm text-slate-800"
                        >
                          <span className="font-mono font-medium">
                            {idx + 1}. {w.name}
                            {w.roleLabel ? ` - ${w.roleLabel}` : ''}
                          </span>
                          <span className="text-xs text-slate-500">
                            {w.position}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                <span className="text-xs text-slate-500 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-slate-400" />
                  <span>Crew count: {assignedWorkers.length}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setAssignModalActivityCode(act.code)}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Assign / Move Workers</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Assign Workers to Activity Modal */}
      {assignModalActivityCode && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="assign-crew-title"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 p-0 sm:p-4"
        >
          <div className="w-full max-w-lg rounded-t-3xl sm:rounded-2xl bg-white p-6 border border-slate-200 shadow-xl max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 id="assign-crew-title" className="text-base font-bold text-slate-900">
                  Assign Crew to Activity {assignModalActivityCode}
                </h3>
                <p className="text-xs text-slate-500">
                  Tap any worker to assign them to Activity {assignModalActivityCode}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAssignModalActivityCode(null)}
                aria-label="Close crew assignment modal"
                className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-3 overflow-y-auto space-y-2 pr-1 flex-1">
              {workers.map((w) => {
                const isAssignedHere = w.activityCode === assignModalActivityCode;
                return (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() =>
                      onUpdateWorker({
                        ...w,
                        activityCode: assignModalActivityCode,
                        status: 'present',
                      })
                    }
                    className={`w-full min-h-[52px] px-3.5 py-2.5 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                      isAssignedHere
                        ? 'bg-amber-50 border-amber-400 text-slate-900'
                        : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        {w.name}{' '}
                        <span className="text-xs font-normal text-slate-500">
                          ({w.position})
                        </span>
                      </p>
                      <p className="text-xs text-slate-500">
                        Currently in Activity {w.activityCode} · Status: {w.status}
                      </p>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                        isAssignedHere
                          ? 'bg-amber-600 text-white'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {isAssignedHere ? 'Assigned' : `Move to ${assignModalActivityCode}`}
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setAssignModalActivityCode(null)}
              className="mt-4 w-full min-h-[44px] rounded-xl bg-slate-900 text-white text-sm font-semibold cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* Add Activity Modal */}
      {showAddActivityModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="new-activity-title"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 p-0 sm:p-4"
        >
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-2xl bg-white p-6 border border-slate-200 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Layers className="w-5 h-5 text-amber-600" />
                <h3 id="new-activity-title" className="text-base font-bold text-slate-900">
                  Add New Activity Section
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAddActivityModal(false)}
                aria-label="Close modal"
                className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateActivity} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="act-letter-code"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Activity Letter Code
                </label>
                <input
                  id="act-letter-code"
                  type="text"
                  value={newActCode}
                  onChange={(e) => setNewActCode(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-mono font-bold text-slate-900"
                />
              </div>

              <div>
                <label
                  htmlFor="act-title-desc"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Activity & Location Description
                </label>
                <input
                  id="act-title-desc"
                  type="text"
                  value={newActTitle}
                  onChange={(e) => setNewActTitle(e.target.value)}
                  placeholder="e.g. Silicone sealant touch-up @ 35th flr podium"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm text-slate-900"
                />
              </div>

              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newActSubGroups}
                  onChange={(e) => setNewActSubGroups(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-amber-600"
                />
                <span>Enable 2 Sub-Groups for this activity</span>
              </label>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddActivityModal(false)}
                  className="flex-1 min-h-[44px] rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[44px] rounded-xl bg-amber-600 hover:bg-amber-700 text-sm font-semibold text-white cursor-pointer"
                >
                  Add Activity
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmActionModal
        dialog={confirmDialog}
        onCancel={() => setConfirmDialog(null)}
      />
    </div>
  );
};
