export const TRAINING_PERMISSIONS = {
  MANAGE_TRAINING: 'MANAGE_TRAINING',
} as const;

export type TrainingPermission = (typeof TRAINING_PERMISSIONS)[keyof typeof TRAINING_PERMISSIONS];

export const ALL_TRAINING_PERMISSIONS: TrainingPermission[] = Object.values(TRAINING_PERMISSIONS);
