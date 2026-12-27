import { draftToActivityInput, validateActivityDraft } from '@/features/activities/activity-draft';
import { ICON_CHOICES } from '@/features/common/look';
import { draftToInput, validateDraft } from '@/features/events/event-draft';
import { REMINDER_OFFSETS } from '@/features/reminders/reminder-plan';
import { DEFAULT_CATEGORIES } from '@/services/database/default-categories';

import {
  activityDraftFromIdea,
  describeIdea,
  eventDraftFromIdea,
  findActivityIdea,
  findEventIdea,
  IDEA_GROUPS,
  ideaRoute,
  QUICK_STARTS,
} from '../ideas';

jest.mock('@/features/common/form-parts', () => ({}));

const ideas = IDEA_GROUPS.flatMap((group) => group.ideas);

describe('ideas', () => {
  it('have ids of their own, and use categories, icons and reminder days the app offers', () => {
    expect(new Set(ideas.map(({ id }) => id)).size).toBe(ideas.length);
    for (const idea of ideas) {
      expect(DEFAULT_CATEGORIES.map(({ id }) => id)).toContain(idea.categoryId);
      expect(ICON_CHOICES).toContain(idea.icon);
      for (const days of idea.remind ?? []) expect(REMINDER_OFFSETS).toContain(days);
    }
  });

  it.each(['2026-12-16', '2028-02-29', '2027-01-31'])('can be saved as they are on %s, keeping their reminders', (today) => {
    for (const idea of ideas) {
      const reminders = idea.remind ? { offsetsDays: idea.remind, time: '08:30' } : null;
      if (idea.kind === 'activity') {
        const draft = activityDraftFromIdea(idea, today, '08:30');
        expect(validateActivityDraft(draft, today)).toEqual({});
        expect(draftToActivityInput(draft)).toMatchObject({ title: idea.title, targetInterval: idea.target, reminders });
      } else {
        const draft = eventDraftFromIdea(idea, today, '08:30');
        expect(validateDraft(draft, today)).toEqual({});
        const recurrence = idea.repeat ? { ...idea.repeat, endDate: null } : null;
        expect(draftToInput(draft)).toMatchObject({ title: idea.title, type: idea.kind, recurrence, reminders });
      }
    }
  });

  it('starts rent on the first of next month', () => {
    const rent = findEventIdea('rent')!;
    expect(rent.startOn('2026-12-16')).toBe('2027-01-01');
    expect(rent.startOn('2027-01-31')).toBe('2027-02-01');
  });

  it('are found only by the form for their kind', () => {
    expect(findActivityIdea('pet-vaccination')?.title).toBe('Pet vaccination');
    expect(findEventIdea('pet-vaccination')).toBeUndefined();
    expect(findActivityIdea('rent')).toBeUndefined();
    expect(findEventIdea(undefined)).toBeUndefined();
    expect(findEventIdea('nope')).toBeUndefined();
  });

  it('say what they do', () => {
    expect(describeIdea(findEventIdea('rent')!)).toBe('Countdown, every month');
    expect(describeIdea(findActivityIdea('haircut')!)).toBe('Activity, every 4 weeks');
    expect(describeIdea(findEventIdea('trip')!)).toBe('Countdown');
  });

  it('offer six quick starts for the first Home, opening the same filled-in forms', () => {
    expect(QUICK_STARTS.map(({ title }) => title)).toEqual(['Birthday', 'Trip', 'Rent', 'Together', 'Haircut', 'Pet vaccination']);
    expect(ideaRoute(findActivityIdea('haircut')!)).toEqual({ pathname: '/activity/new', params: { idea: 'haircut' } });
    expect(ideaRoute(findEventIdea('anniversary')!)).toEqual({ pathname: '/event/new', params: { type: 'since', idea: 'anniversary' } });
  });
});
