import React, { useState } from 'react';
import {
  FileText,
  Plus,
  Search,
  Pin,
  ClipboardCopy,
  Check,
  Trash2,
  Edit3,
  AlertTriangle,
  Clock,
  MapPin,
  X,
} from 'lucide-react';
import {
  SafetyOfficerNote,
  OfficerNoteCategory,
  OfficerNotePriority,
  OFFICER_NOTE_CATEGORIES,
  formatOfficerNoteText,
  formatManilaTime,
} from '../utils/dmrLogic';
import {
  ConfirmDialogConfig,
  createDeleteConfirmation,
} from '../utils/confirmLogic';
import { ConfirmActionModal } from './ConfirmActionModal';

interface OfficerNotesTabProps {
  notes: SafetyOfficerNote[];
  officerName: string;
  projectName: string;
  dateFormatted: string;
  onAddNote: (note: Omit<SafetyOfficerNote, 'id'>) => void;
  onUpdateNote: (note: SafetyOfficerNote) => void;
  onDeleteNote: (id: string) => void;
}

export const OfficerNotesTab: React.FC<OfficerNotesTabProps> = ({
  notes,
  officerName,
  projectName,
  dateFormatted,
  onAddNote,
  onUpdateNote,
  onDeleteNote,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [copiedNoteId, setCopiedNoteId] = useState<string | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingNote, setEditingNote] = useState<SafetyOfficerNote | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogConfig | null>(
    null
  );

  // Quick / Modal Add Note State
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [newCategory, setNewCategory] =
    useState<OfficerNoteCategory>('Site Observation');
  const [newPriority, setNewPriority] = useState<OfficerNotePriority>('normal');
  const [newFloorOrArea, setNewFloorOrArea] = useState('33rd & 34th Flr');
  const [newPinned, setNewPinned] = useState(true);
  const [formError, setFormError] = useState('');

  const sortedNotes = [...notes].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    if (a.priority !== b.priority) return a.priority === 'urgent' ? -1 : 1;
    return 0;
  });

  const filteredNotes = sortedNotes.filter((n) => {
    const matchesSearch =
      n.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      n.content.toLowerCase().includes(searchQuery.toLowerCase()) ||
      n.floorOrArea.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCat =
      selectedCategory === 'ALL' || n.category === selectedCategory;
    return matchesSearch && matchesCat;
  });

  const pinnedCount = notes.filter((n) => n.pinned).length;
  const urgentCount = notes.filter((n) => n.priority === 'urgent').length;

  const handleOpenAddModal = () => {
    setNewTitle('');
    setNewContent('');
    setNewCategory('Site Observation');
    setNewPriority('normal');
    setNewFloorOrArea('33rd & 34th Flr');
    setNewPinned(true);
    setFormError('');
    setShowAddModal(true);
  };

  const handleCreateNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newContent.trim()) {
      setFormError('Both note title and details are required.');
      return;
    }
    const nowTime = `${formatManilaTime()} PHT`;
    onAddNote({
      title: newTitle.trim(),
      content: newContent.trim(),
      category: newCategory,
      priority: newPriority,
      floorOrArea: newFloorOrArea.trim() || 'General Site Area',
      createdAt: nowTime,
      dateFormatted,
      pinned: newPinned,
    });
    setNewTitle('');
    setNewContent('');
    setShowAddModal(false);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingNote) return;
    if (!editingNote.title.trim() || !editingNote.content.trim()) return;
    onUpdateNote(editingNote);
    setEditingNote(null);
  };

  const handleCopySingleNote = async (note: SafetyOfficerNote) => {
    const text = formatOfficerNoteText(note, projectName, officerName);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedNoteId(note.id);
    setTimeout(() => setCopiedNoteId(null), 2200);
  };

  const handleCopyAllNotes = async () => {
    const header = [
      `Good Morning ACDC`,
      ``,
      `*SAFETY OFFICER DAILY FIELD NOTES & LOGBOOK*`,
      `*Project*: ${projectName}`,
      `*Date*: ${dateFormatted}`,
      `*Safety Officer*: ${officerName}`,
      `*Total Notes*: ${filteredNotes.length}`,
      ``,
    ];
    const body = filteredNotes.map((n, idx) => {
      const urgentTag = n.priority === 'urgent' ? '[URGENT] ' : '';
      return `${idx + 1}. ${urgentTag}[${n.category}] ${n.title}\n   Area: ${n.floorOrArea} · Time: ${n.createdAt}\n   Details: ${n.content}`;
    });
    const fullText = [...header, ...body].join('\n\n');
    try {
      await navigator.clipboard.writeText(fullText);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = fullText;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedAll(true);
    setTimeout(() => setCopiedAll(false), 2500);
  };

  return (
    <div className="space-y-6">
      {/* Header & Quick Note Composer Card */}
      <section
        aria-label="Safety Officer Field Notes Logbook"
        className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <p className="text-xs font-medium text-slate-500">
              Safety Officer Logbook · Officer In-Charge: {officerName}
            </p>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 mt-0.5">
              Safety Officer Field Notes & Memos
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyAllNotes}
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedAll ? (
                <>
                  <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>All Notes Copied!</span>
                </>
              ) : (
                <>
                  <ClipboardCopy className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>Copy All Notes ({filteredNotes.length})</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleOpenAddModal}
              data-testid="add-officer-note-btn"
              className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>New Field Note</span>
            </button>
          </div>
        </div>

        {/* Summary Counters */}
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
            <p className="text-xs font-medium text-slate-500">Total Notes</p>
            <p className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-0.5">
              {notes.length}
            </p>
          </div>
          <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-3">
            <p className="text-xs font-medium text-amber-900">Pinned to DMR</p>
            <p className="text-xl font-bold font-mono tabular-nums text-amber-800 mt-0.5">
              {pinnedCount}
            </p>
          </div>
          <div
            className={`rounded-xl border p-3 ${
              urgentCount > 0
                ? 'bg-red-50 border-red-200'
                : 'bg-slate-50 border-slate-200'
            }`}
          >
            <p
              className={`text-xs font-medium ${
                urgentCount > 0 ? 'text-red-800' : 'text-slate-500'
              }`}
            >
              Urgent Follow-Ups
            </p>
            <p
              className={`text-xl font-bold font-mono tabular-nums mt-0.5 ${
                urgentCount > 0 ? 'text-red-600' : 'text-slate-900'
              }`}
            >
              {urgentCount}
            </p>
          </div>
        </div>
      </section>

      {/* Search & Category Filter */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            aria-label="Search safety officer notes"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search field notes by topic, floor, or keyword..."
            className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 focus:border-amber-600 focus:outline-none"
          />
        </div>

        <div
          role="group"
          aria-label="Filter officer notes by category"
          className="flex items-center gap-1.5 overflow-x-auto pb-1"
        >
          <button
            type="button"
            onClick={() => setSelectedCategory('ALL')}
            className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
              selectedCategory === 'ALL'
                ? 'bg-slate-900 border-slate-900 text-white'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
            }`}
          >
            All Notes ({notes.length})
          </button>
          {OFFICER_NOTE_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                selectedCategory === cat
                  ? 'bg-slate-900 border-slate-900 text-white'
                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Notes Cards List */}
      <div className="space-y-3">
        {filteredNotes.length === 0 ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center">
            <FileText className="w-8 h-8 text-slate-400 mx-auto mb-2" />
            <p className="text-base font-semibold text-slate-800">
              No field notes found
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Tap "New Field Note" to record a site observation, toolbox talk, or DMR memo.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {filteredNotes.map((note) => (
              <article
                key={note.id}
                data-testid={`officer-note-card-${note.id}`}
                className={`rounded-2xl bg-white border p-4 sm:p-5 flex flex-col justify-between gap-3 transition-colors ${
                  note.priority === 'urgent'
                    ? 'border-red-300'
                    : note.pinned
                    ? 'border-amber-300'
                    : 'border-slate-200'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="font-bold text-slate-800">
                        {note.category}
                      </span>
                      {note.priority === 'urgent' && (
                        <>
                          <span aria-hidden="true" className="text-slate-300">
                            ·
                          </span>
                          <span className="font-bold text-red-600 flex items-center gap-1">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            <span>URGENT</span>
                          </span>
                        </>
                      )}
                      {note.pinned && (
                        <>
                          <span aria-hidden="true" className="text-slate-300">
                            ·
                          </span>
                          <span className="font-semibold text-amber-700">
                            Pinned to DMR
                          </span>
                        </>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateNote({ ...note, pinned: !note.pinned })
                        }
                        aria-label={
                          note.pinned ? 'Unpin note from DMR' : 'Pin note to DMR'
                        }
                        title={
                          note.pinned ? 'Pinned to DMR' : 'Pin note to DMR'
                        }
                        className={`min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                          note.pinned
                            ? 'bg-amber-50 text-amber-700 border border-amber-200'
                            : 'text-slate-400 hover:text-slate-800 hover:bg-slate-100'
                        }`}
                      >
                        <Pin className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setEditingNote({ ...note })}
                        aria-label={`Edit note ${note.title}`}
                        className="min-h-[40px] min-w-[40px] rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        data-testid={`delete-officer-note-btn-${note.id}`}
                        onClick={() =>
                          setConfirmDialog(
                            createDeleteConfirmation(
                              'Field Note',
                              note.title,
                              () => onDeleteNote(note.id),
                              'Delete Note'
                            )
                          )
                        }
                        aria-label={`Delete note ${note.title}`}
                        className="min-h-[40px] min-w-[40px] rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <h3 className="text-base font-bold text-slate-900 leading-snug">
                    {note.title}
                  </h3>

                  <p className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
                    {note.content}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 min-w-0">
                    <span className="flex items-center gap-1 truncate">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{note.floorOrArea}</span>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="flex items-center gap-1 font-mono shrink-0">
                      <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{note.createdAt}</span>
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleCopySingleNote(note)}
                    className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      copiedNoteId === note.id
                        ? 'bg-emerald-700 border-emerald-700 text-white'
                        : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-800'
                    }`}
                  >
                    {copiedNoteId === note.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 shrink-0" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <ClipboardCopy className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        <span>Copy Note</span>
                      </>
                    )}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Add Field Note Modal */}
      {showAddModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-officer-note-title"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 p-0 sm:p-4"
        >
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-2xl bg-white p-6 border border-slate-200 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3
                id="add-officer-note-title"
                className="text-lg font-bold text-slate-900"
              >
                New Safety Officer Field Note
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                aria-label="Close modal"
                className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateNote} className="mt-4 space-y-4">
              {formError && (
                <p className="text-xs font-semibold text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                  {formError}
                </p>
              )}

              <div>
                <label
                  htmlFor="note-title-input"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Note Title / Subject
                </label>
                <input
                  id="note-title-input"
                  type="text"
                  value={newTitle}
                  onChange={(e) => {
                    setNewTitle(e.target.value);
                    setFormError('');
                  }}
                  placeholder="e.g. Afternoon Wind Speed Check @ 34th Flr Gondola"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm text-slate-900 focus:border-amber-600 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="note-category-select"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Category
                  </label>
                  <select
                    id="note-category-select"
                    value={newCategory}
                    onChange={(e) =>
                      setNewCategory(e.target.value as OfficerNoteCategory)
                    }
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-sm text-slate-900"
                  >
                    {OFFICER_NOTE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="note-priority-select"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Priority Level
                  </label>
                  <select
                    id="note-priority-select"
                    value={newPriority}
                    onChange={(e) =>
                      setNewPriority(e.target.value as OfficerNotePriority)
                    }
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-sm text-slate-900"
                  >
                    <option value="normal">Normal</option>
                    <option value="urgent">Urgent / Action Req</option>
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="note-area-input"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Floor / Site Location
                </label>
                <input
                  id="note-area-input"
                  type="text"
                  value={newFloorOrArea}
                  onChange={(e) => setNewFloorOrArea(e.target.value)}
                  placeholder="e.g. 33rd & 34th Flr / Front Elevation T&B"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm text-slate-900 focus:border-amber-600 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="note-content-input"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Field Observation / Note Details
                </label>
                <textarea
                  id="note-content-input"
                  rows={3}
                  value={newContent}
                  onChange={(e) => {
                    setNewContent(e.target.value);
                    setFormError('');
                  }}
                  placeholder="Record safety observations, instructions given to foremen, or reminders for DMR..."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm text-slate-900 focus:border-amber-600 focus:outline-none"
                />
              </div>

              <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newPinned}
                  onChange={(e) => setNewPinned(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-amber-600"
                />
                <span>Pin note to include in Daily Manpower Report (DMR)</span>
              </label>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="flex-1 min-h-[44px] rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[44px] rounded-xl bg-amber-600 hover:bg-amber-700 text-sm font-semibold text-white cursor-pointer"
                >
                  Save Field Note
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Field Note Modal */}
      {editingNote && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-officer-note-title"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 p-0 sm:p-4"
        >
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-2xl bg-white p-6 border border-slate-200 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3
                id="edit-officer-note-title"
                className="text-lg font-bold text-slate-900"
              >
                Edit Field Note
              </h3>
              <button
                type="button"
                onClick={() => setEditingNote(null)}
                aria-label="Close modal"
                className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="edit-note-title"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Note Title
                </label>
                <input
                  id="edit-note-title"
                  type="text"
                  value={editingNote.title}
                  onChange={(e) =>
                    setEditingNote({ ...editingNote, title: e.target.value })
                  }
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm text-slate-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="edit-note-cat"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Category
                  </label>
                  <select
                    id="edit-note-cat"
                    value={editingNote.category}
                    onChange={(e) =>
                      setEditingNote({
                        ...editingNote,
                        category: e.target.value as OfficerNoteCategory,
                      })
                    }
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-sm text-slate-900"
                  >
                    {OFFICER_NOTE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="edit-note-priority"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Priority
                  </label>
                  <select
                    id="edit-note-priority"
                    value={editingNote.priority}
                    onChange={(e) =>
                      setEditingNote({
                        ...editingNote,
                        priority: e.target.value as OfficerNotePriority,
                      })
                    }
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-sm text-slate-900"
                  >
                    <option value="normal">Normal</option>
                    <option value="urgent">Urgent / Action Req</option>
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="edit-note-area"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Floor / Site Location
                </label>
                <input
                  id="edit-note-area"
                  type="text"
                  value={editingNote.floorOrArea}
                  onChange={(e) =>
                    setEditingNote({
                      ...editingNote,
                      floorOrArea: e.target.value,
                    })
                  }
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm text-slate-900"
                />
              </div>

              <div>
                <label
                  htmlFor="edit-note-content"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Note Details
                </label>
                <textarea
                  id="edit-note-content"
                  rows={3}
                  value={editingNote.content}
                  onChange={(e) =>
                    setEditingNote({ ...editingNote, content: e.target.value })
                  }
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm text-slate-900"
                />
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingNote(null)}
                  className="flex-1 min-h-[44px] rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[44px] rounded-xl bg-amber-600 hover:bg-amber-700 text-sm font-semibold text-white cursor-pointer"
                >
                  Update Note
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
