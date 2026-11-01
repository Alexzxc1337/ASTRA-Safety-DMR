import React, { useState } from 'react';
import {
  ShieldCheck,
  AlertTriangle,
  MinusCircle,
  Plus,
  CheckCheck,
  ClipboardCopy,
  Check,
  X,
  Save,
  Trash2,
  FileText,
  History,
  Sparkles,
} from 'lucide-react';
import {
  SafetyChecklistItem,
  SafetyCheckStatus,
  SavedSafetyInspectionLog,
  computeSafetyInspectionStats,
  ActivitySection,
  Worker,
} from '../utils/dmrLogic';
import {
  ConfirmDialogConfig,
  createDeleteConfirmation,
  createActionConfirmation,
} from '../utils/confirmLogic';
import { ConfirmActionModal } from './ConfirmActionModal';

interface SafetyInspectionTabProps {
  items: SafetyChecklistItem[];
  officerName: string;
  projectName: string;
  dateFormatted: string;
  weather: string;
  generalNotes: string;
  savedLogs: SavedSafetyInspectionLog[];
  onUpdateGeneralNotes: (notes: string) => void;
  onUpdateItem: (item: SafetyChecklistItem) => void;
  onAddItem: (item: Omit<SafetyChecklistItem, 'id'>) => void;
  onDeleteItem?: (id: string) => void;
  onMarkAllCompliant: () => void;
  onSaveInspectionLog: () => void;
  onDeleteSavedLog: (id: string) => void;
  activities?: ActivitySection[];
  workers?: Worker[];
  onSyncActivitiesWithSafety?: () => void;
}

export const SafetyInspectionTab: React.FC<SafetyInspectionTabProps> = ({
  items,
  officerName,
  projectName,
  dateFormatted,
  weather,
  generalNotes,
  savedLogs,
  onUpdateGeneralNotes,
  onUpdateItem,
  onAddItem,
  onDeleteItem,
  onMarkAllCompliant,
  onSaveInspectionLog,
  onDeleteSavedLog,
  activities,
  workers,
  onSyncActivitiesWithSafety,
}) => {
  const [copiedSafety, setCopiedSafety] = useState(false);
  const [justSavedToast, setJustSavedToast] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [showAddObservation, setShowAddObservation] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogConfig | null>(
    null
  );

  // Add item modal state
  const [newCategory, setNewCategory] =
    useState<SafetyChecklistItem['category']>('PPE & Personnel');
  const [newTitle, setNewTitle] = useState('');
  const [newArea, setNewArea] = useState('');
  const [newRemarks, setNewRemarks] = useState('');
  const [newStatus, setNewStatus] = useState<SafetyCheckStatus>('pass');

  const stats = computeSafetyInspectionStats(items);

  const categories = [
    'ALL',
    'PPE & Personnel',
    'Working at Heights & Gondola',
    'Hot Works & Electrical',
    'Housekeeping & Material Storage',
    'Fire & Emergency Preparedness',
  ] as const;

  const filteredItems = items.filter(
    (item) => selectedCategory === 'ALL' || item.category === selectedCategory
  );

  const generateSafetyReportText = () => {
    const lines = [
      `Good Morning ACDC`,
      ``,
      `*DAILY WORKPLACE SAFETY ROUTINE INSPECTION*`,
      `*Project*: ${projectName}`,
      `*Date*: ${dateFormatted}`,
      `*Weather*: ${weather}`,
      `*Safety Officer In-Charge*: ${officerName}`,
      `*Compliance Score*: ${stats.passedCount}/${stats.totalItems} Inspected Areas Compliant`,
    ];

    if (generalNotes.trim()) {
      lines.push(`*General Walkthrough Notes*: ${generalNotes.trim()}`);
    }

    lines.push(``, `*INSPECTION CHECKLIST & OBSERVATIONS*`);

    items.forEach((item, idx) => {
      const statusLabel =
        item.status === 'pass'
          ? 'COMPLIANT'
          : item.status === 'action_required'
          ? 'ACTION REQUIRED'
          : 'N/A';
      lines.push(
        `${idx + 1}. [${statusLabel}] ${item.title} (${item.area})\n   Notes: ${item.remarks}`
      );
      if (item.correctiveAction && item.correctiveAction.trim()) {
        lines.push(`   Corrective Action: ${item.correctiveAction.trim()}`);
      }
    });

    return lines.join('\n');
  };

  const handleCopySafetyReport = async () => {
    const text = generateSafetyReportText();
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSafety(true);
      setTimeout(() => setCopiedSafety(false), 2500);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopiedSafety(true);
      setTimeout(() => setCopiedSafety(false), 2500);
    }
  };

  const handleSaveInspection = () => {
    onSaveInspectionLog();
    setJustSavedToast(true);
    setTimeout(() => setJustSavedToast(false), 3000);
  };

  const handleCreateObservation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    onAddItem({
      category: newCategory,
      title: newTitle.trim(),
      area: newArea.trim() || 'General Site Area',
      status: newStatus,
      remarks: newRemarks.trim() || 'Inspected during routine walkthrough.',
      photos: [],
    });
    setNewTitle('');
    setNewArea('');
    setNewRemarks('');
    setShowAddObservation(false);
  };

  return (
    <div className="space-y-6">
      {/* Safety Officer Summary & Save Bar */}
      <section
        aria-label="Safety Inspection Summary and Controls"
        className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <p className="text-xs font-medium text-slate-500">
              Activity G · Daily Workplace Safety Walkthrough · Safety Officer: {officerName}
            </p>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 mt-0.5">
              Daily Workplace Inspection Checklist
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onSyncActivitiesWithSafety && (
              <button
                type="button"
                data-testid="sync-safety-with-activities-btn"
                onClick={() =>
                  setConfirmDialog(
                    createActionConfirmation(
                      'Auto-Generate Safety Checks from Activities?',
                      'Automatically update the workplace safety inspection checklist based on your active site activities (e.g. Gondola platform lifelines, hot work fire extinguishers, grinder wheel guards). Any custom remarks or photo evidence you entered will be preserved.',
                      'Sync with Activities',
                      'primary',
                      () => onSyncActivitiesWithSafety()
                    )
                  )
                }
                className="min-h-[44px] px-3.5 py-2 rounded-xl border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-900 text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-indigo-600 shrink-0" />
                <span>Sync with Activities</span>
              </button>
            )}

            <button
              type="button"
              data-testid="safety-mark-all-safe-btn"
              onClick={() =>
                setConfirmDialog(
                  createActionConfirmation(
                    'Mark All Checklist Items Safe?',
                    `Mark all ${items.length} workplace inspection checklist points as Safe / Compliant?`,
                    'Mark All Safe',
                    'primary',
                    () => onMarkAllCompliant()
                  )
                )
              }
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <CheckCheck className="w-4 h-4 shrink-0" />
              <span>Mark All Safe</span>
            </button>

            <button
              type="button"
              onClick={() => setShowAddObservation(true)}
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>Add Inspection Point</span>
            </button>

            <button
              type="button"
              onClick={handleCopySafetyReport}
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-900 text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedSafety ? (
                <>
                  <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Safety Log Copied!</span>
                </>
              ) : (
                <>
                  <ClipboardCopy className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>Copy Safety Log</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() =>
                setConfirmDialog(
                  createActionConfirmation(
                    'Save Inspection Report?',
                    `Save a timestamped snapshot of today’s workplace inspection (${stats.passedCount}/${stats.totalItems} Safe) to the history logs?`,
                    'Save Report',
                    'primary',
                    () => handleSaveInspection()
                  )
                )
              }
              data-testid="save-safety-inspection-btn"
              className={`min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                justSavedToast
                  ? 'bg-emerald-700 text-white'
                  : 'bg-slate-900 hover:bg-slate-800 text-white'
              }`}
            >
              {justSavedToast ? (
                <>
                  <Check className="w-4 h-4 shrink-0" />
                  <span>Inspection Saved!</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4 shrink-0" />
                  <span>Save Inspection Report</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* 4-Column Inspection KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
            <p className="text-xs font-medium text-slate-500">Checklist Points</p>
            <p className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-0.5">
              {stats.totalItems}
            </p>
          </div>
          <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-3">
            <p className="text-xs font-medium text-emerald-800">Safe / Compliant</p>
            <p className="text-xl font-bold font-mono tabular-nums text-emerald-700 mt-0.5">
              {stats.passedCount}
            </p>
          </div>
          <div
            className={`rounded-xl border p-3 ${
              stats.actionCount > 0
                ? 'bg-red-50 border-red-200'
                : 'bg-slate-50 border-slate-200'
            }`}
          >
            <p
              className={`text-xs font-medium ${
                stats.actionCount > 0 ? 'text-red-800' : 'text-slate-500'
              }`}
            >
              Action Required
            </p>
            <p
              className={`text-xl font-bold font-mono tabular-nums mt-0.5 ${
                stats.actionCount > 0 ? 'text-red-600' : 'text-slate-900'
              }`}
            >
              {stats.actionCount}
            </p>
          </div>
          <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-3">
            <p className="text-xs font-medium text-amber-900">Compliance Rate</p>
            <p className="text-xl font-bold font-mono tabular-nums text-amber-800 mt-0.5">
              {stats.totalItems > 0 ? Math.round((stats.passedCount / stats.totalItems) * 100) : 100}%
            </p>
          </div>
        </div>

        {/* General Walkthrough Notes & Toolbox Talk Summary */}
        <div className="pt-2">
          <label
            htmlFor="general-safety-notes"
            className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1.5"
          >
            <FileText className="w-3.5 h-3.5 text-amber-600" />
            <span>Safety Officer Daily Routine Walkthrough & Toolbox Talk Notes</span>
          </label>
          <textarea
            id="general-safety-notes"
            rows={2}
            value={generalNotes}
            onChange={(e) => onUpdateGeneralNotes(e.target.value)}
            placeholder="Add general safety notes, toolbox meeting topic, permit-to-work numbers, or site conditions..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm text-slate-900 focus:bg-white focus:border-amber-600 focus:outline-none"
          />
        </div>
      </section>

      {/* Category Filter Tabs */}
      <div
        role="group"
        aria-label="Filter safety checklist by category"
        className="flex items-center gap-1.5 overflow-x-auto pb-1"
      >
        {categories.map((cat) => {
          const isSelected = selectedCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                isSelected
                  ? 'bg-slate-900 border-slate-900 text-white'
                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
              }`}
            >
              {cat === 'ALL' ? `All Categories (${items.length})` : cat}
            </button>
          );
        })}
      </div>

      {/* Checklist Cards with Notes */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredItems.map((item) => {
          return (
            <div
              key={item.id}
              className={`rounded-2xl bg-white border p-4 sm:p-5 flex flex-col justify-between gap-4 ${
                item.status === 'action_required'
                  ? 'border-red-300'
                  : 'border-slate-200'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="font-semibold text-slate-700 shrink-0">
                      {item.category}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{item.area}</span>
                  </div>
                  {onDeleteItem && (
                    <button
                      type="button"
                      data-testid={`delete-safety-item-btn-${item.id}`}
                      onClick={() =>
                        setConfirmDialog(
                          createDeleteConfirmation(
                            'Inspection Point',
                            item.title,
                            () => onDeleteItem(item.id),
                            'Delete Point'
                          )
                        )
                      }
                      aria-label={`Delete inspection point ${item.title}`}
                      className="min-h-[32px] min-w-[32px] rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <h3 className="text-sm sm:text-base font-bold text-slate-900 leading-snug">
                  {item.title}
                </h3>

                {/* Activity & Required PPE Check Information */}
                {((item.requiredPpe && item.requiredPpe.length > 0) ||
                  (item.assignedWorkers && item.assignedWorkers.length > 0) ||
                  item.activityCode) && (
                  <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200/90 space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      {item.activityCode && (
                        <span className="font-bold text-amber-900 bg-amber-100/90 px-2 py-0.5 rounded-md border border-amber-300">
                          Activity {item.activityCode}
                        </span>
                      )}
                      {item.assignedWorkers && item.assignedWorkers.length > 0 && (
                        <div className="text-slate-700 font-medium">
                          <strong className="text-amber-950 font-bold">Crew Checked: </strong>
                          {item.assignedWorkers.join(', ')}
                        </div>
                      )}
                    </div>

                    {item.requiredPpe && item.requiredPpe.length > 0 && (
                      <div className="space-y-1">
                        <span className="font-bold text-amber-950 block">
                          Mandatory Safety & PPE Checklist:
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {item.requiredPpe.map((ppe, pIdx) => (
                            <span
                              key={pIdx}
                              className="inline-flex items-center px-2 py-0.5 rounded-md bg-white text-slate-800 text-[11px] font-semibold border border-amber-300 shadow-2xs"
                            >
                              ✓ {ppe}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Field Observation Notes */}
                <div>
                  <label
                    htmlFor={`remarks-${item.id}`}
                    className="block text-xs font-medium text-slate-600 mb-1"
                  >
                    Inspection Finding Notes / Remarks:
                  </label>
                  <textarea
                    id={`remarks-${item.id}`}
                    rows={2}
                    value={item.remarks}
                    onChange={(e) =>
                      onUpdateItem({ ...item, remarks: e.target.value })
                    }
                    placeholder="Enter specific inspection notes or findings..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm text-slate-800 focus:bg-white focus:border-amber-600 focus:outline-none"
                  />
                </div>

                {/* Corrective Action Field when Hazard / Action Required */}
                {item.status === 'action_required' && (
                  <div>
                    <label
                      htmlFor={`corrective-${item.id}`}
                      className="block text-xs font-semibold text-red-700 mb-1"
                    >
                      Immediate Corrective Action Taken / Required:
                    </label>
                    <input
                      id={`corrective-${item.id}`}
                      type="text"
                      value={item.correctiveAction || ''}
                      onChange={(e) =>
                        onUpdateItem({
                          ...item,
                          correctiveAction: e.target.value,
                        })
                      }
                      placeholder="e.g. Rectified immediately with Foreman Baring"
                      className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-red-300 bg-red-50/40 text-xs sm:text-sm text-slate-900 focus:bg-white focus:border-red-600 focus:outline-none"
                    />
                  </div>
                )}
              </div>

              {/* Status Toggle Buttons */}
              <div
                role="group"
                aria-label={`Safety status for ${item.title}`}
                className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100"
              >
                <button
                  type="button"
                  onClick={() => onUpdateItem({ ...item, status: 'pass' })}
                  className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    item.status === 'pass'
                      ? 'bg-emerald-700 border-emerald-700 text-white'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>Safe</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onUpdateItem({ ...item, status: 'action_required' })
                  }
                  className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    item.status === 'action_required'
                      ? 'bg-red-600 border-red-600 text-white'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>Hazard</span>
                </button>

                <button
                  type="button"
                  onClick={() => onUpdateItem({ ...item, status: 'na' })}
                  className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    item.status === 'na'
                      ? 'bg-slate-700 border-slate-700 text-white'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <MinusCircle className="w-4 h-4 shrink-0" />
                  <span>N/A</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Saved Daily Workplace Inspection History */}
      <section
        aria-label="Saved Workplace Inspection Records"
        className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-amber-600 shrink-0" />
            <h3 className="text-sm sm:text-base font-bold text-slate-900">
              Saved Daily Workplace Inspection Logs ({savedLogs.length})
            </h3>
          </div>
          <span className="text-xs text-slate-500">Stored offline on device</span>
        </div>

        {savedLogs.length === 0 ? (
          <p className="text-xs text-slate-500 py-2">
            No saved inspection logs yet. Complete your walkthrough above and tap{' '}
            <strong>Save Inspection Report</strong> to archive a timestamped record.
          </p>
        ) : (
          <div className="space-y-2.5">
            {savedLogs.map((log) => (
              <div
                key={log.id}
                className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                    <span className="font-bold text-slate-900">
                      {log.dateFormatted} · {log.savedAt}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Officer: {log.officerName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono font-semibold text-emerald-700">
                      {log.passedCount}/{log.totalItems} Safe
                    </span>
                    {log.actionCount > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono font-semibold text-red-600">
                          {log.actionCount} Hazard(s)
                        </span>
                      </>
                    )}
                  </div>
                  {log.generalNotes && (
                    <p className="text-xs text-slate-600 line-clamp-1">
                      Notes: {log.generalNotes}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  data-testid={`delete-saved-safety-log-btn-${log.id}`}
                  onClick={() =>
                    setConfirmDialog(
                      createDeleteConfirmation(
                        'Inspection Log',
                        `${log.dateFormatted} · ${log.savedAt}`,
                        () => onDeleteSavedLog(log.id),
                        'Delete Log'
                      )
                    )
                  }
                  aria-label={`Delete saved log from ${log.savedAt}`}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-red-50 hover:text-red-600 text-xs font-semibold text-slate-600 flex items-center gap-1.5 shrink-0 self-start sm:self-center cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Add Safety Inspection Point Modal */}
      {showAddObservation && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-safety-title"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 p-0 sm:p-4"
        >
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-2xl bg-white p-6 border border-slate-200 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3
                id="add-safety-title"
                className="text-base font-bold text-slate-900"
              >
                Add Routine Safety Check & Finding
              </h3>
              <button
                type="button"
                onClick={() => setShowAddObservation(false)}
                aria-label="Close modal"
                className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateObservation} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="safety-cat"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Inspection Category
                </label>
                <select
                  id="safety-cat"
                  value={newCategory}
                  onChange={(e) =>
                    setNewCategory(
                      e.target.value as SafetyChecklistItem['category']
                    )
                  }
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-sm text-slate-900"
                >
                  <option value="PPE & Personnel">PPE & Personnel</option>
                  <option value="Working at Heights & Gondola">
                    Working at Heights & Gondola
                  </option>
                  <option value="Hot Works & Electrical">
                    Hot Works & Electrical
                  </option>
                  <option value="Housekeeping & Material Storage">
                    Housekeeping & Material Storage
                  </option>
                  <option value="Fire & Emergency Preparedness">
                    Fire & Emergency Preparedness
                  </option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="safety-title-input"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Inspection Point / Checklist Title
                </label>
                <input
                  id="safety-title-input"
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. Barricade tape & warning signs @ ground level drop zone"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm text-slate-900"
                />
              </div>

              <div>
                <label
                  htmlFor="safety-area-input"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Floor / Elevation Area
                </label>
                <input
                  id="safety-area-input"
                  type="text"
                  value={newArea}
                  onChange={(e) => setNewArea(e.target.value)}
                  placeholder="e.g. 34th Flr & QRT"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm text-slate-900"
                />
              </div>

              <div>
                <label
                  htmlFor="safety-remarks-input"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Inspection Finding Notes
                </label>
                <textarea
                  id="safety-remarks-input"
                  rows={2}
                  value={newRemarks}
                  onChange={(e) => setNewRemarks(e.target.value)}
                  placeholder="e.g. Checked and verified before lifting operations"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm text-slate-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setNewStatus('pass')}
                  className={`min-h-[44px] rounded-xl text-xs font-semibold border cursor-pointer ${
                    newStatus === 'pass'
                      ? 'bg-emerald-700 border-emerald-700 text-white'
                      : 'bg-white border-slate-200 text-slate-700'
                  }`}
                >
                  Safe / Compliant
                </button>
                <button
                  type="button"
                  onClick={() => setNewStatus('action_required')}
                  className={`min-h-[44px] rounded-xl text-xs font-semibold border cursor-pointer ${
                    newStatus === 'action_required'
                      ? 'bg-red-600 border-red-600 text-white'
                      : 'bg-white border-slate-200 text-slate-700'
                  }`}
                >
                  Hazard / Action Req
                </button>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddObservation(false)}
                  className="flex-1 min-h-[44px] rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[44px] rounded-xl bg-amber-600 hover:bg-amber-700 text-sm font-semibold text-white cursor-pointer"
                >
                  Save Check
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
