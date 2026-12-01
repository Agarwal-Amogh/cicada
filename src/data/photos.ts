import { Directory, File, Paths } from 'expo-file-system';

// Photos in an entry (Decision 0013: photos, never video). Each entry's
// photos live in their own folder in the app's private storage, named by the
// entry's id, so no database change is needed. They show only inside the
// entry, never on home. Note: unlike the journal itself (SQLCipher), these
// files are not encrypted; Android's app sandbox keeps other apps out.

function folder(entryId: string): Directory {
  return new Directory(Paths.document, 'photos', entryId);
}

/** The photos kept with an entry, oldest first. Empty if none. */
export function listPhotos(entryId: string): string[] {
  const dir = folder(entryId);
  if (!dir.exists) return [];
  return dir
    .list()
    .filter((f): f is File => f instanceof File)
    .map((f) => f.uri)
    .sort();
}

/** Copies picked or captured photos (temporary files) into the entry's folder. */
export async function savePhotos(entryId: string, sourceUris: string[]): Promise<void> {
  if (!sourceUris.length) return;
  const dir = folder(entryId);
  dir.create({ intermediates: true, idempotent: true });
  const stamp = Date.now();
  await Promise.all(
    sourceUris.map((uri, i) => new File(uri).copy(new File(dir, `${stamp}-${String(i).padStart(2, '0')}.jpg`))),
  );
}

/** Removes an entry's photos for good, with the entry. */
export function deletePhotos(entryId: string): void {
  const dir = folder(entryId);
  if (dir.exists) dir.delete();
}

/** Removes one photo from an entry (edited out). */
export function deletePhotoFile(uri: string): void {
  const f = new File(uri);
  if (f.exists) f.delete();
}

/** Removes every entry's photos (used by "erase everything"). */
export function deleteAllPhotos(): void {
  const dir = new Directory(Paths.document, 'photos');
  if (dir.exists) dir.delete();
}
