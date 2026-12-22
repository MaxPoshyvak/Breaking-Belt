-- AlterTable
ALTER TABLE "Factory" ADD COLUMN     "away" JSONB;

-- CreateTable
CREATE TABLE "StreamPosition" (
    "source" TEXT NOT NULL,
    "position" TEXT NOT NULL,
    "savedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "StreamPosition_pkey" PRIMARY KEY ("source")
);
