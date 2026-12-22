-- CreateTable
CREATE TABLE "Event" (
    "id" SERIAL NOT NULL,
    "type" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "occurredAt" TIMESTAMPTZ(3) NOT NULL,
    "meta" JSONB NOT NULL,
    "storyKey" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Event_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BeltMinute" (
    "minute" TIMESTAMPTZ(3) NOT NULL,
    "boxes" JSONB NOT NULL,

    CONSTRAINT "BeltMinute_pkey" PRIMARY KEY ("minute")
);

-- CreateTable
CREATE TABLE "TypeDayCount" (
    "type" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "count" INTEGER NOT NULL,

    CONSTRAINT "TypeDayCount_pkey" PRIMARY KEY ("type","day")
);

-- CreateIndex
CREATE UNIQUE INDEX "Event_storyKey_key" ON "Event"("storyKey");

-- CreateIndex
CREATE INDEX "Event_createdAt_idx" ON "Event"("createdAt");
