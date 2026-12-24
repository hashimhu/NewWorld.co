import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  arrayUnion,
  arrayRemove,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../lib/firebase.ts';
import {
  BUILDING_MAP,
  CAREER_TRACKS,
  MILITARY_UNIT_MAP,
  RESOURCE_MAP,
  VILLA_CLAIM_COST_K,
  VILLA_TIERS,
  getRankForXp,
} from '../../shared/catalog.ts';
import { COUNTRY_SEEDS, createInitialCountryState } from '../../shared/countries.ts';
import type {
  BorderPolicy,
  BuildRequest,
  BuildingKey,
  CareerTrackId,
  ChatMessage,
  CitizenPoll,
  CountryState,
  ElectionOffice,
  MatchEvent,
  MatchResult,
  MilitaryUnitKey,
  PlayerProfile,
  ResourceKey,
  ToastNotice,
  TradeAssetKind,
  TradeOffer,
  VillaClaim,
} from '../../shared/types.ts';
import { sfx } from '../lib/audio.ts';

const ADMIN_EMAIL = 'amina.zahid0987@gmail.com';
const PAK_PM_EMAIL = 'hashimzahid27@gmail.com';
const PAK_PM_UID = '5YYcO9RBibOjKcc981cTReBaxLe2';
const PAK_PM_NAME = 'Hashim.Creator';
const SHIFT_COOLDOWN_MS = 12_000;
export const MATCH_COOLDOWN_MS = 24 * 60 * 60 * 1000;
export const PM_INACTIVE_MS = 20 * 24 * 60 * 60 * 1000;

function formatDuration(ms: number): string {
  const totalMin = Math.max(1, Math.ceil(ms / 60000));
  const hrs = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  return hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function toVillaDocId(countryCode: string, cityIndex: number, plotIndex: number): string {
  return `${countryCode}_${cityIndex}_${plotIndex}`;
}

function sanitizeText(s: string, maxLen: number): string {
  return s.trim().replace(/\s+/g, ' ').slice(0, maxLen);
}

function toMillis(val: unknown): number {
  if (!val) return Date.now();
  if (typeof val === 'number') return val;
  if (typeof val === 'object' && val !== null && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

export interface StoreTradeOffer extends TradeOffer {
  status: 'open' | 'accepted' | 'cancelled';
}

export function useWorldStore() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  const [player, setPlayer] = useState<PlayerProfile | null>(null);
  const [needsProfile, setNeedsProfile] = useState(false);
  const [creatingProfile, setCreatingProfile] = useState(false);

  const [countryDeltas, setCountryDeltas] = useState<Record<string, Partial<CountryState>>>({});
  const [countriesLoaded, setCountriesLoaded] = useState(false);
  const [villas, setVillas] = useState<Record<string, VillaClaim>>({});
  const [players, setPlayers] = useState<PlayerProfile[]>([]);
  const [trades, setTrades] = useState<StoreTradeOffer[]>([]);
  const [chat, setChat] = useState<ChatMessage[]>([]);
  const [requests, setRequests] = useState<BuildRequest[]>([]);
  const [matches, setMatches] = useState<MatchResult[]>([]);
  const [polls, setPolls] = useState<CitizenPoll[]>([]);
  const [pmLastMatchAt, setPmLastMatchAt] = useState<number>(0);
  const [toasts, setToasts] = useState<ToastNotice[]>([]);
  const matchInFlightRef = useRef(false);
  const pakLinkedRef = useRef(false);
  const profileInFlightRef = useRef(false);

  const isAdmin = useMemo(() => {
    return Boolean(user?.emailVerified && user.email?.toLowerCase() === ADMIN_EMAIL);
  }, [user]);

  const isPakPM = useMemo(() => {
    return Boolean(
      user && (user.uid === PAK_PM_UID || (user.emailVerified && user.email?.toLowerCase() === PAK_PM_EMAIL))
    );
  }, [user]);

  const notify = useCallback((kind: ToastNotice['kind'], message: string) => {
    const id = makeId('t');
    setToasts((prev) => [...prev.slice(-3), { id, kind, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Merge static 50-country seed with live Firestore delta docs
  const countries = useMemo<CountryState[]>(() => {
    return COUNTRY_SEEDS.map((seed) => {
      const base = createInitialCountryState(seed);
      const delta = countryDeltas[seed.code];
      if (!delta) return base;
      return {
        ...base,
        ...delta,
        border: { ...base.border, ...(delta.border ?? {}) },
        resources: { ...base.resources, ...(delta.resources ?? {}) },
        military: { ...base.military, ...(delta.military ?? {}) },
        football: { ...base.football, ...(delta.football ?? {}) },
        cricket: { ...base.cricket, ...(delta.cricket ?? {}) },
        cityBuildings: { ...base.cityBuildings, ...(delta.cityBuildings ?? {}) },
        election: delta.election
          ? {
              ...base.election,
              ...delta.election,
              candidates: {
                president: delta.election.candidates?.president ?? [],
                prime_minister: delta.election.candidates?.prime_minister ?? [],
              },
              voters: {
                president: delta.election.voters?.president ?? [],
                prime_minister: delta.election.voters?.prime_minister ?? [],
              },
            }
          : base.election,
      };
    });
  }, [countryDeltas]);

  const countryMap = useMemo(() => {
    return Object.fromEntries(countries.map((c) => [c.code, c])) as Record<string, CountryState>;
  }, [countries]);

  // 1. Auth state subscription
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      setAuthReady(true);
      if (!u) {
        setPlayer(null);
        setNeedsProfile(false);
        return;
      }
      try {
        const snap = await getDoc(doc(db, 'players', u.uid));
        if (snap.exists()) {
          const d = snap.data();
          setPlayer({
            id: d.id,
            name: d.name,
            homeCountry: d.homeCountry,
            cashK: d.cashK,
            careerTrack: d.careerTrack,
            careerXp: d.careerXp,
            careerRank: d.careerRank,
            villaIds: [],
            prestige: d.prestige,
            isWorldBuilder: Boolean(d.isWorldBuilder || (u.emailVerified && u.email?.toLowerCase() === ADMIN_EMAIL)),
            lastShiftAt: d.lastShiftAt || 0,
            lastSeenAt: toMillis(d.updatedAt),
          });
          setNeedsProfile(false);
        } else {
          setNeedsProfile(true);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `players/${u.uid}`);
      }
    });
    return unsub;
  }, []);

  // 2. Real-time Firestore subscriptions (strictly gated on authReady && user && bounded with limit)
  useEffect(() => {
    if (!authReady || !user) return;
    const uid = user.uid;
    const unsubs: (() => void)[] = [];

    // Self profile live sync
    unsubs.push(
      onSnapshot(
        doc(db, 'players', uid),
        (snap) => {
          if (snap.exists()) {
            const d = snap.data();
            setPlayer((prev) => ({
              id: d.id,
              name: d.name,
              homeCountry: d.homeCountry,
              cashK: d.cashK,
              careerTrack: d.careerTrack,
              careerXp: d.careerXp,
              careerRank: d.careerRank,
              villaIds: prev?.villaIds ?? [],
              prestige: d.prestige,
              isWorldBuilder: Boolean(d.isWorldBuilder || (user.emailVerified && user.email?.toLowerCase() === ADMIN_EMAIL)),
              lastShiftAt: d.lastShiftAt || 0,
              lastSeenAt: toMillis(d.updatedAt),
            }));
            setNeedsProfile(false);
          }
        },
        (err) => handleFirestoreError(err, OperationType.GET, `players/${uid}`)
      )
    );

    // Countries deltas (max 50 docs)
    unsubs.push(
      onSnapshot(
        query(collection(db, 'countries'), where('code', '!=', ''), limit(50)),
        (snap) => {
          const map: Record<string, Partial<CountryState>> = {};
          snap.forEach((docSnap) => {
            const d = docSnap.data();
            map[docSnap.id] = d as Partial<CountryState>;
          });
          setCountryDeltas(map);
          setCountriesLoaded(true);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'countries')
      )
    );

    // Villas (bounded to 120)
    unsubs.push(
      onSnapshot(
        query(collection(db, 'villas'), where('tier', '>=', 1), where('tier', '<=', 4), limit(120)),
        (snap) => {
          const map: Record<string, VillaClaim> = {};
          snap.forEach((docSnap) => {
            const d = docSnap.data();
            map[docSnap.id] = {
              id: d.id,
              countryCode: d.countryCode,
              cityIndex: d.cityIndex,
              plotIndex: d.plotIndex,
              ownerId: d.ownerId,
              ownerName: d.ownerName,
              villaName: d.villaName,
              tier: d.tier,
              claimedAt: toMillis(d.createdAt),
            };
          });
          setVillas(map);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'villas')
      )
    );

    // Players leaderboard (bounded to 50)
    unsubs.push(
      onSnapshot(
        query(collection(db, 'players'), where('villaCount', '>=', 0), limit(50)),
        (snap) => {
          const list: PlayerProfile[] = [];
          snap.forEach((docSnap) => {
            const d = docSnap.data();
            list.push({
              id: d.id,
              name: d.name,
              homeCountry: d.homeCountry,
              cashK: d.cashK,
              careerTrack: d.careerTrack,
              careerXp: d.careerXp,
              careerRank: d.careerRank,
              villaIds: [],
              prestige: d.prestige,
              isWorldBuilder: Boolean(d.isWorldBuilder),
              lastShiftAt: d.lastShiftAt || 0,
              lastSeenAt: toMillis(d.updatedAt),
            });
          });
          setPlayers(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'players')
      )
    );

    // Open & recent trades (bounded to 60)
    unsubs.push(
      onSnapshot(
        query(collection(db, 'trades'), where('status', 'in', ['open', 'accepted', 'cancelled']), limit(60)),
        (snap) => {
          const list: StoreTradeOffer[] = [];
          snap.forEach((docSnap) => {
            const d = docSnap.data();
            list.push({
              id: d.id,
              sellerCountry: d.sellerCountry,
              buyerCountry: d.buyerCountry,
              createdBy: d.createdBy,
              createdByName: d.createdByName,
              assetKind: d.assetKind,
              assetKey: d.assetKey,
              quantity: d.quantity,
              totalPriceM: d.totalPriceM,
              status: d.status,
              createdAt: toMillis(d.createdAt),
            });
          });
          list.sort((a, b) => b.createdAt - a.createdAt);
          setTrades(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'trades')
      )
    );

    // Global chat feed (World, Country & Diplomacy, bounded to 100)
    unsubs.push(
      onSnapshot(
        query(collection(db, 'chat'), where('channel', 'in', ['world', 'diplomacy', 'country']), limit(100)),
        (snap) => {
          const list: ChatMessage[] = [];
          snap.forEach((docSnap) => {
            const d = docSnap.data();
            list.push({
              id: d.id,
              channel: d.channel,
              senderId: d.senderId,
              senderName: d.senderName,
              countryCode: d.countryCode,
              text: d.text,
              createdAt: toMillis(d.createdAt),
            });
          });
          list.sort((a, b) => a.createdAt - b.createdAt);
          setChat(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'chat')
      )
    );

    // Player Build Requests (bounded to 60)
    unsubs.push(
      onSnapshot(
        query(collection(db, 'requests'), where('status', 'in', ['open', 'fulfilled']), limit(60)),
        (snap) => {
          const list: BuildRequest[] = [];
          snap.forEach((docSnap) => {
            const d = docSnap.data();
            list.push({
              id: d.id,
              requesterId: d.requesterId,
              requesterName: d.requesterName,
              countryCode: d.countryCode,
              cityIndex: d.cityIndex,
              buildingKey: d.buildingKey as BuildingKey,
              note: d.note,
              upvotes: Array.isArray(d.upvotes) ? d.upvotes : [],
              status: d.status,
              fulfilledBy: d.fulfilledBy,
              createdAt: toMillis(d.createdAt),
            });
          });
          list.sort((a, b) => b.createdAt - a.createdAt);
          setRequests(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'requests')
      )
    );

    // Recent sports matches (bounded to 25)
    unsubs.push(
      onSnapshot(
        query(collection(db, 'matches'), where('sport', 'in', ['football', 'cricket']), limit(25)),
        (snap) => {
          const list: MatchResult[] = [];
          snap.forEach((docSnap) => {
            const d = docSnap.data();
            list.push({
              id: d.id,
              sport: d.sport,
              homeCode: d.homeCode,
              awayCode: d.awayCode,
              homeScore: d.homeScore,
              awayScore: d.awayScore,
              winnerCode: d.winnerCode,
              stadium: d.stadium,
              revenueM: d.revenueM,
              events: Array.isArray(d.events) ? d.events : [],
              playedBy: typeof d.playedBy === 'string' ? d.playedBy : undefined,
              playedAt: toMillis(d.createdAt),
            });
          });
          list.sort((a, b) => b.playedAt - a.playedAt);
          setMatches(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'matches')
      )
    );

    // PM Citizen Suggestion Polls (bounded to 60)
    unsubs.push(
      onSnapshot(
        query(collection(db, 'polls'), where('status', 'in', ['open', 'closed']), limit(60)),
        (snap) => {
          const list: CitizenPoll[] = [];
          snap.forEach((docSnap) => {
            const d = docSnap.data();
            list.push({
              id: d.id,
              countryCode: d.countryCode,
              createdBy: d.createdBy,
              createdByName: d.createdByName,
              question: d.question,
              options: Array.isArray(d.options) ? d.options : [],
              voteCounts: (d.voteCounts && typeof d.voteCounts === 'object') ? d.voteCounts : {},
              voterIds: Array.isArray(d.voterIds) ? d.voterIds : [],
              status: d.status === 'closed' ? 'closed' : 'open',
              createdAt: toMillis(d.createdAt),
            });
          });
          list.sort((a, b) => b.createdAt - a.createdAt);
          setPolls(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'polls')
      )
    );

    // Current PM's global 24-hour match cooldown lock (1 doc)
    unsubs.push(
      onSnapshot(
        doc(db, 'match_locks', `pm_${uid}`),
        (snap) => {
          if (snap.exists()) {
            setPmLastMatchAt(toMillis(snap.data().lastHostedAt));
          } else {
            setPmLastMatchAt(0);
          }
        },
        () => {
          // Fallback to country + matches checks if lock doc unavailable
        }
      )
    );

    return () => {
      for (const fn of unsubs) fn();
    };
  }, [authReady, user]);

  // One-time migration to ensure Hashim.Creator holds Pakistan's Prime Minister seat instead of Amina
  useEffect(() => {
    if (!countriesLoaded || (!isPakPM && !isAdmin) || !user || !player || pakLinkedRef.current) return;
    const pak = countryDeltas['PAK'];
    const pm = pak?.primeMinister;
    if (pm?.playerId === PAK_PM_UID && pm?.name === PAK_PM_NAME) {
      pakLinkedRef.current = true;
      return;
    }
    const isOldAminaSeat = !pm || !pm.playerId || Boolean(pm.name?.toLowerCase().includes('amina'));
    if (isOldAminaSeat || isPakPM) {
      pakLinkedRef.current = true;
      const now = Date.now();
      void setDoc(
        doc(db, 'countries', 'PAK'),
        {
          code: 'PAK',
          primeMinister: {
            name: PAK_PM_NAME,
            playerId: PAK_PM_UID,
            electedAt: pm?.electedAt && pm.electedAt > 0 && pm.playerId === PAK_PM_UID ? pm.electedAt : now,
            lastActiveAt: now,
          },
          updatedBy: user.uid,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      ).catch(() => {
        pakLinkedRef.current = false;
      });
    }
  }, [countriesLoaded, isPakPM, isAdmin, user, player, countryDeltas]);

  // Auth helpers
  const signInGoogle = useCallback(async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      sfx.claim();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In failed.';
      setAuthError(msg);
      sfx.error();
    } finally {
      setSigningIn(false);
    }
  }, []);

  const logout = useCallback(async () => {
    await signOut(auth);
    setPlayer(null);
    setVillas({});
    setTrades([]);
    setChat([]);
    setRequests([]);
    setMatches([]);
    setPolls([]);
    setPmLastMatchAt(0);
    setCountriesLoaded(false);
    pakLinkedRef.current = false;
  }, []);

  const createProfile = useCallback(
    async (callsign: string, homeCountry: string) => {
      if (!user || profileInFlightRef.current) return;
      const cleanName = sanitizeText(callsign, 40);
      if (cleanName.length < 2) {
        notify('warn', 'Callsign must be at least 2 characters.');
        return;
      }
      profileInFlightRef.current = true;
      setCreatingProfile(true);
      try {
        // Ensure auth ID token is fresh before writing to Firestore
        try {
          await user.getIdToken(false);
        } catch {
          // Proceed with cached token
        }

        // Check if profile already exists (prevents accidental double-create failing rules)
        const playerRef = doc(db, 'players', user.uid);
        const existingSnap = await getDoc(playerRef);
        if (existingSnap.exists()) {
          setNeedsProfile(false);
          return;
        }

        // Isolated private PII record (non-blocking if already created)
        if (user.email) {
          try {
            const privRef = doc(db, 'users_private', user.uid);
            const privSnap = await getDoc(privRef);
            if (!privSnap.exists()) {
              await setDoc(privRef, {
                uid: user.uid,
                email: user.email,
                createdAt: serverTimestamp(),
              });
            }
          } catch (privErr) {
            console.warn('Private record skipped:', privErr);
          }
        }

        await setDoc(playerRef, {
          id: user.uid,
          name: cleanName,
          homeCountry,
          cashK: 650, // Starting grant ($650K) so players can claim a villa immediately!
          careerTrack: 'military',
          careerXp: 0,
          careerRank: 1,
          villaCount: 0,
          prestige: 10,
          isWorldBuilder: false,
          lastShiftAt: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        if (user.uid === PAK_PM_UID || (user.emailVerified && user.email?.toLowerCase() === PAK_PM_EMAIL)) {
          try {
            await setDoc(
              doc(db, 'countries', 'PAK'),
              {
                code: 'PAK',
                primeMinister: { name: PAK_PM_NAME, playerId: PAK_PM_UID, electedAt: Date.now(), lastActiveAt: Date.now() },
                updatedBy: user.uid,
                updatedAt: serverTimestamp(),
              },
              { merge: true }
            );
          } catch (pakErr) {
            console.warn('PAK PM link deferred:', pakErr);
          }
        }

        sfx.claim();
        const isHashim = user.uid === PAK_PM_UID || user.email?.toLowerCase() === PAK_PM_EMAIL;
        notify('success', `Welcome to NewWorld.co, ${cleanName}!${isHashim ? ' You are Prime Minister of Pakistan.' : ''}`);
      } catch (err) {
        const code = (err as { code?: string })?.code;
        if (code === 'permission-denied') {
          notify('error', 'Could not create profile (permission denied). Please sign out, sign in with Google again, and retry.');
          sfx.error();
          return;
        }
        handleFirestoreError(err, OperationType.CREATE, `players/${user.uid}`);
      } finally {
        profileInFlightRef.current = false;
        setCreatingProfile(false);
      }
    },
    [user, notify]
  );

  // Helper to merge-write a country delta cleanly
  const writeCountryDelta = useCallback(
    async (code: string, patch: Record<string, unknown>) => {
      if (!user) return;
      const ref = doc(db, 'countries', code);
      try {
        await setDoc(
          ref,
          {
            code,
            ...patch,
            updatedBy: user.uid,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `countries/${code}`);
      }
    },
    [user]
  );

  // Post a diplomacy ticker message
  const postDiplomacy = useCallback(
    async (countryCode: string, text: string) => {
      if (!user || !player) return;
      const id = makeId('msg');
      try {
        await setDoc(doc(db, 'chat', id), {
          id,
          channel: 'diplomacy',
          senderId: user.uid,
          senderName: player.name,
          countryCode,
          text: sanitizeText(text, 400),
          createdAt: serverTimestamp(),
        });
      } catch {
        // Non-critical announcement
      }
    },
    [user, player]
  );

  // Stamp PM lastActiveAt whenever the incumbent PM acts in their country
  const pmActivityPatch = useCallback(
    (country: CountryState): Record<string, unknown> => {
      if (!user) return {};
      const isPMHere =
        country.primeMinister?.playerId === user.uid ||
        (country.code === 'PAK' && isPakPM);
      if (!isPMHere) return {};
      const now = Date.now();
      return {
        primeMinister: {
          name: country.primeMinister?.name || (country.code === 'PAK' && isPakPM ? PAK_PM_NAME : player?.name || 'Prime Minister'),
          playerId: user.uid,
          electedAt: country.primeMinister?.electedAt && country.primeMinister.electedAt > 0
            ? country.primeMinister.electedAt
            : now,
          lastActiveAt: now,
        },
      };
    },
    [user, player, isPakPM]
  );

  // CLAIM A VILLA (50,000 plots worldwide, enforces border control & visa fee!)
  const claimVilla = useCallback(
    async (countryCode: string, cityIndex: number, plotIndex: number, villaName: string) => {
      if (!user || !player) return;
      const country = countryMap[countryCode];
      if (!country) return;
      const cleanName = sanitizeText(villaName, 50) || `${player.name}'s Villa`;

      // Border control enforcement when claiming abroad
      let visaFeeK = 0;
      if (player.homeCountry !== countryCode) {
        if (country.border.mode === 'closed' && !isAdmin) {
          sfx.error();
          notify('error', `${country.name} borders are CLOSED to foreign citizens.`);
          return;
        }
        visaFeeK = country.border.visaFeeK;
      }

      const totalCostK = VILLA_CLAIM_COST_K + visaFeeK;
      if (player.cashK < totalCostK) {
        sfx.error();
        notify('error', `Need $${totalCostK}K (includes $${visaFeeK}K visa fee). Work a career shift to earn more!`);
        return;
      }

      const villaId = toVillaDocId(countryCode, cityIndex, plotIndex);
      try {
        await runTransaction(db, async (tx) => {
          const villaRef = doc(db, 'villas', villaId);
          const existing = await tx.get(villaRef);
          if (existing.exists()) {
            throw new Error('This villa plot is already claimed!');
          }
          const pRef = doc(db, 'players', user.uid);
          const pSnap = await tx.get(pRef);
          const curCash = pSnap.exists() ? (pSnap.data().cashK as number) : 0;
          const curVillas = pSnap.exists() ? (pSnap.data().villaCount as number) : 0;
          const curPrestige = pSnap.exists() ? (pSnap.data().prestige as number) : 0;
          if (curCash < totalCostK) throw new Error('Insufficient funds.');

          tx.set(villaRef, {
            id: villaId,
            countryCode,
            cityIndex,
            plotIndex,
            ownerId: user.uid,
            ownerName: player.name,
            villaName: cleanName,
            tier: 1,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          tx.update(pRef, {
            cashK: curCash - totalCostK,
            villaCount: curVillas + 1,
            prestige: curPrestige + 15,
            updatedAt: serverTimestamp(),
          });
        });

        // Auto-appoint 1st villa claimant as Prime Minister, 2nd distinct player as President
        const leaderPatch: Record<string, unknown> = {};
        let appointedTitle: string | null = null;
        if (!country.primeMinister) {
          const now = Date.now();
          leaderPatch.primeMinister = { name: player.name, playerId: user.uid, electedAt: now, lastActiveAt: now };
          appointedTitle = 'Prime Minister';
        } else if (!country.president && country.primeMinister.playerId !== user.uid) {
          leaderPatch.president = { name: player.name, playerId: user.uid, electedAt: Date.now() };
          appointedTitle = 'President';
        }

        await writeCountryDelta(countryCode, {
          claimedVillaCount: Math.min(1000, country.claimedVillaCount + 1),
          treasuryM: Number((country.treasuryM + (visaFeeK + 20) / 1000).toFixed(2)),
          ...leaderPatch,
        });

        sfx.claim();
        if (appointedTitle === 'Prime Minister') {
          notify('success', `First villa in ${country.name}! You are now Prime Minister and can build in cities.`);
          void postDiplomacy(countryCode, `claimed the first villa in ${country.name} and became Prime Minister!`);
        } else if (appointedTitle === 'President') {
          notify('success', `Second resident in ${country.name}! You are now President of ${country.name}.`);
          void postDiplomacy(countryCode, `claimed a villa in ${country.name} and became President!`);
        } else {
          notify('success', `Claimed "${cleanName}" in ${country.cities[cityIndex]}, ${country.name}!`);
          void postDiplomacy(countryCode, `claimed villa "${cleanName}" in ${country.cities[cityIndex]}, ${country.name}.`);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Could not claim villa.';
        if (msg.includes('already claimed') || msg.includes('Insufficient')) {
          notify('error', msg);
          sfx.error();
          return;
        }
        handleFirestoreError(err, OperationType.WRITE, `villas/${villaId}`);
      }
    },
    [user, player, countryMap, isAdmin, notify, writeCountryDelta, postDiplomacy]
  );

  // UPGRADE VILLA (Standard -> Courtyard -> Coastal Estate -> Sovereign Palace)
  const upgradeVilla = useCallback(
    async (villa: VillaClaim) => {
      if (!user || !player) return;
      if (villa.ownerId !== user.uid && !isAdmin) return;
      if (villa.tier >= 4) {
        notify('info', 'Villa is already a Sovereign Palace (Max tier).');
        return;
      }
      const nextTier = VILLA_TIERS[villa.tier];
      if (player.cashK < nextTier.upgradeCostK) {
        notify('error', `Need $${nextTier.upgradeCostK}K to upgrade to ${nextTier.label}.`);
        sfx.error();
        return;
      }
      try {
        await updateDoc(doc(db, 'villas', villa.id), {
          tier: nextTier.level,
          updatedAt: serverTimestamp(),
        });
        await updateDoc(doc(db, 'players', user.uid), {
          cashK: player.cashK - nextTier.upgradeCostK,
          prestige: player.prestige + nextTier.prestige,
          updatedAt: serverTimestamp(),
        });
        sfx.build();
        notify('success', `Upgraded "${villa.villaName}" to ${nextTier.label}!`);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `villas/${villa.id}`);
      }
    },
    [user, player, isAdmin, notify]
  );

  // CONSTRUCT BUILDING / LANDMARK / AIRPORT / KFC / MCDONALD'S / MALL / STADIUM
  const constructBuilding = useCallback(
    async (
      countryCode: string,
      cityIndex: number,
      buildingKey: BuildingKey,
      customLabel?: string,
      requestId?: string
    ) => {
      if (!user || !player) return;
      const country = countryMap[countryCode];
      const def = BUILDING_MAP[buildingKey];
      if (!country || !def) return;

      const isPM =
        country.primeMinister?.playerId === user.uid ||
        (country.code === 'PAK' && isPakPM);
      const canBuild = isPM || isAdmin;
      if (!canBuild) {
        sfx.error();
        const pmName = country.primeMinister?.name || 'the first villa owner';
        notify('warn', `Only Prime Minister ${pmName} can build in ${country.name}. Post a demand in Country Chat!`);
        return;
      }
      const isLeader = isPM || country.president?.playerId === user.uid;
      const bypassCost = isAdmin;

      if (!bypassCost) {
        if (country.treasuryM < def.costM) {
          sfx.error();
          notify('error', `${country.name} treasury needs $${def.costM}M to construct ${def.label}.`);
          return;
        }
        for (const [rk, qty] of Object.entries(def.resources) as [ResourceKey, number][]) {
          if ((country.resources[rk] ?? 0) < qty) {
            sfx.error();
            notify('error', `Supply shortage: need ${qty} ${RESOURCE_MAP[rk].label}. Import via Trade Market!`);
            return;
          }
        }
      }

      const nextResources = { ...country.resources };
      if (!bypassCost) {
        for (const [rk, qty] of Object.entries(def.resources) as [ResourceKey, number][]) {
          nextResources[rk] = Math.max(0, (nextResources[rk] ?? 0) - qty);
        }
      }

      const cityKey = String(cityIndex);
      const existingList = country.cityBuildings[cityKey] ?? [];
      const newBuilding = {
        id: makeId('bld'),
        key: buildingKey,
        ...(customLabel ? { customLabel: sanitizeText(customLabel, 50) } : {}),
        builtBy: player.name,
        builtAt: Date.now(),
      };

      const nextFootball = { ...country.football };
      const nextCricket = { ...country.cricket };
      if (buildingKey === 'football_stadium') {
        nextFootball.rating = Math.min(99, nextFootball.rating + 2);
      }
      if (buildingKey === 'cricket_stadium') {
        nextCricket.rating = Math.min(99, nextCricket.rating + 2);
      }

      await writeCountryDelta(countryCode, {
        treasuryM: bypassCost ? country.treasuryM : Math.max(0, country.treasuryM - def.costM),
        gdpB: Math.round(country.gdpB + def.gdpBonusB),
        happiness: Math.min(100, Math.max(10, country.happiness + def.happinessBonus)),
        supplyChainIndex: Math.min(100, country.supplyChainIndex + Math.round(def.supplyBonus * 0.4)),
        resources: nextResources,
        football: nextFootball,
        cricket: nextCricket,
        cityBuildings: {
          ...country.cityBuildings,
          [cityKey]: [...existingList, newBuilding],
        },
        ...pmActivityPatch(country),
      });

      if (requestId) {
        try {
          await updateDoc(doc(db, 'requests', requestId), {
            status: 'fulfilled',
            fulfilledBy: player.name,
            updatedAt: serverTimestamp(),
          });
        } catch {
          // Ignore if already fulfilled
        }
      }

      await updateDoc(doc(db, 'players', user.uid), {
        prestige: player.prestige + (isLeader ? 25 : 15),
        updatedAt: serverTimestamp(),
      });

      sfx.build();
      notify('success', `Built ${customLabel || def.label} in ${country.cities[cityIndex]}, ${country.name}!`);
      void postDiplomacy(
        countryCode,
        `constructed ${customLabel || def.label} in ${country.cities[cityIndex]}, ${country.name}.`
      );
    },
    [user, player, countryMap, isAdmin, isPakPM, notify, writeCountryDelta, postDiplomacy, pmActivityPatch]
  );

  // CAREER TRACK & WORK SHIFT (Military, Civil, Sports, Politics)
  const selectCareerTrack = useCallback(
    async (track: CareerTrackId) => {
      if (!user || !player) return;
      const newRank = getRankForXp(track, player.careerXp);
      try {
        await updateDoc(doc(db, 'players', user.uid), {
          careerTrack: track,
          careerRank: newRank.rank,
          updatedAt: serverTimestamp(),
        });
        sfx.click();
        notify('info', `Assigned to ${CAREER_TRACKS[track].label} as ${newRank.title}.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `players/${user.uid}`);
      }
    },
    [user, player, notify]
  );

  const workCareerShift = useCallback(async () => {
    if (!user || !player) return;
    const now = Date.now();
    const waitMs = SHIFT_COOLDOWN_MS - (now - player.lastShiftAt);
    if (waitMs > 0) {
      notify('warn', `Next shift ready in ${Math.ceil(waitMs / 1000)}s.`);
      return;
    }

    const curRank = getRankForXp(player.careerTrack, player.careerXp);
    const ownedVillas = Object.values(villas).filter((v) => v.ownerId === user.uid);
    const villaIncomeK = ownedVillas.reduce((sum, v) => sum + (VILLA_TIERS[v.tier - 1]?.incomePerTickK ?? 15), 0);
    const earnedK = curRank.salaryK + villaIncomeK;
    const nextXp = player.careerXp + 65;
    const nextRank = getRankForXp(player.careerTrack, nextXp);

    try {
      await updateDoc(doc(db, 'players', user.uid), {
        cashK: player.cashK + earnedK,
        careerXp: nextXp,
        careerRank: nextRank.rank,
        prestige: player.prestige + (nextRank.rank > curRank.rank ? 40 : 6),
        lastShiftAt: now,
        updatedAt: serverTimestamp(),
      });
      sfx.trade();
      if (nextRank.rank > curRank.rank) {
        notify('success', `Promoted to ${nextRank.title}! Earned $${earnedK}K (salary + villa yield).`);
        void postDiplomacy(player.homeCountry, `earned promotion to ${nextRank.title} in ${CAREER_TRACKS[player.careerTrack].label}.`);
      } else {
        notify('success', `Shift complete! +$${earnedK}K (+$${curRank.salaryK}K salary, +$${villaIncomeK}K villa yield).`);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `players/${user.uid}`);
    }
  }, [user, player, villas, notify, postDiplomacy]);

  // LIVE ELECTIONS (Prime Minister & President in every country)
  const nominateForOffice = useCallback(
    async (countryCode: string, office: ElectionOffice, platform: string) => {
      if (!user || !player) return;
      const country = countryMap[countryCode];
      if (!country) return;
      const list = country.election.candidates[office];
      if (list.some((c) => c.playerId === user.uid)) {
        notify('info', 'You are already on the ballot for this office.');
        return;
      }
      const nextList = [
        ...list,
        {
          playerId: user.uid,
          playerName: player.name,
          office,
          platform: sanitizeText(platform, 120) || 'Prosperity, strong borders, and world leadership.',
          votes: 0,
        },
      ];
      await writeCountryDelta(countryCode, {
        election: {
          ...country.election,
          candidates: {
            ...country.election.candidates,
            [office]: nextList,
          },
        },
      });
      sfx.vote();
      notify('success', `You are now running for ${office === 'president' ? 'President' : 'Prime Minister'} of ${country.name}!`);
      void postDiplomacy(countryCode, `entered the ${country.name} race for ${office === 'president' ? 'President' : 'Prime Minister'}.`);
    },
    [user, player, countryMap, notify, writeCountryDelta, postDiplomacy]
  );

  const castVote = useCallback(
    async (countryCode: string, office: ElectionOffice, candidateId: string) => {
      if (!user || !player) return;
      const country = countryMap[countryCode];
      if (!country) return;
      const alreadyVoted = country.election.voters[office].includes(user.uid);
      if (alreadyVoted) {
        notify('warn', 'You have already voted in this race.');
        return;
      }
      const nextCandidates = country.election.candidates[office].map((c) =>
        c.playerId === candidateId ? { ...c, votes: c.votes + 1 } : c
      );
      await writeCountryDelta(countryCode, {
        election: {
          ...country.election,
          candidates: {
            ...country.election.candidates,
            [office]: nextCandidates,
          },
          voters: {
            ...country.election.voters,
            [office]: [...country.election.voters[office], user.uid],
          },
        },
      });
      sfx.vote();
      notify('success', `Vote recorded for ${office === 'president' ? 'President' : 'Prime Minister'} of ${country.name}.`);
    },
    [user, player, countryMap, notify, writeCountryDelta]
  );

  const closeElection = useCallback(
    async (countryCode: string) => {
      if (!user || !player) return;
      const country = countryMap[countryCode];
      if (!country) return;

      const presSorted = [...country.election.candidates.president].sort((a, b) => b.votes - a.votes);
      const pmSorted = [...country.election.candidates.prime_minister].sort((a, b) => b.votes - a.votes);

      const newPres = presSorted[0]
        ? { name: presSorted[0].playerName, playerId: presSorted[0].playerId, electedAt: Date.now() }
        : country.president;
      const now = Date.now();
      const newPm = pmSorted[0]
        ? { name: pmSorted[0].playerName, playerId: pmSorted[0].playerId, electedAt: now, lastActiveAt: now }
        : country.primeMinister;

      await writeCountryDelta(countryCode, {
        president: newPres,
        primeMinister: newPm,
        election: {
          cycle: country.election.cycle + 1,
          endsAt: Date.now() + 1000 * 60 * 60 * 24,
          candidates: { president: [], prime_minister: [] },
          voters: { president: [], prime_minister: [] },
        },
      });

      sfx.match();
      notify('success', `Election certified in ${country.name}!`);
      void postDiplomacy(
        countryCode,
        `certified Cycle #${country.election.cycle} election — President: ${newPres?.name ?? 'Vacant'} · PM: ${newPm?.name ?? 'Vacant'}.`
      );
    },
    [user, player, countryMap, notify, writeCountryDelta, postDiplomacy]
  );

  // BORDER CONTROL & TAX POLICY
  const updateBorderPolicy = useCallback(
    async (countryCode: string, border: BorderPolicy, taxPct: number) => {
      if (!user || !player) return;
      const country = countryMap[countryCode];
      if (!country) return;
      await writeCountryDelta(countryCode, {
        border: {
          mode: border.mode,
          visaFeeK: Math.max(0, Math.min(500, Math.round(border.visaFeeK))),
          importTariffPct: Math.max(0, Math.min(45, Math.round(border.importTariffPct))),
          requirePermit: border.requirePermit,
        },
        taxPct: Math.max(5, Math.min(45, Math.round(taxPct))),
        ...pmActivityPatch(country),
      });
      sfx.click();
      notify('success', `Updated ${country.name} borders to ${border.mode.toUpperCase()} (${border.importTariffPct}% tariff).`);
      void postDiplomacy(
        countryCode,
        `set border policy to ${border.mode.toUpperCase()} · ${border.importTariffPct}% tariff · $${border.visaFeeK}K visa.`
      );
    },
    [user, player, countryMap, notify, writeCountryDelta, postDiplomacy, pmActivityPatch]
  );

  // SUPPLY CHAIN: MANUFACTURE FIGHTER JETS & MILITARY HARDWARE
  const produceMilitary = useCallback(
    async (countryCode: string, unitKey: MilitaryUnitKey, quantity: number) => {
      if (!user || !player) return;
      const country = countryMap[countryCode];
      const def = MILITARY_UNIT_MAP[unitKey];
      if (!country || !def || quantity < 1) return;

      const costM = def.basePriceM * quantity * 0.7; // Domestic build costs 70% cash + supply chain materials
      if (!isAdmin && country.treasuryM < costM) {
        sfx.error();
        notify('error', `Treasury needs $${Math.round(costM)}M to produce ${quantity}x ${def.label}.`);
        return;
      }

      const nextRes = { ...country.resources };
      if (!isAdmin) {
        for (const [rk, rqty] of Object.entries(def.recipe) as [ResourceKey, number][]) {
          const needed = rqty * quantity;
          if ((nextRes[rk] ?? 0) < needed) {
            sfx.error();
            notify('error', `Need ${needed} ${RESOURCE_MAP[rk].label} in supply chain. Import via Trade Market!`);
            return;
          }
          nextRes[rk] -= needed;
        }
      }

      await writeCountryDelta(countryCode, {
        treasuryM: isAdmin ? country.treasuryM : Math.round(country.treasuryM - costM),
        resources: nextRes,
        military: {
          ...country.military,
          [unitKey]: (country.military[unitKey] ?? 0) + quantity,
        },
      });
      sfx.build();
      notify('success', `Manufactured ${quantity}x ${def.label} for ${country.name}!`);
      void postDiplomacy(countryCode, `commissioned ${quantity}x ${def.label} from domestic supply lines.`);
    },
    [user, player, countryMap, isAdmin, notify, writeCountryDelta, postDiplomacy]
  );

  // GLOBAL ARMS & RESOURCE TRADE MARKET
  const createTradeOffer = useCallback(
    async (
      sellerCountry: string,
      assetKind: TradeAssetKind,
      assetKey: string,
      quantity: number,
      totalPriceM: number,
      buyerCountry?: string
    ) => {
      if (!user || !player) return;
      const country = countryMap[sellerCountry];
      if (!country) return;
      const qty = Math.max(1, Math.round(quantity));
      const price = Math.max(1, Math.round(totalPriceM));

      const available =
        assetKind === 'military'
          ? country.military[assetKey as MilitaryUnitKey] ?? 0
          : country.resources[assetKey as ResourceKey] ?? 0;

      if (available < qty) {
        sfx.error();
        notify('error', `${country.name} only holds ${available} units.`);
        return;
      }

      const id = makeId('trd');
      try {
        await setDoc(doc(db, 'trades', id), {
          id,
          sellerCountry,
          buyerCountry: buyerCountry || '',
          createdBy: user.uid,
          createdByName: player.name,
          assetKind,
          assetKey,
          quantity: qty,
          totalPriceM: price,
          status: 'open',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        sfx.trade();
        notify('success', `Listed ${qty}x ${assetKey} from ${country.name} for $${price}M.`);
        void postDiplomacy(sellerCountry, `listed ${qty}x ${assetKey} on the Global Arms & Supply Market ($${price}M).`);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `trades/${id}`);
      }
    },
    [user, player, countryMap, notify, postDiplomacy]
  );

  const acceptTradeOffer = useCallback(
    async (trade: StoreTradeOffer, buyerCode: string) => {
      if (!user || !player) return;
      if (trade.status !== 'open') return;
      if (trade.sellerCountry === buyerCode) {
        notify('warn', 'Pick a different importing country.');
        return;
      }
      if (trade.buyerCountry && trade.buyerCountry !== buyerCode) {
        notify('warn', `This treaty is reserved for ${trade.buyerCountry}.`);
        return;
      }
      const seller = countryMap[trade.sellerCountry];
      const buyer = countryMap[buyerCode];
      if (!seller || !buyer) return;

      if ((seller.border.mode === 'closed' || buyer.border.mode === 'closed') && !isAdmin) {
        sfx.error();
        notify('error', `Border closed between ${seller.name} and ${buyer.name}. Trade blocked!`);
        return;
      }

      const tariffM = Math.round(trade.totalPriceM * (buyer.border.importTariffPct / 100));
      const totalWithTariff = trade.totalPriceM + tariffM;
      if (buyer.treasuryM < trade.totalPriceM) {
        sfx.error();
        notify('error', `${buyer.name} treasury needs $${trade.totalPriceM}M.`);
        return;
      }

      if (trade.assetKind === 'military') {
        const key = trade.assetKey as MilitaryUnitKey;
        if ((seller.military[key] ?? 0) < trade.quantity) {
          notify('error', `${seller.name} no longer has enough ${key}.`);
          return;
        }
        await writeCountryDelta(seller.code, {
          treasuryM: Math.round(seller.treasuryM + trade.totalPriceM),
          military: { ...seller.military, [key]: seller.military[key] - trade.quantity },
        });
        await writeCountryDelta(buyer.code, {
          treasuryM: Math.max(0, Math.round(buyer.treasuryM - totalWithTariff + tariffM)), // tariff retained domestically
          military: { ...buyer.military, [key]: (buyer.military[key] ?? 0) + trade.quantity },
        });
      } else {
        const key = trade.assetKey as ResourceKey;
        if ((seller.resources[key] ?? 0) < trade.quantity) {
          notify('error', `${seller.name} no longer has enough ${key}.`);
          return;
        }
        await writeCountryDelta(seller.code, {
          treasuryM: Math.round(seller.treasuryM + trade.totalPriceM),
          resources: { ...seller.resources, [key]: seller.resources[key] - trade.quantity },
        });
        await writeCountryDelta(buyer.code, {
          treasuryM: Math.max(0, Math.round(buyer.treasuryM - trade.totalPriceM)),
          resources: { ...buyer.resources, [key]: (buyer.resources[key] ?? 0) + trade.quantity },
        });
      }

      try {
        await updateDoc(doc(db, 'trades', trade.id), {
          status: 'accepted',
          buyerCountry: buyerCode,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `trades/${trade.id}`);
      }

      sfx.trade();
      notify('success', `Deal executed: ${buyer.name} acquired ${trade.quantity}x ${trade.assetKey} from ${seller.name}!`);
      void postDiplomacy(
        buyerCode,
        `completed arms/supply deal: ${trade.quantity}x ${trade.assetKey} from ${seller.name} ($${trade.totalPriceM}M · ${buyer.border.importTariffPct}% tariff).`
      );
    },
    [user, player, countryMap, isAdmin, notify, writeCountryDelta, postDiplomacy]
  );

  const cancelTradeOffer = useCallback(
    async (tradeId: string) => {
      if (!user) return;
      try {
        await updateDoc(doc(db, 'trades', tradeId), {
          status: 'cancelled',
          updatedAt: serverTimestamp(),
        });
        notify('info', 'Trade offer cancelled.');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `trades/${tradeId}`);
      }
    },
    [user, notify]
  );

  // COLLECT ECONOMY & SUPPLY YIELD (on-demand — zero background write loops!)
  const collectEconomyYield = useCallback(
    async (countryCode: string) => {
      if (!user || !player) return;
      const country = countryMap[countryCode];
      if (!country) return;
      const buildingCount = Object.values(country.cityBuildings).reduce((s, l) => s + l.length, 0);
      const taxIncomeM = Math.round((country.gdpB * 0.04 * (country.taxPct / 20)) + buildingCount * 8);
      const nextRes = { ...country.resources };
      for (const rk of Object.keys(country.production) as ResourceKey[]) {
        nextRes[rk] = Math.min(9999, (nextRes[rk] ?? 0) + country.production[rk]);
      }
      await writeCountryDelta(countryCode, {
        treasuryM: Math.round(country.treasuryM + taxIncomeM),
        resources: nextRes,
        supplyChainIndex: Math.min(100, Math.max(40, country.supplyChainIndex + 1)),
      });
      sfx.trade();
      notify('success', `Collected $${taxIncomeM}M tax & supply production cycle for ${country.name}.`);
    },
    [user, player, countryMap, notify, writeCountryDelta]
  );

  // SPORTS: LIVE FOOTBALL & CRICKET MATCH SIMULATION
  const playSportsMatch = useCallback(
    async (sport: 'football' | 'cricket', homeCode: string, awayCode: string): Promise<MatchResult | null> => {
      if (!user || !player) return null;
      if (homeCode === awayCode) {
        notify('warn', 'Select two different nations.');
        return null;
      }
      const home = countryMap[homeCode];
      const away = countryMap[awayCode];
      if (!home || !away) return null;

      // Only the home country's Prime Minister can host Football & Cricket matches
      const isHomePM =
        home.primeMinister?.playerId === user.uid ||
        (home.code === 'PAK' && isPakPM);
      if (!isHomePM) {
        sfx.error();
        const pmName = home.primeMinister?.name || 'the Prime Minister';
        notify('warn', `Only Prime Minister ${pmName} can host matches for ${home.name}.`);
        return null;
      }

      // Prevent double-clicks before Firestore finishes committing
      if (matchInFlightRef.current) return null;

      // Limit: 1 match per 24 hours per Prime Minister AND per home country
      const recentByUserMs = matches.reduce(
        (max, m) => (m.playedBy === user.uid ? Math.max(max, m.playedAt) : max),
        0
      );
      const recentByHomeMs = matches.reduce(
        (max, m) => (m.homeCode === homeCode ? Math.max(max, m.playedAt) : max),
        0
      );
      const lastPmMs = Math.max(pmLastMatchAt, recentByUserMs);
      const lastCountryMs = Math.max(home.lastMatchHostedAt ?? 0, recentByHomeMs);
      const lastHosted = Math.max(lastPmMs, lastCountryMs);
      const remainingMs = lastHosted + MATCH_COOLDOWN_MS - Date.now();
      if (remainingMs > 0) {
        sfx.error();
        const reason =
          lastPmMs >= lastCountryMs
            ? `You already hosted a match today. Your next match unlocks in ${formatDuration(remainingMs)}.`
            : `${home.name} already hosted a match today. Next match allowed in ${formatDuration(remainingMs)}.`;
        notify('warn', reason);
        return null;
      }

      const homeTeam = home[sport];
      const awayTeam = away[sport];
      const events: MatchEvent[] = [];
      let homeScoreStr = '';
      let awayScoreStr = '';
      let winnerCode: string | 'draw' = 'draw';

      if (sport === 'football') {
        const diff = (homeTeam.rating + 3 - awayTeam.rating) / 14;
        const hGoals = Math.max(0, Math.round(Math.random() * 2.8 + Math.max(0, diff * 1.4)));
        const aGoals = Math.max(0, Math.round(Math.random() * 2.4 + Math.max(0, -diff * 1.4)));
        homeScoreStr = String(hGoals);
        awayScoreStr = String(aGoals);
        winnerCode = hGoals > aGoals ? homeCode : aGoals > hGoals ? awayCode : 'draw';

        for (let i = 0; i < hGoals; i++) {
          const min = 8 + Math.floor(Math.random() * 80);
          events.push({ minuteOrOver: `${min}'`, team: 'home', kind: 'goal', text: `Goal! ${homeTeam.name} strikes home at ${homeTeam.stadium}.` });
        }
        for (let i = 0; i < aGoals; i++) {
          const min = 10 + Math.floor(Math.random() * 78);
          events.push({ minuteOrOver: `${min}'`, team: 'away', kind: 'goal', text: `Goal! ${awayTeam.name} scores on the counter.` });
        }
        events.sort((a, b) => parseInt(a.minuteOrOver, 10) - parseInt(b.minuteOrOver, 10));
        if (events.length === 0) {
          events.push({ minuteOrOver: "67'", team: 'home', kind: 'save', text: 'Brilliant fingertip save keeps it level.' });
        }
      } else {
        // Cricket T20
        const hBase = 140 + (homeTeam.rating - 60) * 1.1;
        const aBase = 138 + (awayTeam.rating - 60) * 1.1;
        const hRuns = Math.max(95, Math.round(hBase + (Math.random() - 0.35) * 65));
        const aRuns = Math.max(90, Math.round(aBase + (Math.random() - 0.35) * 65));
        const hWkts = Math.min(10, Math.floor(Math.random() * 7) + 2);
        const aWkts = Math.min(10, Math.floor(Math.random() * 7) + 2);
        homeScoreStr = `${hRuns}/${hWkts}`;
        awayScoreStr = `${aRuns}/${aWkts}`;
        winnerCode = hRuns > aRuns ? homeCode : aRuns > hRuns ? awayCode : 'draw';

        events.push(
          { minuteOrOver: 'Ov 4.2', team: 'home', kind: 'boundary', text: `Huge SIX over long-on by ${homeTeam.name}!` },
          { minuteOrOver: 'Ov 11.4', team: 'away', kind: 'wicket', text: `Clean bowled! Crucial breakthrough for ${awayTeam.name}.` },
          { minuteOrOver: 'Ov 18.5', team: 'home', kind: 'boundary', text: `Death-overs flourish finishes ${homeTeam.name} at ${homeScoreStr}.` },
          { minuteOrOver: 'Ov 19.3', team: 'away', kind: 'highlight', text: `${awayTeam.name} finishes chase at ${awayScoreStr}.` }
        );
      }

      const revenueM = Math.round(18 + (homeTeam.rating + awayTeam.rating) * 0.25);
      const id = makeId('mtc');
      const result: MatchResult = {
        id,
        sport,
        homeCode,
        awayCode,
        homeScore: homeScoreStr,
        awayScore: awayScoreStr,
        winnerCode,
        stadium: homeTeam.stadium,
        revenueM,
        events,
        playedBy: user.uid,
        playedAt: Date.now(),
      };

      matchInFlightRef.current = true;
      const now = Date.now();
      const pmLockId = `pm_${user.uid}`;
      const ctyLockId = `cty_${homeCode}`;

      try {
        // Atomically verify & lock BOTH the PM and home country on Firestore server time
        await runTransaction(db, async (tx) => {
          const pmLockRef = doc(db, 'match_locks', pmLockId);
          const ctyLockRef = doc(db, 'match_locks', ctyLockId);
          const [pmSnap, ctySnap] = await Promise.all([tx.get(pmLockRef), tx.get(ctyLockRef)]);

          if (pmSnap.exists()) {
            const prevMs = toMillis(pmSnap.data().lastHostedAt);
            const wait = prevMs + MATCH_COOLDOWN_MS - Date.now();
            if (wait > 0) {
              throw new Error(`COOLDOWN:You already hosted a match today. Try again in ${formatDuration(wait)}.`);
            }
          }
          if (ctySnap.exists()) {
            const prevMs = toMillis(ctySnap.data().lastHostedAt);
            const wait = prevMs + MATCH_COOLDOWN_MS - Date.now();
            if (wait > 0) {
              throw new Error(`COOLDOWN:${home.name} already hosted a match today. Try again in ${formatDuration(wait)}.`);
            }
          }

          tx.set(pmLockRef, {
            id: pmLockId,
            ownerId: user.uid,
            countryCode: homeCode,
            lastHostedAt: serverTimestamp(),
          });
          tx.set(ctyLockRef, {
            id: ctyLockId,
            ownerId: user.uid,
            countryCode: homeCode,
            lastHostedAt: serverTimestamp(),
          });
          tx.set(doc(db, 'matches', id), {
            id,
            sport,
            homeCode,
            awayCode,
            homeScore: homeScoreStr,
            awayScore: awayScoreStr,
            winnerCode,
            stadium: homeTeam.stadium,
            revenueM,
            events,
            playedBy: user.uid,
            createdAt: serverTimestamp(),
          });
        });
      } catch (err) {
        matchInFlightRef.current = false;
        const msg = err instanceof Error ? err.message : '';
        if (msg.startsWith('COOLDOWN:')) {
          sfx.error();
          notify('warn', msg.slice('COOLDOWN:'.length));
          return null;
        }
        const code = (err as { code?: string })?.code;
        if (code === 'permission-denied') {
          sfx.error();
          notify('warn', 'Daily match limit active: only 1 match can be hosted every 24 hours.');
          return null;
        }
        handleFirestoreError(err, OperationType.CREATE, `matches/${id}`);
        return null;
      }

      // Immediately update local cooldown state so UI locks with zero lag
      setPmLastMatchAt(now);
      setCountryDeltas((prev) => ({
        ...prev,
        [homeCode]: {
          ...(prev[homeCode] ?? {}),
          lastMatchHostedAt: now,
        },
      }));

      const nextHomeTeam = { ...homeTeam };
      const nextAwayTeam = { ...awayTeam };
      if (winnerCode === homeCode) {
        nextHomeTeam.wins += 1;
        nextHomeTeam.points += 3;
        nextHomeTeam.rating = Math.min(99, nextHomeTeam.rating + 1);
        nextAwayTeam.losses += 1;
      } else if (winnerCode === awayCode) {
        nextAwayTeam.wins += 1;
        nextAwayTeam.points += 3;
        nextAwayTeam.rating = Math.min(99, nextAwayTeam.rating + 1);
        nextHomeTeam.losses += 1;
      } else {
        nextHomeTeam.draws += 1;
        nextAwayTeam.draws += 1;
        nextHomeTeam.points += 1;
        nextAwayTeam.points += 1;
      }

      try {
        await writeCountryDelta(homeCode, {
          treasuryM: Math.round(home.treasuryM + revenueM),
          [sport]: nextHomeTeam,
          lastMatchHostedAt: now,
          ...pmActivityPatch(home),
        });
        await writeCountryDelta(awayCode, {
          [sport]: nextAwayTeam,
        });
      } finally {
        matchInFlightRef.current = false;
      }

      sfx.match();
      const label = sport === 'football' ? 'Football' : 'Cricket T20';
      notify('success', `${label}: ${home.name} ${homeScoreStr} – ${awayScoreStr} ${away.name}! Next match unlocked in 24h.`);
      void postDiplomacy(
        homeCode,
        `${label} FT at ${homeTeam.stadium}: ${home.name} ${homeScoreStr} vs ${awayScoreStr} ${away.name}.`
      );
      return result;
    },
    [user, player, countryMap, matches, pmLastMatchAt, isPakPM, notify, writeCountryDelta, postDiplomacy, pmActivityPatch]
  );

  // GLOBAL & COUNTRY CHAT
  const sendChat = useCallback(
    async (channel: 'world' | 'diplomacy' | 'country', text: string, targetCountryCode?: string) => {
      if (!user || !player) return;
      const clean = sanitizeText(text, 400);
      if (!clean) return;
      const id = makeId('msg');
      const countryCode = targetCountryCode || player.homeCountry;
      try {
        await setDoc(doc(db, 'chat', id), {
          id,
          channel,
          senderId: user.uid,
          senderName: player.name,
          countryCode,
          text: clean,
          createdAt: serverTimestamp(),
        });
        sfx.chat();
        if (channel === 'country') {
          const targetCountry = countryMap[countryCode];
          const patch = targetCountry ? pmActivityPatch(targetCountry) : {};
          if (Object.keys(patch).length > 0) {
            void writeCountryDelta(countryCode, patch);
          }
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `chat/${id}`);
      }
    },
    [user, player, countryMap, pmActivityPatch, writeCountryDelta]
  );

  // PLAYER BUILD REQUESTS (e.g., "Build KFC in Karachi", "Airport in Tokyo") — also posted live to Country Chat!
  const createBuildRequest = useCallback(
    async (countryCode: string, cityIndex: number, buildingKey: BuildingKey, note: string) => {
      if (!user || !player) return;
      const id = makeId('req');
      const country = countryMap[countryCode];
      const bLabel = BUILDING_MAP[buildingKey]?.label ?? buildingKey;
      const cityName = country?.cities[cityIndex] ?? 'City';
      const cleanNote = sanitizeText(note, 240);
      try {
        await setDoc(doc(db, 'requests', id), {
          id,
          requesterId: user.uid,
          requesterName: player.name,
          countryCode,
          cityIndex,
          buildingKey,
          note: cleanNote,
          upvotes: [user.uid],
          status: 'open',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        // Mirror the demand straight into that country's live chat
        const msgId = makeId('msg');
        await setDoc(doc(db, 'chat', msgId), {
          id: msgId,
          channel: 'country',
          senderId: user.uid,
          senderName: player.name,
          countryCode,
          text: `DEMAND: Build ${bLabel} in ${cityName}${cleanNote ? ` — "${cleanNote}"` : ''}`,
          createdAt: serverTimestamp(),
        });
        sfx.chat();
        notify('success', `Demand for ${bLabel} posted to ${country?.name ?? countryCode} Chat!`);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `requests/${id}`);
      }
    },
    [user, player, countryMap, notify]
  );

  const toggleRequestUpvote = useCallback(
    async (req: BuildRequest) => {
      if (!user) return;
      const has = req.upvotes.includes(user.uid);
      try {
        await updateDoc(doc(db, 'requests', req.id), {
          upvotes: has ? arrayRemove(user.uid) : arrayUnion(user.uid),
          updatedAt: serverTimestamp(),
        });
        sfx.click();
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `requests/${req.id}`);
      }
    },
    [user]
  );

  // PM CITIZEN SUGGESTION POLLS
  const createPoll = useCallback(
    async (countryCode: string, question: string, options: string[]) => {
      if (!user || !player) return;
      const country = countryMap[countryCode];
      if (!country) return;
      const isPMHere =
        country.primeMinister?.playerId === user.uid ||
        (country.code === 'PAK' && isPakPM);
      if (!isPMHere && !isAdmin) {
        sfx.error();
        notify('warn', `Only the Prime Minister of ${country.name} can create suggestion polls.`);
        return;
      }
      const cleanQ = sanitizeText(question, 180);
      const cleanOpts = options.map((o) => sanitizeText(o, 80)).filter(Boolean).slice(0, 4);
      if (cleanQ.length < 3 || cleanOpts.length < 2) {
        sfx.error();
        notify('warn', 'Enter a question (3+ chars) and at least 2 poll options.');
        return;
      }
      const voteCounts: Record<string, number> = {};
      cleanOpts.forEach((_, idx) => {
        voteCounts[String(idx)] = 0;
      });
      const id = makeId('poll');
      try {
        await setDoc(doc(db, 'polls', id), {
          id,
          countryCode,
          createdBy: user.uid,
          createdByName: player.name,
          question: cleanQ,
          options: cleanOpts,
          voteCounts,
          voterIds: [],
          status: 'open',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        const patch = pmActivityPatch(country);
        if (Object.keys(patch).length > 0) {
          void writeCountryDelta(countryCode, patch);
        }
        // Announce poll in Country Chat
        const msgId = makeId('msg');
        await setDoc(doc(db, 'chat', msgId), {
          id: msgId,
          channel: 'country',
          senderId: user.uid,
          senderName: player.name,
          countryCode,
          text: `POLL: ${cleanQ} (Vote in the Polls tab!)`,
          createdAt: serverTimestamp(),
        });
        sfx.vote();
        notify('success', `Published citizen poll in ${country.name}!`);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `polls/${id}`);
      }
    },
    [user, player, countryMap, isAdmin, isPakPM, notify, pmActivityPatch, writeCountryDelta]
  );

  const votePoll = useCallback(
    async (poll: CitizenPoll, optionIndex: number) => {
      if (!user || !player) return;
      if (poll.status !== 'open') {
        notify('warn', 'This poll is already closed.');
        return;
      }
      if (poll.voterIds.includes(user.uid)) {
        notify('warn', 'You have already voted in this poll.');
        return;
      }
      if (optionIndex < 0 || optionIndex >= poll.options.length) return;
      try {
        await runTransaction(db, async (tx) => {
          const ref = doc(db, 'polls', poll.id);
          const snap = await tx.get(ref);
          if (!snap.exists()) throw new Error('Poll not found.');
          const d = snap.data();
          if (d.status !== 'open') throw new Error('This poll is already closed.');
          const voters: string[] = Array.isArray(d.voterIds) ? d.voterIds : [];
          if (voters.includes(user.uid)) throw new Error('You have already voted in this poll.');
          const counts: Record<string, number> = { ...(d.voteCounts || {}) };
          const key = String(optionIndex);
          counts[key] = (counts[key] ?? 0) + 1;
          tx.update(ref, {
            voteCounts: counts,
            voterIds: [...voters, user.uid],
            updatedAt: serverTimestamp(),
          });
        });
        sfx.vote();
        notify('success', 'Your poll vote has been recorded!');
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Could not submit vote.';
        if (msg.includes('already') || msg.includes('closed') || msg.includes('not found')) {
          notify('warn', msg);
          sfx.error();
          return;
        }
        handleFirestoreError(err, OperationType.UPDATE, `polls/${poll.id}`);
      }
    },
    [user, player, notify]
  );

  const closePoll = useCallback(
    async (poll: CitizenPoll) => {
      if (!user || !player) return;
      if (poll.createdBy !== user.uid && !isAdmin) {
        notify('warn', 'Only the Prime Minister who created this poll can close it.');
        return;
      }
      try {
        await updateDoc(doc(db, 'polls', poll.id), {
          status: 'closed',
          updatedAt: serverTimestamp(),
        });
        const country = countryMap[poll.countryCode];
        const patch = country ? pmActivityPatch(country) : {};
        if (Object.keys(patch).length > 0) {
          void writeCountryDelta(poll.countryCode, patch);
        }
        sfx.click();
        notify('info', 'Poll closed.');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `polls/${poll.id}`);
      }
    },
    [user, player, isAdmin, countryMap, notify, pmActivityPatch, writeCountryDelta]
  );

  // 20-DAY PM INACTIVITY AUTO-REMOVAL & REPLACEMENT
  const checkPmInactivity = useCallback(
    async (countryCode: string, silent = false) => {
      if (!user || !player) return;
      const country = countryMap[countryCode];
      if (!country || !country.primeMinister) {
        if (!silent) notify('info', `The Prime Minister seat in ${country?.name ?? countryCode} is currently vacant.`);
        return;
      }
      const pm = country.primeMinister;
      // Skip founding seed entry (electedAt === 0) until first action stamps electedAt/lastActiveAt
      if (!pm.electedAt || pm.electedAt <= 0) {
        if (!silent) notify('info', `${pm.name} is the founding Prime Minister of ${country.name} (active).`);
        return;
      }
      const lastActive = pm.lastActiveAt ?? pm.electedAt;
      const inactiveMs = Date.now() - lastActive;
      if (inactiveMs < PM_INACTIVE_MS) {
        if (!silent) {
          const daysInactive = Math.floor(inactiveMs / (24 * 60 * 60 * 1000));
          const daysLeft = Math.max(1, 20 - daysInactive);
          notify('info', `PM ${pm.name} is active (${daysInactive}d since last action · ${daysLeft}d left before auto-removal).`);
        }
        return;
      }

      // Find most recently active citizen (home country or villa owner in this country)
      const villaOwnerIds = new Set(
        Object.values(villas)
          .filter((v) => v.countryCode === countryCode)
          .map((v) => v.ownerId)
      );
      const candidates = players
        .filter((p) => p.id !== pm.playerId && (p.homeCountry === countryCode || villaOwnerIds.has(p.id)))
        .sort((a, b) => (b.lastSeenAt || 0) - (a.lastSeenAt || 0));

      const successor = candidates[0] ?? null;
      const now = Date.now();
      const nextPM = successor
        ? { name: successor.name, playerId: successor.id, electedAt: now, lastActiveAt: now }
        : null;

      await writeCountryDelta(countryCode, { primeMinister: nextPM });

      const announcement = successor
        ? `PM ${pm.name} was automatically removed after 20 days of inactivity. Active citizen ${successor.name} is now Prime Minister of ${country.name}!`
        : `PM ${pm.name} was automatically removed after 20 days of inactivity. The Prime Minister seat in ${country.name} is now open!`;

      void postDiplomacy(countryCode, announcement);
      try {
        const msgId = makeId('msg');
        await setDoc(doc(db, 'chat', msgId), {
          id: msgId,
          channel: 'country',
          senderId: user.uid,
          senderName: player.name,
          countryCode,
          text: announcement,
          createdAt: serverTimestamp(),
        });
      } catch {
        // Non-critical mirror
      }
      sfx.match();
      notify('warn', announcement);
    },
    [user, player, countryMap, villas, players, notify, writeCountryDelta, postDiplomacy]
  );

  return {
    authReady,
    user,
    authError,
    signingIn,
    isAdmin,
    isPakPM,
    player,
    needsProfile,
    creatingProfile,
    countries,
    countryMap,
    villas,
    players,
    trades,
    chat,
    requests,
    matches,
    polls,
    pmLastMatchAt,
    toasts,
    dismissToast,
    signInGoogle,
    logout,
    createProfile,
    claimVilla,
    upgradeVilla,
    constructBuilding,
    selectCareerTrack,
    workCareerShift,
    nominateForOffice,
    castVote,
    closeElection,
    updateBorderPolicy,
    produceMilitary,
    createTradeOffer,
    acceptTradeOffer,
    cancelTradeOffer,
    collectEconomyYield,
    playSportsMatch,
    sendChat,
    createBuildRequest,
    toggleRequestUpvote,
    createPoll,
    votePoll,
    closePoll,
    checkPmInactivity,
  };
}
