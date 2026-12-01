import dayjs from "dayjs";

import { WeekDay } from "../src/generated/prisma/enums.js";
import { prisma } from "../src/lib/db.js";
import { CreateWorkoutPlan } from "../src/usecases/CreateWorkoutPlan.js";
import { UpsertUserTrainData } from "../src/usecases/UpsertUserTrainData.js";

const UPPER_COVER =
  "https://gw8hy3fdcv.ufs.sh/f/ccoBDpLoAPCO3y8pQ6GBg8iqe9pP2JrHjwd1nfKtVSQskI0v";
const LOWER_COVER =
  "https://gw8hy3fdcv.ufs.sh/f/ccoBDpLoAPCOgCHaUgNGronCvXmSzAMs1N3KgLdE5yHT6Ykj";

const buildExercises = (names: string[]) =>
  names.map((name, index) => ({
    order: index,
    name,
    sets: 3,
    reps: 12,
    restTimeInSeconds: 60,
  }));

const upperExercises = buildExercises([
  "Supino Inclinado",
  "Remada Curvada",
  "Desenvolvimento com Halteres",
  "Rosca Direta",
  "Tríceps Corda",
]);

const lowerExercises = buildExercises([
  "Agachamento Livre",
  "Leg Press",
  "Cadeira Extensora",
  "Mesa Flexora",
  "Panturrilha em Pé",
]);

const buildWorkoutDay = (weekDay: WeekDay, kind: "upper" | "lower" | "rest") => {
  if (kind === "rest") {
    return {
      name: "Descanso",
      weekDay,
      isRest: true,
      estimatedDurationInSeconds: 0,
      coverImageUrl: UPPER_COVER,
      exercises: [],
    };
  }

  return {
    name: kind === "upper" ? "Superiores" : "Inferiores",
    weekDay,
    isRest: false,
    estimatedDurationInSeconds: 2700,
    coverImageUrl: kind === "upper" ? UPPER_COVER : LOWER_COVER,
    exercises: kind === "upper" ? upperExercises : lowerExercises,
  };
};

const seedTestUser = async () => {
  const email = process.argv[2];

  if (!email) {
    throw new Error("Usage: tsx scripts/seed-test-user.ts <email>");
  }

  const user = await prisma.user.findUniqueOrThrow({ where: { email } });

  await new UpsertUserTrainData().execute({
    userId: user.id,
    weightInGrams: 78500,
    heightInCentimeters: 178,
    age: 26,
    bodyFatPercentage: 0.14,
  });

  const workoutPlan = await new CreateWorkoutPlan().execute({
    userId: user.id,
    name: "Hipertrofia & Força",
    workoutDays: [
      buildWorkoutDay(WeekDay.MONDAY, "lower"),
      buildWorkoutDay(WeekDay.TUESDAY, "upper"),
      buildWorkoutDay(WeekDay.WEDNESDAY, "rest"),
      buildWorkoutDay(WeekDay.THURSDAY, "lower"),
      buildWorkoutDay(WeekDay.FRIDAY, "upper"),
      buildWorkoutDay(WeekDay.SATURDAY, "rest"),
      buildWorkoutDay(WeekDay.SUNDAY, "rest"),
    ],
  });

  const mondayWorkoutDay = await prisma.workoutDay.findFirstOrThrow({
    where: { workoutPlanId: workoutPlan.id, weekDay: WeekDay.MONDAY },
  });
  const yesterday = dayjs().subtract(1, "day").hour(12);

  await prisma.workoutSession.create({
    data: {
      userId: user.id,
      workoutPlanId: workoutPlan.id,
      workoutDayId: mondayWorkoutDay.id,
      startedAt: yesterday.toDate(),
      completedAt: yesterday.add(45, "minute").toDate(),
    },
  });

  console.log(`Seeded user ${user.id} with plan ${workoutPlan.id}`);
};

await seedTestUser();
await prisma.$disconnect();
