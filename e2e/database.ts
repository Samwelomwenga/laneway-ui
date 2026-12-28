import { randomUUID } from "node:crypto"
import { expect } from "@playwright/test"
import pg from "pg"
import { DAILY_EXPORTS } from "../src/lib/auth/export-copy"
import { DATABASE_URL } from "./stack"

/** The laneway-api `MessageType` names whose emails carry a link, stored as strings in `"Deliveries"."Type"`. */
type EmailType = "VerifyEmail" | "ResetPassword" | "ConfirmEmailChange" | "EmailChanged" | "ConfirmDeletion"

const pool = new pg.Pool({ connectionString: DATABASE_URL, max: 2, allowExitOnIdle: true })

export async function markVerified(email: string): Promise<void> {
  const { rowCount } = await pool.query(`UPDATE "Users" SET "Verified" = true WHERE "Email" = $1`, [email])
  expect(rowCount, `no user signs in with ${email}`).toBe(1)
}

export async function linkGoogle(email: string): Promise<void> {
  const { rowCount } = await pool.query(
    `INSERT INTO "ExternalLogins" ("Id", "UserId", "Provider", "Subject", "LinkedAt")
     SELECT gen_random_uuid(), u."Id", 'Google', $2, now() FROM "Users" u WHERE u."Email" = $1`,
    [email, `e2e-${randomUUID()}`],
  )
  expect(rowCount, `no user signs in with ${email}`).toBe(1)
}

export async function removePassword(email: string): Promise<void> {
  const { rowCount } = await pool.query(`UPDATE "Users" SET "PasswordHash" = NULL WHERE "Email" = $1`, [email])
  expect(rowCount, `no user signs in with ${email}`).toBe(1)
}

/** laneway-api takes `GoogleConfirmedAt` for 5 minutes, and one action spends it. */
export async function confirmWithGoogle(email: string): Promise<void> {
  const { rowCount } = await pool.query(
    `UPDATE "Sessions" s SET "GoogleConfirmedAt" = now() FROM "Users" u
     WHERE u."Id" = s."UserId" AND u."Email" = $1 AND s."EndedAt" IS NULL`,
    [email],
  )
  expect(rowCount, `${email} needs exactly one live session to confirm`).toBe(1)
}

export async function endSessionsForUndoneEmailChange(email: string): Promise<void> {
  const { rowCount } = await pool.query(
    `UPDATE "Sessions" s SET "EndedAt" = now(), "EndReason" = 'EmailChangeUndone' FROM "Users" u
     WHERE u."Id" = s."UserId" AND u."Email" = $1 AND s."EndedAt" IS NULL`,
    [email],
  )
  expect(rowCount, `${email} has no live session to end`).toBeGreaterThan(0)
}

// The plain token stays in "Secret" only while a send is pending. compose.e2e.yaml makes Brevo
// unreachable, so every send retries and the token stays readable for about 12 minutes.
export async function emailToken(address: string, type: EmailType): Promise<string> {
  let token = ""
  await expect.poll(async () => {
    const { rows } = await pool.query<{ Secret: string }>(
      `SELECT d."Secret" FROM "Deliveries" d LEFT JOIN "Users" u ON u."Id" = d."UserId"
       WHERE coalesce(d."Address", u."Email") = $1 AND d."Type" = $2 AND d."Status" = 'Pending' AND d."Secret" IS NOT NULL
       ORDER BY d."CreatedAt" DESC LIMIT 1`,
      [address, type],
    )
    token = rows[0]?.Secret ?? ""
    return token
  }, { message: `no pending ${type} email to ${address}` }).not.toBe("")
  return token
}

// An invitee has no user row, so this matches the delivery's own address instead of joining "Users".
export async function inviteUnsubscribeToken(address: string): Promise<string> {
  let token = ""
  await expect.poll(async () => {
    const { rows } = await pool.query<{ Secret: string }>(
      `SELECT "Secret" FROM "Deliveries"
       WHERE "Address" = $1 AND "Type" = 'InviteSent' AND "Status" = 'Pending' AND "Secret" IS NOT NULL
       ORDER BY "CreatedAt" DESC LIMIT 1`,
      [address],
    )
    token = rows[0]?.Secret ?? ""
    return token
  }, { message: `no pending invite email to ${address}` }).not.toBe("")
  return token
}

export async function spendExportStarts(email: string): Promise<void> {
  const { rowCount } = await pool.query(
    `INSERT INTO "ExportRecords" ("Id", "UserId", "StartedAt", "FormatVersion")
     SELECT gen_random_uuid(), u."Id", now() - interval '1 hour', 1 FROM "Users" u, generate_series(1, $2::int) WHERE u."Email" = $1`,
    [email, DAILY_EXPORTS],
  )
  expect(rowCount, `no user signs in with ${email}`).toBe(DAILY_EXPORTS)
}

export async function moveAcceptanceTo(email: string, termsVersion: string): Promise<void> {
  const { rowCount } = await pool.query(
    `UPDATE "TermsAcceptances" a SET "TermsVersion" = $2 FROM "Users" u WHERE u."Id" = a."UserId" AND u."Email" = $1`,
    [email, termsVersion],
  )
  expect(rowCount, `${email} has no terms acceptance to move`).toBe(1)
}

export async function acceptedVersions(email: string): Promise<{ terms: string, privacyPolicy: string }> {
  const { rows } = await pool.query<{ terms: string, privacyPolicy: string }>(
    `SELECT a."TermsVersion"::text AS terms, a."PrivacyPolicyVersion"::text AS "privacyPolicy"
     FROM "TermsAcceptances" a JOIN "Users" u ON u."Id" = a."UserId" WHERE u."Email" = $1`,
    [email],
  )
  expect(rows, `${email} has no terms acceptance`).toHaveLength(1)
  return rows[0]!
}
