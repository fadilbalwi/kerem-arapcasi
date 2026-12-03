import { test } from "node:test";
import assert from "node:assert/strict";
import { backupStatus, BACKUP_EVERY_DAYS } from "../app/js/core/offline.js";

const D = 864e5, now = Date.UTC(2026, 11, 3);
test("hiç etkinlik yoksa yedek hatırlatması yok", () => assert.deepEqual(backupStatus(null, 0, now), { due: false, days: null }));
test("etkinlik var, hiç yedek yok → hatırlat", () => assert.equal(backupStatus(null, 3, now).due, true));
test("6 günlük yedek yeterli, 7 gün hatırlatır", () => {
  assert.deepEqual(backupStatus(now - 6 * D, 5, now), { due: false, days: 6 });
  assert.deepEqual(backupStatus(now - BACKUP_EVERY_DAYS * D, 5, now), { due: true, days: 7 });
});
