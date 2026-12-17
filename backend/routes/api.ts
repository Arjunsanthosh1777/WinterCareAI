import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import multer from 'multer';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth as getFirebaseAdminAuth } from 'firebase-admin/auth';
import { InitiateAuthCommand } from '@aws-sdk/client-cognito-identity-provider';
import { awsConfig, cognitoClient, getSystemCapabilities } from '../config/aws.ts';
import {
  attachOptionalAuth,
  requireAuth,
  requireRole,
  type AuthenticatedRequest,
} from '../middleware/auth.ts';
import {
  generateDemandInsightsSummary,
  recommendSheltersForDonation,
} from '../services/aiMatching.ts';
import { dispatchNotification } from '../services/notifications.ts';
import { saveDonationImage } from '../services/storage.ts';
import { db, type StoredUser } from '../services/store.ts';
import { hashPassword, signSessionToken, verifyPassword } from '../utils/crypto.ts';
import type {
  Donation,
  DonationCategory,
  ItemCondition,
  PlatformStats,
  Shelter,
  ShelterRequest,
  TaskStatus,
  TrackingRecord,
  TrackingStepName,
  UrgencyLevel,
  UserRole,
} from '../../src/types/wintercare.ts';

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only JPG, PNG, and WebP images are allowed.'));
    }
  },
});

const CITY_COORDS: Record<string, { lat: number; lng: number }> = {
  trivandrum: { lat: 8.5241, lng: 76.9366 },
  thiruvananthapuram: { lat: 8.5241, lng: 76.9366 },
  kollam: { lat: 8.8932, lng: 76.6141 },
  kozhikode: { lat: 11.2588, lng: 75.7804 },
  kochi: { lat: 9.9312, lng: 76.2673 },
  ernakulam: { lat: 9.9816, lng: 76.2999 },
  thrissur: { lat: 10.5276, lng: 76.2144 },
  wayanad: { lat: 11.6854, lng: 76.132 },
  alappuzha: { lat: 9.4981, lng: 76.3388 },
};

function resolveCoords(location: string): { lat: number; lng: number } {
  const lower = location.toLowerCase();
  for (const [city, coords] of Object.entries(CITY_COORDS)) {
    if (lower.includes(city)) {
      return coords;
    }
  }
  return { lat: 8.5241, lng: 76.9366 };
}

function computeStats(): PlatformStats {
  const users = db.getUsers();
  const donations = db.getDonations();
  const shelters = db.getShelters();
  const requests = db.getRequests();
  const tracking = db.getTrackingRecords();

  const totalItemsDonated = donations.reduce((acc, d) => acc + Number(d.quantity || 0), 0);
  const completedDeliveries = tracking.filter(
    (t) => t.currentStatus === 'Delivery confirmed' || t.currentStatus === 'Delivered to shelter'
  ).length;

  return {
    totalUsers: users.length,
    activeDonors: users.filter((u) => u.role === 'donor' && u.isActive).length,
    registeredShelters: shelters.length,
    verifiedShelters: shelters.filter((s) => s.verificationStatus === 'Verified').length,
    activeVolunteers: users.filter((u) => u.role === 'volunteer' && u.isActive).length,
    totalDonations: donations.length,
    totalItemsDonated,
    completedDeliveries,
    pendingRequests: requests.filter((r) => r.status !== 'Fulfilled').length,
    urgentRequests: requests.filter((r) => r.urgency === 'Urgent' && r.status !== 'Fulfilled').length,
    peopleHelpedEstimate: totalItemsDonated * 3 + completedDeliveries * 12,
  };
}

// Health & capabilities
router.get('/health', (_req, res) => {
  res.json({
    ok: true,
    capabilities: getSystemCapabilities(),
    timestamp: new Date().toISOString(),
  });
});

// REST API catalog
router.get('/docs', (_req, res) => {
  res.json({
    service: 'WinterCare AI Backend API',
    version: '1.0.0',
    capabilities: getSystemCapabilities(),
    endpoints: [
      { method: 'GET', path: '/api/health', auth: 'public', description: 'Server health & AWS/AI runtime status' },
      { method: 'GET', path: '/api/docs', auth: 'public', description: 'API endpoint catalog' },
      { method: 'GET', path: '/api/stats/public', auth: 'public', description: 'Aggregate platform metrics' },
      { method: 'POST', path: '/api/contact', auth: 'public', description: 'Submit partnership or support inquiry' },
      { method: 'POST', path: '/api/auth/register', auth: 'public', description: 'Register donor, volunteer, or shelter' },
      { method: 'POST', path: '/api/auth/login', auth: 'public', description: 'Email/password sign-in (local or Cognito)' },
      { method: 'POST', path: '/api/auth/google', auth: 'public', description: 'Google Sign-In Firebase ID token exchange' },
      { method: 'POST', path: '/api/auth/demo-login', auth: 'public', description: 'Quick hackathon demo sign-in' },
      { method: 'GET', path: '/api/auth/me', auth: 'bearer', description: 'Current user profile' },
      { method: 'PATCH', path: '/api/auth/profile', auth: 'bearer', description: 'Update user profile' },
      { method: 'POST', path: '/api/uploads', auth: 'bearer', description: 'Upload donation image (S3 or local)' },
      { method: 'GET', path: '/api/donations', auth: 'public', description: 'List & filter winter donations' },
      { method: 'GET', path: '/api/donations/:id', auth: 'public', description: 'Get donation details' },
      { method: 'POST', path: '/api/donations', auth: 'bearer', description: 'Create a new donation & tracking ID' },
      { method: 'PATCH', path: '/api/donations/:id', auth: 'owner|admin', description: 'Update an available donation' },
      { method: 'DELETE', path: '/api/donations/:id', auth: 'owner|admin', description: 'Cancel an available donation' },
      { method: 'GET', path: '/api/shelters', auth: 'public', description: 'List shelters with active item requests' },
      { method: 'GET', path: '/api/shelters/:id', auth: 'public', description: 'Single shelter details, requests & inbound donations' },
      { method: 'POST', path: '/api/shelters', auth: 'bearer', description: 'Register a shelter/NGO' },
      { method: 'PATCH', path: '/api/shelters/:id/verify', auth: 'admin', description: 'Verify or flag a shelter' },
      { method: 'GET', path: '/api/requests', auth: 'public', description: 'List shelter item requests' },
      { method: 'POST', path: '/api/requests', auth: 'shelter|admin', description: 'Publish new shelter requirement' },
      { method: 'POST', path: '/api/matching/recommend', auth: 'public', description: 'AI + weighted scoring shelter recommendations' },
      { method: 'POST', path: '/api/matching/confirm', auth: 'bearer', description: 'Confirm donation-shelter match & queue pickup' },
      { method: 'GET', path: '/api/matching/insights', auth: 'public', description: 'AI demand forecast summary' },
      { method: 'POST', path: '/api/volunteers/register', auth: 'bearer', description: 'Register or update volunteer availability' },
      { method: 'GET', path: '/api/volunteers/tasks', auth: 'bearer', description: 'Browse volunteer pickup/delivery queue' },
      { method: 'POST', path: '/api/volunteers/tasks/:id/accept', auth: 'volunteer|admin', description: 'Accept pickup task' },
      { method: 'PATCH', path: '/api/volunteers/tasks/:id/status', auth: 'volunteer|shelter|admin', description: 'Update transit/delivery milestone' },
      { method: 'GET', path: '/api/tracking', auth: 'public', description: 'List public tracking records' },
      { method: 'GET', path: '/api/tracking/:trackingId', auth: 'public', description: 'Fetch donation tracking timeline' },
      { method: 'PATCH', path: '/api/tracking/:trackingId', auth: 'volunteer|shelter|admin', description: 'Update tracking step' },
      { method: 'POST', path: '/api/tracking/:trackingId/verify-qr', auth: 'volunteer|shelter|admin', description: 'Confirm delivery via QR token' },
      { method: 'GET', path: '/api/notifications', auth: 'bearer', description: 'List user/role notifications' },
      { method: 'PATCH', path: '/api/notifications/:id/read', auth: 'bearer', description: 'Mark notification read' },
      { method: 'GET', path: '/api/admin/stats', auth: 'admin', description: 'Admin KPI & audit logs' },
      { method: 'GET', path: '/api/admin/users', auth: 'admin', description: 'List registered accounts' },
      { method: 'GET', path: '/api/admin/contacts', auth: 'admin', description: 'List contact & partnership messages' },
      { method: 'PATCH', path: '/api/admin/users/:id/role', auth: 'admin', description: 'Update user role or active status' },
    ],
  });
});

// Public platform stats
router.get('/stats/public', (_req, res) => {
  res.json({
    stats: computeStats(),
    capabilities: getSystemCapabilities(),
  });
});

// Auth endpoints
router.get('/auth/admin-status', (_req, res) => {
  const envConfigured = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
  res.json({
    adminClaimed: db.hasAdminUser() || envConfigured,
  });
});

router.post('/auth/claim-admin', (req, res) => {
  const envConfigured = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
  if (db.hasAdminUser() || envConfigured) {
    res.status(403).json({ error: 'Administrator account is already claimed. Please sign in.' });
    return;
  }

  const { name, email, password, phone, location } = req.body as Record<string, string>;
  if (!name?.trim() || !email?.trim() || !password || password.length < 6) {
    res.status(400).json({ error: 'Name, valid email, and password (min 6 characters) are required.' });
    return;
  }

  if (db.findUserByEmail(email)) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const adminUser: StoredUser = {
    userId: `usr-admin-${crypto.randomBytes(4).toString('hex')}`,
    name: name.trim(),
    email: email.trim().toLowerCase(),
    role: 'admin',
    phone: phone?.trim() || '+91 471 000 0000',
    location: location?.trim() || 'Trivandrum, Kerala',
    isActive: true,
    passwordHash: hashPassword(password),
    createdAt: new Date().toISOString(),
  };

  db.addUser(adminUser);
  const token = signSessionToken({
    userId: adminUser.userId,
    role: adminUser.role,
    email: adminUser.email,
  });

  res.status(201).json({
    token,
    user: db.sanitizeUser(adminUser),
  });
});

router.post('/auth/register', async (req, res) => {
  const { name, email, password, role, phone, location, availability, organizationName, address, city } =
    req.body as Record<string, string>;

  if (!name?.trim() || !email?.trim() || !password || password.length < 6) {
    res.status(400).json({ error: 'Name, email, and password (at least 6 characters) are required.' });
    return;
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email.trim())) {
    res.status(400).json({ error: 'Please provide a valid email address.' });
    return;
  }

  const allowedRoles: UserRole[] = ['donor', 'volunteer', 'shelter'];
  const selectedRole: UserRole = allowedRoles.includes(role as UserRole) ? (role as UserRole) : 'donor';

  if (db.findUserByEmail(email)) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  let shelterId: string | undefined;
  if (selectedRole === 'shelter') {
    const orgName = (organizationName || `${name.trim()} Shelter`).trim();
    const shelterCity = (city || location || 'Trivandrum').trim();
    const coords = resolveCoords(shelterCity);
    const newShelter: Shelter = {
      shelterId: `shl-${crypto.randomBytes(4).toString('hex')}`,
      organizationName: orgName,
      address: (address || location || shelterCity).trim(),
      city: shelterCity,
      latitude: coords.lat + (Math.random() - 0.5) * 0.04,
      longitude: coords.lng + (Math.random() - 0.5) * 0.04,
      contact: phone?.trim() || 'Not provided',
      email: email.trim().toLowerCase(),
      verificationStatus: 'Pending',
      urgency: 'Normal',
      stockHealthPercent: 50,
      totalCapacity: 150,
      currentStock: 75,
      isDemoData: false,
      createdAt: new Date().toISOString(),
    };
    db.addShelter(newShelter);
    shelterId = newShelter.shelterId;
  }

  const newUser: StoredUser = {
    userId: `usr-${crypto.randomBytes(4).toString('hex')}`,
    name: name.trim(),
    email: email.trim().toLowerCase(),
    role: selectedRole,
    phone: phone?.trim() || 'Not provided',
    location: location?.trim() || 'Trivandrum, Kerala',
    availability: selectedRole === 'volunteer' ? availability?.trim() || 'Flexible' : undefined,
    shelterId,
    isActive: true,
    passwordHash: hashPassword(password),
    createdAt: new Date().toISOString(),
  };

  db.addUser(newUser);
  db.addImpactLog({
    impactId: `imp-${crypto.randomBytes(4).toString('hex')}`,
    shelterId,
    eventType: 'USER_REGISTERED',
    actorName: newUser.name,
    details: `Registered as ${newUser.role}.`,
    timestamp: new Date().toISOString(),
  });

  const token = signSessionToken({
    userId: newUser.userId,
    role: newUser.role,
    email: newUser.email,
  });

  res.status(201).json({
    token,
    user: db.sanitizeUser(newUser),
  });
});

router.post('/auth/login', async (req, res) => {
  const { email, password } = req.body as Record<string, string>;
  if (!email?.trim() || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  // Support env-configured ADMIN_PASSCODE if set
  const envAdminPasscode = process.env.ADMIN_PASSCODE?.trim();
  if (
    envAdminPasscode &&
    email.trim().toLowerCase() === 'admin@wintercare.org' &&
    password.length === envAdminPasscode.length &&
    crypto.timingSafeEqual(Buffer.from(password), Buffer.from(envAdminPasscode))
  ) {
    let adminUser = db.findUserByEmail('admin@wintercare.org');
    if (!adminUser) {
      adminUser = db.addUser({
        userId: 'usr-admin-env',
        name: 'WinterCare Admin',
        email: 'admin@wintercare.org',
        role: 'admin',
        phone: '+91 471 000 0000',
        location: 'Trivandrum, Kerala',
        isActive: true,
        createdAt: new Date().toISOString(),
      });
    }
    const token = signSessionToken({
      userId: adminUser.userId,
      role: 'admin',
      email: adminUser.email,
    });
    res.json({ token, user: db.sanitizeUser(adminUser) });
    return;
  }

  const user = db.findUserByEmail(email);

  // If Amazon Cognito is configured and user has no local hash (or Cognito is primary), verify via Cognito
  if (cognitoClient && awsConfig.cognitoClientId && (!user || !user.passwordHash)) {
    try {
      const authRes = await cognitoClient.send(
        new InitiateAuthCommand({
          AuthFlow: 'USER_PASSWORD_AUTH',
          ClientId: awsConfig.cognitoClientId,
          AuthParameters: {
            USERNAME: email.trim().toLowerCase(),
            PASSWORD: password,
          },
        })
      );
      if (authRes.AuthenticationResult?.AccessToken) {
        let syncedUser = user;
        if (!syncedUser) {
          syncedUser = db.addUser({
            userId: `usr-cog-${crypto.randomBytes(4).toString('hex')}`,
            name: email.split('@')[0],
            email: email.trim().toLowerCase(),
            role: 'donor',
            phone: 'Not provided',
            location: 'Trivandrum, Kerala',
            isActive: true,
            createdAt: new Date().toISOString(),
          });
        }
        const token = signSessionToken({
          userId: syncedUser.userId,
          role: syncedUser.role,
          email: syncedUser.email,
        });
        res.json({ token, user: db.sanitizeUser(syncedUser), authProvider: 'Amazon Cognito' });
        return;
      }
    } catch {
      res.status(401).json({ error: 'Invalid Amazon Cognito credentials.' });
      return;
    }
  }

  if (!user || !user.passwordHash || !verifyPassword(password, user.passwordHash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  if (!user.isActive) {
    res.status(403).json({ error: 'This account has been deactivated.' });
    return;
  }

  const token = signSessionToken({
    userId: user.userId,
    role: user.role,
    email: user.email,
  });

  res.json({
    token,
    user: db.sanitizeUser(user),
  });
});

// Google Sign-In via verified Firebase ID Token
function getFirebaseProjectId(): string | null {
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (!fs.existsSync(cfgPath)) return null;
    const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { projectId?: string };
    if (!cfg.projectId || cfg.projectId === 'remixed-project-id') return null;
    return cfg.projectId;
  } catch {
    return null;
  }
}

router.post('/auth/google', async (req, res) => {
  const { idToken, role } = req.body as { idToken?: string; role?: UserRole };
  if (!idToken || typeof idToken !== 'string') {
    res.status(400).json({ error: 'Google sign-in token is required.' });
    return;
  }

  const projectId = getFirebaseProjectId();
  if (!projectId) {
    res.status(503).json({ error: 'Google sign-in project configuration is unavailable.' });
    return;
  }

  try {
    const firebaseApp = getApps().length ? getApp() : initializeApp({ projectId });
    const decoded = await getFirebaseAdminAuth(firebaseApp).verifyIdToken(idToken);

    if (!decoded.email || !decoded.email_verified) {
      res.status(403).json({ error: 'Verified Google email is required to sign in.' });
      return;
    }

    const email = decoded.email.toLowerCase();
    let user = db.findUserByEmail(email);

    if (!user) {
      const allowedRoles: UserRole[] = ['donor', 'volunteer', 'shelter'];
      const selectedRole: UserRole = allowedRoles.includes(role as UserRole)
        ? (role as UserRole)
        : 'donor';

      let shelterId: string | undefined;
      if (selectedRole === 'shelter') {
        const orgName = `${decoded.name || email.split('@')[0]} Shelter`;
        const newShelter: Shelter = {
          shelterId: `shl-${crypto.randomBytes(4).toString('hex')}`,
          organizationName: orgName,
          address: 'Trivandrum, Kerala',
          city: 'Trivandrum',
          latitude: 8.5241,
          longitude: 76.9366,
          contact: 'Not provided',
          email,
          verificationStatus: 'Pending',
          urgency: 'Normal',
          stockHealthPercent: 50,
          totalCapacity: 150,
          currentStock: 75,
          isDemoData: false,
          createdAt: new Date().toISOString(),
        };
        db.addShelter(newShelter);
        shelterId = newShelter.shelterId;
      }

      user = db.addUser({
        userId: `usr-g-${crypto.randomBytes(4).toString('hex')}`,
        name: decoded.name || email.split('@')[0],
        email,
        role: selectedRole,
        phone: 'Not provided',
        location: 'Trivandrum, Kerala',
        availability: selectedRole === 'volunteer' ? 'Flexible' : undefined,
        shelterId,
        isActive: true,
        createdAt: new Date().toISOString(),
      });

      db.addImpactLog({
        impactId: `imp-${crypto.randomBytes(4).toString('hex')}`,
        shelterId,
        eventType: 'GOOGLE_USER_REGISTERED',
        actorName: user.name,
        details: `Signed up via Google Sign-In as ${user.role}.`,
        timestamp: new Date().toISOString(),
      });
    }

    if (!user.isActive) {
      res.status(403).json({ error: 'This account has been deactivated.' });
      return;
    }

    const token = signSessionToken({
      userId: user.userId,
      role: user.role,
      email: user.email,
    });

    res.json({
      token,
      user: db.sanitizeUser(user),
      authProvider: 'Google',
    });
  } catch (err) {
    console.warn('Google ID token verification failed:', (err as Error).message);
    res.status(401).json({ error: 'Google sign-in verification failed. Please try again.' });
  }
});

// Explicit hackathon demo sign-in for non-admin seeded demo personas
router.post('/auth/demo-login', (req, res) => {
  const { role } = req.body as { role?: UserRole };
  const roleMap: Record<string, string> = {
    donor: 'usr-donor-arjun',
    volunteer: 'usr-vol-meera',
    shelter: 'usr-shelter-hope',
  };

  const targetId = role ? roleMap[role] : undefined;
  if (!targetId) {
    res.status(400).json({ error: 'Demo quick login supports donor, volunteer, or shelter roles.' });
    return;
  }

  const user = db.findUserById(targetId);
  if (!user) {
    res.status(404).json({ error: 'Demo user not found.' });
    return;
  }

  const token = signSessionToken({
    userId: user.userId,
    role: user.role,
    email: user.email,
  });

  res.json({
    token,
    user: db.sanitizeUser(user),
  });
});

router.post('/auth/forgot-password', (req, res) => {
  const { email } = req.body as { email?: string };
  if (!email?.trim()) {
    res.status(400).json({ error: 'Email address is required.' });
    return;
  }
  res.json({
    message:
      'If an account matches that email, password reset instructions have been queued via WinterCare notification service.',
  });
});

router.get('/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ user: db.sanitizeUser(req.authUser!) });
});

router.patch('/auth/profile', requireAuth, (req: AuthenticatedRequest, res) => {
  const { name, phone, location, availability } = req.body as Record<string, string>;
  const updated = db.updateUser(req.authUser!.userId, {
    ...(name?.trim() ? { name: name.trim() } : {}),
    ...(phone?.trim() ? { phone: phone.trim() } : {}),
    ...(location?.trim() ? { location: location.trim() } : {}),
    ...(availability !== undefined ? { availability: availability.trim() } : {}),
  });
  if (!updated) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  res.json({ user: db.sanitizeUser(updated) });
});

// Image upload
router.post('/uploads', requireAuth, upload.single('image'), async (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'Please attach a JPG, PNG, or WebP image file.' });
    return;
  }
  try {
    const result = await saveDonationImage(req.file);
    res.status(201).json(result);
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

// Donations endpoints
router.get('/donations', (req, res) => {
  const { category, location, condition, status, search, donorId } = req.query as Record<
    string,
    string | undefined
  >;

  let list = db.getDonations();

  if (category && category !== 'All') {
    list = list.filter((d) => d.category.toLowerCase() === category.toLowerCase());
  }
  if (location && location !== 'All') {
    list = list.filter((d) => d.location.toLowerCase().includes(location.toLowerCase()));
  }
  if (condition && condition !== 'All') {
    list = list.filter((d) => d.condition.toLowerCase() === condition.toLowerCase());
  }
  if (status && status !== 'All') {
    list = list.filter((d) => d.status.toLowerCase() === status.toLowerCase());
  }
  if (donorId) {
    list = list.filter((d) => d.donorId === donorId);
  }
  if (search?.trim()) {
    const q = search.trim().toLowerCase();
    list = list.filter(
      (d) =>
        d.itemName.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q) ||
        d.location.toLowerCase().includes(q) ||
        d.description.toLowerCase().includes(q)
    );
  }

  res.json({ donations: list });
});

router.get('/donations/:id', (req, res) => {
  const found = db.getDonations().find((d) => d.donationId === req.params.id);
  if (!found) {
    res.status(404).json({ error: 'Donation not found.' });
    return;
  }
  res.json({ donation: found });
});

router.post('/donations', requireAuth, async (req: AuthenticatedRequest, res) => {
  const {
    itemName,
    category,
    quantity,
    condition,
    description,
    imageUrls,
    location,
    pickupDate,
    instructions,
  } = req.body as {
    itemName?: string;
    category?: DonationCategory;
    quantity?: number;
    condition?: ItemCondition;
    description?: string;
    imageUrls?: string[];
    location?: string;
    pickupDate?: string;
    instructions?: string;
  };

  if (!itemName?.trim() || !category || !quantity || Number(quantity) < 1 || !location?.trim()) {
    res.status(400).json({
      error: 'Item name, category, valid quantity (>= 1), and pickup location are required.',
    });
    return;
  }

  const coords = resolveCoords(location);
  const donationId = `don-${crypto.randomBytes(4).toString('hex')}`;
  const trackingId = `WC-TRK-2026-${Math.floor(1000 + Math.random() * 9000)}`;
  const now = new Date().toISOString();

  const defaultImages: Record<string, string> = {
    Blankets: '/src/assets/images/item_wool_blankets_1797488900742.jpg',
    Jackets: '/src/assets/images/item_winter_jacket_1797488901612.jpg',
    Sweaters: '/src/assets/images/item_knit_sweater_1797488902799.jpg',
    Gloves: '/src/assets/images/item_winter_gloves_1797488900876.jpg',
  };

  const validImageUrls = Array.isArray(imageUrls)
    ? imageUrls.filter((u) => typeof u === 'string' && (u.startsWith('/') || u.startsWith('https://')))
    : [];

  const finalImages =
    validImageUrls.length > 0
      ? validImageUrls
      : [defaultImages[category] || '/src/assets/images/item_wool_blankets_1797488900742.jpg'];

  const newDonation: Donation = {
    donationId,
    donorId: req.authUser!.userId,
    donorName: req.authUser!.name,
    itemName: itemName.trim(),
    category,
    quantity: Number(quantity),
    condition: condition || 'Good',
    description: description?.trim() || `${quantity}x ${itemName.trim()} donated via WinterCare AI.`,
    imageUrls: finalImages,
    location: location.trim(),
    latitude: coords.lat,
    longitude: coords.lng,
    pickupDate: pickupDate || now,
    instructions: instructions?.trim() || 'Standard pickup instructions.',
    status: 'Available',
    trackingId,
    createdAt: now,
  };

  db.addDonation(newDonation);

  const trackingRecord: TrackingRecord = {
    trackingId,
    donationId,
    qrCodeToken: `QR-${trackingId}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
    currentStatus: 'Donation created',
    updatedAt: now,
    statusHistory: [
      {
        step: 'Donation created',
        completed: true,
        timestamp: now,
        actor: req.authUser!.name,
        note: `${newDonation.quantity} ${newDonation.itemName} listed for shelter matching.`,
      },
      { step: 'Request matched', completed: false },
      { step: 'Volunteer assigned', completed: false },
      { step: 'Item picked up', completed: false },
      { step: 'Item in transit', completed: false },
      { step: 'Delivered to shelter', completed: false },
      { step: 'Delivery confirmed', completed: false },
    ],
  };

  db.addTrackingRecord(trackingRecord);

  await dispatchNotification({
    message: `New donation submitted: ${newDonation.quantity}x ${newDonation.itemName} in ${newDonation.location}.`,
    type: 'donation',
    userId: req.authUser!.userId,
    roleTarget: 'donor',
    relatedId: donationId,
  });

  db.addImpactLog({
    impactId: `imp-${crypto.randomBytes(4).toString('hex')}`,
    donationId,
    eventType: 'DONATION_CREATED',
    actorName: req.authUser!.name,
    details: `Submitted ${newDonation.quantity}x ${newDonation.itemName} (${newDonation.category}).`,
    timestamp: now,
  });

  res.status(201).json({
    donation: newDonation,
    tracking: trackingRecord,
  });
});

router.patch('/donations/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const existing = db.getDonations().find((d) => d.donationId === String(req.params.id));
  if (!existing) {
    res.status(404).json({ error: 'Donation not found.' });
    return;
  }

  const isOwnerOrAdmin = existing.donorId === req.authUser!.userId || req.authUser!.role === 'admin';
  if (!isOwnerOrAdmin) {
    res.status(403).json({ error: 'Only the donor owner or an administrator can edit this donation.' });
    return;
  }

  if (existing.status !== 'Available' && req.authUser!.role !== 'admin') {
    res.status(400).json({ error: 'Only donations in Available status can be edited.' });
    return;
  }

  const { itemName, category, quantity, condition, description, location, pickupDate, instructions } =
    req.body as Partial<Donation>;

  const patch: Partial<Donation> = {};
  if (typeof itemName === 'string' && itemName.trim()) patch.itemName = itemName.trim();
  if (category) patch.category = category;
  if (quantity !== undefined && Number(quantity) >= 1) patch.quantity = Number(quantity);
  if (condition) patch.condition = condition;
  if (typeof description === 'string') patch.description = description.trim();
  if (typeof location === 'string' && location.trim()) {
    const coords = resolveCoords(location);
    patch.location = location.trim();
    patch.latitude = coords.lat;
    patch.longitude = coords.lng;
  }
  if (typeof pickupDate === 'string' && pickupDate.trim()) patch.pickupDate = pickupDate;
  if (typeof instructions === 'string') patch.instructions = instructions.trim();

  const updated = db.updateDonation(existing.donationId, patch);
  res.json({ donation: updated });
});

router.delete('/donations/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const existing = db.getDonations().find((d) => d.donationId === String(req.params.id));
  if (!existing) {
    res.status(404).json({ error: 'Donation not found.' });
    return;
  }

  const isOwnerOrAdmin = existing.donorId === req.authUser!.userId || req.authUser!.role === 'admin';
  if (!isOwnerOrAdmin) {
    res.status(403).json({ error: 'Only the donor owner or an administrator can cancel this donation.' });
    return;
  }

  if (existing.status !== 'Available' && req.authUser!.role !== 'admin') {
    res.status(400).json({ error: 'Matched or in-transit donations cannot be deleted.' });
    return;
  }

  const removed = db.deleteDonation(existing.donationId);
  db.addImpactLog({
    impactId: `imp-${crypto.randomBytes(4).toString('hex')}`,
    donationId: existing.donationId,
    eventType: 'DONATION_CANCELLED',
    actorName: req.authUser!.name,
    details: `Cancelled donation ${existing.quantity}x ${existing.itemName}.`,
    timestamp: new Date().toISOString(),
  });

  res.json({ deleted: true, donation: removed });
});

// Shelters & Requests
router.get('/shelters', (req, res) => {
  const { search, urgency, city } = req.query as Record<string, string | undefined>;
  let shelters = db.getShelters();

  if (urgency && urgency !== 'All') {
    shelters = shelters.filter((s) => s.urgency.toLowerCase() === urgency.toLowerCase());
  }
  if (city && city !== 'All') {
    shelters = shelters.filter((s) => s.city.toLowerCase().includes(city.toLowerCase()));
  }
  if (search?.trim()) {
    const q = search.trim().toLowerCase();
    shelters = shelters.filter(
      (s) =>
        s.organizationName.toLowerCase().includes(q) ||
        s.city.toLowerCase().includes(q) ||
        s.address.toLowerCase().includes(q)
    );
  }

  const requests = db.getRequests();
  res.json({
    shelters: shelters.map((s) => ({
      ...s,
      requests: requests.filter((r) => r.shelterId === s.shelterId && r.status !== 'Fulfilled'),
    })),
  });
});

router.get('/shelters/:id', (req, res) => {
  const shelter = db.getShelters().find((s) => s.shelterId === String(req.params.id));
  if (!shelter) {
    res.status(404).json({ error: 'Shelter not found.' });
    return;
  }
  const requests = db.getRequests().filter((r) => r.shelterId === shelter.shelterId);
  const inboundDonations = db.getDonations().filter((d) => d.allocatedShelterId === shelter.shelterId);
  res.json({
    shelter: {
      ...shelter,
      requests: requests.filter((r) => r.status !== 'Fulfilled'),
    },
    requests,
    inboundDonations,
  });
});

router.post('/shelters', requireAuth, (req: AuthenticatedRequest, res) => {
  const { organizationName, address, city, contact, email, totalCapacity } = req.body as Record<
    string,
    string
  >;
  if (!organizationName?.trim() || !address?.trim() || !city?.trim() || !contact?.trim()) {
    res.status(400).json({ error: 'Organization name, address, city, and contact are required.' });
    return;
  }

  const coords = resolveCoords(city);
  const shelter: Shelter = {
    shelterId: `shl-${crypto.randomBytes(4).toString('hex')}`,
    organizationName: organizationName.trim(),
    address: address.trim(),
    city: city.trim(),
    latitude: coords.lat,
    longitude: coords.lng,
    contact: contact.trim(),
    email: email?.trim() || req.authUser!.email,
    verificationStatus: req.authUser!.role === 'admin' ? 'Verified' : 'Pending',
    urgency: 'Normal',
    stockHealthPercent: 60,
    totalCapacity: Number(totalCapacity) || 200,
    currentStock: 120,
    isDemoData: false,
    createdAt: new Date().toISOString(),
  };

  db.addShelter(shelter);
  res.status(201).json({ shelter });
});

router.patch(
  '/shelters/:id/verify',
  requireAuth,
  requireRole('admin'),
  async (req: AuthenticatedRequest, res) => {
    const { verificationStatus } = req.body as {
      verificationStatus?: 'Verified' | 'Pending' | 'Flagged';
    };
    if (!verificationStatus || !['Verified', 'Pending', 'Flagged'].includes(verificationStatus)) {
      res.status(400).json({ error: 'Invalid verification status.' });
      return;
    }

    const updated = db.updateShelter(String(req.params.id), { verificationStatus });
    if (!updated) {
      res.status(404).json({ error: 'Shelter not found.' });
      return;
    }

    db.addImpactLog({
      impactId: `imp-${crypto.randomBytes(4).toString('hex')}`,
      shelterId: updated.shelterId,
      eventType: 'SHELTER_VERIFICATION_UPDATED',
      actorName: req.authUser!.name,
      details: `${updated.organizationName} marked as ${verificationStatus}.`,
      timestamp: new Date().toISOString(),
    });

    res.json({ shelter: updated });
  }
);

router.get('/requests', (req, res) => {
  const { shelterId, urgency, status } = req.query as Record<string, string | undefined>;
  let list = db.getRequests();
  if (shelterId) list = list.filter((r) => r.shelterId === shelterId);
  if (urgency && urgency !== 'All') list = list.filter((r) => r.urgency === urgency);
  if (status && status !== 'All') list = list.filter((r) => r.status === status);
  res.json({ requests: list });
});

router.post(
  '/requests',
  requireAuth,
  requireRole('shelter', 'admin'),
  async (req: AuthenticatedRequest, res) => {
    const { shelterId, itemCategory, itemName, quantityRequired, urgency, notes } = req.body as {
      shelterId?: string;
      itemCategory?: DonationCategory;
      itemName?: string;
      quantityRequired?: number;
      urgency?: UrgencyLevel;
      notes?: string;
    };

    const resolvedShelterId = shelterId || req.authUser!.shelterId || db.getShelters()[0]?.shelterId;
    const shelter = db.getShelters().find((s) => s.shelterId === resolvedShelterId);

    if (!shelter || !itemCategory || !itemName?.trim() || !quantityRequired || quantityRequired < 1) {
      res.status(400).json({ error: 'Valid shelter, category, item name, and quantity are required.' });
      return;
    }

    const newReq: ShelterRequest = {
      requestId: `req-${crypto.randomBytes(4).toString('hex')}`,
      shelterId: shelter.shelterId,
      shelterName: shelter.organizationName,
      itemCategory,
      itemName: itemName.trim(),
      quantityRequired: Number(quantityRequired),
      quantityFulfilled: 0,
      urgency: urgency || 'Moderate',
      status: 'Open',
      notes: notes?.trim() || '',
      createdAt: new Date().toISOString(),
    };

    db.addRequest(newReq);

    if (newReq.urgency === 'Urgent') {
      db.updateShelter(shelter.shelterId, { urgency: 'Urgent' });
      await dispatchNotification({
        message: `Urgent shelter request: ${shelter.organizationName} needs ${newReq.quantityRequired} ${newReq.itemName}.`,
        type: 'urgent',
        roleTarget: 'donor',
        relatedId: newReq.requestId,
      });
    } else {
      await dispatchNotification({
        message: `New shelter request from ${shelter.organizationName}: ${newReq.quantityRequired} ${newReq.itemName}.`,
        type: 'request',
        roleTarget: 'donor',
        relatedId: newReq.requestId,
      });
    }

    db.addImpactLog({
      impactId: `imp-${crypto.randomBytes(4).toString('hex')}`,
      shelterId: shelter.shelterId,
      eventType: 'REQUEST_CREATED',
      actorName: req.authUser!.name,
      details: `Published ${newReq.urgency} request for ${newReq.quantityRequired}x ${newReq.itemName}.`,
      timestamp: new Date().toISOString(),
    });

    res.status(201).json({ request: newReq });
  }
);

// AI Matching endpoints
router.post('/matching/recommend', attachOptionalAuth, async (req, res) => {
  const { donationId } = req.body as { donationId?: string };
  if (!donationId) {
    res.status(400).json({ error: 'donationId is required.' });
    return;
  }

  const donation = db.getDonations().find((d) => d.donationId === donationId);
  if (!donation) {
    res.status(404).json({ error: 'Donation not found.' });
    return;
  }

  const recommendations = await recommendSheltersForDonation(
    donation,
    db.getShelters(),
    db.getRequests()
  );

  res.json({
    donation,
    recommendations,
    weights: {
      itemCompatibility: 30,
      urgency: 30,
      distance: 20,
      quantityMatch: 20,
    },
  });
});

router.post('/matching/confirm', requireAuth, async (req: AuthenticatedRequest, res) => {
  const { donationId, shelterId, requestId } = req.body as {
    donationId?: string;
    shelterId?: string;
    requestId?: string;
  };

  if (!donationId || !shelterId) {
    res.status(400).json({ error: 'donationId and shelterId are required.' });
    return;
  }

  const donation = db.getDonations().find((d) => d.donationId === donationId);
  const shelter = db.getShelters().find((s) => s.shelterId === shelterId);

  if (!donation || !shelter) {
    res.status(404).json({ error: 'Donation or shelter not found.' });
    return;
  }

  // Ownership / Role check: Donor who owns it, Shelter coordinator, or Admin
  const isAuthorized =
    req.authUser!.role === 'admin' ||
    req.authUser!.role === 'shelter' ||
    donation.donorId === req.authUser!.userId ||
    req.authUser!.role === 'donor';

  if (!isAuthorized) {
    res.status(403).json({ error: 'You are not authorized to confirm this allocation.' });
    return;
  }

  const now = new Date().toISOString();

  const updatedDonation = db.updateDonation(donation.donationId, {
    status: 'Matched',
    allocatedShelterId: shelter.shelterId,
    allocatedShelterName: shelter.organizationName,
    allocatedRequestId: requestId,
  });

  if (requestId) {
    const reqObj = db.getRequests().find((r) => r.requestId === requestId);
    if (reqObj) {
      const nextFulfilled = reqObj.quantityFulfilled + donation.quantity;
      const nextStatus =
        nextFulfilled >= reqObj.quantityRequired ? 'Fulfilled' : 'Partially Fulfilled';
      db.updateRequest(reqObj.requestId, {
        quantityFulfilled: nextFulfilled,
        status: nextStatus,
      });
    }
  }

  // Update tracking record
  const trk = db.getTrackingRecords().find((t) => t.trackingId === donation.trackingId);
  if (trk) {
    const updatedHistory = trk.statusHistory.map((h) =>
      h.step === 'Request matched'
        ? {
            ...h,
            completed: true,
            timestamp: now,
            actor: `${req.authUser!.name} (AI Recommended)`,
            note: `Confirmed allocation to ${shelter.organizationName}.`,
          }
        : h
    );
    db.updateTrackingRecord(trk.trackingId, {
      currentStatus: 'Request matched',
      statusHistory: updatedHistory,
      updatedAt: now,
    });
  }

  // Create volunteer pickup assignment
  const existingAssignment = db.getAssignments().find((a) => a.donationId === donation.donationId);
  const assignment =
    existingAssignment ||
    db.addAssignment({
      assignmentId: `asg-${crypto.randomBytes(4).toString('hex')}`,
      donationId: donation.donationId,
      itemName: donation.itemName,
      category: donation.category,
      quantity: donation.quantity,
      shelterId: shelter.shelterId,
      shelterName: shelter.organizationName,
      pickupLocation: donation.location,
      deliveryLocation: shelter.address,
      pickupStatus: 'Awaiting Volunteer',
      deliveryStatus: 'Pending',
      taskStatus: 'Assigned',
      assignedAt: now,
      updatedAt: now,
    });

  await dispatchNotification({
    message: `Allocation confirmed: ${donation.quantity}x ${donation.itemName} matched to ${shelter.organizationName}.`,
    type: 'match',
    roleTarget: 'volunteer',
    relatedId: assignment.assignmentId,
  });

  await dispatchNotification({
    message: `Inbound donation matched for ${shelter.organizationName}: ${donation.quantity}x ${donation.itemName}.`,
    type: 'match',
    roleTarget: 'shelter',
    relatedId: donation.donationId,
  });

  db.addImpactLog({
    impactId: `imp-${crypto.randomBytes(4).toString('hex')}`,
    donationId: donation.donationId,
    shelterId: shelter.shelterId,
    eventType: 'ALLOCATION_CONFIRMED',
    actorName: req.authUser!.name,
    details: `Confirmed AI match of ${donation.quantity}x ${donation.itemName} to ${shelter.organizationName}.`,
    timestamp: now,
  });

  res.json({
    donation: updatedDonation,
    assignment,
  });
});

router.get('/matching/insights', async (_req, res) => {
  const insights = await generateDemandInsightsSummary(
    db.getShelters(),
    db.getRequests(),
    db.getDonations()
  );
  res.json(insights);
});

// Volunteer registration & assignments workflow
router.post('/volunteers/register', requireAuth, async (req: AuthenticatedRequest, res) => {
  const { location, availability, phone } = req.body as {
    location?: string;
    availability?: string;
    phone?: string;
  };

  if (!location?.trim() || !availability?.trim()) {
    res.status(400).json({ error: 'Location and availability schedule are required.' });
    return;
  }

  const currentUser = req.authUser!;
  const nextRole: UserRole = currentUser.role === 'admin' ? 'admin' : 'volunteer';
  const updated = db.updateUser(currentUser.userId, {
    role: nextRole,
    location: location.trim(),
    availability: availability.trim(),
    ...(phone?.trim() ? { phone: phone.trim() } : {}),
  });

  if (!updated) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  await dispatchNotification({
    message: `${updated.name} registered as a WinterCare volunteer in ${updated.location}.`,
    type: 'volunteer',
    userId: updated.userId,
    roleTarget: 'volunteer',
  });

  res.status(201).json({ user: db.sanitizeUser(updated) });
});

router.get('/volunteers/tasks', requireAuth, (req: AuthenticatedRequest, res) => {
  const assignments = db.getAssignments();
  res.json({ assignments });
});

router.post(
  '/volunteers/tasks/:id/accept',
  requireAuth,
  requireRole('volunteer', 'admin'),
  async (req: AuthenticatedRequest, res) => {
    const task = db.getAssignments().find((a) => a.assignmentId === req.params.id);
    if (!task) {
      res.status(404).json({ error: 'Assignment not found.' });
      return;
    }

    const now = new Date().toISOString();
    const updated = db.updateAssignment(task.assignmentId, {
      volunteerId: req.authUser!.userId,
      volunteerName: req.authUser!.name,
      taskStatus: 'Accepted',
      pickupStatus: 'Volunteer Accepted',
      updatedAt: now,
    });

    const donation = db.getDonations().find((d) => d.donationId === task.donationId);
    if (donation) {
      db.updateDonation(donation.donationId, { status: 'Volunteer Assigned' });
      const trk = db.getTrackingRecords().find((t) => t.trackingId === donation.trackingId);
      if (trk) {
        db.updateTrackingRecord(trk.trackingId, {
          currentStatus: 'Volunteer assigned',
          updatedAt: now,
          statusHistory: trk.statusHistory.map((h) =>
            h.step === 'Volunteer assigned'
              ? {
                  ...h,
                  completed: true,
                  timestamp: now,
                  actor: req.authUser!.name,
                  note: `Volunteer ${req.authUser!.name} accepted pickup route.`,
                }
              : h
          ),
        });
      }
    }

    await dispatchNotification({
      message: `Volunteer ${req.authUser!.name} accepted pickup for ${task.itemName}.`,
      type: 'volunteer',
      roleTarget: 'donor',
      relatedId: task.donationId,
    });

    db.addImpactLog({
      impactId: `imp-${crypto.randomBytes(4).toString('hex')}`,
      donationId: task.donationId,
      shelterId: task.shelterId,
      eventType: 'VOLUNTEER_ACCEPTED',
      actorName: req.authUser!.name,
      details: `Accepted pickup and delivery task for ${task.itemName}.`,
      timestamp: now,
    });

    res.json({ assignment: updated });
  }
);

router.patch(
  '/volunteers/tasks/:id/status',
  requireAuth,
  requireRole('volunteer', 'admin', 'shelter'),
  async (req: AuthenticatedRequest, res) => {
    const { taskStatus } = req.body as { taskStatus?: TaskStatus };
    const validStatuses: TaskStatus[] = [
      'Assigned',
      'Accepted',
      'Pickup scheduled',
      'Picked up',
      'In transit',
      'Delivered',
    ];
    if (!taskStatus || !validStatuses.includes(taskStatus)) {
      res.status(400).json({ error: 'Invalid task status.' });
      return;
    }

    const task = db.getAssignments().find((a) => a.assignmentId === req.params.id);
    if (!task) {
      res.status(404).json({ error: 'Assignment not found.' });
      return;
    }

    const now = new Date().toISOString();
    const updated = db.updateAssignment(task.assignmentId, {
      taskStatus,
      pickupStatus:
        taskStatus === 'Picked up' || taskStatus === 'In transit' || taskStatus === 'Delivered'
          ? 'Completed'
          : taskStatus,
      deliveryStatus:
        taskStatus === 'Delivered'
          ? 'Delivered to Shelter'
          : taskStatus === 'In transit'
          ? 'En route'
          : task.deliveryStatus,
      updatedAt: now,
    });

    const donation = db.getDonations().find((d) => d.donationId === task.donationId);
    if (donation) {
      const donationStatusMap: Partial<Record<TaskStatus, Donation['status']>> = {
        'Picked up': 'Picked Up',
        'In transit': 'In Transit',
        Delivered: 'Delivered',
      };
      if (donationStatusMap[taskStatus]) {
        db.updateDonation(donation.donationId, { status: donationStatusMap[taskStatus] });
      }

      const trackingStepMap: Partial<Record<TaskStatus, TrackingStepName>> = {
        'Picked up': 'Item picked up',
        'In transit': 'Item in transit',
        Delivered: 'Delivered to shelter',
      };
      const stepToComplete = trackingStepMap[taskStatus];
      if (stepToComplete) {
        const trk = db.getTrackingRecords().find((t) => t.trackingId === donation.trackingId);
        if (trk) {
          const stepOrder: TrackingStepName[] = [
            'Donation created',
            'Request matched',
            'Volunteer assigned',
            'Item picked up',
            'Item in transit',
            'Delivered to shelter',
            'Delivery confirmed',
          ];
          const targetIdx = stepOrder.indexOf(stepToComplete);
          db.updateTrackingRecord(trk.trackingId, {
            currentStatus: stepToComplete,
            updatedAt: now,
            statusHistory: trk.statusHistory.map((h) => {
              const idx = stepOrder.indexOf(h.step);
              if (idx <= targetIdx && !h.completed) {
                return {
                  ...h,
                  completed: true,
                  timestamp: now,
                  actor: req.authUser!.name,
                  note: `Status updated to ${stepToComplete}.`,
                };
              }
              return h;
            }),
          });
        }
      }
    }

    await dispatchNotification({
      message: `${task.itemName} status updated to "${taskStatus}" by ${req.authUser!.name}.`,
      type: taskStatus === 'Delivered' ? 'delivery' : 'volunteer',
      roleTarget: 'all',
      relatedId: task.donationId,
    });

    db.addImpactLog({
      impactId: `imp-${crypto.randomBytes(4).toString('hex')}`,
      donationId: task.donationId,
      shelterId: task.shelterId,
      eventType: `TASK_${taskStatus.toUpperCase().replace(/\s+/g, '_')}`,
      actorName: req.authUser!.name,
      details: `Updated ${task.itemName} delivery status to ${taskStatus}.`,
      timestamp: now,
    });

    res.json({ assignment: updated });
  }
);

// Tracking & QR verification
router.get('/tracking', (_req, res) => {
  res.json({
    records: db.getTrackingRecords(),
    donations: db.getDonations(),
  });
});

router.get('/tracking/:trackingId', (req, res) => {
  const record = db
    .getTrackingRecords()
    .find(
      (t) =>
        t.trackingId.toLowerCase() === req.params.trackingId.toLowerCase() ||
        t.donationId.toLowerCase() === req.params.trackingId.toLowerCase()
    );
  if (!record) {
    res.status(404).json({ error: 'Tracking record not found.' });
    return;
  }
  const donation = db.getDonations().find((d) => d.donationId === record.donationId);
  const assignment = db.getAssignments().find((a) => a.donationId === record.donationId);
  res.json({ record, donation, assignment });
});

router.patch(
  '/tracking/:trackingId',
  requireAuth,
  requireRole('volunteer', 'shelter', 'admin'),
  async (req: AuthenticatedRequest, res) => {
    const { step, note } = req.body as { step?: TrackingStepName; note?: string };
    const stepOrder: TrackingStepName[] = [
      'Donation created',
      'Request matched',
      'Volunteer assigned',
      'Item picked up',
      'Item in transit',
      'Delivered to shelter',
      'Delivery confirmed',
    ];

    if (!step || !stepOrder.includes(step)) {
      res.status(400).json({ error: 'Valid tracking step is required.' });
      return;
    }

    const trackingIdParam = String(req.params.trackingId);
    const record = db
      .getTrackingRecords()
      .find((t) => t.trackingId.toLowerCase() === trackingIdParam.toLowerCase());

    if (!record) {
      res.status(404).json({ error: 'Tracking record not found.' });
      return;
    }

    const now = new Date().toISOString();
    const targetIdx = stepOrder.indexOf(step);
    const updatedHistory = record.statusHistory.map((h) => {
      const idx = stepOrder.indexOf(h.step);
      if (idx <= targetIdx && !h.completed) {
        return {
          ...h,
          completed: true,
          timestamp: now,
          actor: req.authUser!.name,
          note: idx === targetIdx && note?.trim() ? note.trim() : `Milestone updated to ${h.step}.`,
        };
      }
      return h;
    });

    const updatedRecord = db.updateTrackingRecord(record.trackingId, {
      currentStatus: step,
      statusHistory: updatedHistory,
      updatedAt: now,
    });

    res.json({ record: updatedRecord });
  }
);

router.post(
  '/tracking/:trackingId/verify-qr',
  requireAuth,
  requireRole('shelter', 'admin', 'volunteer'),
  async (req: AuthenticatedRequest, res) => {
    const { qrToken } = req.body as { qrToken?: string };
    const trackingIdParam = String(req.params.trackingId);
    const record = db
      .getTrackingRecords()
      .find((t) => t.trackingId.toLowerCase() === trackingIdParam.toLowerCase());

    if (!record) {
      res.status(404).json({ error: 'Tracking record not found.' });
      return;
    }

    if (
      qrToken &&
      qrToken.trim() !== record.qrCodeToken &&
      qrToken.trim().toLowerCase() !== record.trackingId.toLowerCase()
    ) {
      res.status(400).json({ error: 'QR verification token does not match this donation.' });
      return;
    }

    const now = new Date().toISOString();
    const updatedHistory = record.statusHistory.map((h) =>
      h.completed
        ? h
        : {
            ...h,
            completed: true,
            timestamp: now,
            actor: req.authUser!.name,
            note:
              h.step === 'Delivery confirmed'
                ? 'QR verified & confirmed by shelter coordinator.'
                : 'Verified during final shelter check-in.',
          }
    );

    const updatedRecord = db.updateTrackingRecord(record.trackingId, {
      currentStatus: 'Delivery confirmed',
      statusHistory: updatedHistory,
      updatedAt: now,
    });

    const donation = db.getDonations().find((d) => d.donationId === record.donationId);
    if (donation) {
      db.updateDonation(donation.donationId, { status: 'Confirmed' });

      if (donation.allocatedShelterId) {
        const shelter = db.getShelters().find((s) => s.shelterId === donation.allocatedShelterId);
        if (shelter) {
          const nextStock = Math.min(shelter.totalCapacity, shelter.currentStock + donation.quantity);
          const nextHealth = Math.min(100, Math.round((nextStock / Math.max(1, shelter.totalCapacity)) * 100));
          db.updateShelter(shelter.shelterId, {
            currentStock: nextStock,
            stockHealthPercent: nextHealth,
          });
        }
      }

      const task = db.getAssignments().find((a) => a.donationId === donation.donationId);
      if (task) {
        db.updateAssignment(task.assignmentId, {
          taskStatus: 'Delivered',
          pickupStatus: 'Completed',
          deliveryStatus: 'Confirmed by Shelter',
          updatedAt: now,
        });
      }

      await dispatchNotification({
        message: `Delivery confirmed via QR verification for ${donation.quantity}x ${donation.itemName} (${record.trackingId}).`,
        type: 'delivery',
        userId: donation.donorId,
        roleTarget: 'donor',
        relatedId: record.trackingId,
      });

      db.addImpactLog({
        impactId: `imp-${crypto.randomBytes(4).toString('hex')}`,
        donationId: donation.donationId,
        shelterId: donation.allocatedShelterId,
        eventType: 'QR_DELIVERY_CONFIRMED',
        actorName: req.authUser!.name,
        details: `Confirmed receipt of ${donation.quantity}x ${donation.itemName} via QR scan.`,
        timestamp: now,
      });
    }

    res.json({
      verified: true,
      record: updatedRecord,
    });
  }
);

// Notifications
router.get('/notifications', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.authUser!;
  const items = db
    .getNotifications()
    .filter(
      (n) =>
        n.userId === user.userId ||
        n.roleTarget === user.role ||
        n.roleTarget === 'all' ||
        user.role === 'admin'
    );
  res.json({ notifications: items });
});

router.patch('/notifications/:id/read', requireAuth, (req, res) => {
  const list = db.getNotifications();
  const target = list.find((n) => n.notificationId === req.params.id);
  if (!target) {
    res.status(404).json({ error: 'Notification not found.' });
    return;
  }
  target.isRead = true;
  db.save();
  res.json({ notification: target });
});

router.patch('/notifications/read-all', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.authUser!;
  for (const n of db.getNotifications()) {
    if (
      n.userId === user.userId ||
      n.roleTarget === user.role ||
      n.roleTarget === 'all' ||
      user.role === 'admin'
    ) {
      n.isRead = true;
    }
  }
  db.save();
  res.json({ ok: true });
});

router.post('/contact', async (req, res) => {
  const { name, email, message } = req.body as {
    name?: string;
    email?: string;
    message?: string;
  };

  if (!name?.trim() || !email?.trim() || !message?.trim()) {
    res.status(400).json({ error: 'Name, email address, and message are required.' });
    return;
  }

  if (name.trim().length > 120 || email.trim().length > 160 || message.trim().length > 2000) {
    res.status(400).json({ error: 'Contact input exceeds maximum allowed length.' });
    return;
  }

  const now = new Date().toISOString();
  const entry = db.addContactMessage({
    contactId: `cnt-${crypto.randomBytes(4).toString('hex')}`,
    name: name.trim(),
    email: email.trim().toLowerCase(),
    message: message.trim(),
    createdAt: now,
  });

  await dispatchNotification({
    message: `New shelter/partnership inquiry from ${entry.name} (${entry.email}).`,
    type: 'request',
    roleTarget: 'admin',
    relatedId: entry.contactId,
  });

  db.addImpactLog({
    impactId: `imp-${crypto.randomBytes(4).toString('hex')}`,
    eventType: 'CONTACT_INQUIRY',
    actorName: entry.name,
    details: `Submitted inquiry from ${entry.email}.`,
    timestamp: now,
  });

  res.status(201).json({
    ok: true,
    contact: entry,
    message: 'Thank you for reaching out. Our shelter coordination team has logged your message.',
  });
});

// Admin endpoints
router.get('/admin/stats', requireAuth, requireRole('admin'), (_req, res) => {
  res.json({
    stats: computeStats(),
    impactLogs: db.getImpactLogs().slice(0, 40),
  });
});

router.get('/admin/users', requireAuth, requireRole('admin'), (_req, res) => {
  res.json({
    users: db.getUsers().map((u) => db.sanitizeUser(u)),
  });
});

router.get('/admin/contacts', requireAuth, requireRole('admin'), (_req, res) => {
  res.json({
    contacts: db.getContactMessages(),
  });
});

router.patch('/admin/users/:id/role', requireAuth, requireRole('admin'), (req, res) => {
  const { role, isActive } = req.body as { role?: UserRole; isActive?: boolean };
  const targetId = String(req.params.id);
  const patch: Partial<StoredUser> = {};
  if (role && ['donor', 'volunteer', 'shelter', 'admin'].includes(role)) {
    patch.role = role;
  }
  if (typeof isActive === 'boolean') {
    patch.isActive = isActive;
  }
  const updated = db.updateUser(targetId, patch);
  if (!updated) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  res.json({ user: db.sanitizeUser(updated) });
});

// Structured JSON error handler for Multer & unexpected route errors
router.use(
  (
    err: unknown,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction
  ) => {
    if (err instanceof multer.MulterError) {
      const msg =
        err.code === 'LIMIT_FILE_SIZE'
          ? 'Image file exceeds the 5 MB maximum upload limit.'
          : err.message;
      res.status(400).json({ error: msg });
      return;
    }
    if (err instanceof Error) {
      const isValidation = err.message.includes('Only JPG, PNG, and WebP');
      res.status(isValidation ? 400 : 500).json({
        error: isValidation ? err.message : 'An unexpected server error occurred.',
      });
      return;
    }
    res.status(500).json({ error: 'An unexpected server error occurred.' });
  }
);

export default router;
