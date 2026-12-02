// Backup and Restore: tüm öğrenme verisi tek bir JSON dosyasında. Dosya sadece cihazda kalır.
import { db } from "./db.js";
import { CONFIG } from "../config.js";

export const BACKUP_FORMAT = "kerem-arabic-backup";

export async function makeBackup() {
  return {
    format: BACKUP_FORMAT, version: 1, app: CONFIG.appVersion, exportedAt: new Date().toISOString(),
    data: { kv: await db.allKv(), items: await db.allItems(), events: await db.allEvents() },
  };
}

export function validateBackup(obj) {
  if (!obj || obj.format !== BACKUP_FORMAT) return "Bu dosya bir Kerem Arapçası yedeği değil.";
  if (obj.version !== 1) return "Bu yedek, uygulamanın desteklemediği bir sürümden.";
  const d = obj.data;
  if (!d || !Array.isArray(d.kv) || !Array.isArray(d.items) || !Array.isArray(d.events)) return "Yedek dosyası eksik veya bozuk.";
  if (d.items.some((i) => !i || typeof i.id !== "string")) return "Yedekteki kelime kayıtları bozuk.";
  return null;
}

export async function restoreBackup(obj) {
  const err = validateBackup(obj);
  if (err) throw new Error(err);
  await db.replaceAll(obj.data);
}

/** Dosyayı ebeveyne verir: iPhone'da paylaşım menüsü (Dosyalar'a kaydet), diğerlerinde indirme. */
export async function shareBackupFile(obj) {
  const name = `kerem-yedek-${obj.exportedAt.slice(0, 10)}.json`;
  const blob = new Blob([JSON.stringify(obj)], { type: "application/json" });
  const file = new File([blob], name, { type: "application/json" });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name }); return "shared"; }
    catch (e) { if (e?.name === "AbortError") return "cancelled"; }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  return "downloaded";
}
