import dayjs from "dayjs";
import utc from "dayjs/plugin/utc.js";

dayjs.extend(utc);

export interface WorkoutSessionActivity {
  startedAt: Date;
  completedAt: Date | null;
}

export interface ConsistencyByDay {
  workoutDayCompleted: boolean;
  workoutDayStarted: boolean;
}

export const buildConsistencyByDay = (
  sessions: WorkoutSessionActivity[],
  dates: string[] = [],
): Record<string, ConsistencyByDay> => {
  const consistencyByDay: Record<string, ConsistencyByDay> = {};

  for (const date of dates) {
    consistencyByDay[date] = {
      workoutDayCompleted: false,
      workoutDayStarted: false,
    };
  }

  for (const session of sessions) {
    const dateKey = dayjs.utc(session.startedAt).format("YYYY-MM-DD");
    const consistency = consistencyByDay[dateKey] ?? {
      workoutDayCompleted: false,
      workoutDayStarted: false,
    };

    consistency.workoutDayStarted = true;

    if (session.completedAt) {
      consistency.workoutDayCompleted = true;
    }

    consistencyByDay[dateKey] = consistency;
  }

  return consistencyByDay;
};

export const calculateWorkoutStreak = (
  consistencyByDay: Record<string, ConsistencyByDay>,
  dates: string[],
): number => {
  let workoutStreak = 0;
  let currentStreak = 0;

  for (const date of dates) {
    if (consistencyByDay[date]?.workoutDayCompleted) {
      currentStreak += 1;
      workoutStreak = Math.max(workoutStreak, currentStreak);
    } else {
      currentStreak = 0;
    }
  }

  return workoutStreak;
};
