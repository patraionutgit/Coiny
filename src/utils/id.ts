import { randomUUID } from 'expo-crypto';

/** New UUID v4 for a row id. */
export function newId(): string {
  return randomUUID();
}

/** UTC timestamp for created_at / updated_at / deleted_at. */
export function nowUtc(): string {
  return new Date().toISOString();
}
