-- The belt gets a place every second instead of every two. The minutes that are already stored keep their old numbers.
ALTER TABLE "BeltMinute" ADD COLUMN "slotSeconds" INTEGER NOT NULL DEFAULT 2;
