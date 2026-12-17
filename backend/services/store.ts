import fs from 'node:fs';
import path from 'node:path';
import { PutCommand, ScanCommand } from '@aws-sdk/lib-dynamodb';
import { awsConfig, ddbDocClient } from '../config/aws.ts';
import type {
  Donation,
  ImpactLog,
  NotificationItem,
  Shelter,
  ShelterRequest,
  TrackingRecord,
  User,
  VolunteerAssignment,
} from '../../src/types/wintercare.ts';

export interface StoredUser extends User {
  passwordHash?: string;
  isDemoAccount?: boolean;
}

export interface ContactMessage {
  contactId: string;
  name: string;
  email: string;
  message: string;
  createdAt: string;
}

export interface DatabaseState {
  users: StoredUser[];
  donations: Donation[];
  shelters: Shelter[];
  requests: ShelterRequest[];
  assignments: VolunteerAssignment[];
  tracking: TrackingRecord[];
  notifications: NotificationItem[];
  impactLogs: ImpactLog[];
  contactMessages: ContactMessage[];
}

const DATA_DIR = path.resolve(process.cwd(), 'backend', 'data');
const DB_FILE = path.join(DATA_DIR, 'wintercare-db.json');

function createInitialSeedData(): DatabaseState {
  const now = Date.now();
  const hoursAgo = (h: number) => new Date(now - h * 3600 * 1000).toISOString();
  const daysAgo = (d: number) => new Date(now - d * 86400 * 1000).toISOString();

  const users: StoredUser[] = [
    {
      userId: 'usr-donor-arjun',
      name: 'Arjun Santhosh',
      email: 'arjun.donor@demo.wintercare.org',
      role: 'donor',
      phone: '+91 98470 11223',
      location: 'Trivandrum, Kerala',
      isActive: true,
      isDemoAccount: true,
      createdAt: daysAgo(28),
    },
    {
      userId: 'usr-vol-meera',
      name: 'Meera Nair',
      email: 'meera.volunteer@demo.wintercare.org',
      role: 'volunteer',
      phone: '+91 94471 44556',
      location: 'Trivandrum, Kerala',
      availability: 'Weekdays & Evenings',
      isActive: true,
      isDemoAccount: true,
      createdAt: daysAgo(22),
    },
    {
      userId: 'usr-shelter-hope',
      name: 'Hope Shelter Coordinator',
      email: 'hope.shelter@demo.wintercare.org',
      role: 'shelter',
      phone: '+91 471 233 8890',
      location: 'Statue Junction, Trivandrum',
      shelterId: 'shl-hope-tvm',
      isActive: true,
      isDemoAccount: true,
      createdAt: daysAgo(40),
    },
    {
      userId: 'usr-donor-rohan',
      name: 'Rohan Menon',
      email: 'rohan.donor@demo.wintercare.org',
      role: 'donor',
      phone: '+91 98950 77881',
      location: 'Kollam, Kerala',
      isActive: true,
      isDemoAccount: true,
      createdAt: daysAgo(15),
    },
    {
      userId: 'usr-vol-kiran',
      name: 'Kiran Thomas',
      email: 'kiran.volunteer@demo.wintercare.org',
      role: 'volunteer',
      phone: '+91 97450 22334',
      location: 'Kochi, Kerala',
      availability: 'Weekends Full Day',
      isActive: true,
      isDemoAccount: true,
      createdAt: daysAgo(12),
    },
  ];

  const shelters: Shelter[] = [
    {
      shelterId: 'shl-hope-tvm',
      organizationName: 'Hope Shelter (Demo)',
      address: 'Statue Junction, MG Road, Trivandrum',
      city: 'Trivandrum',
      latitude: 8.4974,
      longitude: 76.9498,
      contact: '+91 471 233 8890',
      email: 'hope.shelter@demo.wintercare.org',
      verificationStatus: 'Verified',
      urgency: 'Urgent',
      stockHealthPercent: 42,
      totalCapacity: 240,
      currentStock: 101,
      isDemoData: true,
      createdAt: daysAgo(60),
    },
    {
      shelterId: 'shl-coastal-kollam',
      organizationName: 'Coastal Care Shelter (Demo)',
      address: 'Chinnakada Harbour Road, Kollam',
      city: 'Kollam',
      latitude: 8.8932,
      longitude: 76.6141,
      contact: '+91 474 274 1120',
      email: 'coastal.care@demo.wintercare.org',
      verificationStatus: 'Verified',
      urgency: 'Urgent',
      stockHealthPercent: 35,
      totalCapacity: 180,
      currentStock: 63,
      isDemoData: true,
      createdAt: daysAgo(52),
    },
    {
      shelterId: 'shl-malabar-kozhikode',
      organizationName: 'Malabar Night Refuge (Demo)',
      address: 'Mavoor Road, Kozhikode',
      city: 'Kozhikode',
      latitude: 11.2588,
      longitude: 75.7804,
      contact: '+91 495 272 4401',
      email: 'malabar.refuge@demo.wintercare.org',
      verificationStatus: 'Verified',
      urgency: 'Moderate',
      stockHealthPercent: 68,
      totalCapacity: 200,
      currentStock: 136,
      isDemoData: true,
      createdAt: daysAgo(45),
    },
    {
      shelterId: 'shl-harbor-kochi',
      organizationName: 'Ernakulam Harbor Relief (Demo)',
      address: 'Marine Drive East, Kochi',
      city: 'Kochi',
      latitude: 9.9816,
      longitude: 76.2999,
      contact: '+91 484 236 9981',
      email: 'harbor.kochi@demo.wintercare.org',
      verificationStatus: 'Verified',
      urgency: 'Normal',
      stockHealthPercent: 84,
      totalCapacity: 300,
      currentStock: 252,
      isDemoData: true,
      createdAt: daysAgo(39),
    },
    {
      shelterId: 'shl-highland-wayanad',
      organizationName: 'Highland Warmth Trust (Demo)',
      address: 'Kalpetta Main Road, Wayanad',
      city: 'Wayanad',
      latitude: 11.6103,
      longitude: 76.0831,
      contact: '+91 4936 204 511',
      email: 'highland.trust@demo.wintercare.org',
      verificationStatus: 'Pending',
      urgency: 'Urgent',
      stockHealthPercent: 28,
      totalCapacity: 150,
      currentStock: 42,
      isDemoData: true,
      createdAt: daysAgo(5),
    },
    {
      shelterId: 'shl-thrissur-aid',
      organizationName: 'Thrissur Winter Aid Center (Demo)',
      address: 'Swaraj Round North, Thrissur',
      city: 'Thrissur',
      latitude: 10.5276,
      longitude: 76.2144,
      contact: '+91 487 242 3319',
      email: 'thrissur.aid@demo.wintercare.org',
      verificationStatus: 'Verified',
      urgency: 'Moderate',
      stockHealthPercent: 75,
      totalCapacity: 220,
      currentStock: 165,
      isDemoData: true,
      createdAt: daysAgo(31),
    },
  ];

  const requests: ShelterRequest[] = [
    {
      requestId: 'req-001',
      shelterId: 'shl-hope-tvm',
      shelterName: 'Hope Shelter (Demo)',
      itemCategory: 'Blankets',
      itemName: 'Heavy Wool Blankets',
      quantityRequired: 25,
      quantityFulfilled: 5,
      urgency: 'Urgent',
      status: 'Partially Fulfilled',
      notes: 'Night temperatures dropping; needed urgently for senior residents.',
      createdAt: hoursAgo(3),
    },
    {
      requestId: 'req-002',
      shelterId: 'shl-coastal-kollam',
      shelterName: 'Coastal Care Shelter (Demo)',
      itemCategory: 'Jackets',
      itemName: 'Insulated Winter Jackets',
      quantityRequired: 18,
      quantityFulfilled: 0,
      urgency: 'Urgent',
      status: 'Open',
      notes: 'Needed for coastal night-shift workers and families.',
      createdAt: hoursAgo(5),
    },
    {
      requestId: 'req-003',
      shelterId: 'shl-malabar-kozhikode',
      shelterName: 'Malabar Night Refuge (Demo)',
      itemCategory: 'Sweaters',
      itemName: 'Warm Wool Sweaters',
      quantityRequired: 20,
      quantityFulfilled: 8,
      urgency: 'Moderate',
      status: 'Partially Fulfilled',
      notes: 'Adult medium and large sizes prioritized.',
      createdAt: hoursAgo(14),
    },
    {
      requestId: 'req-004',
      shelterId: 'shl-highland-wayanad',
      shelterName: 'Highland Warmth Trust (Demo)',
      itemCategory: 'Blankets',
      itemName: 'Thermal Fleece Blankets',
      quantityRequired: 40,
      quantityFulfilled: 0,
      urgency: 'Urgent',
      status: 'Open',
      notes: 'High-altitude cold spell affecting 40 families.',
      createdAt: hoursAgo(8),
    },
    {
      requestId: 'req-005',
      shelterId: 'shl-thrissur-aid',
      shelterName: 'Thrissur Winter Aid Center (Demo)',
      itemCategory: 'Gloves',
      itemName: 'Thermal Knit Gloves',
      quantityRequired: 30,
      quantityFulfilled: 10,
      urgency: 'Normal',
      status: 'Partially Fulfilled',
      notes: 'Standard community drive distribution.',
      createdAt: daysAgo(2),
    },
  ];

  const donations: Donation[] = [
    {
      donationId: 'don-1001',
      donorId: 'usr-donor-arjun',
      donorName: 'Arjun Santhosh',
      itemName: 'Insulated Hooded Winter Jacket',
      category: 'Jackets',
      quantity: 10,
      condition: 'Good',
      description: 'Clean, insulated waterproof puffer jackets in assorted adult sizes.',
      imageUrls: ['/src/assets/images/item_winter_jacket_1797488901612.jpg'],
      location: 'Trivandrum, Kerala',
      latitude: 8.5241,
      longitude: 76.9366,
      pickupDate: hoursAgo(-24),
      instructions: 'Call 15 minutes before pickup at Kowdiar Gate.',
      status: 'Available',
      trackingId: 'WC-TRK-2026-1001',
      createdAt: hoursAgo(6),
    },
    {
      donationId: 'don-1002',
      donorId: 'usr-donor-arjun',
      donorName: 'Arjun Santhosh',
      itemName: 'Heavy Knitted Wool Blankets',
      category: 'Blankets',
      quantity: 5,
      condition: 'Like New',
      description: 'Freshly laundered thick wool blankets folded and sealed in bags.',
      imageUrls: ['/src/assets/images/item_wool_blankets_1797488900742.jpg'],
      location: 'Trivandrum, Kerala',
      latitude: 8.5065,
      longitude: 76.9571,
      pickupDate: hoursAgo(12),
      instructions: 'Front porch pickup available.',
      status: 'Confirmed',
      allocatedShelterId: 'shl-hope-tvm',
      allocatedShelterName: 'Hope Shelter (Demo)',
      allocatedRequestId: 'req-001',
      trackingId: 'WC-TRK-2026-1002',
      createdAt: daysAgo(2),
    },
    {
      donationId: 'don-1003',
      donorId: 'usr-donor-rohan',
      donorName: 'Rohan Menon',
      itemName: 'Thermal Knit Winter Gloves',
      category: 'Gloves',
      quantity: 20,
      condition: 'Good',
      description: '20 pairs of lined thermal gloves for cold nights.',
      imageUrls: ['/src/assets/images/item_winter_gloves_1797488900876.jpg'],
      location: 'Kollam, Kerala',
      latitude: 8.8932,
      longitude: 76.6141,
      pickupDate: hoursAgo(4),
      instructions: 'Available at community center desk.',
      status: 'In Transit',
      allocatedShelterId: 'shl-thrissur-aid',
      allocatedShelterName: 'Thrissur Winter Aid Center (Demo)',
      allocatedRequestId: 'req-005',
      trackingId: 'WC-TRK-2026-1003',
      createdAt: daysAgo(1),
    },
    {
      donationId: 'don-1004',
      donorId: 'usr-donor-arjun',
      donorName: 'Arjun Santhosh',
      itemName: 'Fair-Isle Wool Knit Sweaters',
      category: 'Sweaters',
      quantity: 8,
      condition: 'Good',
      description: 'Warm heritage wool sweaters suitable for teenagers and adults.',
      imageUrls: ['/src/assets/images/item_knit_sweater_1797488902799.jpg'],
      location: 'Kozhikode, Kerala',
      latitude: 11.2588,
      longitude: 75.7804,
      pickupDate: hoursAgo(-48),
      instructions: 'Packed in two moisture-proof boxes.',
      status: 'Available',
      trackingId: 'WC-TRK-2026-1004',
      createdAt: hoursAgo(11),
    },
    {
      donationId: 'don-1005',
      donorId: 'usr-donor-rohan',
      donorName: 'Rohan Menon',
      itemName: 'Quilted Winter Fleece Blankets',
      category: 'Blankets',
      quantity: 12,
      condition: 'New',
      description: 'Brand new fleece blankets donated by local textile cooperative.',
      imageUrls: ['/src/assets/images/item_wool_blankets_1797488900742.jpg'],
      location: 'Trivandrum, Kerala',
      latitude: 8.5149,
      longitude: 76.9412,
      pickupDate: hoursAgo(-12),
      instructions: 'Ask for warehouse desk B.',
      status: 'Available',
      trackingId: 'WC-TRK-2026-1005',
      createdAt: hoursAgo(2),
    },
  ];

  const assignments: VolunteerAssignment[] = [
    {
      assignmentId: 'asg-2001',
      donationId: 'don-1002',
      itemName: 'Heavy Knitted Wool Blankets',
      category: 'Blankets',
      quantity: 5,
      volunteerId: 'usr-vol-meera',
      volunteerName: 'Meera Nair',
      shelterId: 'shl-hope-tvm',
      shelterName: 'Hope Shelter (Demo)',
      pickupLocation: 'Kowdiar, Trivandrum',
      deliveryLocation: 'Statue Junction, MG Road, Trivandrum',
      pickupStatus: 'Completed',
      deliveryStatus: 'Confirmed by Shelter',
      taskStatus: 'Delivered',
      assignedAt: daysAgo(2),
      updatedAt: daysAgo(1),
    },
    {
      assignmentId: 'asg-2002',
      donationId: 'don-1003',
      itemName: 'Thermal Knit Winter Gloves',
      category: 'Gloves',
      quantity: 20,
      volunteerId: 'usr-vol-meera',
      volunteerName: 'Meera Nair',
      shelterId: 'shl-thrissur-aid',
      shelterName: 'Thrissur Winter Aid Center (Demo)',
      pickupLocation: 'Chinnakada, Kollam',
      deliveryLocation: 'Swaraj Round North, Thrissur',
      pickupStatus: 'Picked up',
      deliveryStatus: 'En route',
      taskStatus: 'In transit',
      assignedAt: hoursAgo(18),
      updatedAt: hoursAgo(2),
    },
    {
      assignmentId: 'asg-2003',
      donationId: 'don-1005',
      itemName: 'Quilted Winter Fleece Blankets',
      category: 'Blankets',
      quantity: 12,
      shelterId: 'shl-hope-tvm',
      shelterName: 'Hope Shelter (Demo)',
      pickupLocation: 'Pattom Warehouse, Trivandrum',
      deliveryLocation: 'Statue Junction, MG Road, Trivandrum',
      pickupStatus: 'Awaiting Volunteer',
      deliveryStatus: 'Pending',
      taskStatus: 'Assigned',
      assignedAt: hoursAgo(1),
      updatedAt: hoursAgo(1),
    },
  ];

  const tracking: TrackingRecord[] = [
    {
      trackingId: 'WC-TRK-2026-1002',
      donationId: 'don-1002',
      qrCodeToken: 'QR-WC-1002-VERIFIED',
      currentStatus: 'Delivery confirmed',
      updatedAt: daysAgo(1),
      statusHistory: [
        { step: 'Donation created', completed: true, timestamp: daysAgo(2), actor: 'Arjun Santhosh', note: '5 Heavy Knitted Wool Blankets listed.' },
        { step: 'Request matched', completed: true, timestamp: daysAgo(2), actor: 'WinterCare AI + Donor', note: 'Matched 96% with Hope Shelter (Demo).' },
        { step: 'Volunteer assigned', completed: true, timestamp: daysAgo(2), actor: 'Meera Nair', note: 'Volunteer accepted pickup route.' },
        { step: 'Item picked up', completed: true, timestamp: daysAgo(1.5), actor: 'Meera Nair', note: 'Collected from Trivandrum pickup point.' },
        { step: 'Item in transit', completed: true, timestamp: daysAgo(1.3), actor: 'Meera Nair', note: 'En route via MG Road corridor.' },
        { step: 'Delivered to shelter', completed: true, timestamp: daysAgo(1.1), actor: 'Meera Nair', note: 'Handed over at shelter reception.' },
        { step: 'Delivery confirmed', completed: true, timestamp: daysAgo(1), actor: 'Hope Shelter Coordinator', note: 'QR verified and added to shelter inventory.' },
      ],
    },
    {
      trackingId: 'WC-TRK-2026-1003',
      donationId: 'don-1003',
      qrCodeToken: 'QR-WC-1003-TRANSIT',
      currentStatus: 'Item in transit',
      updatedAt: hoursAgo(2),
      statusHistory: [
        { step: 'Donation created', completed: true, timestamp: daysAgo(1), actor: 'Rohan Menon', note: '20 pairs Thermal Knit Winter Gloves submitted.' },
        { step: 'Request matched', completed: true, timestamp: hoursAgo(20), actor: 'WinterCare AI + Donor', note: 'Matched with Thrissur Winter Aid Center (Demo).' },
        { step: 'Volunteer assigned', completed: true, timestamp: hoursAgo(18), actor: 'Meera Nair', note: 'Assigned to volunteer courier.' },
        { step: 'Item picked up', completed: true, timestamp: hoursAgo(4), actor: 'Meera Nair', note: 'Picked up at Kollam community desk.' },
        { step: 'Item in transit', completed: true, timestamp: hoursAgo(2), actor: 'Meera Nair', note: 'In transit toward Thrissur.' },
        { step: 'Delivered to shelter', completed: false },
        { step: 'Delivery confirmed', completed: false },
      ],
    },
    {
      trackingId: 'WC-TRK-2026-1001',
      donationId: 'don-1001',
      qrCodeToken: 'QR-WC-1001-OPEN',
      currentStatus: 'Donation created',
      updatedAt: hoursAgo(6),
      statusHistory: [
        { step: 'Donation created', completed: true, timestamp: hoursAgo(6), actor: 'Arjun Santhosh', note: '10 Insulated Hooded Winter Jackets awaiting AI shelter match.' },
        { step: 'Request matched', completed: false },
        { step: 'Volunteer assigned', completed: false },
        { step: 'Item picked up', completed: false },
        { step: 'Item in transit', completed: false },
        { step: 'Delivered to shelter', completed: false },
        { step: 'Delivery confirmed', completed: false },
      ],
    },
    {
      trackingId: 'WC-TRK-2026-1004',
      donationId: 'don-1004',
      qrCodeToken: 'QR-WC-1004-OPEN',
      currentStatus: 'Donation created',
      updatedAt: hoursAgo(11),
      statusHistory: [
        { step: 'Donation created', completed: true, timestamp: hoursAgo(11), actor: 'Arjun Santhosh', note: '8 Fair-Isle Wool Knit Sweaters listed.' },
        { step: 'Request matched', completed: false },
        { step: 'Volunteer assigned', completed: false },
        { step: 'Item picked up', completed: false },
        { step: 'Item in transit', completed: false },
        { step: 'Delivered to shelter', completed: false },
        { step: 'Delivery confirmed', completed: false },
      ],
    },
    {
      trackingId: 'WC-TRK-2026-1005',
      donationId: 'don-1005',
      qrCodeToken: 'QR-WC-1005-OPEN',
      currentStatus: 'Donation created',
      updatedAt: hoursAgo(2),
      statusHistory: [
        { step: 'Donation created', completed: true, timestamp: hoursAgo(2), actor: 'Rohan Menon', note: '12 Quilted Winter Fleece Blankets ready for shelter allocation.' },
        { step: 'Request matched', completed: false },
        { step: 'Volunteer assigned', completed: false },
        { step: 'Item picked up', completed: false },
        { step: 'Item in transit', completed: false },
        { step: 'Delivered to shelter', completed: false },
        { step: 'Delivery confirmed', completed: false },
      ],
    },
  ];

  const notifications: NotificationItem[] = [
    {
      notificationId: 'ntf-01',
      roleTarget: 'donor',
      message: 'Hope Shelter (Demo) published an urgent request for 25 Heavy Wool Blankets.',
      type: 'urgent',
      isRead: false,
      relatedId: 'req-001',
      createdAt: hoursAgo(3),
    },
    {
      notificationId: 'ntf-02',
      userId: 'usr-donor-arjun',
      roleTarget: 'donor',
      message: 'Delivery confirmed for your 5 Heavy Knitted Wool Blankets at Hope Shelter.',
      type: 'delivery',
      isRead: false,
      relatedId: 'WC-TRK-2026-1002',
      createdAt: daysAgo(1),
    },
    {
      notificationId: 'ntf-03',
      roleTarget: 'volunteer',
      message: 'New pickup assignment available: 12 Quilted Winter Fleece Blankets in Trivandrum.',
      type: 'volunteer',
      isRead: false,
      relatedId: 'asg-2003',
      createdAt: hoursAgo(1),
    },
    {
      notificationId: 'ntf-04',
      roleTarget: 'shelter',
      message: 'AI Matching found 10 Insulated Hooded Winter Jackets near Coastal Care Shelter.',
      type: 'match',
      isRead: false,
      relatedId: 'don-1001',
      createdAt: hoursAgo(4),
    },
  ];

  const impactLogs: ImpactLog[] = [
    {
      impactId: 'imp-01',
      donationId: 'don-1002',
      shelterId: 'shl-hope-tvm',
      eventType: 'DELIVERY_CONFIRMED',
      actorName: 'Hope Shelter Coordinator',
      details: 'QR verified receipt of 5 Heavy Knitted Wool Blankets.',
      timestamp: daysAgo(1),
    },
    {
      impactId: 'imp-02',
      donationId: 'don-1003',
      shelterId: 'shl-thrissur-aid',
      eventType: 'IN_TRANSIT',
      actorName: 'Meera Nair',
      details: 'Picked up 20 pairs of Thermal Knit Winter Gloves in Kollam.',
      timestamp: hoursAgo(4),
    },
    {
      impactId: 'imp-03',
      shelterId: 'shl-hope-tvm',
      eventType: 'URGENT_REQUEST_PUBLISHED',
      actorName: 'Hope Shelter Coordinator',
      details: 'Published urgent request for 25 Heavy Wool Blankets.',
      timestamp: hoursAgo(3),
    },
  ];

  return {
    users,
    donations,
    shelters,
    requests,
    assignments,
    tracking,
    notifications,
    impactLogs,
    contactMessages: [],
  };
}

class DataStore {
  private state: DatabaseState;

  constructor() {
    this.state = this.loadLocal();
  }

  private loadLocal(): DatabaseState {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, 'utf8');
        const parsed = JSON.parse(raw) as Partial<DatabaseState>;
        return {
          users: Array.isArray(parsed.users) ? parsed.users : [],
          donations: Array.isArray(parsed.donations) ? parsed.donations : [],
          shelters: Array.isArray(parsed.shelters) ? parsed.shelters : [],
          requests: Array.isArray(parsed.requests) ? parsed.requests : [],
          assignments: Array.isArray(parsed.assignments) ? parsed.assignments : [],
          tracking: Array.isArray(parsed.tracking) ? parsed.tracking : [],
          notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
          impactLogs: Array.isArray(parsed.impactLogs) ? parsed.impactLogs : [],
          contactMessages: Array.isArray(parsed.contactMessages) ? parsed.contactMessages : [],
        };
      }
    } catch (err) {
      console.warn('Could not load local DB file, initializing fresh demo state:', err);
    }
    const seed = createInitialSeedData();
    this.persistLocal(seed);
    return seed;
  }

  private persistLocal(data: DatabaseState = this.state): void {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      const tmp = `${DB_FILE}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
      fs.renameSync(tmp, DB_FILE);
    } catch (err) {
      console.error('Failed to persist local DB state:', err);
    }
  }

  private async syncDynamoItem(entityName: string, keyField: string, item: Record<string, unknown>): Promise<void> {
    if (!ddbDocClient || !awsConfig.dynamoPrefix) return;
    try {
      await ddbDocClient.send(
        new PutCommand({
          TableName: `${awsConfig.dynamoPrefix}${entityName}`,
          Item: { ...item, pk: item[keyField] },
        })
      );
    } catch (err) {
      console.warn(`DynamoDB sync skipped for ${entityName}:`, (err as Error).message);
    }
  }

  public async tryHydrateFromDynamo(): Promise<void> {
    if (!ddbDocClient || !awsConfig.dynamoPrefix) return;
    const scanTable = async <T>(tableSuffix: string): Promise<T[] | null> => {
      try {
        const result = await ddbDocClient!.send(
          new ScanCommand({ TableName: `${awsConfig.dynamoPrefix}${tableSuffix}`, Limit: 200 })
        );
        if (result.Items && result.Items.length > 0) {
          return result.Items as unknown as T[];
        }
        return null;
      } catch {
        return null;
      }
    };

    try {
      const [users, donations, shelters, requests, assignments, tracking, notifications, impactLogs] =
        await Promise.all([
          scanTable<StoredUser>('Users'),
          scanTable<Donation>('Donations'),
          scanTable<Shelter>('Shelters'),
          scanTable<ShelterRequest>('Requests'),
          scanTable<VolunteerAssignment>('Assignments'),
          scanTable<TrackingRecord>('Tracking'),
          scanTable<NotificationItem>('Notifications'),
          scanTable<ImpactLog>('ImpactLogs'),
        ]);

      if (users) this.state.users = users;
      if (donations) this.state.donations = donations;
      if (shelters) this.state.shelters = shelters;
      if (requests) this.state.requests = requests;
      if (assignments) this.state.assignments = assignments;
      if (tracking) this.state.tracking = tracking;
      if (notifications) this.state.notifications = notifications;
      if (impactLogs) this.state.impactLogs = impactLogs;
    } catch (err) {
      console.warn('DynamoDB initial hydrate unavailable, continuing with local store:', (err as Error).message);
    }
  }

  public save(): void {
    this.persistLocal(this.state);
  }

  public getUsers(): StoredUser[] {
    return this.state.users;
  }

  public findUserByEmail(email: string): StoredUser | undefined {
    const normalized = email.trim().toLowerCase();
    return this.state.users.find((u) => u.email.toLowerCase() === normalized);
  }

  public findUserById(userId: string): StoredUser | undefined {
    return this.state.users.find((u) => u.userId === userId);
  }

  public hasAdminUser(): boolean {
    return this.state.users.some((u) => u.role === 'admin');
  }

  public addUser(user: StoredUser): StoredUser {
    this.state.users.unshift(user);
    this.save();
    const { passwordHash: _omit, ...safeUser } = user;
    void this.syncDynamoItem('Users', 'userId', safeUser as unknown as Record<string, unknown>);
    return user;
  }

  public updateUser(userId: string, patch: Partial<StoredUser>): StoredUser | null {
    const idx = this.state.users.findIndex((u) => u.userId === userId);
    if (idx === -1) return null;
    this.state.users[idx] = { ...this.state.users[idx], ...patch };
    this.save();
    const { passwordHash: _omit, ...safeUser } = this.state.users[idx];
    void this.syncDynamoItem('Users', 'userId', safeUser as unknown as Record<string, unknown>);
    return this.state.users[idx];
  }

  public sanitizeUser(user: StoredUser): User {
    const { passwordHash: _omit, ...rest } = user;
    return rest;
  }

  public getDonations(): Donation[] {
    return this.state.donations;
  }

  public addDonation(donation: Donation): Donation {
    this.state.donations.unshift(donation);
    this.save();
    void this.syncDynamoItem('Donations', 'donationId', donation as unknown as Record<string, unknown>);
    return donation;
  }

  public updateDonation(donationId: string, patch: Partial<Donation>): Donation | null {
    const idx = this.state.donations.findIndex((d) => d.donationId === donationId);
    if (idx === -1) return null;
    this.state.donations[idx] = { ...this.state.donations[idx], ...patch };
    this.save();
    void this.syncDynamoItem('Donations', 'donationId', this.state.donations[idx] as unknown as Record<string, unknown>);
    return this.state.donations[idx];
  }

  public deleteDonation(donationId: string): Donation | null {
    const idx = this.state.donations.findIndex((d) => d.donationId === donationId);
    if (idx === -1) return null;
    const [removed] = this.state.donations.splice(idx, 1);
    this.state.tracking = this.state.tracking.filter((t) => t.donationId !== donationId);
    this.save();
    return removed;
  }

  public getShelters(): Shelter[] {
    return this.state.shelters;
  }

  public addShelter(shelter: Shelter): Shelter {
    this.state.shelters.unshift(shelter);
    this.save();
    void this.syncDynamoItem('Shelters', 'shelterId', shelter as unknown as Record<string, unknown>);
    return shelter;
  }

  public updateShelter(shelterId: string, patch: Partial<Shelter>): Shelter | null {
    const idx = this.state.shelters.findIndex((s) => s.shelterId === shelterId);
    if (idx === -1) return null;
    this.state.shelters[idx] = { ...this.state.shelters[idx], ...patch };
    this.save();
    void this.syncDynamoItem('Shelters', 'shelterId', this.state.shelters[idx] as unknown as Record<string, unknown>);
    return this.state.shelters[idx];
  }

  public getRequests(): ShelterRequest[] {
    return this.state.requests;
  }

  public addRequest(req: ShelterRequest): ShelterRequest {
    this.state.requests.unshift(req);
    this.save();
    void this.syncDynamoItem('Requests', 'requestId', req as unknown as Record<string, unknown>);
    return req;
  }

  public updateRequest(requestId: string, patch: Partial<ShelterRequest>): ShelterRequest | null {
    const idx = this.state.requests.findIndex((r) => r.requestId === requestId);
    if (idx === -1) return null;
    this.state.requests[idx] = { ...this.state.requests[idx], ...patch };
    this.save();
    void this.syncDynamoItem('Requests', 'requestId', this.state.requests[idx] as unknown as Record<string, unknown>);
    return this.state.requests[idx];
  }

  public getAssignments(): VolunteerAssignment[] {
    return this.state.assignments;
  }

  public addAssignment(assignment: VolunteerAssignment): VolunteerAssignment {
    this.state.assignments.unshift(assignment);
    this.save();
    void this.syncDynamoItem('Assignments', 'assignmentId', assignment as unknown as Record<string, unknown>);
    return assignment;
  }

  public updateAssignment(assignmentId: string, patch: Partial<VolunteerAssignment>): VolunteerAssignment | null {
    const idx = this.state.assignments.findIndex((a) => a.assignmentId === assignmentId);
    if (idx === -1) return null;
    this.state.assignments[idx] = { ...this.state.assignments[idx], ...patch };
    this.save();
    void this.syncDynamoItem('Assignments', 'assignmentId', this.state.assignments[idx] as unknown as Record<string, unknown>);
    return this.state.assignments[idx];
  }

  public getTrackingRecords(): TrackingRecord[] {
    return this.state.tracking;
  }

  public addTrackingRecord(record: TrackingRecord): TrackingRecord {
    this.state.tracking.unshift(record);
    this.save();
    void this.syncDynamoItem('Tracking', 'trackingId', record as unknown as Record<string, unknown>);
    return record;
  }

  public updateTrackingRecord(trackingId: string, patch: Partial<TrackingRecord>): TrackingRecord | null {
    const idx = this.state.tracking.findIndex((t) => t.trackingId === trackingId);
    if (idx === -1) return null;
    this.state.tracking[idx] = { ...this.state.tracking[idx], ...patch };
    this.save();
    void this.syncDynamoItem('Tracking', 'trackingId', this.state.tracking[idx] as unknown as Record<string, unknown>);
    return this.state.tracking[idx];
  }

  public getNotifications(): NotificationItem[] {
    return this.state.notifications;
  }

  public addNotification(notification: NotificationItem): NotificationItem {
    this.state.notifications.unshift(notification);
    if (this.state.notifications.length > 200) {
      this.state.notifications = this.state.notifications.slice(0, 200);
    }
    this.save();
    void this.syncDynamoItem('Notifications', 'notificationId', notification as unknown as Record<string, unknown>);
    return notification;
  }

  public getImpactLogs(): ImpactLog[] {
    return this.state.impactLogs;
  }

  public addImpactLog(log: ImpactLog): ImpactLog {
    this.state.impactLogs.unshift(log);
    if (this.state.impactLogs.length > 200) {
      this.state.impactLogs = this.state.impactLogs.slice(0, 200);
    }
    this.save();
    void this.syncDynamoItem('ImpactLogs', 'impactId', log as unknown as Record<string, unknown>);
    return log;
  }

  public getContactMessages(): ContactMessage[] {
    return this.state.contactMessages;
  }

  public addContactMessage(entry: ContactMessage): ContactMessage {
    this.state.contactMessages.unshift(entry);
    if (this.state.contactMessages.length > 200) {
      this.state.contactMessages = this.state.contactMessages.slice(0, 200);
    }
    this.save();
    return entry;
  }
}

export const db = new DataStore();
