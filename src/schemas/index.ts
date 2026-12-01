import z from "zod/v4";

import { WeekDay } from "../generated/prisma/enums.js";

export const ErrorSchema = z.object({
  error: z.string(),
  code: z.string(),
});

export const WorkoutExerciseSchema = z.object({
  id: z.uuid(),
  name: z.string().min(1),
  order: z.number().int().nonnegative(),
  sets: z.number().int().positive(),
  reps: z.number().int().positive(),
  restTimeInSeconds: z.number().int().nonnegative(),
});

export const CreateWorkoutExerciseSchema = WorkoutExerciseSchema.omit({
  id: true,
});

export const WorkoutDaySchema = z.object({
  id: z.uuid(),
  name: z.string().min(1),
  weekDay: z.enum(WeekDay),
  isRest: z.boolean(),
  coverImageUrl: z.string().optional(),
  estimatedDurationInSeconds: z.number().int().nonnegative(),
  exercises: z.array(WorkoutExerciseSchema),
});

export const CreateWorkoutDaySchema = z.object({
  name: z.string().min(1),
  weekDay: z.enum(WeekDay),
  isRest: z.boolean().default(false),
  coverImageUrl: z.string().optional(),
  estimatedDurationInSeconds: z.number().int().nonnegative().default(0),
  exercises: z.array(CreateWorkoutExerciseSchema).default([]),
});

export const CreateWorkoutPlanSchema = z.object({
  name: z.string().min(1),
  workoutDays: z.array(CreateWorkoutDaySchema).min(1),
});

export const WorkoutPlanSchema = z.object({
  id: z.uuid(),
  name: z.string().min(1),
  isActive: z.boolean(),
  workoutDays: z.array(WorkoutDaySchema),
});

export const WorkoutSessionParamsSchema = z.object({
  workoutPlanId: z.uuid(),
  workoutDayId: z.uuid(),
});

export const WorkoutSessionResponseSchema = z.object({
  userWorkoutSessionId: z.uuid(),
});

export const CompleteWorkoutSessionParamsSchema = z.object({
  workoutPlanId: z.uuid(),
  workoutDayId: z.uuid(),
  sessionId: z.uuid(),
});

export const CompleteWorkoutSessionBodySchema = z.object({
  completedAt: z.iso.datetime(),
});

export const CompletedWorkoutSessionSchema = z.object({
  id: z.uuid(),
  completedAt: z.iso.datetime(),
  startedAt: z.iso.datetime(),
});

export const GetHomeParamsSchema = z.object({
  date: z.iso.date(),
});

export const HomeWorkoutDaySchema = z.object({
  workoutPlanId: z.uuid(),
  id: z.uuid(),
  name: z.string().min(1),
  isRest: z.boolean(),
  weekDay: z.enum(WeekDay),
  estimatedDurationInSeconds: z.number().int().nonnegative(),
  coverImageUrl: z.string().optional(),
  exercisesCount: z.number().int().nonnegative(),
});

export const ConsistencyByDaySchema = z.record(
  z.iso.date(),
  z.object({
    workoutDayCompleted: z.boolean(),
    workoutDayStarted: z.boolean(),
  }),
);

export const HomeResponseSchema = z.object({
  activeWorkoutPlanId: z.uuid().nullable(),
  todayWorkoutDay: HomeWorkoutDaySchema.nullable(),
  workoutStreak: z.number().int().nonnegative(),
  consistencyByDay: ConsistencyByDaySchema,
});

export const GetWorkoutPlanParamsSchema = z.object({
  id: z.uuid(),
});

export const WorkoutPlanDaySchema = z.object({
  id: z.uuid(),
  weekDay: z.enum(WeekDay),
  name: z.string().min(1),
  isRest: z.boolean(),
  coverImageUrl: z.string().optional(),
  estimatedDurationInSeconds: z.number().int().nonnegative(),
  exercisesCount: z.number().int().nonnegative(),
});

export const WorkoutPlanDetailsSchema = z.object({
  id: z.uuid(),
  name: z.string().min(1),
  workoutDays: z.array(WorkoutPlanDaySchema),
});

export const WorkoutDayExerciseSchema = z.object({
  id: z.uuid(),
  workoutDayId: z.uuid(),
  name: z.string().min(1),
  order: z.number().int().nonnegative(),
  sets: z.number().int().positive(),
  reps: z.number().int().positive(),
  restTimeInSeconds: z.number().int().nonnegative(),
});

export const WorkoutDaySessionSchema = z.object({
  id: z.uuid(),
  workoutDayId: z.uuid(),
  startedAt: z.iso.datetime().optional(),
  completedAt: z.iso.datetime().optional(),
});

export const WorkoutDayDetailsSchema = z.object({
  id: z.uuid(),
  name: z.string().min(1),
  isRest: z.boolean(),
  coverImageUrl: z.string().optional(),
  estimatedDurationInSeconds: z.number().int().nonnegative(),
  exercises: z.array(WorkoutDayExerciseSchema),
  weekDay: z.enum(WeekDay),
  sessions: z.array(WorkoutDaySessionSchema),
});

export const GetStatsQuerySchema = z.object({
  from: z.iso.date(),
  to: z.iso.date(),
});

export const StatsConsistencyByDaySchema = z.record(
  z.iso.date(),
  z.object({
    workoutDayCompleted: z.boolean(),
    workoutDayStarted: z.boolean(),
  }),
);

export const StatsResponseSchema = z.object({
  workoutStreak: z.number().int().nonnegative(),
  consistencyByDay: StatsConsistencyByDaySchema,
  completedWorkoutsCount: z.number().int().nonnegative(),
  conclusionRate: z.number().min(0).max(1),
  totalTimeInSeconds: z.number(),
});

export const UserTrainDataSchema = z.object({
  userId: z.string().min(1),
  weightInGrams: z.number().int().positive(),
  heightInCentimeters: z.number().int().positive(),
  age: z.number().int().positive(),
  bodyFatPercentage: z.number().min(0).max(1),
});

export const MeResponseSchema = UserTrainDataSchema.extend({
  userName: z.string().min(1),
}).nullable();

export const AiMessagePartSchema = z.looseObject({
  type: z.string().min(1),
});

export const AiMessageSchema = z.object({
  id: z.string().min(1),
  role: z.enum(["system", "user", "assistant"]),
  parts: z.array(AiMessagePartSchema),
});

export const AiChatBodySchema = z.object({
  messages: z.array(AiMessageSchema).min(1),
});
