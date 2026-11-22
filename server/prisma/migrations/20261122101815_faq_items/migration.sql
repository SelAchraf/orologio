-- CreateTable
CREATE TABLE "faq_items" (
    "id" TEXT NOT NULL,
    "questionFr" TEXT NOT NULL,
    "questionAr" TEXT NOT NULL,
    "answerFr" TEXT NOT NULL,
    "answerAr" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isPublished" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "faq_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "faq_items_sortOrder_idx" ON "faq_items"("sortOrder");
