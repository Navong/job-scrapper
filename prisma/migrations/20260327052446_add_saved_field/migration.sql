-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Job" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "source" TEXT NOT NULL,
    "externalId" TEXT,
    "title" TEXT NOT NULL,
    "company" TEXT NOT NULL,
    "location" TEXT,
    "experience" TEXT,
    "salary" TEXT,
    "deadline" TEXT,
    "tags" TEXT NOT NULL DEFAULT '[]',
    "url" TEXT NOT NULL,
    "postedAt" TEXT,
    "scrapedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "parseMethod" TEXT NOT NULL DEFAULT 'selector',
    "saved" BOOLEAN NOT NULL DEFAULT false
);
INSERT INTO "new_Job" ("company", "deadline", "experience", "externalId", "id", "location", "parseMethod", "postedAt", "salary", "scrapedAt", "source", "tags", "title", "url") SELECT "company", "deadline", "experience", "externalId", "id", "location", "parseMethod", "postedAt", "salary", "scrapedAt", "source", "tags", "title", "url" FROM "Job";
DROP TABLE "Job";
ALTER TABLE "new_Job" RENAME TO "Job";
CREATE UNIQUE INDEX "Job_url_key" ON "Job"("url");
CREATE INDEX "Job_source_idx" ON "Job"("source");
CREATE INDEX "Job_scrapedAt_idx" ON "Job"("scrapedAt");
CREATE INDEX "Job_saved_idx" ON "Job"("saved");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
