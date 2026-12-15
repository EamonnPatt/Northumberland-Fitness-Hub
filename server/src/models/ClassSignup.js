import crypto from "node:crypto";
import { pool } from "../db.js";

export class SignupValidationError extends Error {
  status = 422;
}

const trimmed = (value) => (value == null ? "" : String(value).trim());

function rowToSignup(row) {
  return {
    _id: row.id,
    sessionId: row.session_id,
    name: row.name,
    phone: row.phone,
    email: row.email,
    createdAt: row.created_at,
  };
}

export function validateSignup(input) {
  const name = trimmed(input.name).replace(/\s+/g, " ");
  const phone = trimmed(input.phone);
  const email = trimmed(input.email).toLowerCase();
  if (!name) throw new SignupValidationError("Please enter your name.");
  if (name.length > 120) throw new SignupValidationError("Name is too long.");
  if (!phone || phone.replace(/\D/g, "").length < 7 || phone.length > 40) {
    throw new SignupValidationError("Please enter a valid phone number.");
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 255) {
    throw new SignupValidationError("Please enter a valid email address.");
  }
  return { name, phone, email };
}

// Signing up twice with the same email for the same class keeps the first
// sign-up (so the head count stays right) and reports it as already done.
export async function createSignup(sessionId, input) {
  const { name, phone, email } = validateSignup(input);
  const [existing] = await pool.query("SELECT * FROM class_signups WHERE session_id = ? AND email = ?", [sessionId, email]);
  if (existing[0]) return { signup: rowToSignup(existing[0]), alreadySignedUp: true };

  const row = {
    id: crypto.randomBytes(12).toString("hex"),
    session_id: sessionId,
    name,
    phone,
    email,
    created_at: new Date(),
  };
  try {
    await pool.query("INSERT INTO class_signups SET ?", [row]);
  } catch (err) {
    // Two submissions racing past the check above.
    if (err.code === "ER_DUP_ENTRY") return createSignup(sessionId, input);
    throw err;
  }
  return { signup: rowToSignup(row), alreadySignedUp: false };
}

export async function countSignups() {
  const [rows] = await pool.query("SELECT session_id, COUNT(*) AS total FROM class_signups GROUP BY session_id");
  return Object.fromEntries(rows.map((row) => [row.session_id, Number(row.total)]));
}

export async function listSignups() {
  const [rows] = await pool.query("SELECT * FROM class_signups ORDER BY created_at ASC");
  return rows.map(rowToSignup);
}

export async function deleteSignup(id) {
  const [result] = await pool.query("DELETE FROM class_signups WHERE id = ?", [String(id)]);
  return result.affectedRows > 0;
}
