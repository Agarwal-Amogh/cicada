/** The bits of an expo-file-system `File` the check needs (kept small so Jest can fake it). */
export type HashableFile = { exists: boolean; digest(algorithm: 'SHA-256'): Promise<string> };

/**
 * True only when the model file exists and its SHA-256 matches the pinned value.
 * An integrity check against a corrupt or swapped file; never throws.
 */
export async function isModelFileTrusted(file: HashableFile, pinnedSha256: string): Promise<boolean> {
  if (!pinnedSha256 || !file.exists) return false;
  try {
    return (await file.digest('SHA-256')).toLowerCase() === pinnedSha256.toLowerCase();
  } catch {
    return false;
  }
}
