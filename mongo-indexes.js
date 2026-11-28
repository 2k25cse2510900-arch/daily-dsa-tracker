"use strict";

// Named, declarative index manifest keeps initialization auditable and lets us
// report precisely which immutable schema operation failed.
const INDEXES = Object.freeze([
  { collection: "sessions", name: "expires_1", key: { expires: 1 }, options: { expireAfterSeconds: 0 } },
  { collection: "rateLimits", name: "expiresAt_1", key: { expiresAt: 1 }, options: { expireAfterSeconds: 0 } },
  { collection: "admins", name: "email_1", key: { email: 1 }, options: { unique: true } },
  { collection: "memberAuthLinks", name: "firebaseUid_1", key: { firebaseUid: 1 }, options: { unique: true, sparse: true } },
  { collection: "memberAuthLinks", name: "email_1", key: { email: 1 }, options: { unique: true, partialFilterExpression: { email: { $type: "string" } } } },
  { collection: "memberProfiles", name: "firebaseUid_1", key: { firebaseUid: 1 }, options: { unique: true } },
  { collection: "characterVerseProfiles", name: "updatedAt_1", key: { updatedAt: 1 }, options: {} },
  // MongoDB creates _id_ automatically. Explicitly recreating it with unique:
  // true is invalid (server code 197) on the configured MongoDB deployment.
  { collection: "characterVerseRewardLedger", name: "memberId_1_appliedAt_-1", key: { memberId: 1, appliedAt: -1 }, options: {} },
  { collection: "audit", name: "at_1", key: { at: 1 }, options: { expireAfterSeconds: 90 * 24 * 60 * 60 } },
  { collection: "leetcodeSubmissions", name: "memberId_1_activityDate_1", key: { memberId: 1, activityDate: 1 }, options: {} },
  { collection: "groups", name: "ownerId_1", key: { ownerId: 1 }, options: {} },
  { collection: "groupMembers", name: "groupId_1_userId_1", key: { groupId: 1, userId: 1 }, options: { unique: true } },
  { collection: "groupMembers", name: "userId_1_status_1", key: { userId: 1, status: 1 }, options: {} },
  { collection: "groupInvitations", name: "codeHash_1", key: { codeHash: 1 }, options: { unique: true } },
  { collection: "groupInvitations", name: "expiresAt_1", key: { expiresAt: 1 }, options: { expireAfterSeconds: 0 } },
  { collection: "groupJoinRequests", name: "groupId_1_userId_1_pending", key: { groupId: 1, userId: 1 }, options: { unique: true, partialFilterExpression: { status: "pending" } } },
  { collection: "leetcodeConnections", name: "normalizedUsername_1_active", key: { normalizedUsername: 1 }, options: { unique: true, partialFilterExpression: { connectionStatus: "active" } } },
  { collection: "dailyWorkspaces", name: "userId_1_activityDate_1", key: { userId: 1, activityDate: 1 }, options: { unique: true } },
  { collection: "dailySubmissionsV2", name: "workspaceId_1_sourceIdentity_1", key: { workspaceId: 1, sourceIdentity: 1 }, options: { unique: true } },
  { collection: "dailySubmissionsV2", name: "userId_1_activityDate_1_submittedAt_-1", key: { userId: 1, activityDate: 1, submittedAt: -1 }, options: {} },
  { collection: "aiCodeReviews", name: "userId_1_createdAt_-1", key: { userId: 1, createdAt: -1 }, options: {} },
  { collection: "aiCodeReviews", name: "expiresAt_1", key: { expiresAt: 1 }, options: { expireAfterSeconds: 0 } },
  { collection: "aiReviewSources", name: "userId_1_reviewId_1", key: { userId: 1, reviewId: 1 }, options: { unique: true } },
  { collection: "aiReviewSources", name: "expiresAt_1", key: { expiresAt: 1 }, options: { expireAfterSeconds: 0 } },
  { collection: "aiMentorUsage", name: "userId_1_date_1", key: { userId: 1, date: 1 }, options: { unique: true } },
  { collection: "aiMentorUsage", name: "expiresAt_1", key: { expiresAt: 1 }, options: { expireAfterSeconds: 0 } },
  { collection: "aiUserSavedSources", name: "userId_1_submissionId_1", key: { userId: 1, submissionId: 1 }, options: {} },
  { collection: "aiUserSavedSources", name: "userId_1_problemSlug_1", key: { userId: 1, problemSlug: 1 }, options: {} },
  { collection: "learningCoachProgress", name: "userId_1", key: { userId: 1 }, options: {} },
  { collection: "libraryResources", name: "visibility_1_createdAt_-1", key: { visibility: 1, createdAt: -1 }, options: {} },
  { collection: "libraryResources", name: "authorId_1_createdAt_-1", key: { "author.id": 1, createdAt: -1 }, options: {} },
  { collection: "libraryResources", name: "groupId_1_visibility_1_createdAt_-1", key: { groupId: 1, visibility: 1, createdAt: -1 }, options: {} },
  { collection: "libraryResources", name: "topic_1_sectionOrder_1_itemOrder_1", key: { topic: 1, sectionOrder: 1, itemOrder: 1 }, options: {} },
  { collection: "libraryResources", name: "fileHash_1", key: { fileHash: 1 }, options: { sparse: true } },
  { collection: "weeklyConceptSubmissions", name: "userId_1_weekNumber_1_createdAt_-1", key: { userId: 1, weekNumber: 1, createdAt: -1 }, options: {} },
  { collection: "weeklyConceptSubmissions", name: "status_1_createdAt_-1", key: { status: 1, createdAt: -1 }, options: {} },
  { collection: "weeklyConceptSubmissions", name: "fileHash_1", key: { fileHash: 1 }, options: { sparse: true } },
  { collection: "libraryBookmarks", name: "userId_1_createdAt_-1", key: { userId: 1, createdAt: -1 }, options: {} },
  { collection: "libraryCollections", name: "userId_1_createdAt_1", key: { userId: 1, createdAt: 1 }, options: {} },
  { collection: "libraryEditSuggestions", name: "resourceId_1_status_1_createdAt_-1", key: { resourceId: 1, status: 1, createdAt: -1 }, options: {} },
  { collection: "libraryReports", name: "resourceId_1_status_1_createdAt_-1", key: { resourceId: 1, status: 1, createdAt: -1 }, options: {} },
  { collection: "codingRaces", name: "status_1_createdAt_-1", key: { status: 1, createdAt: -1 }, options: {} },
  { collection: "codingRaceParticipants", name: "raceId_1_userId_1", key: { raceId: 1, userId: 1 }, options: {} },
  { collection: "codingRaceParticipants", name: "userId_1", key: { userId: 1 }, options: {} },
  { collection: "codingRaceSubmissions", name: "raceId_1_userId_1", key: { raceId: 1, userId: 1 }, options: {} },
  { collection: "codingRaceAchievements", name: "userId_1", key: { userId: 1 }, options: {} },
  { collection: "aiAlgorithmVisualizations", name: "userId_1_createdAt_-1", key: { userId: 1, createdAt: -1 }, options: {} }
]);

async function createRequiredIndexes(db) {
  for (const definition of INDEXES) {
    try {
      await db.collection(definition.collection).createIndex(definition.key, { name: definition.name, ...definition.options });
    } catch (error) {
      error.indexOperation = { collection: definition.collection, name: definition.name, key: definition.key, options: definition.options };
      throw error;
    }
  }
}

module.exports = { INDEXES, createRequiredIndexes };
