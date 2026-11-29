import { useState, useEffect, useCallback, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import { check, type Update } from "@tauri-apps/plugin-updater";
import { relaunch } from "@tauri-apps/plugin-process";

export type AppUpdateStatus =
  | "idle"
  | "checking"
  | "available"
  | "downloading"
  | "ready"
  | "installing"
  | "up-to-date"
  | "error";

export interface AppUpdaterState {
  status: AppUpdateStatus;
  availableVersion: string | null;
  releaseNotes: string | null;
  downloadProgress: number;
  error: string | null;
  lastCheckedAt: number | null;
  autoDownload: boolean;
  isSupported: boolean;
  checkForUpdates: (options?: { silent?: boolean }) => Promise<void>;
  downloadUpdate: () => Promise<void>;
  installAndRestart: () => Promise<void>;
  setAutoDownload: (enabled: boolean) => void;
  dismissUpToDate: () => void;
}

const AUTO_DOWNLOAD_STORAGE_KEY = "nexus_auto_download_update";
const CHECK_INTERVAL_MS = 4 * 60 * 60 * 1000;

function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export function useAppUpdater(): AppUpdaterState {
  const [status, setStatus] = useState<AppUpdateStatus>("idle");
  const [availableVersion, setAvailableVersion] = useState<string | null>(null);
  const [releaseNotes, setReleaseNotes] = useState<string | null>(null);
  const [downloadProgress, setDownloadProgress] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);
  const [lastCheckedAt, setLastCheckedAt] = useState<number | null>(null);
  const [autoDownload, setAutoDownloadState] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(AUTO_DOWNLOAD_STORAGE_KEY);
      return saved === null ? true : saved === "true";
    } catch {
      return true;
    }
  });

  const pendingUpdateRef = useRef<Update | null>(null);
  const isDownloadedRef = useRef<boolean>(false);
  const upToDateTimerRef = useRef<number | null>(null);
  const autoDownloadRef = useRef<boolean>(autoDownload);
  const isBusyRef = useRef<boolean>(false);

  const isSupported = isTauriRuntime();

  const setAutoDownload = useCallback((enabled: boolean) => {
    autoDownloadRef.current = enabled;
    setAutoDownloadState(enabled);
    try {
      localStorage.setItem(AUTO_DOWNLOAD_STORAGE_KEY, String(enabled));
    } catch {}
  }, []);

  const dismissUpToDate = useCallback(() => {
    if (upToDateTimerRef.current !== null) {
      window.clearTimeout(upToDateTimerRef.current);
      upToDateTimerRef.current = null;
    }
    setStatus((prev) => (prev === "up-to-date" ? "idle" : prev));
  }, []);

  const downloadUpdate = useCallback(async () => {
    const update = pendingUpdateRef.current;
    if (!update || isBusyRef.current) return;

    isBusyRef.current = true;
    setError(null);
    setDownloadProgress(0);
    setStatus("downloading");

    let contentLength = 0;
    let downloaded = 0;

    try {
      await update.download((event) => {
        if (event.event === "Started") {
          contentLength = event.data.contentLength ?? 0;
        } else if (event.event === "Progress") {
          downloaded += event.data.chunkLength;
          if (contentLength > 0) {
            const pct = Math.min(99, Math.round((downloaded / contentLength) * 100));
            setDownloadProgress(pct);
          }
        } else if (event.event === "Finished") {
          setDownloadProgress(100);
        }
      });
      isDownloadedRef.current = true;
      setDownloadProgress(100);
      setStatus("ready");
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setError(message);
      setStatus("error");
    } finally {
      isBusyRef.current = false;
    }
  }, []);

  const checkForUpdates = useCallback(
    async (options?: { silent?: boolean }) => {
      const silent = options?.silent ?? false;
      if (!isSupported || isBusyRef.current) return;

      if (upToDateTimerRef.current !== null) {
        window.clearTimeout(upToDateTimerRef.current);
        upToDateTimerRef.current = null;
      }

      isBusyRef.current = true;
      setError(null);
      if (!silent) {
        setStatus("checking");
      }

      try {
        const update = await check();
        setLastCheckedAt(Date.now());

        if (!update) {
          pendingUpdateRef.current = null;
          isDownloadedRef.current = false;
          setAvailableVersion(null);
          setReleaseNotes(null);
          if (silent) {
            setStatus("idle");
          } else {
            setStatus("up-to-date");
            upToDateTimerRef.current = window.setTimeout(() => {
              setStatus((prev) => (prev === "up-to-date" ? "idle" : prev));
            }, 4000);
          }
          isBusyRef.current = false;
          return;
        }

        // If we already downloaded this exact version, stay ready.
        if (
          isDownloadedRef.current &&
          pendingUpdateRef.current?.version === update.version
        ) {
          setStatus("ready");
          isBusyRef.current = false;
          return;
        }

        pendingUpdateRef.current = update;
        isDownloadedRef.current = false;
        setAvailableVersion(update.version);
        setReleaseNotes(update.body ?? null);
        isBusyRef.current = false;

        if (autoDownloadRef.current) {
          await downloadUpdate();
        } else {
          setStatus("available");
        }
      } catch (err) {
        isBusyRef.current = false;
        const message = err instanceof Error ? err.message : String(err);
        if (silent) {
          // Keep silent background checks unobtrusive on offline/transient network failures.
          setStatus((prev) => (prev === "checking" ? "idle" : prev));
        } else {
          setError(message);
          setStatus("error");
        }
      }
    },
    [downloadUpdate, isSupported]
  );

  const installAndRestart = useCallback(async () => {
    const update = pendingUpdateRef.current;
    if (!update || isBusyRef.current) return;

    isBusyRef.current = true;
    setError(null);

    try {
      if (!isDownloadedRef.current) {
        setDownloadProgress(0);
        setStatus("downloading");
        let contentLength = 0;
        let downloaded = 0;
        await update.download((event) => {
          if (event.event === "Started") {
            contentLength = event.data.contentLength ?? 0;
          } else if (event.event === "Progress") {
            downloaded += event.data.chunkLength;
            if (contentLength > 0) {
              setDownloadProgress(
                Math.min(99, Math.round((downloaded / contentLength) * 100))
              );
            }
          } else if (event.event === "Finished") {
            setDownloadProgress(100);
          }
        });
        isDownloadedRef.current = true;
      }

      setStatus("installing");
      // Gracefully stop local server/runner/bridge/tunnel so Windows NSIS can replace files cleanly.
      await invoke("prepare_for_update");
      await update.install();
      await relaunch();
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setError(message);
      setStatus("error");
    } finally {
      isBusyRef.current = false;
    }
  }, []);

  useEffect(() => {
    if (!isSupported) return;
    const initialTimer = window.setTimeout(() => {
      void checkForUpdates({ silent: true });
    }, 4500);
    const interval = window.setInterval(() => {
      void checkForUpdates({ silent: true });
    }, CHECK_INTERVAL_MS);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(interval);
      if (upToDateTimerRef.current !== null) {
        window.clearTimeout(upToDateTimerRef.current);
      }
    };
  }, [checkForUpdates, isSupported]);

  return {
    status,
    availableVersion,
    releaseNotes,
    downloadProgress,
    error,
    lastCheckedAt,
    autoDownload,
    isSupported,
    checkForUpdates,
    downloadUpdate,
    installAndRestart,
    setAutoDownload,
    dismissUpToDate,
  };
}
