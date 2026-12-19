import { describe, expect, it } from '@jest/globals';
import { readFileSync } from 'fs';
import { join } from 'path';

const root = join(__dirname, '..', '..');
const read = (file: string) => readFileSync(join(root, file), 'utf8');
const home = read('screens/HomeScreen.tsx');
const player = read('screens/LucidJourneyPlayerScreen.tsx');
const card = read('components/InductionCard.tsx');
const welcome = read('components/IntroWelcome.tsx');

describe('The welcome offers the introduction to a new visitor on Home, mentions The Induction, and answers the tour', () => {
  it('holds the spotlight tour until the welcome has been answered, and until its state is known', () => {
    expect(home).toContain('if (homeWalkthroughLoading || !dailyChecked || inductionHoldsTheTour) return;');
    expect(home).toContain('const inductionHoldsTheTour = !inductionLoaded || (inductionHoldsTour(inductionState, shouldShowHomeHelper) && introOffered(introState));');
    expect(home).toContain('!dailyChecked');
  });

  it('keeps Arrive from meeting a new visitor until the tour is done, so it is not a run of screens', () => {
    const tourDone = home.indexOf("const tourDone = await isWalkthroughSeen('home_helper_v1');");
    const show = home.indexOf('const show = tourDone && (await shouldShowDailyMicroRitual());');
    expect(tourDone).toBeGreaterThan(-1);
    expect(show).toBeGreaterThan(tourDone);
    // Someone who has done the tour is unaffected: the ritual rule itself is unchanged.
    expect(home).toContain("navigation.navigate('DailyRitual');");
  });

  it('shows the welcome over Home with the orb in its place, never alongside the tour', () => {
    expect(home).toContain('const introWelcomeVisible = introWelcomePending && !tourRunning;');
    expect(home).toContain('<IntroWelcome');
    expect(home).toContain('orbLeft={ORB_LEFT}');
    expect(home).toContain('orbTop={ORB_TOP}');
    expect(home).toContain('orbSize={ORB_WIDTH}');
    // Drawn late in the tree, after the cards and the orb, so nothing sits above it.
    expect(home.indexOf('<IntroWelcome')).toBeGreaterThan(home.indexOf('{/* Portal / Orb */}'));
    expect(home.indexOf('<IntroWelcome')).toBeLessThan(home.lastIndexOf('<SettingsModal'));
  });

  it('says what it should: a welcome, the 48-second introduction, The Induction as the longer one in Lucid Journeys, headphones optional, two choices', () => {
    expect(welcome).toContain('Welcome to Inner');
    expect(welcome).toContain('forty-eight seconds');
    expect(welcome).toMatch(/The Induction is a longer, more immersive introduction to Inner\. You'll find it in Lucid Journeys\./);
    expect(welcome).toMatch(/Headphones are suggested for the best experience, but they're optional\./);
    expect(welcome).toContain('onPress={onListen}');
    expect(welcome).toContain('onPress={onSkip}');
    expect(welcome).toContain('>Listen · 48 sec<');
    expect(welcome).toContain('>Skip<');
  });

  it('records a skip as the end of both offers, and the card steps aside for the tour', () => {
    expect(home).toContain("setIntroState(await advanceIntroStatus('skipped'));");
    expect(home).toContain("setInductionState(await advanceInductionStatus('skipped'));");
    // Once the introduction has been answered by listening, a new visitor is offered The Induction once, as the card.
    expect(home).toContain("const inductionVisibleOffer = rawInductionOffer === 'welcome' && !introWelcomePending ? 'quiet' : rawInductionOffer;");
    expect(home).toContain("const inductionCardVisible = inductionVisibleOffer === 'quiet' && !tourRunning;");
    expect(home).toContain(') : inductionCardVisible ? (');
    const morning = home.indexOf('morningReturnContinuation.visible ? (');
    const cardBranch = home.indexOf(') : inductionCardVisible ? (');
    const portal = home.indexOf('{/* Portal / Orb */}');
    expect(cardBranch).toBeGreaterThan(morning);
    expect(portal).toBeGreaterThan(cardBranch);
  });

  it('begins the introduction only when the person chooses, as a free factory journey', () => {
    expect(home).toContain("navigation.navigate('LucidJourneyPlayer', { journey: MIRROR_INTRO_JOURNEY, playbackKind: 'factory' });");
    expect(home).toContain('trackIntroListenPressed(');
    expect(home).toContain('trackIntroSkipped(');
    expect(home).toContain('trackIntroOffered(');
  });

  it('begins the Induction only when the person chooses, as a free factory journey', () => {
    expect(home).toContain("navigation.navigate('LucidJourneyPlayer', { journey: INDUCTION_JOURNEY, playbackKind: 'factory' });");
    for (const source of [card, welcome]) {
      // Neither can start audio: they import nothing that plays sound.
      expect(source).not.toMatch(/expo-av|track-player|proceduralAudioEngine|\bplay\(/i);
    }
    expect(card).toContain('onPress={onBegin}');
  });

  it('records the funnel: listen pressed, skipped, begun, finished or left early', () => {
    expect(home).toContain('trackInductionListenPressed(');
    expect(home).toContain('trackInductionDismissed(');
    expect(player).toContain('noteInductionStarted();');
    const confirmed = player.indexOf('startConfirmed = true;');
    expect(player.indexOf('noteInductionStarted();', confirmed)).toBeGreaterThan(confirmed);
    expect(player).toContain("advanceInductionStatus('started')");
    expect(player).toContain("advanceInductionStatus('completed')");
    expect(player).toContain('noteInductionEnded(outcome, positionOverrideMs ?? currentPositionRef.current);');
  });

  it('touches nothing about subscriptions or entitlements', () => {
    for (const source of [card, welcome, read('core/inductionState.ts'), read('core/inductionAnalytics.ts')]) {
      expect(source).not.toMatch(/Purchases|entitlement|paywall|membership|playbackPolicy/i);
    }
  });

  it('keeps The Induction on Lucid Journeys in every build, outside the Practices group, as its own place', () => {
    const journeys = read('screens/LucidJourneysScreen.tsx');
    expect(journeys).toContain('{renderJourney(MIRROR_INTRO_JOURNEY)}');
    expect(journeys.indexOf('{renderJourney(MIRROR_INTRO_JOURNEY)}')).toBeLessThan(journeys.indexOf('{renderJourney(INDUCTION_JOURNEY)}'));
    expect(journeys).toContain('{renderJourney(INDUCTION_JOURNEY)}');
    expect(journeys).not.toContain('INNER_LAB_BUILD');
    // It is drawn above the Practices heading, and not among the three practices inside it.
    expect(journeys.indexOf('{renderJourney(INDUCTION_JOURNEY)}')).toBeLessThan(journeys.indexOf('<Text style={[Typography.display, styles.cardTitle, styles.practicesTitle]}>Practices</Text>'));
    expect(journeys).toContain('{[lucidReturn, lucidThreshold, lucidSignal].map(renderJourney)}');
  });
});
