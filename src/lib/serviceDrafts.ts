/**
 * Unfinished services, kept in this browser as they're typed, so closing the
 * page, a lost connection or a refused save never costs the shop its work.
 */
export const SERVICE_DRAFTS_PREFIX = "pd-service-draft:";

export interface ServiceDraft<Form = unknown> {
  id: string;
  name: string;
  /** False when it's changes to a saved service */
  isNew: boolean;
  /** The saved service the changes were made to, to spot someone else's newer save */
  base: string | null;
  savedAt: number;
  form: Form;
}

const keyOf = (branchId: string, id: string) => `${SERVICE_DRAFTS_PREFIX}${branchId}:${id}`;

const parse = <F,>(raw: string | null): ServiceDraft<F> | null => {
  try {
    const d = raw ? JSON.parse(raw) : null;
    return d?.id && d.form ? d : null;
  } catch {
    return null;
  }
};

export const readDraft = <F,>(branchId: string, id: string): ServiceDraft<F> | null => {
  try {
    return parse<F>(localStorage.getItem(keyOf(branchId, id)));
  } catch {
    return null;
  }
};

export const saveDraft = (branchId: string, draft: Omit<ServiceDraft, "savedAt">) => {
  try {
    localStorage.setItem(keyOf(branchId, draft.id), JSON.stringify({ ...draft, savedAt: Date.now() }));
  } catch {
    // Storage is full or off: the form still works, it just isn't kept
  }
};

export const removeDraft = (branchId: string, id: string) => {
  try {
    localStorage.removeItem(keyOf(branchId, id));
  } catch {
    // Nothing stored to remove
  }
};

/** The branch's drafts, newest first */
export const listDrafts = (branchId: string): ServiceDraft[] => {
  try {
    return Object.keys(localStorage)
      .filter((k) => k.startsWith(`${SERVICE_DRAFTS_PREFIX}${branchId}:`))
      .map((k) => parse(localStorage.getItem(k)))
      .filter((d): d is ServiceDraft => !!d)
      .sort((a, b) => b.savedAt - a.savedAt);
  } catch {
    return [];
  }
};
