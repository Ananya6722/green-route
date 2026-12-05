import { useEffect, useMemo, useState } from 'react';
import Sidebar, { NAV_ITEMS } from './components/Sidebar.jsx';
import Header from './components/Header.jsx';
import MainContent from './components/MainContent.jsx';
import {
  checkProxyHealth,
  fetchProxyRecords,
  formatBytes,
  splitBytesUnit,
} from './utils/proxyApi.js';

function App() {
  const [activeSection, setActiveSection] = useState('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [proxyConnected, setProxyConnected] = useState(false);
  const [optimizedResult, setOptimizedResult] = useState(null);
  const [rawResult, setRawResult] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    checkProxyHealth(controller.signal).then((healthy) => {
      if (!controller.signal.aborted) {
        setProxyConnected(healthy);
      }
    });
    return () => controller.abort();
  }, []);

  async function handleFetchOptimized() {
    try {
      const result = await fetchProxyRecords({ raw: false });
      setProxyConnected(true);
      setOptimizedResult(result);
      return `Green-Route (${result.mode}) fetched ${formatBytes(
        result.optimizedBytes
      )} in ${result.clientDurationMs} ms.`;
    } catch (err) {
      const healthy = await checkProxyHealth();
      setProxyConnected(healthy);
      throw err;
    }
  }

  async function handleFetchRaw() {
    try {
      const result = await fetchProxyRecords({ raw: true });
      setProxyConnected(true);
      setRawResult(result);
      return `Raw (${result.mode}) fetched ${formatBytes(
        result.originalBytes
      )} in ${result.clientDurationMs} ms.`;
    } catch (err) {
      const healthy = await checkProxyHealth();
      setProxyConnected(healthy);
      throw err;
    }
  }

  const kpiMetrics = useMemo(() => {
    if (!optimizedResult && !rawResult) {
      return null;
    }

    const originalBytes =
      optimizedResult?.originalBytes ?? rawResult?.originalBytes ?? null;
    const optimizedBytes = optimizedResult?.optimizedBytes ?? null;
    const payloadDisplay = splitBytesUnit(
      optimizedBytes ?? rawResult?.originalBytes ?? null
    );

    const bytesSaved =
      optimizedResult && optimizedResult.mode === 'on'
        ? Math.max(0, optimizedResult.originalBytes - optimizedResult.optimizedBytes)
        : optimizedResult || rawResult
          ? 0
          : null;

    const reductionPct =
      optimizedResult && optimizedResult.originalBytes > 0
        ? (
            ((optimizedResult.originalBytes - optimizedResult.optimizedBytes) /
              optimizedResult.originalBytes) *
            100
          ).toFixed(1)
        : rawResult
          ? '0.0'
          : null;

    const energyKwh =
      bytesSaved !== null ? (bytesSaved / 1e9) * 0.194 : null;
    const co2G = energyKwh !== null ? energyKwh * 494 : null;

    const primaryLoadTime =
      optimizedResult?.clientDurationMs ?? rawResult?.clientDurationMs ?? null;

    return {
      payload: {
        value: payloadDisplay.value,
        unit: payloadDisplay.unit,
        original: originalBytes !== null ? formatBytes(originalBytes) : null,
        optimized: optimizedBytes !== null ? formatBytes(optimizedBytes) : null,
      },
      loadTime: {
        primary: primaryLoadTime !== null ? primaryLoadTime.toFixed(1) : null,
        raw: rawResult ? rawResult.clientDurationMs.toFixed(1) : null,
        optimized: optimizedResult
          ? optimizedResult.clientDurationMs.toFixed(1)
          : null,
      },
      reductionPct,
      bytesSaved: bytesSaved !== null ? formatBytes(bytesSaved) : null,
      co2SavedG: co2G !== null ? co2G.toFixed(4) : null,
      energySavedKwh: energyKwh !== null ? `${energyKwh.toFixed(6)} kWh` : null,
    };
  }, [optimizedResult, rawResult]);

  const currentNav =
    NAV_ITEMS.find((item) => item.id === activeSection) || NAV_ITEMS[0];

  return (
    <div className="min-h-screen bg-gr-bg flex">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        isOpen={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <Header
          title={currentNav.label}
          description={currentNav.description}
          onOpenMenu={() => setMobileMenuOpen(true)}
          proxyConnected={proxyConnected}
        />

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6">
          <div className="max-w-7xl mx-auto">
            <MainContent
              activeSection={activeSection}
              metrics={kpiMetrics}
              proxyConnected={proxyConnected}
              optimizedResult={optimizedResult}
              rawResult={rawResult}
              onFetchOptimized={handleFetchOptimized}
              onFetchRaw={handleFetchRaw}
            />
          </div>
        </main>
      </div>
    </div>
  );
}

export default App;
