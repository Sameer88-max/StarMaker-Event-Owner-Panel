StarMaker Event Owner Panel

Official web-based StarMaker Event Registration and Management Dashboard.

Technology

- Vite
- JavaScript
- Firebase Authentication
- Cloud Firestore
- Firebase Storage

Installation

1. Install Node.js 20 or newer.
2. Clone the repository:

git clone https://github.com/Sameer88-max/StarMaker-Event-Owner-Panel.git
cd StarMaker-Event-Owner-Panel

3. Install dependencies:

npm install

4. Create ".env" using ".env.example".
5. Add your Firebase Web App configuration.
6. Start development:

npm run dev

7. Build:

npm run build

Firebase Setup

Enable the following Firebase services:

- Email/Password Authentication
- Cloud Firestore
- Firebase Storage

Deploy security rules:

firebase deploy --only firestore:rules,storage

Owner Authentication

The current Firestore Security Rules identify the owner using this email:

"tzindahai15@gmail.com"

Important:

- Sign in using this exact Firebase Authentication email.
- The owner email in Firestore Rules must match the signed-in account.
- Do not use an "admins" collection for the current owner verification system.
- Do not allow public users to assign themselves owner permissions.

Firestore Security Rules

The application uses the following collections:

1. events

- Public visitors can read published events.
- Only the verified owner can create events.
- Only the verified owner can update events.
- Only the verified owner can delete events.
- Unpublished events are restricted to the owner.

2. users

- Users can read their own documents.
- Users can create their own documents.
- Users can update their own documents.
- Users cannot delete user documents.

3. registrations

- Authenticated users can submit registrations using their own UID.
- New registrations must have status "Submitted".
- Only the verified owner can read registrations.
- Only the verified owner can update registrations.
- Registration deletion is disabled.

Database Collections

- events
- registrations
- users

Event Fields

- title
- eventName
- details
- date
- posterUrl
- posterPath
- registrationFields
- published
- createdAt
- createdBy
- updatedAt

Registration Fields

- registrationNumber
- eventId
- eventName
- uid
- applicantName
- profileId
- idLevel
- roomNumber
- submittedAt
- status

Security

- Firebase Authentication is required for protected operations.
- Owner access is controlled by the email configured in Firestore Rules.
- Users cannot grant themselves owner permissions.
- Firestore Security Rules must remain enabled.
- Never publish Firebase service account private keys or passwords.

Deployment

Build the website:

npm run build

Deploy Firebase Hosting:

firebase deploy --only hosting

Deploy Firestore and Storage Rules:

firebase deploy --only firestore:rules,storage

Project

GitHub: https://github.com/Sameer88-max/StarMaker-Event-Owner-Panel

Official StarMaker Event Registration Owner Dashboard.
