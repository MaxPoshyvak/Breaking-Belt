-- AlterTable
ALTER TABLE "LineMachine" ADD COLUMN     "state" JSONB NOT NULL DEFAULT '{}';

-- AlterTable
ALTER TABLE "Stack" DROP CONSTRAINT "Stack_pkey",
ADD COLUMN     "scanned" BOOLEAN NOT NULL DEFAULT false,
ADD CONSTRAINT "Stack_pkey" PRIMARY KEY ("factoryId", "type", "scanned", "packed");
