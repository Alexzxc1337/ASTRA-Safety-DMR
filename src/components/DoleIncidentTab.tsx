import React, { useState } from 'react';
import {
  FileWarning,
  Plus,
  FileDown,
  Eye,
  CheckCircle2,
  Clock,
  MapPin,
  UserCheck,
  Wrench,
  Trash2,
  Edit3,
  X,
} from 'lucide-react';
import {
  Worker,
  DmrMetadata,
  formatManilaTime,
  formatManilaDmrDate,
  formatManilaDateTime,
} from '../utils/dmrLogic';
import {
  DoleIncidentReport,
  DoleIncidentClassification,
  DoleIncidentStatus,
  DOLE_CLASSIFICATION_LABELS,
  DOLE_STATUS_LABELS,
  ASTRA_IR_TYPE_OPTIONS,
  ASTRA_CONTRIBUTING_FACTORS_LEFT,
  ASTRA_CONTRIBUTING_FACTORS_RIGHT,
  ASTRA_PREVENT_RECURRENCE_ALL,
  computeDoleIncidentStats,
  normalizeIncidentToAstraTemplate,
} from '../utils/doleIncidentLogic';
import {
  exportDoleIncidentReportPdf,
  exportDoleIncidentRegisterPdf,
} from '../utils/dolePdfGenerator';
import {
  ConfirmDialogConfig,
  createDeleteConfirmation,
  createActionConfirmation,
} from '../utils/confirmLogic';
import { ConfirmActionModal } from './ConfirmActionModal';
import { AstraIrFormPreviewModal } from './AstraIrFormPreviewModal';
import { ASTRA_LOGO_DATA_URI } from '../utils/astraLogoDataUri';

interface DoleIncidentTabProps {
  incidents: DoleIncidentReport[];
  workers: Worker[];
  metadata: DmrMetadata;
  officerName: string;
  isPinApproved?: boolean;
  onAddIncident: (newIncident: DoleIncidentReport) => void;
  onUpdateIncident: (updated: DoleIncidentReport) => void;
  onDeleteIncident: (id: string) => void;
  onOpenPinModal?: () => void;
  onDownloadMySqlDump?: () => void;
  onImportJsonRecords?: (rawJson: string) => boolean;
}

export const DoleIncidentTab: React.FC<DoleIncidentTabProps> = ({
  incidents,
  workers,
  metadata,
  officerName,
  isPinApproved = false,
  onAddIncident,
  onUpdateIncident,
  onDeleteIncident,
}) => {
  const [filterClass, setFilterClass] = useState<string>('all');
  const [isFormOpen, setIsFormOpen] = useState<boolean>(false);
  const [editingIncident, setEditingIncident] = useState<DoleIncidentReport | null>(
    null
  );
  const [previewIncident, setPreviewIncident] = useState<DoleIncidentReport | null>(
    null
  );
  const [pdfFeedback, setPdfFeedback] = useState<string | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogConfig | null>(
    null
  );

  const nextControlNumber = `IR-2026-${String(incidents.length + 1).padStart(
    3,
    '0'
  )}`;

  // Core & ASTRA Template Form States
  const [controlNumber, setControlNumber] = useState(nextControlNumber);
  const [irTypes, setIrTypes] = useState<string[]>(['Report Only']);
  const [personCompletingReport, setPersonCompletingReport] = useState(
    'Jemswell Gengone'
  );
  const [reportDate, setReportDate] = useState(metadata.dateFormatted);
  const [involvedWorkerName, setInvolvedWorkerName] = useState('Carlo Bacalso');
  const [involvedWorkerPosition, setInvolvedWorkerPosition] =
    useState('Installer');
  const [equipments, setEquipments] = useState('N/A');

  const [eventTitle, setEventTitle] = useState(
    'Refusal to follow Instruction and Unauthorized Leaving of Work Area'
  );
  const [dateOfIncident, setDateOfIncident] = useState(metadata.dateFormatted);
  const [timeOfIncident, setTimeOfIncident] = useState('3:00Pm');
  const [exactLocation, setExactLocation] = useState('Astra Centre');
  const [witnessesInput, setWitnessesInput] = useState(
    'Francisco Quizon Jr.\nVince Ryan Luague'
  );

  const [accidentNarrative, setAccidentNarrative] = useState(
    'He refused to comply with the given directive and did not carry out the assigned task.\nFurthermore, he abruptly left his work area without prior approval, permission, or notification to his supervisor. His whereabouts during this period were unknown, and he returned only after an unspecified amount of time.'
  );

  const [contributingFactorsChecked, setContributingFactorsChecked] = useState<
    string[]
  >(['Other']);
  const [contributingFactorOther, setContributingFactorOther] = useState('');
  const [detailFactors, setDetailFactors] = useState('');

  const [preventRecurrenceChecked, setPreventRecurrenceChecked] = useState<
    string[]
  >(['Re-instruct person involved & provide support/coaching']);

  const [actionTakenText, setActionTakenText] = useState(
    'Already Given Verbal Reprimand'
  );
  const [actionTakenResponsibility, setActionTakenResponsibility] =
    useState('');
  const [actionTakenCompletionDate, setActionTakenCompletionDate] = useState(
    metadata.dateFormatted
  );

  const [submittedBy, setSubmittedBy] = useState('Jemswell Gengone');
  const [projectInCharge, setProjectInCharge] = useState(
    'Francisco Quizon Jr.'
  );
  const [acknowledgedBy, setAcknowledgedBy] = useState('Vince Ryan Luague');
  const [humanResources, setHumanResources] = useState('');

  const [classification, setClassification] =
    useState<DoleIncidentClassification>('near_miss');
  const [status, setStatus] = useState<DoleIncidentStatus>('open_investigation');
  const [shift, setShift] = useState<'Morning (AM)' | 'Afternoon (PM)'>(
    'Afternoon (PM)'
  );

  const stats = computeDoleIncidentStats(incidents);

  const filteredIncidents = incidents.filter((inc) =>
    filterClass === 'all' ? true : inc.classification === filterClass
  );

  const toggleSelection = (list: string[], value: string): string[] => {
    const exists = list.some((item) => item.toLowerCase() === value.toLowerCase());
    if (exists) {
      return list.filter((item) => item.toLowerCase() !== value.toLowerCase());
    }
    return [...list, value];
  };

  const openCreateModal = () => {
    const defaultDate = metadata.dateFormatted || formatManilaDmrDate();
    setEditingIncident(null);
    setControlNumber(
      `IR-2026-${String(incidents.length + 1).padStart(3, '0')}`
    );
    setIrTypes(['Report Only']);
    setPersonCompletingReport(officerName || 'Jemswell Gengone');
    setReportDate(defaultDate);
    setInvolvedWorkerName('Carlo Bacalso');
    setInvolvedWorkerPosition('Installer');
    setEquipments('N/A');
    setEventTitle(
      'Refusal to follow Instruction and Unauthorized Leaving of Work Area'
    );
    setDateOfIncident(defaultDate);
    setTimeOfIncident(formatManilaTime());
    setExactLocation('Astra Centre');
    setWitnessesInput('Francisco Quizon Jr.\nVince Ryan Luague');
    setAccidentNarrative(
      'He refused to comply with the given directive and did not carry out the assigned task.\nFurthermore, he abruptly left his work area without prior approval, permission, or notification to his supervisor. His whereabouts during this period were unknown, and he returned only after an unspecified amount of time.'
    );
    setContributingFactorsChecked(['Other']);
    setContributingFactorOther('');
    setDetailFactors('');
    setPreventRecurrenceChecked([
      'Re-instruct person involved & provide support/coaching',
    ]);
    setActionTakenText('Already Given Verbal Reprimand');
    setActionTakenResponsibility('');
    setActionTakenCompletionDate(defaultDate);
    setSubmittedBy(officerName || 'Jemswell Gengone');
    setProjectInCharge('Francisco Quizon Jr.');
    setAcknowledgedBy('Vince Ryan Luague');
    setHumanResources('');
    setClassification('near_miss');
    setStatus('open_investigation');
    setIsFormOpen(true);
  };

  const openEditModal = (inc: DoleIncidentReport) => {
    const t = normalizeIncidentToAstraTemplate(inc);
    setEditingIncident(inc);
    setControlNumber(inc.controlNumber);
    setIrTypes(t.irTypes);
    setPersonCompletingReport(t.personCompletingReport);
    setReportDate(t.reportDate);
    setInvolvedWorkerName(t.personsInvolved || inc.involvedWorkerName);
    setInvolvedWorkerPosition(inc.involvedWorkerPosition);
    setEquipments(t.equipments);
    setEventTitle(t.eventTitle);
    setDateOfIncident(t.dateOfEvent);
    setTimeOfIncident(t.timeOfEvent);
    setExactLocation(t.locationOfEvent);
    setWitnessesInput(t.witnesses.join('\n'));
    setAccidentNarrative(t.descriptionNarrative);
    setContributingFactorsChecked(t.contributingFactorsChecked);
    setContributingFactorOther(t.contributingFactorOther);
    setDetailFactors(t.detailFactors);
    setPreventRecurrenceChecked(t.preventRecurrenceChecked);
    setActionTakenText(t.actionTakenText);
    setActionTakenResponsibility(t.actionTakenResponsibility);
    setActionTakenCompletionDate(t.actionTakenCompletionDate);
    setSubmittedBy(t.submittedBy);
    setProjectInCharge(t.projectInCharge);
    setAcknowledgedBy(t.acknowledgedBy);
    setHumanResources(t.humanResources);
    setClassification(inc.classification);
    setStatus(inc.status);
    setShift(inc.shift);
    setIsFormOpen(true);
  };

  const handleWorkerQuickSelect = (workerId: string) => {
    const found = workers.find((w) => w.id === workerId);
    if (found) {
      setInvolvedWorkerName(found.name);
      setInvolvedWorkerPosition(found.position);
    }
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    const nowFormatted = formatManilaDateTime();
    const parsedWitnesses = witnessesInput
      .split(/[\n,]+/)
      .map((w) => w.trim())
      .filter(Boolean);

    const payload: DoleIncidentReport = {
      id: editingIncident ? editingIncident.id : `ir-inc-${Date.now()}`,
      controlNumber: controlNumber.trim() || nextControlNumber,
      establishmentName: 'ASTRA Construction and Development Corp.',
      projectName: metadata.projectName,
      natureOfBusiness:
        'Curtain Wall, ACP Cladding & Structural Glazing Installation',
      dateOfIncident: dateOfIncident.trim(),
      timeOfIncident: timeOfIncident.trim(),
      shift,
      weatherCondition: metadata.morningWeather || metadata.weather,
      exactLocation: exactLocation.trim(),
      classification,
      status,
      involvedWorkerName: involvedWorkerName.trim(),
      involvedWorkerPosition: involvedWorkerPosition.trim(),
      workerAge: editingIncident?.workerAge || 28,
      workerSex: editingIncident?.workerSex || 'Male',
      workerCivilStatus: editingIncident?.workerCivilStatus || 'Married',
      timeInServiceMonths: editingIncident?.timeInServiceMonths || 12,
      bodyPartAffected: editingIncident?.bodyPartAffected || 'N/A',
      natureOfInjury: eventTitle.trim(),
      workDaysLost: irTypes.includes('Lost Time') ? 1 : 0,
      propertyDamageCostPhp: 0,
      agencyInvolved: equipments.trim() || 'N/A',
      unsafeAct: eventTitle.trim(),
      unsafeMechanicalPhysicalCondition:
        contributingFactorsChecked.join(', ') || 'Other',
      contributingFactor: detailFactors.trim() || contributingFactorOther.trim() || 'N/A',
      accidentNarrative: accidentNarrative.trim(),
      ppeWornAtIncident:
        editingIncident?.ppeWornAtIncident ||
        'Standard Site Mandatory PPE',
      immediateFirstAidAction:
        preventRecurrenceChecked.join('; ') || 'Coaching & Re-instruction',
      medicalFacilityOrResponder: personCompletingReport.trim(),
      correctiveActionTaken: actionTakenText.trim(),
      preventiveMeasure:
        preventRecurrenceChecked.join('; ') ||
        'Re-instruct person involved & provide support/coaching',
      investigatedBySafetyOfficer: submittedBy.trim() || personCompletingReport.trim(),
      reviewedBySupervisor: acknowledgedBy.trim(),
      notedByProjectInCharge: projectInCharge.trim(),
      pinApproved: editingIncident ? editingIncident.pinApproved : isPinApproved,
      pinApprovedAt: editingIncident?.pinApprovedAt
        ? editingIncident.pinApprovedAt
        : isPinApproved
        ? nowFormatted
        : undefined,
      createdAt: editingIncident
        ? editingIncident.createdAt
        : new Date().toISOString(),

      // Exact ASTRA Incident Report Form Template Fields
      irTypes: irTypes.length > 0 ? irTypes : ['Report Only'],
      personCompletingReport: personCompletingReport.trim(),
      reportDate: reportDate.trim(),
      personsInvolved: involvedWorkerName.trim(),
      equipments: equipments.trim() || 'N/A',
      eventTitle: eventTitle.trim(),
      dateOfEvent: dateOfIncident.trim(),
      timeOfEvent: timeOfIncident.trim(),
      locationOfEvent: exactLocation.trim(),
      witnesses: parsedWitnesses,
      contributingFactorsChecked,
      contributingFactorOther: contributingFactorOther.trim(),
      detailFactors: detailFactors.trim(),
      preventRecurrenceChecked,
      actionTakenText: actionTakenText.trim(),
      actionTakenResponsibility: actionTakenResponsibility.trim(),
      actionTakenCompletionDate: actionTakenCompletionDate.trim(),
      submittedBy: submittedBy.trim() || personCompletingReport.trim(),
      projectInCharge: projectInCharge.trim(),
      acknowledgedBy: acknowledgedBy.trim(),
      humanResources: humanResources.trim(),
    };

    if (editingIncident) {
      onUpdateIncident(payload);
    } else {
      onAddIncident(payload);
    }
    setIsFormOpen(false);
  };

  const handleExportSinglePdf = (inc: DoleIncidentReport) => {
    const filename = exportDoleIncidentReportPdf(inc);
    setPdfFeedback(`Exported Incident Report PDF: ${filename}`);
    setTimeout(() => setPdfFeedback(null), 4000);
  };

  const handleExportRegisterPdf = () => {
    const filename = exportDoleIncidentRegisterPdf(
      incidents,
      metadata.projectName
    );
    setPdfFeedback(`Exported Incident Register PDF: ${filename}`);
    setTimeout(() => setPdfFeedback(null), 4000);
  };

  const getClassificationBadgeStyle = (c: DoleIncidentClassification) => {
    switch (c) {
      case 'near_miss':
        return 'bg-amber-100 text-amber-900 border-amber-300';
      case 'first_aid_minor':
        return 'bg-sky-100 text-sky-900 border-sky-300';
      case 'property_equipment_damage':
        return 'bg-slate-200 text-slate-900 border-slate-400';
      default:
        return 'bg-red-100 text-red-900 border-red-300';
    }
  };

  return (
    <div className="space-y-2.5">
      {/* Compact Incident Report Header Card */}
      <section className="bg-slate-900 text-white rounded-xl sm:rounded-2xl p-2.5 sm:px-4 sm:py-3 border border-slate-800">
        <div className="flex items-start sm:items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <h1
              data-testid="incident-tab-main-title"
              className="text-xs sm:text-base font-bold tracking-tight leading-snug"
            >
              Work Accident & Incident Investigation Management
            </h1>
            <p
              data-testid="incident-tab-subtitle"
              className="text-[11px] text-slate-400 leading-tight mt-0.5"
            >
              ASTRA Construction & Development Corp. — Incident Report Form
            </p>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            data-testid="new-dole-incident-btn"
            className="h-7 sm:h-8 px-2.5 sm:px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] sm:text-xs font-bold inline-flex items-center gap-1 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            <span>New Incident Report</span>
          </button>
        </div>

        {/* Compact Metrics & Official Export Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 sm:gap-2 mt-2 pt-2 border-t border-slate-800">
          <div className="bg-slate-800/90 border border-slate-700/80 rounded-lg px-2 sm:px-2.5 py-1.5 flex flex-col justify-center">
            <div className="flex items-baseline justify-between gap-1">
              <span className="text-[10px] sm:text-[11px] text-slate-300 font-medium leading-tight">
                Total Incident Reports
              </span>
              <span
                data-testid="total-incident-reports-count"
                className="text-sm sm:text-base font-bold text-white font-mono tabular-nums leading-none shrink-0"
              >
                {stats.totalIncidents}
              </span>
            </div>
            <div className="text-[10px] text-slate-400 leading-tight mt-0.5">
              {stats.nearMissCount} Report Only / {stats.firstAidMinorCount}{' '}
              First Aid
            </div>
          </div>

          <div className="bg-slate-800/90 border border-slate-700/80 rounded-lg px-2 sm:px-2.5 py-1.5 flex flex-col justify-center">
            <div className="flex items-baseline justify-between gap-1">
              <span className="text-[10px] sm:text-[11px] text-slate-300 font-medium leading-tight">
                Lost-Time Accidents (LTI)
              </span>
              <span className="text-sm sm:text-base font-bold text-emerald-400 font-mono tabular-nums leading-none shrink-0">
                {stats.lostTimeAccidentCount}
              </span>
            </div>
            <div className="text-[10px] text-slate-400 leading-tight mt-0.5">
              {stats.totalDaysLost} Total Work Days Lost
            </div>
          </div>

          <div className="col-span-2 sm:col-span-1 bg-slate-800/90 border border-slate-700/80 rounded-lg px-2 sm:px-2.5 py-1 sm:py-1.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[10px] sm:text-[11px] text-slate-300 font-medium leading-tight">
                Official Export
              </div>
              <div className="text-[10px] text-slate-400 leading-tight hidden sm:block mt-0.5">
                Incident Register PDF
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                setConfirmDialog(
                  createActionConfirmation(
                    'Export Incident Register PDF?',
                    `Generate and download the Official Incident Register PDF (${incidents.length} record${incidents.length === 1 ? '' : 's'})?`,
                    'Export PDF',
                    'primary',
                    () => handleExportRegisterPdf()
                  )
                )
              }
              data-testid="export-dole-register-pdf-btn"
              className="h-7 px-2.5 rounded-md bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-colors shrink-0"
            >
              <FileDown className="w-3 h-3 shrink-0" />
              <span>Export PDF</span>
            </button>
          </div>
        </div>
      </section>

      {pdfFeedback && (
        <div
          data-testid="pdf-export-toast"
          className="px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-bold flex items-center justify-between"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{pdfFeedback}</span>
          </div>
          <button
            type="button"
            onClick={() => setPdfFeedback(null)}
            className="text-emerald-700 hover:text-emerald-900 text-xs font-bold cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Compact Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1">
          {[
            { id: 'all', label: `All Reports (${incidents.length})` },
            { id: 'near_miss', label: 'Report Only / Near-Miss' },
            { id: 'first_aid_minor', label: 'First Aid / Minor' },
            { id: 'temporary_total_disability', label: 'Lost-Time (TTD)' },
            { id: 'property_equipment_damage', label: 'Hazard / Equipment' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterClass(tab.id)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                filterClass === tab.id
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <span className="text-[10px] font-mono text-slate-500 px-1">
          ASTRA 2-Page IR Template Ready
        </span>
      </div>

      {/* Empty State or Incident Report Cards */}
      {filteredIncidents.length === 0 ? (
        <div
          data-testid="empty-incident-reports-state"
          className="bg-white border border-slate-200 rounded-2xl p-5 text-center space-y-2"
        >
          <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center mx-auto">
            <FileWarning className="w-4 h-4" />
          </div>
          <div className="space-y-0.5">
            <h2 className="text-xs sm:text-sm font-bold text-slate-900">
              No Incident Reports Recorded
            </h2>
            <p className="text-[11px] text-slate-500 max-w-md mx-auto">
              No incident or near-miss records logged. Click below to create an
              ASTRA Incident Report Form.
            </p>
          </div>
          <div className="pt-1">
            <button
              type="button"
              onClick={openCreateModal}
              className="h-8 px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span>New Incident Report</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredIncidents.map((inc) => {
            const t = normalizeIncidentToAstraTemplate(inc);
            return (
              <article
                key={inc.id}
                data-testid={`dole-incident-card-${inc.id}`}
                className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3.5 shadow-xs"
              >
                {/* Card Top Bar */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <div className="flex flex-wrap items-center gap-2">
                    <img
                      src={ASTRA_LOGO_DATA_URI}
                      alt="ASTRA"
                      className="w-7 h-7 object-contain"
                    />
                    <span className="px-2.5 py-1 rounded-lg bg-slate-900 text-white font-mono text-xs font-bold">
                      {inc.controlNumber}
                    </span>
                    {t.irTypes.map((typeTag) => (
                      <span
                        key={typeTag}
                        className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-950 border border-amber-300 text-xs font-bold"
                      >
                        ✓ {typeTag}
                      </span>
                    ))}
                    <span
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${getClassificationBadgeStyle(
                        inc.classification
                      )}`}
                    >
                      {DOLE_CLASSIFICATION_LABELS[inc.classification]}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold">
                      {DOLE_STATUS_LABELS[inc.status]}
                    </span>
                  </div>
                </div>

                {/* Metadata & Involved Worker Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 space-y-1">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-slate-500" />
                      <span>Event Date & Time</span>
                    </div>
                    <div className="font-bold text-slate-900">
                      {t.dateOfEvent} • {t.timeOfEvent}
                    </div>
                    <div className="text-slate-600">
                      Completed by: {t.personCompletingReport} ({t.reportDate})
                    </div>
                  </div>

                  <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 space-y-1">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                      <UserCheck className="w-3.5 h-3.5 text-slate-500" />
                      <span>Person(s) Involved & Equipment</span>
                    </div>
                    <div className="font-bold text-[#c00000]">
                      {t.personsInvolved}
                    </div>
                    <div className="text-slate-600">
                      Equipment(s): {t.equipments}
                    </div>
                  </div>

                  <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 space-y-1">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-slate-500" />
                      <span>Location & Witnesses</span>
                    </div>
                    <div className="font-bold text-slate-900">
                      {t.locationOfEvent}
                    </div>
                    <div className="text-slate-600">
                      Witnesses: {t.witnesses.join(', ') || 'N/A'}
                    </div>
                  </div>
                </div>

                {/* Event Details, Narrative & Action Taken */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-amber-50/60 border border-amber-200/80 space-y-1.5">
                    <div className="font-bold text-amber-950 flex items-center gap-1.5">
                      <FileWarning className="w-4 h-4 text-amber-700 shrink-0" />
                      <span>Event Details: {t.eventTitle}</span>
                    </div>
                    <div>
                      <span className="font-bold text-slate-700">
                        Description of Accident/Incident:{' '}
                      </span>
                      <span className="text-slate-800 whitespace-pre-line">
                        {t.descriptionNarrative}
                      </span>
                    </div>
                    <div>
                      <span className="font-bold text-slate-700">
                        Contributing Factors:{' '}
                      </span>
                      <span className="text-slate-700">
                        {t.contributingFactorsChecked.join(', ')}
                        {t.contributingFactorOther
                          ? ` (${t.contributingFactorOther})`
                          : ''}
                      </span>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200/80 space-y-1.5">
                    <div className="font-bold text-emerald-950 flex items-center gap-1.5">
                      <Wrench className="w-4 h-4 text-emerald-700 shrink-0" />
                      <span>Action Taken & Recurrence Prevention</span>
                    </div>
                    <div>
                      <span className="font-bold text-slate-700">
                        Prevent Recurrence:{' '}
                      </span>
                      <span className="text-slate-800">
                        {t.preventRecurrenceChecked.join('; ')}
                      </span>
                    </div>
                    <div>
                      <span className="font-bold text-slate-700">
                        Action Taken:{' '}
                      </span>
                      <span className="text-slate-800">
                        {t.actionTakenText}
                      </span>
                    </div>
                    <div>
                      <span className="font-bold text-slate-700">
                        Completion Date:{' '}
                      </span>
                      <span className="text-slate-700">
                        {t.actionTakenCompletionDate}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Footer Signatories & PDF Export Action */}
                <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="text-[11px] text-slate-600 flex flex-wrap items-center gap-x-4 gap-y-1">
                    <span>
                      <strong>Submitted by:</strong> {t.submittedBy}
                    </span>
                    <span>
                      <strong>Project in Charge:</strong> {t.projectInCharge}
                    </span>
                    <span>
                      <strong>Acknowledged by:</strong> {t.acknowledgedBy}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 self-end sm:self-auto">
                    <button
                      type="button"
                      data-testid={`preview-dole-pdf-${inc.id}`}
                      onClick={() => setPreviewIncident(inc)}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5 text-slate-700" />
                      <span>Preview Form</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openEditModal(inc)}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>

                    <button
                      type="button"
                      data-testid={`delete-incident-btn-${inc.id}`}
                      onClick={() =>
                        setConfirmDialog(
                          createDeleteConfirmation(
                            'Incident Report',
                            `${inc.controlNumber} (${t.personsInvolved})`,
                            () => onDeleteIncident(inc.id),
                            'Delete Report'
                          )
                        )
                      }
                      aria-label={`Delete ${inc.controlNumber}`}
                      className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-red-50 text-slate-500 hover:text-red-600 text-xs font-bold flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      data-testid={`export-dole-pdf-${inc.id}`}
                      onClick={() =>
                        setConfirmDialog(
                          createActionConfirmation(
                            'Export Incident Report PDF?',
                            `Generate and download the 2-page ASTRA Incident Report Form PDF for ${t.personsInvolved} (${t.dateOfEvent})?`,
                            'Export PDF',
                            'primary',
                            () => handleExportSinglePdf(inc)
                          )
                        )
                      }
                      className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <FileDown className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span>Export PDF</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create / Edit ASTRA Incident Report Form Modal */}
      {isFormOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/75 flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-2xl max-w-3xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-xl">
            <div className="bg-slate-900 text-white px-5 py-3.5 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <img
                  src={ASTRA_LOGO_DATA_URI}
                  alt="ASTRA"
                  className="w-9 h-9 rounded bg-white p-0.5 object-contain shrink-0"
                />
                <div>
                  <h2 className="text-sm sm:text-base font-bold">
                    {editingIncident
                      ? `Edit Incident Report Form (${editingIncident.controlNumber})`
                      : 'Incident Report Form'}
                  </h2>
                  <p className="text-[11px] text-slate-300">
                    Use this form to report any workplace accident, injury,
                    incident, close call or illness.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                aria-label="Close modal"
                className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleSaveForm}
              className="p-4 sm:p-5 overflow-y-auto space-y-4 text-xs"
            >
              {/* Type Checkboxes */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <label className="block font-bold text-slate-900 text-xs">
                  Type: (Check all that apply)
                </label>
                <div className="flex flex-wrap items-center gap-3">
                  {ASTRA_IR_TYPE_OPTIONS.map((typeOpt) => {
                    const checked = irTypes.some(
                      (t) => t.toLowerCase() === typeOpt.toLowerCase()
                    );
                    return (
                      <label
                        key={typeOpt}
                        className="inline-flex items-center gap-1.5 font-bold text-slate-800 cursor-pointer select-none"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setIrTypes((prev) => toggleSelection(prev, typeOpt))
                          }
                          className="w-4 h-4 rounded border-slate-400 text-slate-900"
                        />
                        <span>{typeOpt}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Details of person injured or involved */}
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <span className="font-bold text-slate-900">
                      Details of person injured or involved:
                    </span>{' '}
                    <span className="text-slate-500">
                      (to be filled in by person injured / involved if possible)
                    </span>
                  </div>
                  <select
                    onChange={(e) => handleWorkerQuickSelect(e.target.value)}
                    defaultValue=""
                    aria-label="Quick-fill person involved from workers roster"
                    className="h-8 px-2 rounded-lg border border-slate-300 bg-white text-xs"
                  >
                    <option value="" disabled>
                      Quick-Fill from Roster ({workers.length} Pax)...
                    </option>
                    {workers.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name} — {w.position}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Person Completing Report
                    </label>
                    <input
                      type="text"
                      required
                      value={personCompletingReport}
                      onChange={(e) => setPersonCompletingReport(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Date
                    </label>
                    <input
                      type="text"
                      required
                      value={reportDate}
                      onChange={(e) => setReportDate(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      IR Control No.
                    </label>
                    <input
                      type="text"
                      required
                      value={controlNumber}
                      onChange={(e) => setControlNumber(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white font-mono"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Person(s) Involved
                    </label>
                    <input
                      type="text"
                      required
                      value={involvedWorkerName}
                      onChange={(e) => setInvolvedWorkerName(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-[#c00000] font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Equipment(s)
                    </label>
                    <input
                      type="text"
                      required
                      value={equipments}
                      onChange={(e) => setEquipments(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white"
                    />
                  </div>
                </div>
              </div>

              {/* Event Details */}
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                <div>
                  <label className="block font-bold text-slate-900 mb-1">
                    Event Details (Subject / Headline)
                  </label>
                  <input
                    type="text"
                    required
                    value={eventTitle}
                    onChange={(e) => setEventTitle(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white font-semibold"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Date of Event
                    </label>
                    <input
                      type="text"
                      required
                      value={dateOfIncident}
                      onChange={(e) => setDateOfIncident(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Time of Event
                    </label>
                    <input
                      type="text"
                      required
                      value={timeOfIncident}
                      onChange={(e) => setTimeOfIncident(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Location of Event
                    </label>
                    <input
                      type="text"
                      required
                      value={exactLocation}
                      onChange={(e) => setExactLocation(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Witnesses (One per line or comma-separated)
                  </label>
                  <textarea
                    rows={2}
                    value={witnessesInput}
                    onChange={(e) => setWitnessesInput(e.target.value)}
                    className="w-full p-2 rounded-lg border border-slate-300 bg-white"
                  />
                </div>
              </div>

              {/* Description of Accident/Incident */}
              <div>
                <label className="block font-bold text-slate-900 mb-1">
                  Description of Accident/Incident:
                </label>
                <textarea
                  rows={3}
                  required
                  value={accidentNarrative}
                  onChange={(e) => setAccidentNarrative(e.target.value)}
                  className="w-full p-2.5 rounded-lg border border-slate-300 font-serif text-sm"
                />
              </div>

              {/* Contributing Factors (Check all that apply) */}
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5">
                <div>
                  <span className="font-bold text-slate-900">
                    Contributing Factors
                  </span>{' '}
                  <span className="text-slate-600">(Check all that apply):</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div className="space-y-1.5">
                    {ASTRA_CONTRIBUTING_FACTORS_LEFT.map((factor) => {
                      const checked = contributingFactorsChecked.some(
                        (c) => c.toLowerCase() === factor.toLowerCase()
                      );
                      return (
                        <label
                          key={factor}
                          className="flex items-center gap-2 text-slate-800 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setContributingFactorsChecked((prev) =>
                                toggleSelection(prev, factor)
                              )
                            }
                            className="w-3.5 h-3.5 rounded border-slate-400"
                          />
                          <span>{factor}</span>
                        </label>
                      );
                    })}
                  </div>

                  <div className="space-y-2">
                    {ASTRA_CONTRIBUTING_FACTORS_RIGHT.map((factor) => {
                      const checked = contributingFactorsChecked.some(
                        (c) => c.toLowerCase() === factor.toLowerCase()
                      );
                      return (
                        <label
                          key={factor}
                          className="flex items-center gap-2 text-slate-800 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setContributingFactorsChecked((prev) =>
                                toggleSelection(prev, factor)
                              )
                            }
                            className="w-3.5 h-3.5 rounded border-slate-400"
                          />
                          <span>{factor === 'Other' ? 'Other:' : factor}</span>
                        </label>
                      );
                    })}

                    <div>
                      <label className="block font-semibold text-slate-600 mb-1">
                        Other Specification (Optional)
                      </label>
                      <input
                        type="text"
                        value={contributingFactorOther}
                        onChange={(e) =>
                          setContributingFactorOther(e.target.value)
                        }
                        placeholder="Specify other contributing factor..."
                        className="w-full h-8 px-2 rounded-lg border border-slate-300 bg-white"
                      />
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-600 mb-1">
                        Detail Factors:
                      </label>
                      <input
                        type="text"
                        value={detailFactors}
                        onChange={(e) => setDetailFactors(e.target.value)}
                        placeholder="Detail factors..."
                        className="w-full h-8 px-2 rounded-lg border border-slate-300 bg-white"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Actions and Follow up to prevent Recurrence */}
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <div>
                  <span className="font-bold text-slate-900">
                    Actions and Follow up to prevent Recurrence
                  </span>{' '}
                  <span className="text-slate-600">(Check all that apply):</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {ASTRA_PREVENT_RECURRENCE_ALL.map((action) => {
                    const checked = preventRecurrenceChecked.some(
                      (c) => c.toLowerCase() === action.toLowerCase()
                    );
                    return (
                      <label
                        key={action}
                        className="flex items-center gap-2 text-slate-800 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setPreventRecurrenceChecked((prev) =>
                              toggleSelection(prev, action)
                            )
                          }
                          className="w-3.5 h-3.5 rounded border-slate-400"
                        />
                        <span>{action}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Action Taken Table Inputs (Page 2) */}
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5">
                <div className="font-bold text-slate-900">
                  Action Taken (Page 2 Table):
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      ACTION
                    </label>
                    <input
                      type="text"
                      required
                      value={actionTakenText}
                      onChange={(e) => setActionTakenText(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      RESPONSIBILITY
                    </label>
                    <input
                      type="text"
                      value={actionTakenResponsibility}
                      onChange={(e) =>
                        setActionTakenResponsibility(e.target.value)
                      }
                      placeholder="Optional responsibility..."
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      COMPLETION DATE
                    </label>
                    <input
                      type="text"
                      required
                      value={actionTakenCompletionDate}
                      onChange={(e) =>
                        setActionTakenCompletionDate(e.target.value)
                      }
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white"
                    />
                  </div>
                </div>
              </div>

              {/* Signatories (Page 2) */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Submitted by:
                  </label>
                  <input
                    type="text"
                    required
                    value={submittedBy}
                    onChange={(e) => setSubmittedBy(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Project in Charge
                  </label>
                  <input
                    type="text"
                    required
                    value={projectInCharge}
                    onChange={(e) => setProjectInCharge(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Acknowledged by:
                  </label>
                  <input
                    type="text"
                    required
                    value={acknowledgedBy}
                    onChange={(e) => setAcknowledgedBy(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Human Resources
                  </label>
                  <input
                    type="text"
                    value={humanResources}
                    onChange={(e) => setHumanResources(e.target.value)}
                    placeholder="Optional HR signatory"
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-300"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  data-testid="save-dole-incident-btn"
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold cursor-pointer"
                >
                  {editingIncident
                    ? 'Update Incident Report'
                    : 'Save Incident Report'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 2-Page ASTRA Incident Report Form Visual Preview Modal */}
      <AstraIrFormPreviewModal
        incident={previewIncident}
        onClose={() => setPreviewIncident(null)}
        onExportPdf={(inc) => handleExportSinglePdf(inc)}
      />

      <ConfirmActionModal
        dialog={confirmDialog}
        onCancel={() => setConfirmDialog(null)}
      />
    </div>
  );
};
