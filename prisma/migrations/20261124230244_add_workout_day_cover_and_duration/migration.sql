-- AlterTable
ALTER TABLE "WorkoutDay" ADD COLUMN     "coverImageUrl" TEXT,
ADD COLUMN     "estimatedDurationInSeconds" INTEGER NOT NULL DEFAULT 0;
