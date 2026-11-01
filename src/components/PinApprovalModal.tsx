import React, { useState } from 'react';
import {
  KeyRound,
  Lock,
  Unlock,
  CheckCircle2,
  X,
  Delete,
  AlertCircle,
  RefreshCw,
  Clock,
} from 'lucide-react';
import { validateSixDigitPin } from '../utils/doleIncidentLogic';
import {
  ConfirmDialogConfig,
  createActionConfirmation,
} from '../utils/confirmLogic';
import { ConfirmActionModal } from './ConfirmActionModal';

interface PinApprovalModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetPin: string;
  onUpdateTargetPin?: (newPin: string) => void;
  isPinApproved: boolean;
  isPinUnlocked: boolean;
  deviceSessionRemainingLabel?: string | null;
  deviceSessionHours?: number;
  onChangeDeviceSessionHours?: (hours: number) => void;
  pinPromptMessage: string | null;
  onLockSession: () => void;
  lastPinApprovedAt: string | null;
  pendingIncidentCount: number;
  mysqlStatus?: {
    connected: boolean;
    mode: 'mysql_pool' | 'cpanel_json_mirror';
    hostLabel: string;
    lastSyncedAt: string | null;
  };
  isSyncingMySql: boolean;
  onVerifyAndApproveAll: (
    enteredPin: string,
    durationHours?: number
  ) => Promise<boolean>;
  onDownloadMySqlDump?: () => void;
}

const SESSION_DURATION_OPTIONS = [
  { hours: 8, label: '8 Hours' },
  { hours: 24, label: '24 Hours' },
  { hours: 168, label: '7 Days' },
];

export const PinApprovalModal: React.FC<PinApprovalModalProps> = ({
  isOpen,
  onClose,
  targetPin,
  isPinUnlocked,
  deviceSessionRemainingLabel,
  deviceSessionHours = 24,
  onChangeDeviceSessionHours,
  onLockSession,
  isSyncingMySql,
  onVerifyAndApproveAll,
}) => {
  const [pinDigits, setPinDigits] = useState<string>('');
  const [selectedHours, setSelectedHours] = useState<number>(deviceSessionHours);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogConfig | null>(
    null
  );

  if (!isOpen) return null;

  const handleDigitPress = (digit: string) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    if (pinDigits.length < 6) {
      setPinDigits((prev) => prev + digit);
    }
  };

  const handleBackspace = () => {
    setErrorMsg(null);
    setPinDigits((prev) => prev.slice(0, -1));
  };

  const handleClear = () => {
    setErrorMsg(null);
    setPinDigits('');
  };

  const handleSelectDuration = (hours: number) => {
    setSelectedHours(hours);
    if (onChangeDeviceSessionHours) {
      onChangeDeviceSessionHours(hours);
    }
  };

  const handleSubmitPin = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!/^\d{6}$/.test(pinDigits)) {
      setErrorMsg('Enter 6-digit PIN.');
      return;
    }

    if (!validateSixDigitPin(pinDigits, targetPin)) {
      setErrorMsg('Incorrect 6-digit PIN.');
      return;
    }

    const ok = await onVerifyAndApproveAll(pinDigits, selectedHours);
    if (ok) {
      setPinDigits('');
      onClose();
    } else {
      setErrorMsg('Verification failed.');
    }
  };

  return (
    <div
      data-allow-when-locked="true"
      className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pin-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-2xl max-w-[320px] sm:max-w-[340px] w-full overflow-hidden shadow-2xl">
        {/* Compact Native-Style Header */}
        <div className="bg-slate-900 text-white px-4 py-3 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-amber-600 flex items-center justify-center text-white shrink-0">
              <KeyRound className="w-4 h-4" />
            </div>
            <h2
              id="pin-modal-title"
              className="text-sm font-bold tracking-tight truncate"
            >
              6-Digit PIN Protection
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close PIN Modal"
            className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3.5 sm:p-4 space-y-2.5">
          {/* Compact Lock State Row */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {isPinUnlocked ? (
                <Unlock className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <Lock className="w-4 h-4 text-amber-600 shrink-0" />
              )}
              <div className="min-w-0">
                <span className="block text-xs font-bold text-slate-800 truncate">
                  {isPinUnlocked ? 'Unlocked on This Device' : 'Locked'}
                </span>
                {isPinUnlocked && deviceSessionRemainingLabel && (
                  <span
                    data-testid="pin-device-remaining"
                    className="block text-[10px] font-medium text-emerald-700 truncate"
                  >
                    Saved for {deviceSessionRemainingLabel} (no PIN on refresh)
                  </span>
                )}
              </div>
            </div>
            {isPinUnlocked && (
              <button
                type="button"
                data-testid="lock-session-btn"
                onClick={() =>
                  setConfirmDialog(
                    createActionConfirmation(
                      'Lock Device Session?',
                      'Are you sure you want to lock editing on this device? You will need to enter your 6-digit PIN again to make changes.',
                      'Lock Session',
                      'warning',
                      () => {
                        onLockSession();
                        setSuccessMsg(null);
                      }
                    )
                  )
                }
                className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold cursor-pointer shrink-0"
              >
                Lock
              </button>
            )}
          </div>

          {/* Save PIN on This Device Duration Selector */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
              <span className="flex items-center gap-1">
                <Clock className="w-3 h-3 text-amber-600 shrink-0" />
                <span>Keep Unlocked on Device</span>
              </span>
              <span className="text-[10px] text-slate-400">Skip PIN on refresh</span>
            </div>
            <div
              role="group"
              aria-label="Save PIN unlock duration on this device"
              className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-xl"
            >
              {SESSION_DURATION_OPTIONS.map((opt) => (
                <button
                  key={opt.hours}
                  type="button"
                  data-testid={`pin-duration-${opt.hours}h`}
                  onClick={() => handleSelectDuration(opt.hours)}
                  className={`min-h-[30px] px-2 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                    selectedHours === opt.hours
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* 6-Digit PIN Input & Keypad */}
          <form onSubmit={handleSubmitPin} className="space-y-2.5">
            <div>
              <label htmlFor="six-digit-pin-input" className="sr-only">
                6-Digit PIN
              </label>
              <input
                id="six-digit-pin-input"
                data-testid="pin-input-field"
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={pinDigits}
                onChange={(e) => {
                  setErrorMsg(null);
                  setPinDigits(e.target.value.replace(/\D/g, '').slice(0, 6));
                }}
                placeholder="••••••"
                className="w-full h-11 px-3 text-center text-xl font-mono font-bold tracking-[0.5em] bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:border-amber-600 text-slate-900"
              />
            </div>

            {/* Responsive Native-App Numeric Keypad */}
            <div className="grid grid-cols-3 gap-1.5">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                <button
                  key={digit}
                  type="button"
                  onClick={() => handleDigitPress(digit)}
                  className="h-11 rounded-xl bg-slate-100 hover:bg-slate-200 active:bg-slate-300 text-slate-900 font-bold text-base transition-colors cursor-pointer select-none"
                >
                  {digit}
                </button>
              ))}
              <button
                type="button"
                onClick={handleClear}
                className="h-11 rounded-xl bg-slate-100 hover:bg-slate-200 active:bg-slate-300 text-slate-600 font-bold text-xs uppercase tracking-wider transition-colors cursor-pointer select-none"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => handleDigitPress('0')}
                className="h-11 rounded-xl bg-slate-100 hover:bg-slate-200 active:bg-slate-300 text-slate-900 font-bold text-base transition-colors cursor-pointer select-none"
              >
                0
              </button>
              <button
                type="button"
                onClick={handleBackspace}
                aria-label="Backspace digit"
                className="h-11 rounded-xl bg-slate-100 hover:bg-slate-200 active:bg-slate-300 text-slate-700 flex items-center justify-center transition-colors cursor-pointer select-none"
              >
                <Delete className="w-4 h-4" />
              </button>
            </div>

            {errorMsg && (
              <div
                data-testid="pin-error-alert"
                className="px-3 py-2 rounded-xl bg-red-50 border border-red-200 flex items-center gap-2 text-xs font-semibold text-red-700"
              >
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div
                data-testid="pin-success-alert"
                className="px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-2 text-xs font-semibold text-emerald-800"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            <button
              type="submit"
              data-testid="submit-pin-approve-btn"
              disabled={isSyncingMySql}
              className="w-full h-11 px-4 rounded-xl bg-amber-600 hover:bg-amber-700 active:bg-amber-800 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {isSyncingMySql ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Submitting...</span>
                </>
              ) : (
                <span>Submit</span>
              )}
            </button>
          </form>
        </div>
      </div>

      <ConfirmActionModal
        dialog={confirmDialog}
        onCancel={() => setConfirmDialog(null)}
      />
    </div>
  );
};


