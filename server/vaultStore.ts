import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { AdminOrderEntry, AdminPromoEntry, DeliveryProof, VerifiedReview } from '../shared/types.ts';
import { AUTHORITATIVE_PRODUCTS, INITIAL_DELIVERY_PROOFS, INITIAL_VERIFIED_REVIEWS } from './catalog.ts';

/**
 * All 20 verified working Discord Nitro Monthly promo codes
 * (16 from batch 1 + 4 from batch 2, all verified live with uses: 0/1, expires_at: 2027-12-04).
 * 4 already-used codes from batch 1 were excluded automatically.
 * This file is strictly server-side and never imported by client code.
 */
const VERIFIED_WORKING_PROMO_CODES = [
  '89NKfYTbnsrpjdwYNuCRV8Ak',
  '8B3q4rTUm9JzTyqCrJdQEXzZ',
  '6HBgXwff7epj6pxKPpuTAbFu',
  '8FXSvs6STGhbjxT7t4suUQqS',
  '5gErEPsSxDqNbqVa66de2RaN',
  '5KCx5M9SwNZFvfJrYBvRZ3ZC',
  '2wEHevx478p5q7fp3yTGdVvz',
  '6SHD5tCgdp4A7P8DhKa37C3d',
  '5ggBWxJNj5sPqxk9SNw7D79k',
  '6H9VgDZNCawUgwa22AZxEaNq',
  '8ATs4FTRKRBNhK3Cz5Qvrv5U',
  '6sm3jSgsXYEP27R9Atxh4qEy',
  '5a4JexZNBNf7nRXua2Fb6Bxg',
  '6UhN7jdwxvvesYMDWCs95zMu',
  '8AMFAGCCE8nrfaCuCB749Ej2',
  '7ERDhyv6bAESRXcF7SVb5Q9z',
  // Batch 2 verified working links (all 4 valid until 2027-12-04)
  '7g2YFMvNHhuZqykxK3k6BHD4',
  '7S4ddpHEYZc8kjZkC6THawWp',
  '2zR7pAsPx7cy84vjpp8vuhEQ',
  '7zNF9kEpFzsHHnPt6F7tqvWx',
] as const;

const DEFAULT_MAINTENANCE_IDS = AUTHORITATIVE_PRODUCTS.filter((p) => p.underMaintenance).map((p) => p.id);

interface StoredOrder extends AdminOrderEntry {
  trackingPinHash: string;
}

interface VaultData {
  adminPasswordHash: string | null;
  ownerWebhookUrl?: string | null;
  promos: AdminPromoEntry[];
  orders: StoredOrder[];
  reviews: VerifiedReview[];
  proofs: DeliveryProof[];
  excludedUsedCount: number;
  maintenanceProductIds: string[];
}

const VAULT_DIR = path.resolve(process.cwd(), '.vault_data');
const VAULT_FILE = path.join(VAULT_DIR, 'store.json');

function buildInitialVault(): VaultData {
  const nowIso = new Date().toISOString();
  return {
    adminPasswordHash: null,
    promos: VERIFIED_WORKING_PROMO_CODES.map((code, idx) => ({
      id: `prm-${idx + 1}`,
      code,
      url: `https://promos.discord.gg/${code}`,
      status: 'AVAILABLE',
      lastCheckedAt: nowIso,
      expiresAt: '2027-12-04T07:00:00+00:00',
    })),
    orders: [],
    reviews: [...INITIAL_VERIFIED_REVIEWS],
    proofs: [...INITIAL_DELIVERY_PROOFS],
    excludedUsedCount: 4,
    maintenanceProductIds: [...DEFAULT_MAINTENANCE_IDS],
  };
}

let cachedVault: VaultData | null = null;

function ensureVaultLoaded(): VaultData {
  if (cachedVault) return cachedVault;
  try {
    if (!fs.existsSync(VAULT_DIR)) {
      fs.mkdirSync(VAULT_DIR, { recursive: true, mode: 0o700 });
    }
    if (fs.existsSync(VAULT_FILE)) {
      const raw = fs.readFileSync(VAULT_FILE, 'utf8');
      const parsed = JSON.parse(raw) as VaultData;
      if (parsed && Array.isArray(parsed.promos) && Array.isArray(parsed.orders)) {
        let changed = false;
        const nowIso = new Date().toISOString();

        // Sync any newly verified promo codes without duplicating existing ones
        const existingCodes = new Set(parsed.promos.map((p) => p.code));
        for (const code of VERIFIED_WORKING_PROMO_CODES) {
          if (!existingCodes.has(code)) {
            parsed.promos.push({
              id: `prm-${crypto.randomBytes(4).toString('hex')}`,
              code,
              url: `https://promos.discord.gg/${code}`,
              status: 'AVAILABLE',
              lastCheckedAt: nowIso,
              expiresAt: '2027-12-04T07:00:00+00:00',
            });
            changed = true;
          }
        }

        if (!Array.isArray(parsed.maintenanceProductIds)) {
          parsed.maintenanceProductIds = [...DEFAULT_MAINTENANCE_IDS];
          changed = true;
        }

        cachedVault = parsed;
        if (changed) persistVault(cachedVault);
        return cachedVault;
      }
    }
  } catch {
    // Re-initialize cleanly if file does not exist or is unreadable
  }
  cachedVault = buildInitialVault();
  persistVault(cachedVault);
  return cachedVault;
}

function persistVault(vault: VaultData): void {
  if (!fs.existsSync(VAULT_DIR)) {
    fs.mkdirSync(VAULT_DIR, { recursive: true, mode: 0o700 });
  }
  const tmpFile = path.join(VAULT_DIR, `store.${crypto.randomBytes(6).toString('hex')}.tmp`);
  fs.writeFileSync(tmpFile, JSON.stringify(vault, null, 2), { mode: 0o600, encoding: 'utf8' });
  fs.renameSync(tmpFile, VAULT_FILE);
}

export function getVaultSnapshot(): VaultData {
  return ensureVaultLoaded();
}

export function saveVaultMutation(mutator: (vault: VaultData) => void): VaultData {
  const vault = ensureVaultLoaded();
  mutator(vault);
  persistVault(vault);
  return vault;
}

export function hashTrackingPin(pin: string): string {
  return crypto.createHash('sha256').update(pin).digest('hex');
}
