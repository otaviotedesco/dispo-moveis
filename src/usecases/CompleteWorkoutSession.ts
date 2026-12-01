import {
  NotFoundError,
  SessionAlreadyCompletedError,
} from "../errors/index.js";
import { prisma } from "../lib/db.js";

interface InputDto {
  userId: string;
  workoutPlanId: string;
  workoutDayId: string;
  sessionId: string;
  completedAt: string;
}

interface OutputDto {
  id: string;
  completedAt: string;
  startedAt: string;
}

export class CompleteWorkoutSession {
  async execute(dto: InputDto): Promise<OutputDto> {
    return prisma.$transaction(async (tx) => {
      const workoutPlan = await tx.workoutPlan.findFirst({
        where: {
          id: dto.workoutPlanId,
          userId: dto.userId,
        },
      });

      if (!workoutPlan) {
        throw new NotFoundError("Workout plan not found");
      }

      const workoutDay = await tx.workoutDay.findFirst({
        where: {
          id: dto.workoutDayId,
          workoutPlanId: dto.workoutPlanId,
        },
      });

      if (!workoutDay) {
        throw new NotFoundError("Workout day not found");
      }

      const workoutSession = await tx.workoutSession.findFirst({
        where: {
          id: dto.sessionId,
          userId: dto.userId,
          workoutPlanId: dto.workoutPlanId,
          workoutDayId: dto.workoutDayId,
        },
      });

      if (!workoutSession) {
        throw new NotFoundError("Workout session not found");
      }

      if (workoutSession.completedAt) {
        throw new SessionAlreadyCompletedError(
          "Workout session is already completed",
        );
      }

      const completedAt = new Date(dto.completedAt);

      const completedWorkoutSession = await tx.workoutSession.update({
        where: {
          id: workoutSession.id,
        },
        data: {
          completedAt,
        },
      });

      return {
        id: completedWorkoutSession.id,
        completedAt: completedAt.toISOString(),
        startedAt: completedWorkoutSession.startedAt.toISOString(),
      };
    });
  }
}
