import { z } from 'zod';

export const createChannelSchema = z.object({
  input: z
    .string()
    .trim()
    .min(2, 'Enter a YouTube @handle, Channel ID (UC...), or Channel URL'),
  nicheTag: z.string().trim().min(1).max(40).default('Creator Channel'),
  dailyUploadTarget: z.coerce.number().int().min(1).max(50).default(1),
  targetUploadTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Use 24h HH:mm format (e.g. 18:00)')
    .default('18:00'),
  timezone: z.string().trim().min(2).default('Asia/Kolkata'),
});

export const updateChannelSchema = z.object({
  nicheTag: z.string().trim().min(1).max(40).optional(),
  dailyUploadTarget: z.coerce.number().int().min(1).max(50).optional(),
  targetUploadTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Use 24h HH:mm format')
    .optional(),
  timezone: z.string().trim().min(2).optional(),
  isActive: z.boolean().optional(),
});

export const updateSettingsSchema = z.object({
  autoSyncIntervalMinutes: z.coerce.number().int().min(5).max(360).optional(),
  defaultTimezone: z.string().trim().min(2).optional(),
  soundAlertsEnabled: z.boolean().optional(),
  browserNotificationsEnabled: z.boolean().optional(),
});
