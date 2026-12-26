import bcrypt from 'bcrypt';
import { env } from '../config/env.js';

const ROUNDS = env.NODE_ENV === 'test' ? 4 : 12;
/** Compared against when the email is unknown, so both cases take the same time. */
const decoy = bcrypt.hash('no-such-user', ROUNDS);

export const hashPassword = (password: string) => bcrypt.hash(password, ROUNDS);
export const checkPassword = async (password: string, hash: string | null | undefined) =>
  (await bcrypt.compare(password, hash ?? (await decoy))) && Boolean(hash);
