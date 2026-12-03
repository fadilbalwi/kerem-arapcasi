// Aile bölümü verisi: yalnızca bu cihazın IndexedDB'sinde tutulur. Hiçbir sunucuya gönderilmez.
// Kayıt: { id, call (Kerem'in seslenişi, Arapça), photo (küçültülmüş JPEG, data URL) }
import { db } from "./db.js";

export const CALL_SUGGESTIONS = ["بابا", "ماما", "جدو", "تيتا", "خالو", "خالتو", "عمو", "عمتو", "خيّي", "أختي"];
export const family = {
  list: () => db.get("family", []),
  async add({ call, photo }) {
    const l = await family.list();
    const m = { id: "f" + Date.now().toString(36), call: String(call).trim().slice(0, 30), photo };
    await db.set("family", [...l, m]); return m;
  },
  async remove(id) { await db.set("family", (await family.list()).filter((m) => m.id !== id)); },
};

/** Fotoğrafı en fazla 640 piksele küçültür ve JPEG'e çevirir (boyut ve gizlilik: EXIF/konum bilgisi atılır). */
export async function resizePhoto(file, max = 640) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.82);
  } finally { URL.revokeObjectURL(url); }
}
