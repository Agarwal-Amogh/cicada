// The + in the dock is shared by Journal and Habits. On Habits it asks the
// page to add a habit; this is the one-line channel between them.
type Listener = () => void;
const listeners = new Set<Listener>();

/** Asks the Habits page to open its "new habit" sheet. */
export function requestAddHabit() {
  listeners.forEach((l) => l());
}

/** Listens for the + on Habits. Returns the unsubscribe. */
export function onAddHabitRequest(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
