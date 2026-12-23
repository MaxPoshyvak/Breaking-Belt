-- Rare boxes on the wall of the museum, and the address of its public page. Only adds, nothing that exists changes.
ALTER TABLE "Factory" ADD COLUMN "museumKey" TEXT;
CREATE UNIQUE INDEX "Factory_museumKey_key" ON "Factory"("museumKey");

CREATE TABLE "MuseumItem" (
    "factoryId" UUID NOT NULL,
    "eventId" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "caughtAt" TIMESTAMPTZ(3) NOT NULL,
    "hungAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MuseumItem_pkey" PRIMARY KEY ("factoryId", "eventId")
);
ALTER TABLE "MuseumItem" ADD CONSTRAINT "MuseumItem_factoryId_fkey" FOREIGN KEY ("factoryId") REFERENCES "Factory"("id") ON DELETE CASCADE ON UPDATE CASCADE;
