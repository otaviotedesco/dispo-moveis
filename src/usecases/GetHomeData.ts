import dayjs from "dayjs";
import utc from "dayjs/plugin/utc.js";

import type { WeekDay } from "../generated/prisma/enums.js";
import { prisma } from "../lib/db.js";
import {
  buildConsistencyByDay,
  calculateWorkoutStreak,
  type ConsistencyByDay,
} from "../lib/workout-stats.js";

dayjs.extend(utc);

interface InputDto {
  userId: string;
  date: string;
}

interface TodayWorkoutDayDto {
  workoutPlanId: string;
  id: string;
  name: string;
  isRest: boolean;
  weekDay: WeekDay;
  estimatedDurationInSeconds: number;
  coverImageUrl?: string;
  exercisesCount: number;
}

interface OutputDto {
  activeWorkoutPlanId: string | null;
  todayWorkoutDay: TodayWorkoutDayDto | null;
  workoutStreak: number;
  consistencyByDay: Record<string, ConsistencyByDay>;
}

const weekDays: WeekDay[] = [
  "SUNDAY",
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
];

export class GetHomeData {
  async execute(dto: InputDto): Promise<OutputDto> {
    const referenceDate = dayjs.utc(dto.date);
    const weekStart = referenceDate.startOf("week");
    const weekEnd = referenceDate.endOf("week");
    const weekDay = weekDays[referenceDate.day()];

    const weekDates = Array.from({ length: 7 }, (_, index) =>
      weekStart.add(index, "day").format("YYYY-MM-DD"),
    );

    const workoutPlan = await prisma.workoutPlan.findFirst({
      where: {
        userId: dto.userId,
        isActive: true,
      },
      include: {
        workoutDays: {
          include: {
            _count: {
              select: {
                exercises: true,
              },
            },
          },
        },
      },
    });

    let todayWorkoutDay: TodayWorkoutDayDto | null = null;

    if (workoutPlan) {
      const workoutDay = workoutPlan.workoutDays.find(
        (day) => day.weekDay === weekDay,
      );

      if (workoutDay) {
        todayWorkoutDay = {
          workoutPlanId: workoutPlan.id,
          id: workoutDay.id,
          name: workoutDay.name,
          isRest: workoutDay.isRest,
          weekDay: workoutDay.weekDay,
          estimatedDurationInSeconds: workoutDay.estimatedDurationInSeconds,
          coverImageUrl: workoutDay.coverImageUrl ?? undefined,
          exercisesCount: workoutDay._count.exercises,
        };
      }
    }

    const workoutSessions = await prisma.workoutSession.findMany({
      where: {
        userId: dto.userId,
        startedAt: {
          gte: weekStart.toDate(),
          lte: weekEnd.toDate(),
        },
      },
      select: {
        startedAt: true,
        completedAt: true,
      },
    });

    const consistencyByDay = buildConsistencyByDay(workoutSessions, weekDates);

    return {
      activeWorkoutPlanId: workoutPlan?.id ?? null,
      todayWorkoutDay,
      workoutStreak: calculateWorkoutStreak(consistencyByDay, weekDates),
      consistencyByDay,
    };
  }
}
