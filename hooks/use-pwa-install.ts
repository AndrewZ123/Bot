'use client';

import { useEffect, useSyncExternalStore } from 'react';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface PwaSnapshot {
  isInstallable: boolean;
  isInstalled: boolean;
  isIOS: boolean;
}

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let installedFlag = false;
let initialized = false;
let cachedSnapshot: PwaSnapshot = {
  isInstallable: false,
  isInstalled: false,
  isIOS: false,
};

const listeners = new Set<() => void>();

function computeSnapshot(): PwaSnapshot {
  if (typeof window === 'undefined') {
    return { isInstallable: false, isInstalled: false, isIOS: false };
  }
  const standalone =
    installedFlag ||
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true;
  const ua = window.navigator.userAgent.toLowerCase();
  const isIOS = /iphone|ipad|ipod/.test(ua);
  const next: PwaSnapshot = {
    isInstallable: !!deferredPrompt && !standalone,
    isInstalled: standalone,
    isIOS,
  };
  if (
    next.isInstallable !== cachedSnapshot.isInstallable ||
    next.isInstalled !== cachedSnapshot.isInstalled ||
    next.isIOS !== cachedSnapshot.isIOS
  ) {
    cachedSnapshot = next;
  }
  return cachedSnapshot;
}

function notify() {
  computeSnapshot();
  listeners.forEach((cb) => cb());
}

function ensureListeners() {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e as BeforeInstallPromptEvent;
    notify();
  });

  window.addEventListener('appinstalled', () => {
    installedFlag = true;
    deferredPrompt = null;
    notify();
  });

  const mql = window.matchMedia('(display-mode: standalone)');
  mql.addEventListener('change', notify);
  computeSnapshot();
}

function subscribe(callback: () => void) {
  ensureListeners();
  listeners.add(callback);
  return () => {
    listeners.delete(callback);
  };
}

const SERVER_SNAPSHOT: PwaSnapshot = {
  isInstallable: false,
  isInstalled: false,
  isIOS: false,
};

function getSnapshot() {
  ensureListeners();
  return cachedSnapshot;
}

function getServerSnapshot() {
  return SERVER_SNAPSHOT;
}

export function usePWAInstall() {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    }
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      installedFlag = true;
      deferredPrompt = null;
      notify();
      return true;
    }
    return false;
  };

  return {
    ...snapshot,
    install,
  };
}
