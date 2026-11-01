import React, { useState } from 'react';
import {
  FileWarning,
  Plus,
  FileDown,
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
  computeDoleIncidentStats,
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
  const [pdfFeedback, setPdfFeedback] = useState<string | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogConfig | null>(
    null
  );

  const nextControlNumber = `IR-2026-${String(incidents.length + 1).padStart(
    3,
    '0'
  )}`;

  const [controlNumber, setControlNumber] = useState(nextControlNumber);
  const [establishmentName, setEstablishmentName] = useState(
    'ACDC Facade & Cladding Corp.'
  );
  const [natureOfBusiness, setNatureOfBusiness] = useState(
    'Curtain Wall, ACP Cladding & Structural Glazing Installation'
  );
  const [dateOfIncident, setDateOfIncident] = useState(metadata.dateFormatted);
  const [timeOfIncident, setTimeOfIncident] = useState('10:30 AM');
  const [shift, setShift] = useState<'Morning (AM)' | 'Afternoon (PM)'>(
    'Morning (AM)'
  );
  const [weatherCondition, setWeatherCondition] = useState(
    metadata.morningWeather || metadata.weather
  );
  const [exactLocation, setExactLocation] = useState(
    '22nd Floor North Elevation — Gondola Platform #1'
  );
  const [classification, setClassification] =
    useState<DoleIncidentClassification>('near_miss');
  const [status, setStatus] = useState<DoleIncidentStatus>('open_investigation');

  const [involvedWorkerName, setInvolvedWorkerName] = useState('Sandro');
  const [involvedWorkerPosition, setInvolvedWorkerPosition] = useState('Installer');
  const [workerAge, setWorkerAge] = useState<number>(29);
  const [workerSex, setWorkerSex] = useState<'Male' | 'Female'>('Male');
  const [workerCivilStatus, setWorkerCivilStatus] = useState<
    'Single' | 'Married' | 'Widowed'
  >('Married');
  const [timeInServiceMonths, setTimeInServiceMonths] = useState<number>(24);
  const [bodyPartAffected, setBodyPartAffected] = useState('None (Near-Miss)');
  const [natureOfInjury, setNatureOfInjury] = useState(
    'No Physical Injury — Near-Miss Only'
  );
  const [workDaysLost, setWorkDaysLost] = useState<number>(0);
  const [propertyDamageCostPhp, setPropertyDamageCostPhp] = useState<number>(0);

  const [agencyInvolved, setAgencyInvolved] = useState(
    'Aluminum Bracket & Gondola Suspension Frame'
  );
  const [unsafeAct, setUnsafeAct] = useState(
    'Unsecured hand tool during elevation adjustment'
  );
  const [unsafeCondition, setUnsafeCondition] = useState(
    'Sudden wind gust at upper north facade corner'
  );
  const [contributingFactor, setContributingFactor] = useState(
    'Tight alignment window prior to noon break'
  );
  const [accidentNarrative, setAccidentNarrative] = useState('');
  const [ppeWornAtIncident, setPpeWornAtIncident] = useState(
    'Full Body Harness with Dual Lanyard, Hard Hat with Chin Strap, Safety Shoes, Cut-Resistant Gloves, High-Vis Vest'
  );
  const [immediateFirstAidAction, setImmediateFirstAidAction] = useState(
    'Immediate safety stand-down and physical assessment by Site Safety Officer II.'
  );
  const [medicalFacilityOrResponder, setMedicalFacilityOrResponder] = useState(
    `Site First Aid Station — Safety Officer II ${officerName}`
  );
  const [correctiveActionTaken, setCorrectiveActionTaken] = useState(
    'Reinforced tool lanyard attachment points and inspected gondola toe-boards.'
  );
  const [preventiveMeasure, setPreventiveMeasure] = useState(
    'Mandatory pre-shift tether check integrated into Morning and Afternoon toolbox briefing.'
  );

  const stats = computeDoleIncidentStats(incidents);

  const filteredIncidents = incidents.filter((inc) =>
    filterClass === 'all' ? true : inc.classification === filterClass
  );

  const openCreateModal = () => {
    setEditingIncident(null);
    setControlNumber(
      `IR-2026-${String(incidents.length + 1).padStart(3, '0')}`
    );
    setDateOfIncident(metadata.dateFormatted || formatManilaDmrDate());
    setTimeOfIncident(formatManilaTime());
    setAccidentNarrative(
      'During facade cladding operations, safety officer documented the occurrence for incident investigation compliance.'
    );
    setIsFormOpen(true);
  };

  const openEditModal = (inc: DoleIncidentReport) => {
    setEditingIncident(inc);
    setControlNumber(inc.controlNumber);
    setEstablishmentName(inc.establishmentName);
    setNatureOfBusiness(inc.natureOfBusiness);
    setDateOfIncident(inc.dateOfIncident);
    setTimeOfIncident(inc.timeOfIncident);
    setShift(inc.shift);
    setWeatherCondition(inc.weatherCondition);
    setExactLocation(inc.exactLocation);
    setClassification(inc.classification);
    setStatus(inc.status);
    setInvolvedWorkerName(inc.involvedWorkerName);
    setInvolvedWorkerPosition(inc.involvedWorkerPosition);
    setWorkerAge(inc.workerAge);
    setWorkerSex(inc.workerSex);
    setWorkerCivilStatus(inc.workerCivilStatus);
    setTimeInServiceMonths(inc.timeInServiceMonths);
    setBodyPartAffected(inc.bodyPartAffected);
    setNatureOfInjury(inc.natureOfInjury);
    setWorkDaysLost(inc.workDaysLost);
    setPropertyDamageCostPhp(inc.propertyDamageCostPhp);
    setAgencyInvolved(inc.agencyInvolved);
    setUnsafeAct(inc.unsafeAct);
    setUnsafeCondition(inc.unsafeMechanicalPhysicalCondition);
    setContributingFactor(inc.contributingFactor);
    setAccidentNarrative(inc.accidentNarrative);
    setPpeWornAtIncident(inc.ppeWornAtIncident);
    setImmediateFirstAidAction(inc.immediateFirstAidAction);
    setMedicalFacilityOrResponder(inc.medicalFacilityOrResponder);
    setCorrectiveActionTaken(inc.correctiveActionTaken);
    setPreventiveMeasure(inc.preventiveMeasure);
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

    const payload: DoleIncidentReport = {
      id: editingIncident ? editingIncident.id : `ir-inc-${Date.now()}`,
      controlNumber: controlNumber.trim() || nextControlNumber,
      establishmentName: establishmentName.trim(),
      projectName: metadata.projectName,
      natureOfBusiness: natureOfBusiness.trim(),
      dateOfIncident: dateOfIncident.trim(),
      timeOfIncident: timeOfIncident.trim(),
      shift,
      weatherCondition: weatherCondition.trim(),
      exactLocation: exactLocation.trim(),
      classification,
      status,
      involvedWorkerName: involvedWorkerName.trim(),
      involvedWorkerPosition: involvedWorkerPosition.trim(),
      workerAge: Number(workerAge) || 28,
      workerSex,
      workerCivilStatus,
      timeInServiceMonths: Number(timeInServiceMonths) || 12,
      bodyPartAffected: bodyPartAffected.trim(),
      natureOfInjury: natureOfInjury.trim(),
      workDaysLost: Number(workDaysLost) || 0,
      propertyDamageCostPhp: Number(propertyDamageCostPhp) || 0,
      agencyInvolved: agencyInvolved.trim(),
      unsafeAct: unsafeAct.trim(),
      unsafeMechanicalPhysicalCondition: unsafeCondition.trim(),
      contributingFactor: contributingFactor.trim(),
      accidentNarrative: accidentNarrative.trim(),
      ppeWornAtIncident: ppeWornAtIncident.trim(),
      immediateFirstAidAction: immediateFirstAidAction.trim(),
      medicalFacilityOrResponder: medicalFacilityOrResponder.trim(),
      correctiveActionTaken: correctiveActionTaken.trim(),
      preventiveMeasure: preventiveMeasure.trim(),
      investigatedBySafetyOfficer: `${officerName} (Safety Officer II)`,
      reviewedBySupervisor: 'Rj (Site Supervisor)',
      notedByProjectInCharge: 'Alfi (Project In-Charge)',
      pinApproved: editingIncident ? editingIncident.pinApproved : isPinApproved,
      pinApprovedAt: editingIncident?.pinApprovedAt
        ? editingIncident.pinApprovedAt
        : isPinApproved
        ? nowFormatted
        : undefined,
      createdAt: editingIncident
        ? editingIncident.createdAt
        : new Date().toISOString(),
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
              Incident Report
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
              {stats.nearMissCount} Near-Miss / {stats.firstAidMinorCount} First Aid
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
            { id: 'near_miss', label: 'Near-Miss' },
            { id: 'first_aid_minor', label: 'First Aid / Minor' },
            { id: 'temporary_total_disability', label: 'Lost-Time (TTD)' },
            { id: 'property_equipment_damage', label: 'Equipment Damage' },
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
          Incident Report PDF Ready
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
              No incident or near-miss records logged. Click below to add an
              Incident Report.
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
          {filteredIncidents.map((inc) => (
            <article
              key={inc.id}
              data-testid={`dole-incident-card-${inc.id}`}
              className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3.5 shadow-xs"
            >
              {/* Card Top Bar (No PIN Details) */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-1 rounded-lg bg-slate-900 text-white font-mono text-xs font-bold">
                    {inc.controlNumber}
                  </span>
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
                    <span>Date, Time & Shift</span>
                  </div>
                  <div className="font-bold text-slate-900">
                    {inc.dateOfIncident} • {inc.timeOfIncident}
                  </div>
                  <div className="text-slate-600">
                    {inc.shift} | Weather: {inc.weatherCondition}
                  </div>
                </div>

                <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 space-y-1">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                    <UserCheck className="w-3.5 h-3.5 text-slate-500" />
                    <span>Involved Worker & Injury</span>
                  </div>
                  <div className="font-bold text-slate-900">
                    {inc.involvedWorkerName} ({inc.involvedWorkerPosition})
                  </div>
                  <div className="text-slate-600">
                    {inc.bodyPartAffected} — {inc.workDaysLost} Days Lost
                  </div>
                </div>

                <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 space-y-1">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-slate-500" />
                    <span>Exact Site Location</span>
                  </div>
                  <div className="font-bold text-slate-900">
                    {inc.exactLocation}
                  </div>
                  <div className="text-slate-600">
                    Agency: {inc.agencyInvolved}
                  </div>
                </div>
              </div>

              {/* Causation & Narrative */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-amber-50/60 border border-amber-200/80 space-y-1.5">
                  <div className="font-bold text-amber-950 flex items-center gap-1.5">
                    <FileWarning className="w-4 h-4 text-amber-700 shrink-0" />
                    <span>Root Cause Analysis</span>
                  </div>
                  <div>
                    <span className="font-bold text-slate-700">
                      Unsafe Act:{' '}
                    </span>
                    <span className="text-slate-800">{inc.unsafeAct}</span>
                  </div>
                  <div>
                    <span className="font-bold text-slate-700">
                      Unsafe Mechanical/Physical Condition:{' '}
                    </span>
                    <span className="text-slate-800">
                      {inc.unsafeMechanicalPhysicalCondition}
                    </span>
                  </div>
                  <div>
                    <span className="font-bold text-slate-700">
                      Narrative:{' '}
                    </span>
                    <span className="text-slate-700">
                      {inc.accidentNarrative}
                    </span>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200/80 space-y-1.5">
                  <div className="font-bold text-emerald-950 flex items-center gap-1.5">
                    <Wrench className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span>Medical Response & Corrective Action</span>
                  </div>
                  <div>
                    <span className="font-bold text-slate-700">
                      First Aid / Medical:{' '}
                    </span>
                    <span className="text-slate-800">
                      {inc.immediateFirstAidAction}
                    </span>
                  </div>
                  <div>
                    <span className="font-bold text-slate-700">
                      Corrective Action:{' '}
                    </span>
                    <span className="text-slate-800">
                      {inc.correctiveActionTaken}
                    </span>
                  </div>
                  <div>
                    <span className="font-bold text-slate-700">
                      Preventive Measure:{' '}
                    </span>
                    <span className="text-slate-700">
                      {inc.preventiveMeasure}
                    </span>
                  </div>
                </div>
              </div>

              {/* Footer Signatories & PDF Export Action */}
              <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="text-[11px] text-slate-600 flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span>
                    <strong>Investigated:</strong>{' '}
                    {inc.investigatedBySafetyOfficer}
                  </span>
                  <span>
                    <strong>Reviewed:</strong> {inc.reviewedBySupervisor}
                  </span>
                  <span>
                    <strong>Noted:</strong> {inc.notedByProjectInCharge}
                  </span>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-auto">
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
                          `${inc.controlNumber} (${inc.involvedWorkerName})`,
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
                          `Generate and download the PDF for ${inc.controlNumber} (${inc.involvedWorkerName})?`,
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
          ))}
        </div>
      )}

      {/* Create / Edit Incident Report Modal */}
      {isFormOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/75 flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-xl">
            <div className="bg-slate-900 text-white px-5 py-4 flex items-center justify-between shrink-0">
              <div>
                <h2 className="text-sm sm:text-base font-bold">
                  {editingIncident
                    ? `Edit ${editingIncident.controlNumber}`
                    : 'New Incident Report'}
                </h2>
                <p className="text-[11px] text-slate-300">Incident Report</p>
              </div>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleSaveForm}
              className="p-5 overflow-y-auto space-y-4 text-xs"
            >
              {/* Row 1: Control No, Date, Time, Shift */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    IR Control No.
                  </label>
                  <input
                    type="text"
                    required
                    value={controlNumber}
                    onChange={(e) => setControlNumber(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Date of Incident
                  </label>
                  <input
                    type="text"
                    required
                    value={dateOfIncident}
                    onChange={(e) => setDateOfIncident(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Time of Incident
                  </label>
                  <input
                    type="text"
                    required
                    value={timeOfIncident}
                    onChange={(e) => setTimeOfIncident(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Shift Session
                  </label>
                  <select
                    value={shift}
                    onChange={(e) =>
                      setShift(
                        e.target.value as 'Morning (AM)' | 'Afternoon (PM)'
                      )
                    }
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="Morning (AM)">Morning (AM)</option>
                    <option value="Afternoon (PM)">Afternoon (PM)</option>
                  </select>
                </div>
              </div>

              {/* Row 2: Classification, Status, Location */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Incident Classification
                  </label>
                  <select
                    value={classification}
                    onChange={(e) =>
                      setClassification(
                        e.target.value as DoleIncidentClassification
                      )
                    }
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white"
                  >
                    {Object.entries(DOLE_CLASSIFICATION_LABELS).map(
                      ([key, label]) => (
                        <option key={key} value={key}>
                          {label}
                        </option>
                      )
                    )}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Investigation Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) =>
                      setStatus(e.target.value as DoleIncidentStatus)
                    }
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white"
                  >
                    {Object.entries(DOLE_STATUS_LABELS).map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Exact Location / Elevation
                  </label>
                  <input
                    type="text"
                    required
                    value={exactLocation}
                    onChange={(e) => setExactLocation(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-300"
                  />
                </div>
              </div>

              {/* Row 3: Worker Selection & Particulars */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span className="font-bold text-slate-800">
                    Section III: Injured / Involved Worker Details
                  </span>
                  <select
                    onChange={(e) => handleWorkerQuickSelect(e.target.value)}
                    defaultValue=""
                    className="h-8 px-2 rounded-lg border border-slate-300 bg-white text-xs"
                  >
                    <option value="" disabled>
                      Quick-Fill from Workers List ({workers.length} Pax)...
                    </option>
                    {workers.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name} — {w.position}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">
                      Worker Name
                    </label>
                    <input
                      type="text"
                      required
                      value={involvedWorkerName}
                      onChange={(e) => setInvolvedWorkerName(e.target.value)}
                      className="w-full h-8 px-2 rounded-lg border border-slate-300 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">
                      Trade Position
                    </label>
                    <input
                      type="text"
                      required
                      value={involvedWorkerPosition}
                      onChange={(e) => setInvolvedWorkerPosition(e.target.value)}
                      className="w-full h-8 px-2 rounded-lg border border-slate-300 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">
                      Age (Years)
                    </label>
                    <input
                      type="number"
                      value={workerAge}
                      onChange={(e) => setWorkerAge(Number(e.target.value))}
                      className="w-full h-8 px-2 rounded-lg border border-slate-300 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">
                      Days Lost
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={workDaysLost}
                      onChange={(e) => setWorkDaysLost(Number(e.target.value))}
                      className="w-full h-8 px-2 rounded-lg border border-slate-300 bg-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">
                      Part of Body Affected
                    </label>
                    <input
                      type="text"
                      value={bodyPartAffected}
                      onChange={(e) => setBodyPartAffected(e.target.value)}
                      className="w-full h-8 px-2 rounded-lg border border-slate-300 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">
                      Nature of Injury / Illness
                    </label>
                    <input
                      type="text"
                      value={natureOfInjury}
                      onChange={(e) => setNatureOfInjury(e.target.value)}
                      className="w-full h-8 px-2 rounded-lg border border-slate-300 bg-white"
                    />
                  </div>
                </div>
              </div>

              {/* Row 4: Causation */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Agency Involved (Equipment / Tool / Material)
                  </label>
                  <input
                    type="text"
                    required
                    value={agencyInvolved}
                    onChange={(e) => setAgencyInvolved(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    PPE Worn at Time of Incident
                  </label>
                  <input
                    type="text"
                    required
                    value={ppeWornAtIncident}
                    onChange={(e) => setPpeWornAtIncident(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Unsafe Act
                  </label>
                  <input
                    type="text"
                    required
                    value={unsafeAct}
                    onChange={(e) => setUnsafeAct(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Unsafe Mechanical / Physical Condition
                  </label>
                  <input
                    type="text"
                    required
                    value={unsafeCondition}
                    onChange={(e) => setUnsafeCondition(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-300"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Detailed Incident Narrative (How did it happen?)
                </label>
                <textarea
                  rows={2}
                  required
                  value={accidentNarrative}
                  onChange={(e) => setAccidentNarrative(e.target.value)}
                  className="w-full p-2.5 rounded-lg border border-slate-300"
                />
              </div>

              {/* Row 5: First Aid & Corrective Action */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Immediate First Aid / Medical Action
                  </label>
                  <input
                    type="text"
                    required
                    value={immediateFirstAidAction}
                    onChange={(e) => setImmediateFirstAidAction(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Corrective & Preventive Action Taken
                  </label>
                  <input
                    type="text"
                    required
                    value={correctiveActionTaken}
                    onChange={(e) => setCorrectiveActionTaken(e.target.value)}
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

      <ConfirmActionModal
        dialog={confirmDialog}
        onCancel={() => setConfirmDialog(null)}
      />
    </div>
  );
};
