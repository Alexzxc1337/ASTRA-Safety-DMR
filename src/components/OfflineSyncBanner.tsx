import React from 'react';
import {
  Wifi,
  WifiOff,
  Cloud,
  CloudOff,
  RefreshCw,
  CheckCircle2,
  LogIn,
  LogOut,
  AlertCircle,
} from 'lucide-react';
import { SyncState } from '../utils/offlineSync';

interface OfflineSyncBannerProps {
  isOnline: boolean;
  userEmail: string | null;
  syncState: SyncState;
  pendingChangesCount: number;
  lastSyncedAt: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onSyncNow: () => void;
}

export const OfflineSyncBanner: React.FC<OfflineSyncBannerProps> = ({
  isOnline,
  userEmail,
  syncState,
  pendingChangesCount,
  lastSyncedAt,
  onSignIn,
  onSignOut,
  onSyncNow,
}) => {
  return (
    <section
      aria-label="Offline and Cloud Synchronization Status"
      className={`mb-4 rounded-2xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
        !isOnline
          ? 'bg-amber-50 border-amber-300 text-slate-900'
          : syncState === 'error'
          ? 'bg-red-50 border-red-200 text-slate-900'
          : 'bg-white border-slate-200 text-slate-900'
      }`}
    >
      <div className="flex items-start sm:items-center gap-3 min-w-0">
        <div
          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
            !isOnline
              ? 'bg-amber-100 border-amber-300 text-amber-800'
              : syncState === 'synced'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
              : 'bg-slate-100 border-slate-200 text-slate-700'
          }`}
        >
          {!isOnline ? (
            <WifiOff className="w-5 h-5" />
          ) : syncState === 'syncing' ? (
            <RefreshCw className="w-5 h-5 animate-spin text-amber-600" />
          ) : syncState === 'synced' ? (
            <CheckCircle2 className="w-5 h-5" />
          ) : syncState === 'error' ? (
            <AlertCircle className="w-5 h-5 text-red-600" />
          ) : (
            <Wifi className="w-5 h-5" />
          )}
        </div>

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm font-bold text-slate-900">
            <span>
              {!isOnline
                ? 'Offline Mode Active — Working from Local Device Storage'
                : userEmail
                ? syncState === 'syncing'
                  ? 'Syncing Records to Cloud...'
                  : syncState === 'synced'
                  ? 'Online & Synced to Cloud'
                  : syncState === 'offline_queued'
                  ? `Online — ${pendingChangesCount} Queued Record(s) Ready to Sync`
                  : 'Online — Cloud Sync Ready'
                : 'Offline-Ready Local Mode — Sign in to Sync Across Devices'}
            </span>
          </div>

          <p className="text-xs text-slate-500 mt-0.5 truncate">
            {!isOnline ? (
              <span>
                All attendance, DMR edits & inspection logs are saved locally ({pendingChangesCount}{' '}
                pending cloud sync when internet returns)
              </span>
            ) : userEmail ? (
              <span>
                Account: {userEmail}
                {lastSyncedAt ? ` · Last synced at ${lastSyncedAt}` : ''}
                {pendingChangesCount > 0 ? ` · ${pendingChangesCount} unsynced change(s)` : ''}
              </span>
            ) : (
              <span>
                All records work 100% offline on this device. Connect Google account to back up & sync automatically when online.
              </span>
            )}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {userEmail ? (
          <>
            <button
              type="button"
              onClick={onSyncNow}
              disabled={!isOnline || syncState === 'syncing'}
              data-testid="sync-now-button"
              className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                !isOnline
                  ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                  : pendingChangesCount > 0
                  ? 'bg-amber-600 hover:bg-amber-700 border-amber-600 text-white'
                  : 'bg-slate-900 hover:bg-slate-800 border-slate-900 text-white'
              }`}
            >
              <RefreshCw
                className={`w-3.5 h-3.5 shrink-0 ${
                  syncState === 'syncing' ? 'animate-spin' : ''
                }`}
              />
              <span>
                {syncState === 'syncing'
                  ? 'Syncing...'
                  : pendingChangesCount > 0
                  ? `Sync Now (${pendingChangesCount})`
                  : 'Sync Record'}
              </span>
            </button>

            <button
              type="button"
              onClick={onSignOut}
              aria-label="Sign out of cloud sync"
              className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span>Sign Out</span>
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={onSignIn}
            disabled={!isOnline}
            data-testid="cloud-signin-button"
            className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              !isOnline
                ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                : 'bg-slate-900 hover:bg-slate-800 text-white'
            }`}
          >
            {!isOnline ? (
              <>
                <CloudOff className="w-3.5 h-3.5 shrink-0" />
                <span>Waiting for Internet</span>
              </>
            ) : (
              <>
                <Cloud className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <LogIn className="w-3.5 h-3.5 shrink-0" />
                <span>Connect Cloud Sync</span>
              </>
            )}
          </button>
        )}
      </div>
    </section>
  );
};
