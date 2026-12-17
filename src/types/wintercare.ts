export type UserRole = 'donor' | 'volunteer' | 'shelter' | 'admin';

export type DonationCategory =
  | 'Blankets'
  | 'Jackets'
  | 'Sweaters'
  | 'Winter clothing'
  | 'Gloves'
  | 'Socks'
  | 'Other essentials';

export type ItemCondition = 'New' | 'Like New' | 'Good' | 'Gently Used';

export type UrgencyLevel = 'Urgent' | 'Moderate' | 'Normal';

export type DonationStatus =
  | 'Available'
  | 'Matched'
  | 'Volunteer Assigned'
  | 'Picked Up'
  | 'In Transit'
  | 'Delivered'
  | 'Confirmed';

export type TaskStatus =
  | 'Assigned'
  | 'Accepted'
  | 'Pickup scheduled'
  | 'Picked up'
  | 'In transit'
  | 'Delivered';

export type TrackingStepName =
  | 'Donation created'
  | 'Request matched'
  | 'Volunteer assigned'
  | 'Item picked up'
  | 'Item in transit'
  | 'Delivered to shelter'
  | 'Delivery confirmed';

export interface User {
  userId: string;
  name: string;
  email: string;
  role: UserRole;
  phone: string;
  location: string;
  availability?: string;
  shelterId?: string;
  isActive: boolean;
  createdAt: string;
}

export interface Donation {
  donationId: string;
  donorId: string;
  donorName: string;
  itemName: string;
  category: DonationCategory;
  quantity: number;
  condition: ItemCondition;
  description: string;
  imageUrls: string[];
  location: string;
  latitude: number;
  longitude: number;
  pickupDate: string;
  instructions: string;
  status: DonationStatus;
  allocatedShelterId?: string;
  allocatedShelterName?: string;
  allocatedRequestId?: string;
  trackingId: string;
  createdAt: string;
}

export interface Shelter {
  shelterId: string;
  organizationName: string;
  address: string;
  city: string;
  latitude: number;
  longitude: number;
  contact: string;
  email: string;
  verificationStatus: 'Verified' | 'Pending' | 'Flagged';
  urgency: UrgencyLevel;
  stockHealthPercent: number;
  totalCapacity: number;
  currentStock: number;
  isDemoData: boolean;
  createdAt: string;
}

export interface ShelterRequest {
  requestId: string;
  shelterId: string;
  shelterName: string;
  itemCategory: DonationCategory;
  itemName: string;
  quantityRequired: number;
  quantityFulfilled: number;
  urgency: UrgencyLevel;
  status: 'Open' | 'Partially Fulfilled' | 'Fulfilled';
  notes: string;
  createdAt: string;
}

export interface VolunteerAssignment {
  assignmentId: string;
  donationId: string;
  itemName: string;
  category: DonationCategory;
  quantity: number;
  volunteerId?: string;
  volunteerName?: string;
  shelterId: string;
  shelterName: string;
  pickupLocation: string;
  deliveryLocation: string;
  pickupStatus: string;
  deliveryStatus: string;
  taskStatus: TaskStatus;
  assignedAt: string;
  updatedAt: string;
}

export interface TrackingHistoryEntry {
  step: TrackingStepName;
  completed: boolean;
  timestamp?: string;
  actor?: string;
  note?: string;
}

export interface TrackingRecord {
  trackingId: string;
  donationId: string;
  qrCodeToken: string;
  currentStatus: TrackingStepName;
  statusHistory: TrackingHistoryEntry[];
  updatedAt: string;
}

export interface NotificationItem {
  notificationId: string;
  userId?: string;
  roleTarget?: UserRole | 'all';
  message: string;
  type: 'donation' | 'request' | 'match' | 'volunteer' | 'delivery' | 'urgent';
  isRead: boolean;
  relatedId?: string;
  createdAt: string;
}

export interface ImpactLog {
  impactId: string;
  donationId?: string;
  shelterId?: string;
  eventType: string;
  actorName: string;
  details: string;
  timestamp: string;
}

export interface MatchScoreBreakdown {
  categoryScore: number;
  urgencyScore: number;
  distanceScore: number;
  quantityScore: number;
}

export interface MatchRecommendation {
  shelterId: string;
  shelterName: string;
  shelterCity: string;
  verificationStatus: string;
  requestId?: string;
  requestedItem?: string;
  matchScore: number;
  breakdown: MatchScoreBreakdown;
  distanceKm: number;
  urgency: UrgencyLevel;
  requiredQuantity: number;
  explanation: string;
  aiProvider: string;
}

export interface PlatformStats {
  totalUsers: number;
  activeDonors: number;
  registeredShelters: number;
  verifiedShelters: number;
  activeVolunteers: number;
  totalDonations: number;
  totalItemsDonated: number;
  completedDeliveries: number;
  pendingRequests: number;
  urgentRequests: number;
  peopleHelpedEstimate: number;
}

export interface SystemCapabilities {
  mode: 'aws' | 'local-demo';
  dynamodbConfigured: boolean;
  s3Configured: boolean;
  bedrockConfigured: boolean;
  snsConfigured: boolean;
  cognitoConfigured: boolean;
  geminiConfigured: boolean;
}
