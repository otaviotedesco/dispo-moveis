import {
  NotFoundError,
  SessionAlreadyStartedError,
  WorkoutPlanNotActiveError,
} from "../errors/index.js";
import { prisma } from "../lib/db.js";

interface InputDto {
  userId: string;
  workoutPlanId: string;
  workoutDayId: string;
}

interface OutputDto {
  userWorkoutSessionId: string;
}

export class StartWorkoutSession {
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

      if (!workoutPlan.isActive) {
        throw new WorkoutPlanNotActiveError("Workout plan is not active");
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

      const openSession = await tx.workoutSession.findFirst({
        where: {
          userId: dto.userId,
          workoutDayId: dto.workoutDayId,
          completedAt: null,
        },
      });

      if (openSession) {
        throw new SessionAlreadyStartedError(
          "A workout session is already in progress for this workout day",
        );
      }

      const workoutSession = await tx.workoutSession.create({
        data: {
          userId: dto.userId,
          workoutPlanId: dto.workoutPlanId,
          workoutDayId: dto.workoutDayId,
        },
      });

      return {
        userWorkoutSessionId: workoutSession.id,
      };
    });
  }
}
