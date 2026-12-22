-- CreateTable
CREATE TABLE "TypePrice" (
    "type" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "multiplier" INTEGER NOT NULL,

    CONSTRAINT "TypePrice_pkey" PRIMARY KEY ("type","day")
);

-- CreateTable
CREATE TABLE "User" (
    "id" UUID NOT NULL,
    "isGuest" BOOLEAN NOT NULL DEFAULT true,
    "tokenVersion" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Factory" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "moneyCents" BIGINT NOT NULL,
    "warehouseLevel" INTEGER NOT NULL,
    "truckLevel" INTEGER NOT NULL,
    "truckReadyAt" TIMESTAMPTZ(3) NOT NULL,
    "settledAt" TIMESTAMPTZ(3) NOT NULL,
    "takenSlots" JSONB NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "Factory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Line" (
    "factoryId" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "armLevel" INTEGER NOT NULL,
    "filterLevel" INTEGER NOT NULL,
    "filter" JSONB NOT NULL,
    "armReadyAt" TIMESTAMPTZ(3) NOT NULL,
    "packBuffer" JSONB NOT NULL,

    CONSTRAINT "Line_pkey" PRIMARY KEY ("factoryId","position")
);

-- CreateTable
CREATE TABLE "LineMachine" (
    "factoryId" UUID NOT NULL,
    "line" INTEGER NOT NULL,
    "slot" INTEGER NOT NULL,
    "kind" TEXT NOT NULL,

    CONSTRAINT "LineMachine_pkey" PRIMARY KEY ("factoryId","line","slot")
);

-- CreateTable
CREATE TABLE "Stack" (
    "factoryId" UUID NOT NULL,
    "type" TEXT NOT NULL,
    "packed" BOOLEAN NOT NULL,
    "count" INTEGER NOT NULL,

    CONSTRAINT "Stack_pkey" PRIMARY KEY ("factoryId","type","packed")
);

-- CreateTable
CREATE TABLE "SafeItem" (
    "factoryId" UUID NOT NULL,
    "eventId" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "caughtAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "SafeItem_pkey" PRIMARY KEY ("factoryId","eventId")
);

-- CreateTable
CREATE TABLE "ActionLog" (
    "factoryId" UUID NOT NULL,
    "idempotencyKey" UUID NOT NULL,
    "response" JSONB NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ActionLog_pkey" PRIMARY KEY ("factoryId","idempotencyKey")
);

-- CreateIndex
CREATE UNIQUE INDEX "Factory_userId_key" ON "Factory"("userId");

-- CreateIndex
CREATE INDEX "ActionLog_createdAt_idx" ON "ActionLog"("createdAt");

-- AddForeignKey
ALTER TABLE "Factory" ADD CONSTRAINT "Factory_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Line" ADD CONSTRAINT "Line_factoryId_fkey" FOREIGN KEY ("factoryId") REFERENCES "Factory"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LineMachine" ADD CONSTRAINT "LineMachine_factoryId_fkey" FOREIGN KEY ("factoryId") REFERENCES "Factory"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Stack" ADD CONSTRAINT "Stack_factoryId_fkey" FOREIGN KEY ("factoryId") REFERENCES "Factory"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SafeItem" ADD CONSTRAINT "SafeItem_factoryId_fkey" FOREIGN KEY ("factoryId") REFERENCES "Factory"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActionLog" ADD CONSTRAINT "ActionLog_factoryId_fkey" FOREIGN KEY ("factoryId") REFERENCES "Factory"("id") ON DELETE CASCADE ON UPDATE CASCADE;
