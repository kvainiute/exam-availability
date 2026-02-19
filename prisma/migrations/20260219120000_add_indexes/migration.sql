-- CreateIndex
CREATE INDEX "Participant_courseId_idx" ON "Participant"("courseId");

-- CreateIndex
CREATE INDEX "UnavailableEntry_participantId_idx" ON "UnavailableEntry"("participantId");
