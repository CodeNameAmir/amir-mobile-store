import { onCLS, onFCP, onINP, onLCP, onTTFB, type Metric } from 'web-vitals';
import { API_BASE_URL } from '../lib/authApi';
import type { CoreWebVitalsMetricName, CoreWebVitalsSample } from '../types/store';

const LOCAL_VITALS_KEY = 'amir_cwv_local_samples_v1';
let started = false;
const reportedKeys = new Set<string>();

function readLocalVitals(): CoreWebVitalsSample[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_VITALS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CoreWebVitalsSample[]) : [];
  } catch {
    return [];
  }
}

function saveLocalVital(sample: CoreWebVitalsSample): void {
  if (typeof window === 'undefined') return;
  try {
    const prev = readLocalVitals();
    const next = [sample, ...prev].slice(0, 60);
    window.localStorage.setItem(LOCAL_VITALS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
}

export function getLocalWebVitalsSamples(): CoreWebVitalsSample[] {
  return readLocalVitals();
}

function sendVitalToServer(metric: Metric): void {
  if (typeof window === 'undefined') return;
  const name = metric.name as CoreWebVitalsMetricName;
  const path = `${window.location.pathname}${window.location.search}`.slice(0, 200) || '/';
  const dedupeKey = `${name}:${metric.id}`;
  if (reportedKeys.has(dedupeKey)) return;
  reportedKeys.add(dedupeKey);

  const value = name === 'CLS' ? Number(metric.value.toFixed(4)) : Math.round(metric.value);
  const deviceType: 'mobile' | 'desktop' = window.innerWidth < 768 ? 'mobile' : 'desktop';
  const payload = {
    name,
    value,
    rating: metric.rating,
    path,
    deviceType,
  };

  saveLocalVital({
    id: metric.id,
    ...payload,
    recordedAt: new Date().toISOString(),
  });

  const endpoint = `${API_BASE_URL}/api/seo/vitals`;
  try {
    const body = JSON.stringify(payload);
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([body], { type: 'application/json' });
      if (navigator.sendBeacon(endpoint, blob)) return;
    }
    void fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    // Non-fatal telemetry failure
  }
}

export function startWebVitalsReporting(): void {
  if (started || typeof window === 'undefined') return;
  started = true;
  try {
    onLCP(sendVitalToServer);
    onINP(sendVitalToServer);
    onCLS(sendVitalToServer);
    onFCP(sendVitalToServer);
    onTTFB(sendVitalToServer);
  } catch {
    // Ignore unsupported browser observers
  }
}
