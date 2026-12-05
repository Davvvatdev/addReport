-- Migration 006: Live crowding reports inside transit vehicles
CREATE TABLE IF NOT EXISTS "crowding_reports" (
  "id" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "mode" TEXT NOT NULL,
  "lineId" TEXT NOT NULL,
  "stationId" TEXT,
  "direction" TEXT,
  "level" TEXT NOT NULL,
  "carPosition" TEXT,
  "reporterToken" TEXT NOT NULL,
  CONSTRAINT "crowding_reports_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "crowding_reports_lineId_createdAt_idx"
  ON "crowding_reports"("lineId", "createdAt");

ALTER TABLE "crowding_reports"
  ADD CONSTRAINT "crowding_reports_lineId_fkey"
  FOREIGN KEY ("lineId") REFERENCES "lines"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "crowding_reports"
  ADD CONSTRAINT "crowding_reports_stationId_fkey"
  FOREIGN KEY ("stationId") REFERENCES "stations"("id") ON DELETE SET NULL ON UPDATE CASCADE;
