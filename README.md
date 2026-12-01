
# StarMaker Event Owner Panel

Official web-based event management dashboard.

## Technology
- Vite
- JavaScript
- Firebase Authentication
- Firebase Firestore
- Firebase Storage

## Installation

1. Install Node.js 20 or newer.
2. Run:

npm install

3. Create a .env file using .env.example.
4. Add your Firebase Web App configuration.
5. Run:

npm run dev

6. Build:

npm run build

## Firebase Setup

Enable:
- Email/Password Authentication
- Cloud Firestore
- Firebase Storage

Deploy Firestore and Storage rules.

## Owner Access

1. Create an owner account through Firebase Authentication.
2. Copy the owner's Firebase UID.
3. Open Firestore.
4. Create collection: admins
5. Create document ID equal to the owner's UID.
6. Add:

active: true

The owner dashboard will now recognize this account.

Never allow public users to create admin documents.

## Database Collections

- admins
- events
- registrations
- users

## Event Fields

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

## Registration Fields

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
