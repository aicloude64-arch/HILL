import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import { DEFAULT_CUSTOMIZATIONS, MAX_UPGRADE_LEVEL, STAGE_ORDER, VEHICLE_ORDER } from './catalog';
import { isValidStageId, isValidVehicleId, sanitizeCustomization } from './storage';
import { SaveData, StageId, UpgradeLevels, VehicleCustomization, VehicleId } from './types';

export interface LeaderboardEntry {
  id: string;
  uid: string;
  displayName: string;
  stageId: StageId;
  vehicleId: VehicleId;
  distance: number;
}

export interface CloudUserSavePayload {
  uid: string;
  coins: number;
  freeParts: number;
  selectedVehicle: VehicleId;
  selectedStage: StageId;
  unlockedVehicles: VehicleId[];
  unlockedStages: StageId[];
  upgrades: Record<VehicleId, UpgradeLevels>;
  customizations: Record<VehicleId, VehicleCustomization>;
  bestDistances: Record<StageId, number>;
  careerStats: {
    totalDistance: number;
    totalFlips: number;
  };
  claimedAchievementIds: string[];
  hapticsEnabled: boolean;
  ghostEnabled: boolean;
}

export function subscribeAuth(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, callback);
}

export async function signInDriverWithGoogle(): Promise<User> {
  const credential = await signInWithPopup(auth, googleProvider);
  return credential.user;
}

export async function signOutDriver(): Promise<void> {
  await signOut(auth);
}

function getPublicDriverName(user: User): string {
  const raw = (user.displayName || 'Trail Driver').trim();
  const clean = raw.replace(/\s+/g, ' ').slice(0, 36);
  return clean.length > 0 ? clean : 'Trail Driver';
}

function buildCloudPayload(uid: string, save: SaveData): Record<string, unknown> {
  return {
    uid,
    coins: Math.min(100_000_000, Math.max(0, Math.floor(save.coins))),
    freeParts: Math.min(10_000, Math.max(0, Math.floor(save.freeParts))),
    selectedVehicle: save.selectedVehicle,
    selectedStage: save.selectedStage,
    unlockedVehicles: Array.from(new Set(save.unlockedVehicles)).slice(0, 10),
    unlockedStages: Array.from(new Set(save.unlockedStages)).slice(0, 10),
    upgrades: save.upgrades,
    customizations: save.customizations,
    bestDistances: save.bestDistances,
    careerStats: {
      totalDistance: Math.min(100_000_000, Math.max(0, Math.floor(save.careerStats.totalDistance))),
      totalFlips: Math.min(10_000_000, Math.max(0, Math.floor(save.careerStats.totalFlips))),
    },
    claimedAchievementIds: Array.from(new Set(save.achievements.claimedIds)).slice(0, 32),
    hapticsEnabled: Boolean(save.hapticsEnabled),
    ghostEnabled: Boolean(save.ghostEnabled),
    updatedAt: serverTimestamp(),
  };
}

export async function loadCloudSave(uid: string): Promise<Partial<CloudUserSavePayload> | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return snap.data() as Partial<CloudUserSavePayload>;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function pushCloudSave(uid: string, save: SaveData): Promise<void> {
  const path = `users/${uid}`;
  try {
    await setDoc(doc(db, 'users', uid), buildCloudPayload(uid, save));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function mergeLocalAndCloudSave(
  local: SaveData,
  cloud: Partial<CloudUserSavePayload> | null
): SaveData {
  if (!cloud) return local;

  const unlockedVehicles = Array.from(
    new Set<VehicleId>([
      'jeep',
      ...local.unlockedVehicles,
      ...(Array.isArray(cloud.unlockedVehicles)
        ? cloud.unlockedVehicles.filter(isValidVehicleId)
        : []),
    ])
  );

  const unlockedStages = Array.from(
    new Set<StageId>([
      'countryside',
      ...local.unlockedStages,
      ...(Array.isArray(cloud.unlockedStages)
        ? cloud.unlockedStages.filter(isValidStageId)
        : []),
    ])
  );

  const mergedUpgrades = { ...local.upgrades };
  for (const vid of VEHICLE_ORDER) {
    const lu = local.upgrades[vid];
    const cu = cloud.upgrades?.[vid];
    mergedUpgrades[vid] = {
      engine: Math.min(MAX_UPGRADE_LEVEL, Math.max(lu.engine, cu?.engine ?? 1)),
      suspension: Math.min(MAX_UPGRADE_LEVEL, Math.max(lu.suspension, cu?.suspension ?? 1)),
      tires: Math.min(MAX_UPGRADE_LEVEL, Math.max(lu.tires, cu?.tires ?? 1)),
      fuel: Math.min(MAX_UPGRADE_LEVEL, Math.max(lu.fuel, cu?.fuel ?? 1)),
    };
  }

  const mergedCustomizations = { ...local.customizations };
  for (const vid of VEHICLE_ORDER) {
    mergedCustomizations[vid] = sanitizeCustomization(
      cloud.customizations?.[vid] ?? local.customizations[vid],
      local.customizations[vid] ?? DEFAULT_CUSTOMIZATIONS[vid]
    );
  }

  const mergedBest = { ...local.bestDistances };
  for (const sid of STAGE_ORDER) {
    mergedBest[sid] = Math.max(local.bestDistances[sid] ?? 0, cloud.bestDistances?.[sid] ?? 0);
  }

  const mergedClaimed = Array.from(
    new Set([
      ...local.achievements.claimedIds,
      ...(Array.isArray(cloud.claimedAchievementIds)
        ? cloud.claimedAchievementIds.filter((id): id is string => typeof id === 'string')
        : []),
    ])
  );

  const cloudCoins =
    typeof cloud.coins === 'number' && Number.isFinite(cloud.coins) ? Math.max(0, cloud.coins) : 0;
  const cloudParts =
    typeof cloud.freeParts === 'number' && Number.isFinite(cloud.freeParts)
      ? Math.max(0, cloud.freeParts)
      : 0;

  return {
    ...local,
    coins: Math.max(local.coins, Math.floor(cloudCoins)),
    freeParts: Math.max(local.freeParts, Math.floor(cloudParts)),
    selectedVehicle: isValidVehicleId(cloud.selectedVehicle)
      ? cloud.selectedVehicle
      : local.selectedVehicle,
    selectedStage: isValidStageId(cloud.selectedStage) ? cloud.selectedStage : local.selectedStage,
    unlockedVehicles,
    unlockedStages,
    upgrades: mergedUpgrades,
    customizations: mergedCustomizations,
    bestDistances: mergedBest,
    careerStats: {
      totalDistance: Math.max(
        local.careerStats.totalDistance,
        cloud.careerStats?.totalDistance ?? 0
      ),
      totalFlips: Math.max(local.careerStats.totalFlips, cloud.careerStats?.totalFlips ?? 0),
    },
    achievements: {
      claimedIds: mergedClaimed,
    },
    hapticsEnabled:
      typeof cloud.hapticsEnabled === 'boolean' ? cloud.hapticsEnabled : local.hapticsEnabled,
    ghostEnabled: typeof cloud.ghostEnabled === 'boolean' ? cloud.ghostEnabled : local.ghostEnabled,
  };
}

export async function fetchStageLeaderboard(
  stageId: StageId,
  maxRows = 25
): Promise<LeaderboardEntry[]> {
  const path = 'leaderboard';
  try {
    const q = query(collection(db, 'leaderboard'), where('stageId', '==', stageId), limit(100));
    const snap = await getDocs(q);
    const rows: LeaderboardEntry[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      if (
        typeof data.uid === 'string' &&
        typeof data.displayName === 'string' &&
        isValidStageId(data.stageId) &&
        isValidVehicleId(data.vehicleId) &&
        typeof data.distance === 'number'
      ) {
        rows.push({
          id: docSnap.id,
          uid: data.uid,
          displayName: data.displayName,
          stageId: data.stageId,
          vehicleId: data.vehicleId,
          distance: Math.floor(data.distance),
        });
      }
    });
    rows.sort((a, b) => b.distance - a.distance);
    return rows.slice(0, maxRows);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function submitLeaderboardRecord(
  user: User,
  stageId: StageId,
  vehicleId: VehicleId,
  distance: number
): Promise<boolean> {
  const cleanDistance = Math.floor(Math.max(0, Math.min(500_000, distance)));
  if (cleanDistance < 10) return false;
  const entryId = `${stageId}_${user.uid}`;
  const path = `leaderboard/${entryId}`;

  try {
    const existingSnap = await getDoc(doc(db, 'leaderboard', entryId));
    if (existingSnap.exists()) {
      const prevDist = existingSnap.data()?.distance ?? 0;
      if (typeof prevDist === 'number' && prevDist >= cleanDistance) {
        return false;
      }
    }

    await setDoc(doc(db, 'leaderboard', entryId), {
      uid: user.uid,
      displayName: getPublicDriverName(user),
      stageId,
      vehicleId,
      distance: cleanDistance,
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
