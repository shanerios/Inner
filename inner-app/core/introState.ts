import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Where a person is with the 48-second introduction, kept on the device. A status only, never anything they said or heard.
 * Separate from the Induction's own key so hearing one never changes the other's offer.
 */
export const INTRO_STATE_KEY = 'inner.intro.v1';

/**
 * Ordered by how far along: a later status is never replaced by an earlier one.
 * - skipped: they saw the offer and chose not to listen;
 * - started: audio began;
 * - completed: they heard it to the end.
 */
export type IntroStatus = 'none' | 'skipped' | 'started' | 'completed';
export type IntroEntry = 'new' | 'returning';

export type IntroState = { status: IntroStatus; entry: IntroEntry | null };

const RANK: Record<IntroStatus, number> = { none: 0, skipped: 1, started: 2, completed: 3 };

export const EMPTY_INTRO_STATE: IntroState = { status: 'none', entry: null };

function parse(raw: string | null): IntroState {
  if (!raw) return EMPTY_INTRO_STATE;
  try {
    const value = JSON.parse(raw);
    const status: IntroStatus = typeof value?.status === 'string' && value.status in RANK ? value.status : 'none';
    const entry: IntroEntry | null = value?.entry === 'new' || value?.entry === 'returning' ? value.entry : null;
    return { status, entry };
  } catch {
    return EMPTY_INTRO_STATE;
  }
}

export async function getIntroState(): Promise<IntroState> {
  try {
    return parse(await AsyncStorage.getItem(INTRO_STATE_KEY));
  } catch {
    return EMPTY_INTRO_STATE;
  }
}

async function save(state: IntroState): Promise<IntroState> {
  try {
    await AsyncStorage.setItem(INTRO_STATE_KEY, JSON.stringify(state));
  } catch {
    // Non-fatal: the offer simply appears again next time.
  }
  return state;
}

/** Moves the status forward. An earlier status than the current one changes nothing. */
export async function advanceIntroStatus(next: IntroStatus): Promise<IntroState> {
  const current = await getIntroState();
  if (RANK[next] <= RANK[current.status]) return current;
  return save({ ...current, status: next });
}

/** Records how the introduction was first offered. Only the first call counts. */
export async function recordIntroEntry(entry: IntroEntry): Promise<IntroState> {
  const current = await getIntroState();
  if (current.entry) return current;
  return save({ ...current, entry });
}

/** The introduction is offered only until it is answered: skipped, begun or finished all end the offer. */
export function introOffered(state: IntroState): boolean {
  return state.status === 'none';
}
