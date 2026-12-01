import dayjs from "dayjs";
import utc from "dayjs/plugin/utc.js";

import { prisma } from "../lib/db.js";
import {
  buildConsistencyByDay,
  calculateWorkoutStreak,
  type ConsistencyByDay,
} from "../lib/workout-stats.js";

dayjs.extend(utc);

interface InputDto {
  userId: string;
  from: string;
  to: string;
}

interface OutputDto {
  workoutStreak: number;
  consistencyByDay: Record<string, ConsistencyByDay>;
  completedWorkoutsCount: number;
  conclusionRate: number;
  totalTimeInSeconds: number;
}

export class GetStats {
  async execute(dto: InputDto): Promise<OutputDto> {
    const startDate = dayjs.utc(dto.from).startOf("day");
    const endDate = dayjs.utc(dto.to).endOf("day");

    const workoutSessions = await prisma.workoutSession.findMany({
      where: {
        userId: dto.userId,
        startedAt: {
          gte: startDate.toDate(),
          lte: endDate.toDate(),
        },
      },
      select: {
        startedAt: true,
        completedAt: true,
      },
    });

    const consistencyByDay = buildConsistencyByDay(workoutSessions);

    const dates = Array.from(
      { length: Math.max(endDate.diff(startDate, "day") + 1, 0) },
      (_, index) => startDate.add(index, "day").format("YYYY-MM-DD"),
    );

    const completedWorkoutsCount = workoutSessions.filter(
      (session) => session.completedAt !== null,
    ).length;

    const totalTimeInSeconds = workoutSessions.reduce((total, session) => {
      if (!session.completedAt) {
        return total;
      }

      return (
        total +
        (session.completedAt.getTime() - session.startedAt.getTime()) / 1000
      );
    }, 0);

    return {
      workoutStreak: calculateWorkoutStreak(consistencyByDay, dates),
      consistencyByDay,
      completedWorkoutsCount,
      conclusionRate:
        workoutSessions.length === 0
          ? 0
          : completedWorkoutsCount / workoutSessions.length,
      totalTimeInSeconds,
    };
  }
}
