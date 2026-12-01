-- CreateTable
CREATE TABLE "UserTrainData" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "weightInGrams" INTEGER NOT NULL,
    "heightInCentimeters" INTEGER NOT NULL,
    "age" INTEGER NOT NULL,
    "bodyFatPercentage" DOUBLE PRECISION NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserTrainData_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "UserTrainData_userId_key" ON "UserTrainData"("userId");

-- AddForeignKey
ALTER TABLE "UserTrainData" ADD CONSTRAINT "UserTrainData_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
