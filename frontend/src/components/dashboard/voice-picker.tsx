"use client";

/**
 * The Voice Library for one employee, laid out the way the reference picker is:
 * a primary-language strip, the selected voice's other languages, a search box
 * with three dropdown filters, and two columns of compact rows - premium and
 * standard - each with its own rate and note.
 *
 * There are no cards here on purpose. A row carries everything a chooser needs
 * (name, gender, what it is best for, the languages it also speaks, a sample
 * control and a rating) in about a third of the height, so a whole catalogue
 * can be compared without scrolling past decoration. The name the provider
 * gives the voice is the row's name everywhere on this screen.
 *
 * `/api/voices` is the only source: the library is read from the speech
 * provider when the page opens, so a voice published there appears without a
 * redeploy and one imported here appears the moment the import returns.
 * Nothing is bundled, because a bundled mirror would go stale and could name a
 * voice the provider no longer offers. The voices this workspace owns - its own
 * imported clones - are collected under "My voices".
 */

import * as React from "react";
import {
  Check,
  Globe,
  Info,
  Loader2,
  Mic,
  Pause,
  Play,
  Plus,
  RotateCcw,
} from "lucide-react";

import { VoiceImportDialog } from "@/components/dashboard/voice-import-dialog";
import { CategoryDropdown } from "@/components/dashboard/ui/category-dropdown";
import { Rating } from "@/components/ui/rating";
import {
  EmptyState,
  FilterPills,
  SearchField,
} from "@/components/dashboard/ui/kit";
import type { SaveOutcome } from "@/components/dashboard/workspace-store";
import { buttonVariants } from "@/components/ui/button";
import type { VoiceAccent, VoiceSample } from "@/content/voices";
import {
  languageCodeOf,
  nativeName,
  planOfSample,
  tierOfSample,
  VOICE_LANGUAGES,
  VOICE_LANGUAGE_COUNT,
  VOICE_PLANS,
  VOICE_TIER_ORDER,
  type VoiceLanguage,
  type VoicePlan,
  type VoiceTier,
} from "@/content/voice-catalogue";
import type { Voice } from "@/content/workspace";
import { cn } from "@/lib/utils";

/** The operator's own ratings of each sample, per browser. */
const RATINGS_KEY = "aotms.voice-library-ratings";

type GenderFilter = "all" | RowGender;
type SourceTab = "all" | "mine";

/** What a voice is, as opposed to what the filter is asking for. */
type RowGender = "female" | "male" | "unspecified";

/** One row of the catalogue: the stored voice plus what it can say. */
type VoiceRow = {
  voice: Voice;
  band: VoiceTier;
  plan: VoicePlan;
  /** The provider's entry, as the library returned it. */
  sample: VoiceSample;
  languages: VoiceLanguage[];
  gender: RowGender;
  personality: string;
  useCase: string;
  featured: boolean;
};

/** What a row prints: the name the provider gives the voice. */
const labelOf = (row: VoiceRow): string => row.voice.name;

/**
 * Which language a row leads with: the one being filtered for when the voice
 * offers it, otherwise the language its sample is synthesised in.
 */
const primaryFor = (row: VoiceRow, language: string): VoiceLanguage | undefined =>
  row.languages.find((item) => item.code === language) ??
  row.languages.find((item) => item.code === row.sample.preview_language) ??
  row.languages[0];

/**
 * The mood filter, taken from the first word of the provider's personality line
 * ("Confident & bold" -> Confident). It is derived rather than invented, so a
 * voice added to the catalogue lands in a mood the moment it is published.
 */
const moodOf = (personality: string) => personality.trim().split(/\s+/)[0] ?? "";

/**
 * The accent a row prints: the one it speaks its leading language in, or - for
 * a voice styled into that language - the accent it is actually native in.
 *
 * Every voice is offered in every language, so the accent is what separates one
 * Telugu voice from another, and "native Telugu" on a row being judged for
 * Hindi is exactly what a chooser needs to know before assigning it.
 */
const accentFor = (row: VoiceRow, code: string | undefined): VoiceAccent | undefined => {
  const listed = row.sample.accents ?? [];
  return (
    listed.find((item) => item.locale === code) ??
    listed.find((item) => item.native) ??
    listed[0]
  );
};

/** What a row prints for an accent: the provider's name, or else its locale. */
const accentLabelOf = (accent: VoiceAccent): string => accent.name || accent.locale;

const GENDER_CHIP: Record<Exclude<RowGender, "unspecified">, string> = {
  female: "bg-tangerine-tint text-tangerine-ink",
  male: "bg-cobalt-tint text-cobalt-deep",
};

const GENDER_LABEL: Record<Exclude<RowGender, "unspecified">, string> = {
  female: "Female",
  male: "Male",
};

export function VoicePicker({
  employeeName,
  defaultLanguage,
  selectedId,
  onSelect,
}: {
  employeeName: string;
  /** Language the import dialog opens on, and the strip opens filtered by. */
  defaultLanguage: string;
  selectedId: string;
  /** Saves the choice and reports whether the server kept it. */
  onSelect: (voice: Voice) => Promise<SaveOutcome>;
}) {
  const [query, setQuery] = React.useState("");
  // The employee's own language is the useful starting point: it is the one the
  // calls happen in, so its voices - and their native names - come first.
  const [language, setLanguage] = React.useState(
    () => languageCodeOf(defaultLanguage) ?? "all",
  );
  const [mood, setMood] = React.useState("all");
  const [gender, setGender] = React.useState<GenderFilter>("all");
  const [tab, setTab] = React.useState<SourceTab>("all");
  const [savingId, setSavingId] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<{
    tone: "ok" | "error";
    text: string;
  } | null>(null);
  const [live, setLive] = React.useState<VoiceSample[] | null>(null);
  // The listing is trimmed to a readable length, so the voice already chosen
  // when this screen opened is named in the request and always comes back.
  const openedWith = React.useRef(selectedId);
  const [failed, setFailed] = React.useState(false);
  const [importing, setImporting] = React.useState(false);
  const [ratings, setRatings] = React.useState<Record<string, number>>({});
  const [loadingId, setLoadingId] = React.useState<string | null>(null);
  const [playingId, setPlayingId] = React.useState<string | null>(null);
  const audioRef = React.useRef<HTMLAudioElement | null>(null);

  // The library is read once, live: there is no bundled copy to paint first,
  // so an unreachable API is said out loud rather than papered over.
  React.useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const include = openedWith.current
          ? `?include=${encodeURIComponent(openedWith.current)}`
          : "";
        const response = await fetch(`/api/voices${include}`);
        if (!response.ok) throw new Error(`voices ${response.status}`);
        const payload: { items: VoiceSample[] | null } = await response.json();
        if (!Array.isArray(payload.items)) throw new Error("empty library");
        if (!cancelled) setLive(payload.items);
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Ratings are read after the first paint: storage does not exist on the
  // server, and reading it during render would break hydration.
  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const stored = window.localStorage.getItem(RATINGS_KEY);
        if (stored) setRatings(JSON.parse(stored) as Record<string, number>);
      } catch {
        // Private mode or a corrupt value: start with no ratings.
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  React.useEffect(() => () => audioRef.current?.pause(), []);

  const rows = React.useMemo<VoiceRow[]>(() => {
    return (live ?? []).map((sample) => ({
      voice: {
        id: sample.id,
        slug: sample.id,
        name: sample.name,
        gender:
          sample.gender === "female"
            ? "Female"
            : sample.gender === "male"
              ? "Male"
              : "Unspecified",
        language: sample.languages.map((entry) => entry.label).join(", "),
        tone: sample.personality,
      } satisfies Voice,
      band: tierOfSample(sample),
      plan: planOfSample(sample),
      sample,
      languages: sample.languages,
      gender:
        sample.gender === "female"
          ? ("female" as const)
          : sample.gender === "male"
            ? ("male" as const)
            : ("unspecified" as const),
      personality: sample.personality,
      useCase: sample.use_case,
      featured: sample.featured,
    }));
  }, [live]);

  /** One predicate for both tabs, so "sales" also finds the voice filed under it. */
  const matches = React.useCallback(
    (text: string) => !query || text.toLowerCase().includes(query.toLowerCase()),
    [query],
  );

  const visible = React.useMemo(
    () =>
      rows.filter((row) => {
        if (language !== "all" && !row.languages.some((item) => item.code === language)) {
          return false;
        }
        if (mood !== "all" && moodOf(row.personality) !== mood) return false;
        if (gender !== "all" && row.gender !== gender) return false;

        const haystack = [
          row.voice.name,
          row.personality,
          row.useCase,
          // The language names, so "तमिल" finds the Tamil rows.
          row.languages.map((item) => `${item.label} ${nativeName(item.code)}`).join(" "),
        ].join(" ");
        return matches(haystack);
      }),
    [rows, language, mood, gender, matches],
  );

  /** The voices this workspace owns: the ones imported here from a recording. */
  const owned = React.useMemo(() => rows.filter((row) => row.sample.owned), [rows]);

  /** The same search box filters both tabs, so a use case finds an import too. */
  const visibleOwned = owned.filter((row) =>
    matches(
      [
        row.voice.name,
        row.personality,
        row.useCase,
        row.languages.map((item) => item.label).join(" "),
      ].join(" "),
    ),
  );

  /** Only languages some voice in the library actually offers. */
  const languageOptions = React.useMemo(() => {
    const offered = new Set(rows.flatMap((row) => row.languages.map((item) => item.code)));
    return VOICE_LANGUAGES.filter((option) => offered.has(option.code));
  }, [rows]);

  const moodOptions = React.useMemo(() => {
    const seen = new Map<string, number>();
    rows.forEach((row) => {
      const value = moodOf(row.personality);
      if (value) seen.set(value, (seen.get(value) ?? 0) + 1);
    });
    return Array.from(seen, ([value, count]) => ({ value, count })).sort((a, b) =>
      a.value.localeCompare(b.value),
    );
  }, [rows]);

  const filtered =
    language !== "all" || mood !== "all" || gender !== "all" || query !== "";

  /** The employee's current voice, which the "Selected" line and chips describe. */
  const current = rows.find((row) => row.voice.id === selectedId);
  const currentPrimary = current ? primaryFor(current, language) : undefined;
  const currentName = current ? labelOf(current) : "";
  const currentAlso =
    current && currentPrimary
      ? current.languages.filter((item) => item.code !== currentPrimary.code)
      : [];

  /** The language a sample is spoken in: the filter, when this voice offers it. */
  const spokenFor = (row: VoiceRow) =>
    language !== "all" && row.languages.some((item) => item.code === language)
      ? language
      : (row.sample.preview_language ?? row.languages[0]?.code ?? "en-IN");

  const stop = () => {
    audioRef.current?.pause();
    audioRef.current = null;
    setPlayingId(null);
  };

  /**
   * A sample belongs to the language it was synthesised in, so changing the
   * filter stops it: leaving it playing would leave a row claiming one language
   * while the audio speaks another.
   */
  const chooseLanguage = (next: string) => {
    if (next === language) return;
    stop();
    setLanguage(next);
  };

  const togglePreview = async (row: VoiceRow) => {
    setNotice(null);
    if (playingId === row.voice.id) {
      stop();
      return;
    }

    stop();

    const spoken = spokenFor(row);
    setLoadingId(row.voice.id);

    try {
      const response = await fetch(
        `/api/voices/${encodeURIComponent(row.voice.id)}/preview?language=${encodeURIComponent(spoken)}`,
      );
      if (!response.ok) throw new Error(`preview ${response.status}`);
      const payload: { audio_base64?: string; encoding?: string } = await response.json();
      if (!payload.audio_base64) throw new Error("empty preview");

      const audio = new Audio(
        `data:audio/${payload.encoding === "wav" ? "wav" : "mpeg"};base64,${payload.audio_base64}`,
      );
      audio.addEventListener("ended", () => setPlayingId(null));
      audioRef.current = audio;
      await audio.play();
      setPlayingId(row.voice.id);
    } catch {
      setPlayingId(null);
      setNotice({
        tone: "error",
        text: `The ${labelOf(row)} sample did not play in ${nativeName(spoken)}. Try again in a moment, or pick another language.`,
      });
    } finally {
      setLoadingId(null);
    }
  };

  const rate = (id: string, value: number) => {
    setRatings((current2) => {
      const next = { ...current2, [id]: value };
      try {
        window.localStorage.setItem(RATINGS_KEY, JSON.stringify(next));
      } catch {
        // A rating is a convenience; losing it is not worth an error.
      }
      return next;
    });
  };

  const choose = async (row: VoiceRow) => {
    if (row.voice.id === selectedId || savingId !== null) return;

    setSavingId(row.voice.id);
    const outcome = await onSelect(row.voice);
    setSavingId(null);

    // The row flips immediately, so say which of the two things happened: a
    // refused save quietly reverses itself and would otherwise read as success.
    setNotice(
      outcome.ok
        ? { tone: "ok", text: `${employeeName} now speaks with ${labelOf(row)}.` }
        : { tone: "error", text: `${labelOf(row)} was not saved. ${outcome.error}` },
    );
  };

  const imported = (voice: VoiceSample) => {
    setImporting(false);
    // The service has forgotten its cached listing and so has this screen: the
    // voice joins what is already on display, instead of refetching a thousand
    // rows to see one.
    setLive((current) =>
      current
        ? [voice, ...current.filter((item) => item.id !== voice.id)]
        : [voice],
    );
    setTab("mine");
    setNotice({
      tone: "ok",
      text: `${voice.name} is in your library now. Choose it to give it to ${employeeName}.`,
    });
  };

  const clearFilters = () => {
    stop();
    setLanguage("all");
    setMood("all");
    setGender("all");
    setQuery("");
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-ink">Voice Library</h2>
          <p className="mt-0.5 max-w-xl text-xs leading-relaxed text-ink-soft">
            Pick the language first: the chips and the sample both follow it.
            A library row carries the name the speech provider gives it, an
            imported one the name you gave it. Changing the voice does not
            change the script.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setImporting(true)}
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          <Plus aria-hidden />
          Import voice
        </button>
      </div>

      {notice ? (
        <p
          role="status"
          className={cn(
            "rounded-lg border px-3 py-2 text-xs",
            notice.tone === "ok"
              ? "border-cobalt-line bg-cobalt-tint/50 text-cobalt-deep"
              : "border-line bg-cream/70 text-ink",
          )}
        >
          {notice.text}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <FilterPills<SourceTab>
          label="Voice source"
          value={tab}
          onChange={setTab}
          options={[
            { value: "all", label: "All voices", count: rows.length },
            { value: "mine", label: "My voices", count: owned.length },
          ]}
        />
        <p className="text-[11px] text-ink-soft">
          {live
            ? `Live library · ${rows.length} voices`
            : failed
              ? "Voice library unavailable"
              : "Reading the voice library…"}
        </p>
      </div>

      {failed ? (
        <p
          role="status"
          className="rounded-lg border border-line bg-cream/70 px-3 py-2 text-xs text-ink"
        >
          The voice library could not be read from the server. Reload the page
          to try again. Nothing about this employee has changed.
        </p>
      ) : null}

      {tab === "all" ? (
        <>
          <section className="space-y-2">
            <SectionLabel
              hint="Filters every row below, and the language each sample is spoken in."
            >
              Primary language
            </SectionLabel>
            <div
              role="radiogroup"
              aria-label="Primary language"
              className="flex flex-wrap gap-1.5"
            >
              <LanguagePill
                active={language === "all"}
                onClick={() => chooseLanguage("all")}
                glyph={<Globe aria-hidden className="size-2.5" />}
                title="Every language in the library"
              >
                All languages
              </LanguagePill>
              {languageOptions.map((option) => (
                <LanguagePill
                  key={option.code}
                  active={language === option.code}
                  onClick={() => chooseLanguage(option.code)}
                  glyph={nativeName(option.code).slice(0, 1)}
                  title={`${option.label} · ${nativeName(option.code)}`}
                >
                  {nativeName(option.code)}
                </LanguagePill>
              ))}
            </div>
            <p className="text-xs text-ink-soft">
              {language === "all"
                ? "Every voice, in the language it is published in."
                : `Every voice below speaks ${nativeName(language)}. Play a row to hear it in that language.`}
            </p>
          </section>

          <section className="space-y-2">
            <SectionLabel>Also speaks</SectionLabel>
            <div className="flex flex-wrap gap-1.5">
              {!current ? (
                <span className="text-xs text-ink-soft">No voice selected yet.</span>
              ) : currentAlso.length === 0 ? (
                <span className="text-xs text-ink-soft">
                  {currentName} speaks this language only.
                </span>
              ) : (
                currentAlso.map((item) => (
                  <span
                    key={item.code}
                    title={item.label}
                    className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2 py-1 text-[0.7rem] font-medium text-ink-soft"
                  >
                    <Check aria-hidden className="size-3 text-cobalt" />
                    {nativeName(item.code)}
                  </span>
                ))
              )}
            </div>
            <p className="text-xs text-ink-soft">
              {current
                ? `The other languages ${currentName} speaks. Pick one above to hear the sample in it.`
                : "Select a voice below to see the rest of its languages."}
            </p>
          </section>
        </>
      ) : null}

      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <SectionLabel hint="Who takes the call, and what it bills at.">
            Voice
          </SectionLabel>
          {current && currentPrimary ? (
            <p className="flex items-center gap-1.5 text-[11px] text-ink-soft">
              Selected:
              <span className="font-semibold text-ink">{currentName}</span>
              <span className="rounded bg-mist px-1.5 py-0.5 font-semibold text-ink-soft">
                ₹{current.plan.rate}/min
              </span>
            </p>
          ) : selectedId ? (
            <p className="flex items-center gap-1.5 text-[11px] text-ink-soft">
              Selected: a voice the library does not list right now
            </p>
          ) : null}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <SearchField
            value={query}
            onChange={setQuery}
            placeholder={
              tab === "all"
                ? "Search by name, language or use case"
                : "Search the voices you imported"
            }
            className="sm:max-w-none"
          />
          {tab === "all" ? (
            <>
              <CategoryDropdown
                label="Language"
                value={language}
                onChange={chooseLanguage}
                className="w-full shrink-0 sm:w-40"
                options={[
                  { value: "all", label: "All languages", icon: Globe },
                  ...languageOptions.map((option) => ({
                    value: option.code,
                    label: option.label,
                    description:
                      nativeName(option.code) === option.label
                        ? undefined
                        : nativeName(option.code),
                    badge: nativeName(option.code).slice(0, 1),
                  })),
                ]}
              />
              <CategoryDropdown
                label="Mood"
                value={mood}
                onChange={setMood}
                className="w-full shrink-0 sm:w-36"
                options={[
                  { value: "all", label: "Any mood" },
                  ...moodOptions.map((option) => ({
                    value: option.value,
                    label: option.value,
                    hint: `${option.count}`,
                  })),
                ]}
              />
              <CategoryDropdown
                label="Gender"
                value={gender}
                onChange={(next) => setGender(next as GenderFilter)}
                className="w-full shrink-0 sm:w-36"
                options={[
                  { value: "all", label: "Any gender" },
                  { value: "female", label: "Female" },
                  { value: "male", label: "Male" },
                  // Plenty of speakers ship with no label at all, and hiding
                  // them behind "Any gender" would make them unfindable here.
                  { value: "unspecified", label: "Not stated" },
                ]}
              />
            </>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] text-ink-soft" aria-live="polite">
            {visible.length} of {rows.length} voices
            {language !== "all" ? ` · in ${nativeName(language)}` : ""}
            {mood !== "all" ? ` · ${mood.toLowerCase()}` : ""}
          </p>
          {filtered ? (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-cobalt transition-colors hover:text-cobalt-deep"
            >
              <RotateCcw className="size-3" aria-hidden />
              Clear filters
            </button>
          ) : null}
        </div>

        {tab === "all" ? (
          <div className="grid gap-3 lg:grid-cols-2">
            {VOICE_TIER_ORDER.map((tier) => {
              const plan = VOICE_PLANS[tier];
              const inBand = visible.filter((row) => row.band === tier);

              return (
                <div
                  key={tier}
                  className="flex min-w-0 flex-col rounded-xl border border-line bg-mist-soft"
                >
                  <header className="flex items-center justify-between gap-2 border-b border-line px-3 py-2">
                    <p className="min-w-0 truncate text-sm font-semibold text-ink">
                      {plan.label} voices
                      <span className="ml-1.5 text-[11px] font-normal text-ink-soft">
                        {inBand.length} {inBand.length === 1 ? "voice" : "voices"}
                      </span>
                    </p>
                    <span className="shrink-0 rounded-md bg-cobalt-tint px-1.5 py-0.5 text-[0.65rem] font-semibold text-cobalt-deep">
                      ₹{plan.rate}/min
                    </span>
                  </header>

                  {inBand.length === 0 ? (
                    rows.some((row) => row.band === tier) ? (
                      <p className="px-3 py-8 text-center text-xs leading-relaxed text-ink-soft">
                        No {plan.label.toLowerCase()} voice matches these filters.
                      </p>
                    ) : tier === "premium" ? (
                      // An empty band is where someone looks for the thing they
                      // were told to add, so the answer sits here rather than in
                      // the header button they may have scrolled past.
                      <div className="flex flex-1 flex-col items-center justify-center gap-2 px-4 py-8 text-center">
                        <p className="text-xs leading-relaxed text-ink-soft">
                          Nothing premium yet. Import a recording and the voice
                          it creates belongs to this workspace alone, at the
                          premium rate.
                        </p>
                        <button
                          type="button"
                          onClick={() => setImporting(true)}
                          className={buttonVariants({
                            variant: "outline",
                            size: "sm",
                          })}
                        >
                          <Plus aria-hidden />
                          Import a voice
                        </button>
                      </div>
                    ) : (
                      <p className="px-3 py-8 text-center text-xs leading-relaxed text-ink-soft">
                        No {plan.label.toLowerCase()} voices in the library right
                        now.
                      </p>
                    )
                  ) : (
                    <ul className="max-h-[26rem] space-y-1.5 overflow-y-auto p-2">
                      {inBand.map((row) => (
                        <VoiceRowItem
                          key={row.voice.id}
                          row={row}
                          language={language}
                          spoken={spokenFor(row)}
                          chosen={row.voice.id === selectedId}
                          playing={row.voice.id === playingId}
                          loading={row.voice.id === loadingId}
                          saving={row.voice.id === savingId}
                          saveBusy={savingId !== null}
                          rating={ratings[row.voice.id] ?? 0}
                          onPlay={() => void togglePreview(row)}
                          onChoose={() => void choose(row)}
                          onRate={(value) => rate(row.voice.id, value)}
                        />
                      ))}
                    </ul>
                  )}

                  <p className="mt-auto border-t border-line px-3 py-2 text-[11px] leading-relaxed text-ink-soft">
                    {plan.blurb}
                  </p>
                </div>
              );
            })}
          </div>
        ) : visibleOwned.length === 0 ? (
          <EmptyState
            icon={<Mic aria-hidden className="size-4" />}
            title={
              owned.length === 0
                ? "No voices of your own yet."
                : "No voice matches this search."
            }
            description={
              owned.length === 0
                ? "Import a recording and it becomes a voice only this workspace can use, at the premium rate."
                : "Clear the search to see every voice you imported."
            }
            action={
              owned.length === 0 ? (
                <button
                  type="button"
                  onClick={() => setImporting(true)}
                  className={buttonVariants({})}
                >
                  <Plus aria-hidden />
                  Import a voice
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className={buttonVariants({ variant: "outline" })}
                >
                  Clear search
                </button>
              )
            }
          />
        ) : (
          <div className="flex flex-col rounded-xl border border-line bg-mist-soft">
            <header className="flex items-center justify-between gap-2 border-b border-line px-3 py-2">
              <p className="text-sm font-semibold text-ink">
                My voices
                <span className="ml-1.5 text-[11px] font-normal text-ink-soft">
                  {visibleOwned.length} in this workspace
                </span>
              </p>
              <span className="shrink-0 rounded-md bg-cobalt-tint px-1.5 py-0.5 text-[0.65rem] font-semibold text-cobalt-deep">
                ₹{VOICE_PLANS.premium.rate}/min
              </span>
            </header>

            <ul className="max-h-[26rem] space-y-1.5 overflow-y-auto p-2">
              {visibleOwned.map((row) => (
                <VoiceRowItem
                  key={row.voice.id}
                  row={row}
                  language={language}
                  spoken={spokenFor(row)}
                  chosen={row.voice.id === selectedId}
                  playing={row.voice.id === playingId}
                  loading={row.voice.id === loadingId}
                  saving={row.voice.id === savingId}
                  saveBusy={savingId !== null}
                  rating={ratings[row.voice.id] ?? 0}
                  onPlay={() => void togglePreview(row)}
                  onChoose={() => void choose(row)}
                  onRate={(value) => rate(row.voice.id, value)}
                />
              ))}
            </ul>

            <p className="mt-auto border-t border-line px-3 py-2 text-[11px] leading-relaxed text-ink-soft">
              {VOICE_PLANS.premium.blurb} Only this workspace can use them.
            </p>
          </div>
        )}
      </section>

      <p className="text-[11px] leading-relaxed text-ink-soft">
        Rates are billed per connected minute; a call that never connects is not
        billed. The library is read live from the speech provider, so a voice
        published there appears here without a redeploy. Every voice above speaks
        all {VOICE_LANGUAGE_COUNT} languages with the same one-line sample, so
        judge the speaker rather than the words. The accent under each name is
        the one the provider lists for that voice, and “Native speaker” means the
        provider vouches that it really speaks that way. Ratings stay in this
        browser.
      </p>

      {importing ? (
        <VoiceImportDialog
          onClose={() => setImporting(false)}
          onSaved={imported}
          defaultLanguage={defaultLanguage}
        />
      ) : null}
    </div>
  );
}

/** One compact catalogue row: sample, identity, what it is for, rating. */
function VoiceRowItem({
  row,
  language,
  spoken,
  chosen,
  playing,
  loading,
  saving,
  saveBusy,
  rating,
  onPlay,
  onChoose,
  onRate,
}: {
  row: VoiceRow;
  language: string;
  spoken: string;
  chosen: boolean;
  playing: boolean;
  loading: boolean;
  saving: boolean;
  saveBusy: boolean;
  rating: number;
  onPlay: () => void;
  onChoose: () => void;
  onRate: (value: number) => void;
}) {
  const primary = primaryFor(row, language);
  const accent = accentFor(row, primary?.code);
  const display = labelOf(row);
  const headline = row.useCase
    ? `Best for ${row.useCase.toLowerCase()}`
    : row.languages.length >= VOICE_LANGUAGE_COUNT
      ? `Speaks all ${VOICE_LANGUAGE_COUNT} languages`
      : row.languages.length > 0
        ? `Speaks ${row.languages.length} of ${VOICE_LANGUAGE_COUNT} languages`
        : "No languages published by the provider";

  return (
    <li>
      <div
        className={cn(
          "flex items-start gap-2 rounded-lg border bg-surface p-2 transition-colors",
          chosen
            ? "border-cobalt/50 bg-cobalt-tint/25 ring-1 ring-cobalt/25"
            : "border-line hover:border-cobalt/25",
        )}
      >
        <button
          type="button"
          onClick={onPlay}
          disabled={loading}
          aria-label={`${playing ? "Pause" : "Play"} the ${display} sample in ${nativeName(spoken)}`}
          className={cn(
            "mt-0.5 grid size-7 shrink-0 place-items-center rounded-full border transition-colors",
            playing
              ? "border-cobalt bg-cobalt text-white"
              : "border-line bg-surface text-cobalt hover:border-cobalt/40 hover:bg-cobalt-tint",
          )}
        >
          {loading ? (
            <Loader2 aria-hidden className="size-3.5 animate-spin" />
          ) : playing ? (
            <Pause aria-hidden className="size-3.5" />
          ) : (
            <Play aria-hidden className="size-3.5 translate-x-[1px]" />
          )}
        </button>

        <button
          type="button"
          onClick={onChoose}
          disabled={saveBusy}
          aria-pressed={chosen}
          aria-label={
            chosen ? `${display} is the voice in use` : `Use ${display} for this agent`
          }
          className="min-w-0 flex-1 rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-cobalt/40"
        >
          <span className="flex items-center gap-1.5">
            <span className="truncate text-[0.82rem] font-semibold text-ink">
              {display}
            </span>
            {row.gender === "unspecified" ? null : (
              <span
                className={cn(
                  "shrink-0 rounded px-1 py-px text-[0.55rem] font-semibold uppercase tracking-[0.06em]",
                  GENDER_CHIP[row.gender],
                )}
              >
                {GENDER_LABEL[row.gender]}
              </span>
            )}
            {saving ? (
              <Loader2 aria-hidden className="size-3 shrink-0 animate-spin text-cobalt" />
            ) : chosen ? (
              <Check aria-hidden className="size-3 shrink-0 text-cobalt" />
            ) : null}
          </span>

          <span className="mt-0.5 block truncate text-[0.68rem] text-ink-soft">
            {headline}
          </span>

          <span className="mt-1 flex flex-wrap items-center gap-1">
            {accent ? (
              <span className="rounded bg-tangerine-tint px-1.5 py-px text-[0.58rem] font-medium text-tangerine-ink">
                {accentLabelOf(accent)} accent
              </span>
            ) : language !== "all" && primary ? (
              // A voice the provider lists no accent for still leads with the
              // language it is being judged in.
              <span className="rounded bg-tangerine-tint px-1.5 py-px text-[0.58rem] font-medium text-tangerine-ink">
                Great {nativeName(primary.code)}
              </span>
            ) : null}
            {accent?.native ? (
              <span className="rounded bg-cobalt-tint px-1.5 py-px text-[0.58rem] font-semibold text-cobalt-deep">
                Native speaker
              </span>
            ) : null}
            {row.personality ? (
              <span className="rounded bg-mist px-1.5 py-px text-[0.58rem] font-medium text-ink-soft">
                {row.personality}
              </span>
            ) : null}
            {row.featured ? (
              <span className="rounded bg-cobalt-tint px-1.5 py-px text-[0.58rem] font-semibold text-cobalt-deep">
                Featured
              </span>
            ) : null}
          </span>
        </button>

        <Rating
          size="sm"
          editable
          rating={rating}
          onRatingChange={onRate}
          aria-label={`Rate the ${display} sample`}
          className="shrink-0"
        />
      </div>
    </li>
  );
}

/** Small uppercase group label, with the reference's info affordance. */
function SectionLabel({
  children,
  hint,
}: {
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <p className="flex items-center gap-1.5 text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-ink-soft">
      {children}
      {hint ? (
        <span title={hint} className="inline-flex">
          <Info aria-hidden className="size-3" />
        </span>
      ) : null}
    </p>
  );
}

/** One option of the primary-language strip. A radio: exactly one is on. */
function LanguagePill({
  active,
  onClick,
  glyph,
  title,
  children,
}: {
  active: boolean;
  onClick: () => void;
  glyph: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      title={title}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2 py-1 text-[0.72rem] font-medium transition-colors",
        active
          ? "border-cobalt bg-cobalt text-white"
          : "border-line bg-surface text-ink-soft hover:border-cobalt/40 hover:text-ink",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "grid size-4 shrink-0 place-items-center rounded-full text-[0.55rem] font-semibold",
          active ? "bg-white/25 text-white" : "bg-mist text-ink-soft",
        )}
      >
        {glyph}
      </span>
      {children}
    </button>
  );
}
