import type { Href } from 'expo-router';

import { addDays, addYears, formatDate, parseDate, shiftMonth, type CivilDate, type TargetInterval } from '@/domain/calculations';
import type { EventType, IconName, PaletteKey } from '@/domain/models';
import { emptyActivityDraft, type ActivityDraft } from '@/features/activities/activity-draft';
import { emptyDraft, type EventDraft } from '@/features/events/event-draft';
import { formatInterval } from '@/lib/format-date';

interface IdeaBase {
  id: string;
  title: string;
  /** A built-in category's id. */
  categoryId: string;
  icon: IconName;
  colour: PaletteKey;
  /** Days before the date, or before it's due; null for no reminder. */
  remind: number[] | null;
}

export interface EventIdea extends IdeaBase {
  kind: EventType;
  repeat: TargetInterval | null;
  /** What to ask for, e.g. 'Next rent day'. */
  dateLabel: string;
  /** The date the form starts on. A guess, for the user to change. */
  startOn: (today: CivilDate) => CivilDate;
}

export interface ActivityIdea extends IdeaBase {
  kind: 'activity';
  target: TargetInterval;
}

/** A ready-made item: it fills in the form, and the user sets the date and changes what they like. */
export type Idea = EventIdea | ActivityIdea;

const every = (interval: number, frequency: TargetInterval['frequency']): TargetInterval => ({ frequency, interval });
const inDays = (days: number) => (today: CivilDate) => addDays(today, days);
const inAYear = (today: CivilDate) => addYears(today, 1);
const firstOfNextMonth = (today: CivilDate) => {
  const { year, month } = parseDate(today);
  return formatDate({ ...shiftMonth({ year, month }, 1), day: 1 });
};

/** What the Ideas screen offers, in order. How often is a common starting point, not advice. */
export const IDEA_GROUPS: readonly { title: string; ideas: readonly Idea[] }[] = [
  {
    title: 'Home & bills',
    ideas: [
      { id: 'rent', kind: 'countdown', title: 'Rent', categoryId: 'home-bills', icon: 'home', colour: 'butter', repeat: every(1, 'monthly'), remind: [0, 3], dateLabel: 'Next rent day', startOn: firstOfNextMonth },
      { id: 'electricity', kind: 'countdown', title: 'Electricity bill', categoryId: 'home-bills', icon: 'bolt', colour: 'sand', repeat: every(1, 'monthly'), remind: [0, 3], dateLabel: 'Next due date', startOn: firstOfNextMonth },
      { id: 'credit-card', kind: 'countdown', title: 'Credit card bill', categoryId: 'home-bills', icon: 'credit_card', colour: 'sky', repeat: every(1, 'monthly'), remind: [1, 3], dateLabel: 'Next due date', startOn: firstOfNextMonth },
      { id: 'subscription', kind: 'countdown', title: 'Subscription renewal', categoryId: 'home-bills', icon: 'event_repeat', colour: 'lavender', repeat: every(1, 'yearly'), remind: [1, 7], dateLabel: 'Next renewal', startOn: inAYear },
      { id: 'insurance', kind: 'countdown', title: 'Insurance renewal', categoryId: 'home-bills', icon: 'shield', colour: 'stone', repeat: every(1, 'yearly'), remind: [7, 30], dateLabel: 'Next renewal', startOn: inAYear },
      { id: 'car-service', kind: 'activity', title: 'Car service', categoryId: 'home-bills', icon: 'directions_car', colour: 'coral', target: every(6, 'monthly'), remind: [0, 7] },
    ],
  },
  {
    title: 'Pets',
    ideas: [
      { id: 'pet-vaccination', kind: 'activity', title: 'Pet vaccination', categoryId: 'pets', icon: 'vaccines', colour: 'mint', target: every(1, 'yearly'), remind: [0, 7, 30] },
      { id: 'pet-deworming', kind: 'activity', title: 'Deworming', categoryId: 'pets', icon: 'pill', colour: 'peach', target: every(3, 'monthly'), remind: [0, 3] },
      { id: 'pet-flea-tick', kind: 'activity', title: 'Flea and tick treatment', categoryId: 'pets', icon: 'pets', colour: 'sage', target: every(1, 'monthly'), remind: [0, 1] },
      { id: 'pet-grooming', kind: 'activity', title: 'Pet grooming', categoryId: 'pets', icon: 'content_cut', colour: 'sand', target: every(6, 'weekly'), remind: [0] },
    ],
  },
  {
    title: 'People & plans',
    ideas: [
      { id: 'birthday', kind: 'countdown', title: 'Birthday', categoryId: 'birthday', icon: 'cake', colour: 'coral', repeat: every(1, 'yearly'), remind: [0, 7], dateLabel: 'Date of birth, or the next birthday', startOn: (today) => today },
      { id: 'anniversary', kind: 'since', title: 'Together', categoryId: 'relationships', icon: 'favorite', colour: 'rose', repeat: every(1, 'yearly'), remind: [0, 7], dateLabel: 'Started on', startOn: (today) => today },
      { id: 'trip', kind: 'countdown', title: 'Trip', categoryId: 'travel', icon: 'flight', colour: 'sky', repeat: null, remind: [1, 7], dateLabel: 'Leaving on', startOn: inDays(14) },
      { id: 'passport', kind: 'countdown', title: 'Passport expires', categoryId: 'personal', icon: 'id_card', colour: 'sage', repeat: null, remind: [7, 30], dateLabel: 'Expiry date', startOn: inAYear },
    ],
  },
  {
    title: 'Everyday',
    ideas: [
      { id: 'haircut', kind: 'activity', title: 'Haircut', categoryId: 'personal', icon: 'content_cut', colour: 'sand', target: every(4, 'weekly'), remind: null },
      { id: 'plants', kind: 'activity', title: 'Water the plants', categoryId: 'lifestyle', icon: 'local_florist', colour: 'sage', target: every(1, 'weekly'), remind: [0] },
      { id: 'bed-sheets', kind: 'activity', title: 'Change the bed sheets', categoryId: 'lifestyle', icon: 'bed', colour: 'lavender', target: every(2, 'weekly'), remind: [0] },
      { id: 'call-home', kind: 'activity', title: 'Call home', categoryId: 'family', icon: 'family_restroom', colour: 'peach', target: every(1, 'weekly'), remind: [0] },
    ],
  },
];

const ALL_IDEAS: readonly Idea[] = IDEA_GROUPS.flatMap((group) => group.ideas);

/** The idea a form was opened with. `id` comes from the route, so it may be anything. */
export const findEventIdea = (id?: string): EventIdea | undefined =>
  ALL_IDEAS.find((idea): idea is EventIdea => idea.id === id && idea.kind !== 'activity');
export const findActivityIdea = (id?: string): ActivityIdea | undefined =>
  ALL_IDEAS.find((idea): idea is ActivityIdea => idea.id === id && idea.kind === 'activity');

/** The six on the first Home, before anything is added: one of each common kind of day. */
const QUICK_START_IDS = ['birthday', 'trip', 'rent', 'anniversary', 'haircut', 'pet-vaccination'] as const;

export const QUICK_STARTS: readonly Idea[] = QUICK_START_IDS.map((id) => {
  const idea = ALL_IDEAS.find((candidate) => candidate.id === id);
  if (!idea) throw new Error(`No idea called ${id}`);
  return idea;
});

/** The six in the first-run tour (docs/PRD-2.0.md §6): everyday days, nothing about health. */
const TOUR_START_IDS = ['birthday', 'trip', 'rent', 'anniversary', 'haircut', 'plants'] as const;

export const TOUR_STARTS: readonly Idea[] = TOUR_START_IDS.map((id) => {
  const idea = ALL_IDEAS.find((candidate) => candidate.id === id);
  if (!idea) throw new Error(`No idea called ${id}`);
  return idea;
});

/** The form an idea opens, filled in. */
export function ideaRoute(idea: Idea): Href {
  return idea.kind === 'activity'
    ? { pathname: '/activity/new', params: { idea: idea.id } }
    : { pathname: '/event/new', params: { type: idea.kind, idea: idea.id } };
}

const KIND_LABELS: Record<Idea['kind'], string> = { countdown: 'Countdown', since: 'Since', activity: 'Activity' };

/** 'Countdown', 'Since', 'Activity'. */
export const ideaKindLabel = (idea: Idea) => KIND_LABELS[idea.kind];

/** 'Countdown, every month'. */
export function describeIdea(idea: Idea): string {
  const rule = idea.kind === 'activity' ? idea.target : idea.repeat;
  const label = KIND_LABELS[idea.kind];
  return rule ? `${label}, ${formatInterval(rule).toLowerCase()}` : label;
}

const basics = ({ title, categoryId, icon, colour, remind }: Idea, time: string) => ({
  title,
  categoryId,
  icon,
  colour,
  reminders: remind ? { offsetsDays: remind, time } : null,
});

/** The countdown or since form, filled in. `time` is the usual reminder time. */
export function eventDraftFromIdea(idea: EventIdea, today: CivilDate, time: string): EventDraft {
  return {
    ...emptyDraft(idea.kind, today),
    ...basics(idea, time),
    eventDate: idea.startOn(today),
    ...(idea.repeat ? { repeats: true, ...idea.repeat } : {}),
  };
}

/** The activity form, filled in. */
export function activityDraftFromIdea(idea: ActivityIdea, today: CivilDate, time: string): ActivityDraft {
  return { ...emptyActivityDraft(today), ...basics(idea, time), hasTarget: true, ...idea.target };
}
