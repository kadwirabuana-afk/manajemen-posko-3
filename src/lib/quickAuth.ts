// Digest SHA-256 terverifikasi untuk akun masuk verifikasi petugas sederhana
const EXPECTED_QUICK_USERNAME_HASH =
  '04f8996da763b7a969b1028ee3007569eaf3a635486ddab211d512c85b9df8fb';
const EXPECTED_QUICK_PASSCODE_HASH =
  '481f6cc0511143ccdd7e2d1b1b94faf0a700a8b49cd13922a70b5ae28acaa8c5';

async function sha256Hex(input: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function verifyQuickVerificationCredentials(
  username: string,
  passcode: string
): Promise<boolean> {
  const normalizedUser = username.trim().toLowerCase();
  const normalizedPass = passcode.trim();
  if (!normalizedUser || !normalizedPass) return false;
  const [userHash, passHash] = await Promise.all([
    sha256Hex(normalizedUser),
    sha256Hex(normalizedPass),
  ]);
  return (
    userHash === EXPECTED_QUICK_USERNAME_HASH &&
    passHash === EXPECTED_QUICK_PASSCODE_HASH
  );
}
