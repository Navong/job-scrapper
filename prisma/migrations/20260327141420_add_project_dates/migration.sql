-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Project" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'planning',
    "description" TEXT NOT NULL DEFAULT '',
    "techStack" TEXT NOT NULL DEFAULT '',
    "architectureMermaid" TEXT NOT NULL DEFAULT '',
    "githubUrl" TEXT NOT NULL DEFAULT '',
    "resumeBullets" TEXT NOT NULL DEFAULT '',
    "totalMinutes" INTEGER NOT NULL DEFAULT 0,
    "importSource" TEXT,
    "insightsFingerprint" TEXT,
    "startedAt" TEXT,
    "finishedAt" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_Project" ("architectureMermaid", "createdAt", "description", "githubUrl", "id", "importSource", "insightsFingerprint", "resumeBullets", "status", "techStack", "title", "totalMinutes", "updatedAt") SELECT "architectureMermaid", "createdAt", "description", "githubUrl", "id", "importSource", "insightsFingerprint", "resumeBullets", "status", "techStack", "title", "totalMinutes", "updatedAt" FROM "Project";
DROP TABLE "Project";
ALTER TABLE "new_Project" RENAME TO "Project";
CREATE INDEX "Project_status_idx" ON "Project"("status");
CREATE INDEX "Project_updatedAt_idx" ON "Project"("updatedAt");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
