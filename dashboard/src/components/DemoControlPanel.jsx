import { useState } from 'react';
import {
  Zap,
  Database,
  Loader2,
  CheckCircle2,
  AlertCircle,
  WifiOff,
} from 'lucide-react';

import { formatBytes } from '../utils/proxyApi.js';

function DemoControlPanel({
  isBackendConnected = false,
  optimizedResult = null,
  rawResult = null,
  onFetchOptimized,
  onFetchRaw,
}) {
  const [requestState, setRequestState] = useState('idle'); // 'idle' | 'loading' | 'success' | 'error'
  const [activeMode, setActiveMode] = useState(null); // 'optimized' | 'raw' | null
  const [statusMessage, setStatusMessage] = useState('');

  const isLoading = requestState === 'loading';

  async function handleAction(mode) {
    if (isLoading) return;

    setActiveMode(mode);
    setRequestState('loading');
    setStatusMessage(
      mode === 'optimized'
        ? 'Preparing Green-Route optimized request...'
        : 'Preparing raw (?gr=off) request...'
    );

    const handler = mode === 'optimized' ? onFetchOptimized : onFetchRaw;

    if (typeof handler !== 'function') {
      setRequestState('error');
      setStatusMessage('Proxy request handler is not configured.');
      return;
    }

    try {
      const resultMessage = await handler();
      setRequestState('success');
      setStatusMessage(
        resultMessage ||
          (mode === 'optimized'
            ? 'Green-Route optimized response received.'
            : 'Raw response received.')
      );
    } catch (err) {
      setRequestState('error');
      setStatusMessage(
        err?.message || 'Unable to reach the Green-Route proxy service.'
      );
    }
  }

  return (
    <section
      aria-label="Live proxy demonstration controls"
      className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 flex flex-col justify-between gap-4"
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-gr-header">
              Demo Control Panel
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Trigger and compare Green-Route optimized delivery against raw API delivery.
            </p>
          </div>
          <span
            className={`shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ${
              isBackendConnected
                ? 'bg-gr-kept/15 text-gr-kept'
                : 'bg-gr-removed/10 text-gr-removed'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                isBackendConnected ? 'bg-gr-kept' : 'bg-gr-removed'
              }`}
              aria-hidden="true"
            />
            {isBackendConnected ? 'Proxy Connected' : 'Not Connected'}
          </span>
        </div>

        {/* Clear notice when backend proxy is not reachable */}
        {!isBackendConnected && (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl bg-gr-bg border border-gr-secondary/25 px-3.5 py-3 text-xs text-gr-header">
            <WifiOff className="w-4 h-4 text-gr-secondary shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Green-Route proxy (:3000) not detected</p>
              <p className="mt-0.5 text-slate-600">
                Start the proxy on <code className="font-mono">http://localhost:3000</code> and
                click either button below to run a live request.
              </p>
            </div>
          </div>
        )}

        {/* Action buttons */}
        <div className="mt-4 flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            disabled={isLoading}
            onClick={() => handleAction('optimized')}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-gr-kept hover:bg-gr-secondary transition-colors disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer shadow-sm"
          >
            {isLoading && activeMode === 'optimized' ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Zap className="w-4 h-4" />
            )}
            <span>Fetch via Green-Route</span>
          </button>

          <button
            type="button"
            disabled={isLoading}
            onClick={() => handleAction('raw')}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-gr-accent hover:bg-gr-header transition-colors disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer shadow-sm"
          >
            {isLoading && activeMode === 'raw' ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Database className="w-4 h-4" />
            )}
            <span>Fetch Raw</span>
          </button>
        </div>

        {/* Request UI State Banners: Loading, Success, Error */}
        {requestState === 'loading' && (
          <div
            role="status"
            className="mt-4 flex items-center gap-2.5 rounded-xl bg-gr-highlight/15 border border-gr-accent/30 px-3.5 py-2.5 text-xs font-medium text-gr-header"
          >
            <Loader2 className="w-4 h-4 animate-spin text-gr-accent shrink-0" />
            <span>{statusMessage}</span>
          </div>
        )}

        {requestState === 'success' && (
          <div
            role="status"
            className="mt-4 flex items-start gap-2.5 rounded-xl bg-gr-kept/12 border border-gr-kept/35 px-3.5 py-2.5 text-xs font-medium text-gr-header"
          >
            <CheckCircle2 className="w-4 h-4 text-gr-kept shrink-0 mt-0.5" />
            <span>{statusMessage}</span>
          </div>
        )}

        {requestState === 'error' && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-xl bg-gr-removed/10 border border-gr-removed/30 px-3.5 py-2.5 text-xs font-medium text-gr-removed"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{statusMessage}</span>
          </div>
        )}
      </div>

      {/* Actual comparison summary footer */}
      <div className="pt-3 border-t border-slate-100 grid grid-cols-2 gap-3 text-xs">
        <div className="rounded-xl bg-gr-bg/70 px-3 py-2.5">
          <p className="font-semibold text-gr-kept">Green-Route (ON)</p>
          <p className="mt-0.5 text-slate-600">
            {optimizedResult
              ? `Size: ${formatBytes(optimizedResult.optimizedBytes)} • Time: ${optimizedResult.clientDurationMs} ms`
              : 'Size: — KB • Time: — ms'}
          </p>
          {optimizedResult && (
            <p className="mt-1 text-[11px] text-slate-500">
              Mode: {optimizedResult.mode}
              {optimizedResult.proxyDurationMs !== null &&
                ` • Proxy: ${optimizedResult.proxyDurationMs} ms`}
              {optimizedResult.pruneMs !== null &&
                ` • Prune: ${optimizedResult.pruneMs} ms`}
            </p>
          )}
        </div>
        <div className="rounded-xl bg-slate-50 px-3 py-2.5">
          <p className="font-semibold text-slate-700">Raw (?gr=off)</p>
          <p className="mt-0.5 text-slate-600">
            {rawResult
              ? `Size: ${formatBytes(rawResult.originalBytes)} • Time: ${rawResult.clientDurationMs} ms`
              : 'Size: — KB • Time: — ms'}
          </p>
          {rawResult && (
            <p className="mt-1 text-[11px] text-slate-500">
              Mode: {rawResult.mode}
              {rawResult.proxyDurationMs !== null &&
                ` • Proxy: ${rawResult.proxyDurationMs} ms`}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

export default DemoControlPanel;
