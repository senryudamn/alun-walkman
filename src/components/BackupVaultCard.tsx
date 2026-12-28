import React, { useRef, useState } from 'react';
import { useI18n } from '../i18n/I18nContext';
import { getAudioBackupZipDownloadUrl, uploadAudioBackupZip } from '../services/online';

interface BackupVaultCardProps {
  onExportJsonBackup: () => void;
  onImportJsonBackup: (file: File) => Promise<void>;
  onSyncPcLibrary: () => void;
}

export const BackupVaultCard: React.FC<BackupVaultCardProps> = ({
  onExportJsonBackup,
  onImportJsonBackup,
  onSyncPcLibrary,
}) => {
  const { t } = useI18n();
  const jsonBackupRef = useRef<HTMLInputElement | null>(null);
  const zipBackupRef = useRef<HTMLInputElement | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleZipRestore = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setStatusMsg(t.settingsPanel.zipExtracting);
    try {
      const res = await uploadAudioBackupZip(file);
      onSyncPcLibrary();
      setStatusMsg(`${t.settingsPanel.zipRestored} ${res.restoredCount} (${res.folder})`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'ZIP restore failed.');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  return (
    <div className="account-backup-stack">
      <div className="section-heading" style={{ marginTop: 6 }}>
        <h2>{t.settingsPanel.backupTitle}</h2>
      </div>

      <div className="room-card">
        <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
          {t.settingsPanel.backupDesc}
        </p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-accent" onClick={onExportJsonBackup}>
            {t.settingsPanel.exportJsonBtn}
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => jsonBackupRef.current?.click()}
          >
            {t.settingsPanel.importJsonBtn}
          </button>
          <a
            href={getAudioBackupZipDownloadUrl()}
            download="ALUN-Audio-Backup.zip"
            className="btn"
            style={{ textDecoration: 'none' }}
          >
            {t.settingsPanel.downloadZipBtn}
          </a>
          <button
            type="button"
            className="btn"
            disabled={busy}
            onClick={() => zipBackupRef.current?.click()}
          >
            {t.settingsPanel.restoreZipBtn}
          </button>
          <input
            ref={jsonBackupRef}
            type="file"
            accept=".json,application/json"
            className="sr-only"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (f) {
                await onImportJsonBackup(f);
                setStatusMsg(`${f.name}: ${t.settingsPanel.jsonRestored}`);
                e.target.value = '';
              }
            }}
          />
          <input
            ref={zipBackupRef}
            type="file"
            accept=".zip,application/zip"
            className="sr-only"
            onChange={(e) => void handleZipRestore(e)}
          />
        </div>
      </div>

      {statusMsg && (
        <div className="empty-box" role="status" style={{ padding: '9px 12px' }}>
          {statusMsg}
        </div>
      )}
    </div>
  );
};
