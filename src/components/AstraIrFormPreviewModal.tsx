import React from 'react';
import { FileDown, X } from 'lucide-react';
import {
  DoleIncidentReport,
  ASTRA_IR_TYPE_OPTIONS,
  ASTRA_CONTRIBUTING_FACTORS_LEFT,
  ASTRA_PREVENT_RECURRENCE_PAGE1,
  ASTRA_PREVENT_RECURRENCE_PAGE2,
  normalizeIncidentToAstraTemplate,
} from '../utils/doleIncidentLogic';
import { ASTRA_LOGO_DATA_URI } from '../utils/astraLogoDataUri';

interface AstraIrFormPreviewModalProps {
  incident: DoleIncidentReport | null;
  onClose: () => void;
  onExportPdf: (incident: DoleIncidentReport) => void;
}

export const AstraIrFormPreviewModal: React.FC<AstraIrFormPreviewModalProps> = ({
  incident,
  onClose,
  onExportPdf,
}) => {
  if (!incident) return null;

  const t = normalizeIncidentToAstraTemplate(incident);

  const isTypeChecked = (label: string) =>
    t.irTypes.some((s) => s.toLowerCase() === label.toLowerCase());

  const isFactorChecked = (label: string) =>
    t.contributingFactorsChecked.some(
      (s) => s.toLowerCase() === label.toLowerCase()
    );

  const isRecurrenceChecked = (label: string) =>
    t.preventRecurrenceChecked.some(
      (s) => s.toLowerCase() === label.toLowerCase()
    );

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/80 flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Incident Report Form Preview"
    >
      <div className="bg-slate-100 border border-slate-300 rounded-2xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Top Action Bar */}
        <div className="bg-slate-900 text-white px-4 py-3 flex items-center justify-between shrink-0">
          <div>
            <h2 className="text-sm sm:text-base font-bold">
              Incident Report Form — PDF Template Preview (2 Pages)
            </h2>
            <p className="text-[11px] text-slate-300">
              {incident.controlNumber} • {t.personsInvolved}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onExportPdf(incident)}
              data-testid="preview-modal-export-pdf-btn"
              className="h-8 px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <FileDown className="w-3.5 h-3.5 shrink-0" />
              <span>Export PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Preview"
              className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable 2-Page Document Preview */}
        <div className="p-3 sm:p-6 overflow-y-auto space-y-6 bg-slate-200/80">
          {/* PAGE 1 */}
          <div
            data-testid="astra-ir-preview-page-1"
            className="bg-white mx-auto max-w-[760px] p-3 sm:p-4 shadow-md"
          >
            <div className="border-2 border-black p-4 sm:p-6 text-black text-xs sm:text-[13px] leading-snug space-y-4">
              {/* Header with ASTRA Logo and Centered Title */}
              <div className="flex flex-col sm:flex-row items-center sm:items-start gap-3">
                <img
                  src={ASTRA_LOGO_DATA_URI}
                  alt="ASTRA Construction and Development Corp."
                  className="w-24 h-22 object-contain shrink-0"
                />
                <div className="flex-1 text-center sm:pr-16 pt-2">
                  <h3 className="text-lg sm:text-xl font-bold text-black">
                    Incident Report Form
                  </h3>
                  <p className="text-[11px] text-black mt-0.5">
                    Use this form to report any workplace accident, injury,
                    incident, close call or illness.
                  </p>
                  <p className="text-[11px] text-black">
                    Return completed form to the Project Manager, or Human
                    Resources
                  </p>
                </div>
              </div>

              {/* Type Section */}
              <div className="space-y-2 pt-1">
                <div className="font-bold text-sm">Type:</div>
                <div className="flex flex-wrap items-center justify-between gap-x-2.5 gap-y-1.5 pt-1 text-xs">
                  {ASTRA_IR_TYPE_OPTIONS.map((typeOpt) => {
                    const checked = isTypeChecked(typeOpt);
                    return (
                      <div
                        key={typeOpt}
                        className="inline-flex items-center gap-1.5 font-bold whitespace-nowrap"
                      >
                        <span className="w-4 h-4 border-2 border-black inline-flex items-center justify-center text-xs font-extrabold leading-none">
                          {checked ? '✓' : ''}
                        </span>
                        <span>{typeOpt}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Details of person injured or involved */}
              <div className="space-y-2 pt-1">
                <div>
                  <span className="font-bold">
                    Details of person injured or involved:
                  </span>{' '}
                  <span>
                    (to be filled in by person injured / involved if possible)
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  <div>
                    Person Completing Report: {t.personCompletingReport}
                  </div>
                  <div>Date: {t.reportDate}</div>
                </div>

                <div>
                  <span>Person(s) Involved: </span>
                  <span className="text-[#c00000] font-medium">
                    {t.personsInvolved}
                  </span>
                </div>

                <div>Equipment(s): {t.equipments}</div>
              </div>

              {/* Event Details */}
              <div className="space-y-0.5 pt-2">
                <div className="font-bold">Event Details:{t.eventTitle}</div>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-1">
                  <div className="sm:col-span-7">
                    Date of Event: {t.dateOfEvent}
                  </div>
                  <div className="sm:col-span-5">
                    Location of Event: {t.locationOfEvent}
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-1">
                  <div className="sm:col-span-7">
                    Time of Event:{t.timeOfEvent}
                  </div>
                  <div className="sm:col-span-5">
                    <div>Witnesses: {t.witnesses[0] || 'N/A'}</div>
                    {t.witnesses.slice(1).map((w, i) => (
                      <div key={i} className="pl-16">
                        {w}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Description of Accident/Incident */}
              <div className="space-y-2 pt-2">
                <div className="font-bold">
                  Description of Accident/Incident:
                </div>
                <p className="font-serif text-[13px] leading-relaxed whitespace-pre-line min-h-[60px]">
                  {t.descriptionNarrative}
                </p>
              </div>

              {/* Contributing Factors */}
              <div className="space-y-2 pt-2">
                <div>
                  <span className="font-bold">Contributing Factors</span>{' '}
                  <span>(Check all that apply):</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 pt-1">
                  {/* Left Column */}
                  <div className="space-y-1.5">
                    {ASTRA_CONTRIBUTING_FACTORS_LEFT.map((factor) => (
                      <div key={factor} className="flex items-center gap-2">
                        <span className="w-3.5 h-3.5 border border-black inline-flex items-center justify-center text-[10px] font-bold shrink-0">
                          {isFactorChecked(factor) ? '✓' : ''}
                        </span>
                        <span>{factor}</span>
                      </div>
                    ))}
                  </div>

                  {/* Right Column */}
                  <div className="space-y-1.5">
                    {[
                      'Inadequate guarding of material & equipment',
                      'Inadequate lighting/ventilation',
                    ].map((factor) => (
                      <div key={factor} className="flex items-center gap-2">
                        <span className="w-3.5 h-3.5 border border-black inline-flex items-center justify-center text-[10px] font-bold shrink-0">
                          {isFactorChecked(factor) ? '✓' : ''}
                        </span>
                        <span>{factor}</span>
                      </div>
                    ))}

                    <div className="flex items-center gap-2">
                      <span className="w-3.5 h-3.5 border border-black inline-flex items-center justify-center text-[10px] font-bold shrink-0">
                        {isFactorChecked('Other') ? '✓' : ''}
                      </span>
                      <span>
                        Other:{' '}
                        <span className="inline-block border-b border-black min-w-[90px] px-1">
                          {t.contributingFactorOther}
                        </span>
                      </span>
                    </div>

                    <div className="pt-3 pl-5">
                      <div className="border-b border-black w-48 h-4" />
                    </div>

                    <div className="pt-4">
                      Detail Factors:{' '}
                      <span className="inline-block border-b border-black min-w-[110px] px-1">
                        {t.detailFactors}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Actions and Follow up (Page 1 bottom) */}
              <div className="space-y-1.5 pt-2">
                <div>
                  <span className="font-bold">
                    Actions and Follow up to prevent Recurrence
                  </span>{' '}
                  <span>(Check all that apply):</span>
                </div>
                <div className="space-y-1.5 pt-1">
                  {ASTRA_PREVENT_RECURRENCE_PAGE1.map((action) => (
                    <div key={action} className="flex items-center gap-2">
                      <span className="w-3.5 h-3.5 border border-black inline-flex items-center justify-center text-[10px] font-bold shrink-0">
                        {isRecurrenceChecked(action) ? '✓' : ''}
                      </span>
                      <span>{action}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* PAGE 2 */}
          <div
            data-testid="astra-ir-preview-page-2"
            className="bg-white mx-auto max-w-[760px] p-3 sm:p-4 shadow-md"
          >
            <div className="border-2 border-black p-4 sm:p-6 text-black text-xs sm:text-[13px] leading-snug space-y-5 min-h-[520px]">
              {/* Remaining 4 Actions and Follow up checkboxes */}
              <div className="space-y-1.5">
                {ASTRA_PREVENT_RECURRENCE_PAGE2.map((action) => (
                  <div key={action} className="flex items-center gap-2">
                    <span className="w-3.5 h-3.5 border border-black inline-flex items-center justify-center text-[10px] font-bold shrink-0">
                      {isRecurrenceChecked(action) ? '✓' : ''}
                    </span>
                    <span>{action}</span>
                  </div>
                ))}
              </div>

              {/* Action Taken Table */}
              <div className="space-y-2 pt-2">
                <div className="font-bold">Action Taken:</div>
                <table className="w-full border-collapse border border-black text-xs sm:text-[13px]">
                  <thead>
                    <tr>
                      <th className="border border-black py-1 px-2 text-center font-bold w-1/3">
                        ACTION
                      </th>
                      <th className="border border-black py-1 px-2 text-center font-bold w-1/3">
                        RESPONSIBILITY
                      </th>
                      <th className="border border-black py-1 px-2 text-center font-bold w-1/3">
                        COMPLETION DATE
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="border border-black py-2.5 px-3 text-center">
                        {t.actionTakenText}
                      </td>
                      <td className="border border-black py-2.5 px-3 text-center">
                        {t.actionTakenResponsibility}
                      </td>
                      <td className="border border-black py-2.5 px-3 text-center">
                        {t.actionTakenCompletionDate}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Signatories */}
              <div className="space-y-4 pt-6">
                <div className="space-y-1">
                  <div>Submitted by:</div>
                  <div>{t.submittedBy}</div>
                </div>

                <div className="space-y-1">
                  <div>Project in Charge</div>
                  <div>{t.projectInCharge}</div>
                </div>

                <div className="space-y-1">
                  <div>Acknowledged by:</div>
                  <div>{t.acknowledgedBy}</div>
                </div>

                <div className="space-y-1">
                  <div>Human Resources</div>
                  {t.humanResources && <div>{t.humanResources}</div>}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
