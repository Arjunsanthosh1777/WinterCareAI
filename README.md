# WinterCare AI

**Warm Hearts. A Kinder Winter.** · **Together, for a warmer tomorrow.**

WinterCare AI is a full-stack winter donation management platform connecting donors, verified NGOs/shelters, volunteers, and administrators with transparent AI shelter matching, interactive OpenStreetMap shelter discovery, and QR-verified delivery tracking.

## Features Implemented

- **Landing Page & Role Launchpad (`/`)**: Responsive winter charity hero, live impact metrics, How It Works, Donation Categories, Featured Shelters, Testimonials, and Contact form.
- **Authentication & RBAC (`/login`, `/register`, `/forgot-password`)**: Password hashing via Node `crypto.scryptSync`, HMAC-SHA256 Bearer sessions held in memory, role selection (`donor`, `volunteer`, `shelter`), first-run Admin setup claim, and one-click Demo Role access.
- **Donor Dashboard (`/donor`) & Donation Submission (`/donate`)**: Live KPIs, Recharts weekly Donation Trend chart, urgent shelter requests, image upload (`POST /api/uploads`), and automatic tracking ID generation.
- **Browse Donations (`/browse`)**: Search, category/location/condition filters, availability status, and load-more pagination.
- **Nearby Shelters Map (`/shelters-map`)**: Interactive React Leaflet + OpenStreetMap view with color-coded urgency markers, shelter requirement popups, and directions links.
- **AI Donation Matching (`/ai-matching`)**: Deterministic 4-factor weighted scoring (Item Compatibility 30%, Urgency 30%, Distance 20%, Quantity 20%), natural-language explanations via Amazon Bedrock / Server Gemini AI / Rule-Based fallback, and mandatory human confirmation before allocation.
- **Volunteer Hub (`/volunteer`)**: Availability controls, open pickup queue, step-by-step transit updates (`Assigned` -> `Accepted` -> `Pickup scheduled` -> `Picked up` -> `In transit` -> `Delivered`).
- **Donation Tracking & QR Verification (`/tracking`, `/tracking/:trackingId`)**: 7-stage progress timeline, unique QR code generation (`qrcode.react`), and shelter receipt confirmation via QR verification.
- **Shelter Dashboard (`/shelter`) & Admin Console (`/admin`)**: Inventory donut chart, requirement publishing, NGO verification (`Verified`/`Pending`/`Flagged`), user role management, and audit logs.

## Running Locally (Local Demo Mode)

1. Install dependencies: `npm install`
2. Start full-stack server (Express API + Vite SPA on port 3000): `npm run dev`
3. Build for production: `npm run build` and `npm start`

In Local Demo Mode, data persists to `backend/data/wintercare-db.json` with clearly labeled demonstration shelters and sample donations.

## Optional AWS Integration

Configure the following environment variables (see `.env.example`) to enable live AWS services:

- **Amazon DynamoDB**: Set `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION`, and `DYNAMODB_TABLE_PREFIX` (tables: `Users`, `Donations`, `Shelters`, `Requests`, `Assignments`, `Tracking`, `Notifications`, `ImpactLogs`).
- **Amazon S3**: Set `AWS_S3_BUCKET` for uploaded donation images.
- **Amazon Bedrock**: Set `AWS_BEDROCK_MODEL_ID` (defaults to `anthropic.claude-3-haiku-20240307-v1:0`) for AI matching explanations.
- **Amazon SNS**: Set `AWS_SNS_TOPIC_ARN` for real-time donation, request, and delivery notifications.
- **Amazon Cognito**: Set `AWS_COGNITO_USER_POOL_ID` and `AWS_COGNITO_CLIENT_ID` when deploying with Cognito federation.
