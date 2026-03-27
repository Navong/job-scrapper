-- CreateTable
CREATE TABLE "InsightsCache" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT DEFAULT 1,
    "fingerprint" TEXT NOT NULL,
    "insights" TEXT NOT NULL,
    "jobCount" INTEGER NOT NULL,
    "updatedAt" DATETIME NOT NULL
);
